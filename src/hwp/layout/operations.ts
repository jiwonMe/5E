import * as Effect from 'effect/Effect'
import { parse, type EditResult, type LayoutBridge, type LayoutDocument, type OwnedDocument } from './native'

import { nativeCall, runSync } from '../../shared/application/effect'

export function edit<A>(bridge: Pick<LayoutBridge, 'transaction'>, name: string, change: () => A) {
  return runSync(nativeCall(() => bridge.transaction(name, change)))
}

export function requireInput(bridge: LayoutBridge) {
  const input = bridge?.input
  if (!input?.cursor) throw Object.assign(new Error('먼저 시험지를 여세요.'), { code: 'no-document' })
  return input
}

// 본문 글자 길이에는 문단 끝의 수식·그림·표가 빠진다. 개체 뒤에 나누기를
// 넣고, 엔진이 개체를 포함한 위치를 거부할 때만 본문 끝에서 다시 시도한다.
export function splitAtEnd(
  doc: Pick<LayoutDocument, 'getParagraphLength' | 'getControlTextPositions' | 'splitParagraph'>,
  sec: number,
  para: number,
) {
  const textEnd = doc.getParagraphLength(sec, para)
  const split = (position: number) => nativeCall(() => doc.splitParagraph(sec, para, position))
  return runSync(
    Effect.gen(function* () {
      const count = yield* nativeCall(() => parse(doc.getControlTextPositions(sec, para) || []).length).pipe(
        Effect.orElseSucceed(() => 0),
      )
      if (!count) return yield* split(textEnd)
      return yield* split(textEnd + count).pipe(Effect.orElse(() => split(textEnd)))
    }),
  )
}

// 빌린 원본은 해제하지 않는다. 임시 사본은 문항 처리나 내보내기가 실패해도 한 번만 해제한다.
export function withDocumentCopy<A>(
  source: Pick<LayoutDocument, 'exportHwpx'>,
  work: (copy: OwnedDocument) => A,
) {
  const Document = source.constructor as new (bytes: Uint8Array) => OwnedDocument
  return runSync(
    Effect.acquireUseRelease(
      nativeCall(() => new Document(source.exportHwpx())),
      (copy) => nativeCall(() => work(copy)),
      (copy) => Effect.sync(() => copy.free()),
    ),
  )
}

export function requireDocument(bridge: LayoutBridge) {
  const input = requireInput(bridge)
  return { input, wasm: bridge.wasm, doc: bridge.wasm.borrowDocumentHandle() }
}

export function checkedResult(value: EditResult, fallback = '문항을 옮기지 못했습니다.') {
  const r = parse(value)
  if (r?.ok === false) throw new Error(r.error || fallback)
  return r
}
