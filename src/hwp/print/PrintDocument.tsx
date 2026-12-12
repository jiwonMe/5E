import * as Effect from 'effect/Effect'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { attempt } from '../../shared/application/effect'
import type { PrintPlan } from './plan'

// 문서 제목은 React가 텍스트로 처리한다. 쪽 내용은 소독과 참조 분리를 마친 SVG다.
export function PrintDocument({ plan }: { plan: PrintPlan }) {
  return <html lang="ko">
    <head><meta charSet="utf-8" /><title>{plan.title}</title><style>{plan.css}</style></head>
    <body>{plan.pages.map(({ className, svg }, i) =>
      <div key={i} className={className} dangerouslySetInnerHTML={{ __html: svg }} />)}</body>
  </html>
}

function browserFrame() {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  frame.setAttribute('aria-hidden', 'true')
  let root: Root | undefined
  return {
    render(plan: PrintPlan) {
      document.body.append(frame)
      const doc = frame.contentDocument
      if (!doc) throw new Error('인쇄용 문서를 열지 못했습니다.')
      // 빈 틀도 표준 모드로 연다. 실제 문서 내용은 모두 React가 만든다.
      doc.open()
      doc.write('<!doctype html>')
      doc.close()
      let failure: unknown
      const view = root = createRoot(doc, { onUncaughtError(error) { failure = error } })
      flushSync(() => view.render(<PrintDocument plan={plan} />))
      if (failure) throw failure
    },
    print() {
      const target = frame.contentWindow
      if (!target) throw new Error('인쇄용 문서를 열지 못했습니다.')
      target.focus()
      target.print()
    },
    dispose() {
      try { root?.unmount() } finally { frame.remove() }
    },
  }
}

// 브라우저에 따라 인쇄 준비가 끝나기 전에 print()가 반환된다.
// 성공 때는 기존 대기 시간을 보장하고, 실패나 취소 때는 즉시 틀을 정리한다.
export function printJob(prepare: () => PrintPlan | null, open = browserFrame) {
  return Effect.gen(function* () {
    const plan = yield* attempt(prepare)
    if (!plan) return '인쇄할 쪽이 없습니다.'
    yield* Effect.acquireUseRelease(
      attempt(open),
      frame => Effect.gen(function* () {
        yield* attempt(() => frame.render(plan))
        yield* Effect.sleep(300)
        yield* attempt(() => frame.print())
      }),
      (frame, exit) => Effect.sync(() => {
        if (exit._tag === 'Success') setTimeout(() => frame.dispose(), 60_000)
        else frame.dispose()
      }),
    )
    return plan.message
  })
}
