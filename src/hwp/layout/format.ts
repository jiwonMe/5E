import {
  parse,
  type LayoutDocument,
  type LayoutBridge,
  type LayoutWasm,
  type TextRun,
  type Paragraph,
  type Font,
} from './native'
import { edit, requireDocument, requireInput } from './operations'
import { allQuestionBlocks, questionBlocks } from './questions'

// 11-06 사용자: 초록 선(내어쓰기 기준점)을 눌러 안 쓸 내어쓰기를 해제한다. 글자·문단 칸의 「첫 줄: 없음」과 같은 동작(indent 0).
// para: 초록 선이 가리키는 문단(본문 또는 표 칸). scope 'para' = 그 문단만, 'question' = 그 문단이 든 문항의 모든 문단(표 칸 안 포함).
const paraTarget = (p: Paragraph) => ({
  sec: p.secIdx ?? 0,
  top: p.parentParaIdx ?? p.paraIdx,
  cell: !!p.cellPath?.length,
})
function paraIndentOf(wasm: LayoutWasm, p: Paragraph) {
  try {
    const v = p.cellPath?.length
      ? wasm.getCellParaPropertiesAt(
          p.secIdx,
          p.parentParaIdx ?? p.paraIdx,
          p.controlIdx!,
          p.cellIdx!,
          p.cellParaIdx!,
        )
      : wasm.getParaPropertiesAt(p.secIdx, p.paraIdx)
    return Number(parse(v)?.indent)
  } catch {
    return NaN
  }
}
function clearIndent(doc: LayoutDocument, p: Paragraph) {
  const json = JSON.stringify({ indent: 0 })
  if (p.cellPath?.length)
    doc.applyParaFormatInCell(
      p.secIdx,
      p.parentParaIdx ?? p.paraIdx,
      p.controlIdx!,
      p.cellIdx!,
      p.cellParaIdx!,
      json,
    )
  else doc.applyParaFormat(p.secIdx, p.paraIdx, json)
}
export function releaseIndent(bridge: LayoutBridge, para: Paragraph, scope: 'para' | 'question' = 'para') {
  const { doc, wasm } = requireDocument(bridge)
  const targets: Paragraph[] = []
  if (scope === 'question') {
    const { sec, top } = paraTarget(para),
      block = allQuestionBlocks(doc).find((b) => b.sec === sec && top >= b.start && top < b.end)
    if (!block)
      throw new Error('이 문단이 든 문항을 찾지 못했습니다. 「들여쓰기 해제」로 이 문단만 풀어 주세요.')
    const seen = new Set<string>()
    for (let page = 0; page < doc.pageCount(); page++) {
      let runs: TextRun[] = []
      try {
        runs = parse(doc.getPageTextLayout(page)).runs || []
      } catch {}
      for (const r of runs) {
        const t = paraTarget(r)
        if (t.sec !== sec || t.top < block.start || t.top >= block.end) continue
        const key = `${r.secIdx}:${r.paraIdx}:${r.parentParaIdx}:${r.controlIdx}:${r.cellIdx}:${r.cellParaIdx}:${JSON.stringify(r.cellPath || [])}`
        if (seen.has(key)) continue
        seen.add(key)
        if (paraIndentOf(wasm, r) < -0.5) targets.push(r)
      }
    }
  } else if (paraIndentOf(wasm, para) < -0.5) targets.push(para)
  if (!targets.length) return 0
  edit(bridge, scope === 'question' ? 'release-indent-question' : 'release-indent', () => {
    for (const p of targets) clearIndent(doc, p)
    return true
  })
  return targets.length
}

// 문항 간격 일괄: 「1.」로 시작하는 문단(첫 문항 빼고)의 위 간격을 pt로 맞춘다.
export function setQuestionSpacing(bridge: LayoutBridge, pt: number) {
  requireInput(bridge)
  if (!(pt >= 0 && pt <= 72)) throw new Error('문항 간격은 0~72pt로 고르세요.')
  const doc = bridge.wasm.borrowDocumentHandle(),
    targets: { sec: number; p: number }[] = []
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (let p = 0; p < doc.getParagraphCount(sec); p++) {
      const len = doc.getParagraphLength(sec, p)
      if (len && /^\s*\d{1,3}\./.test(String(doc.getTextRange(sec, p, 0, len)))) targets.push({ sec, p })
    }
  if (targets.length < 2) throw new Error('번호가 붙은 문항이 둘 이상 있어야 간격을 맞출 수 있습니다.')
  edit(bridge, 'question-spacing', () => {
    for (const t of targets.slice(1))
      doc.applyParaFormat(t.sec, t.p, JSON.stringify({ spacingBefore: Math.round(pt * 200) }))
    return true
  })
  return targets.length - 1
}

// 글꼴 맞추기: 문항 첫 줄 글꼴·크기가 대부분과 다른 문항(다른 곳에서 복사해 온 문항)을 대부분 쪽으로 맞춘다.
// 그 문항의 본문 문단 글꼴을 바꾸고, 크기는 첫 줄과 같은 크기였던 글자만 바꾼다(작게 둔 〈보기〉·선지 크기는 그대로). 고친 문항 수.
export function unifyQuestionFonts(bridge: LayoutBridge) {
  const input = requireInput(bridge),
    doc = bridge.wasm.borrowDocumentHandle(),
    wasm = bridge.wasm,
    blocks = []
  const keyOf = (c: Font) => `${c.fontFamily}|${c.fontSize}`
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (const q of questionBlocks(doc, sec)) {
      const len = doc.getParagraphLength(sec, q.head)
      if (!len) continue
      blocks.push({ ...q, sec, first: parse(doc.getCharPropertiesAt(sec, q.head, Math.min(len - 1, 3))) })
    }
  if (blocks.length < 2) throw new Error('문항이 둘 이상 있어야 글꼴을 맞출 수 있습니다.')
  const count = new Map<string, number>()
  for (const b of blocks) count.set(keyOf(b.first), (count.get(keyOf(b.first)) || 0) + 1)
  const [majorKey] = [...count].sort((a, b) => b[1] - a[1])[0],
    [family, size] = [majorKey.split('|')[0], Number(majorKey.split('|')[1])]
  const odd = blocks.filter((b) => keyOf(b.first) !== majorKey)
  if (!odd.length) return 0
  edit(bridge, 'unify-question-fonts', () => {
    for (const b of odd)
      for (let p = b.start; p < b.end; p++) {
        const len = doc.getParagraphLength(b.sec, p)
        if (!len) continue
        if (b.first.fontSize !== size) {
          let from = -1
          for (let o = 0; o <= len; o++) {
            const same = o < len && parse(wasm.getCharPropertiesAt(b.sec, p, o)).fontSize === b.first.fontSize
            if (same && from < 0) from = o
            if (!same && from >= 0) {
              doc.applyCharFormat(b.sec, p, from, o, JSON.stringify({ fontSize: size }))
              from = -1
            }
          }
        }
        doc.applyCharFormat(b.sec, p, 0, len, JSON.stringify({ fontFamily: family }))
      }
    return true
  })
  input.updateCaret?.()
  return odd.length
}
