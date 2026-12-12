import { parse, type LayoutBridge, type EditResult } from './native'
import { edit, requireInput, withDocumentCopy, checkedResult } from './operations'
import { questionBlocks, renumberDocument, allQuestionBlocks } from './questions'
import { mmUnits } from './geometry'

// ── 판짜기: 단·용지 ──
function refuseWhenLocked(bridge: LayoutBridge) {
  if (bridge.tableLayoutLocked) throw new Error('구조 잠금 중입니다. 단·용지는 구조 잠금을 풀고 바꾸세요.')
}
// 모든 구역을 n단으로(2단이면 단 사이 8mm).
export function setColumns(bridge: LayoutBridge, count: number) {
  requireInput(bridge)
  refuseWhenLocked(bridge)
  if (![1, 2, 3].includes(count)) throw new Error('단은 1~3단으로 고르세요.')
  const doc = bridge.wasm.borrowDocumentHandle()
  edit(bridge, 'set-columns', () => {
    for (let sec = 0; sec < doc.getSectionCount(); sec++)
      doc.setColumnDef(sec, count, 0, true, count > 1 ? mmUnits(8) : 0)
    return true
  })
  return count
}
export const PAPERS = { A4: [210, 297], B4: [257, 364], A3: [297, 420] }
// 용지 크기만 바꾸고 여백·방향은 그대로.
export function setPaper(bridge: LayoutBridge, name: keyof typeof PAPERS) {
  requireInput(bridge)
  refuseWhenLocked(bridge)
  const size = PAPERS[name]
  if (!size) throw new Error('용지는 A4·B4·A3 중에서 고르세요.')
  const doc = bridge.wasm.borrowDocumentHandle()
  edit(bridge, 'set-paper', () => {
    for (let sec = 0; sec < doc.getSectionCount(); sec++) {
      const page = parse(doc.getPageDef(sec)),
        [w, h] = page.landscape ? [size[1], size[0]] : size
      doc.setPageDef(sec, JSON.stringify({ ...page, width: mmUnits(w), height: mmUnits(h) }))
    }
    return true
  })
  return name
}
// 쪽 번호: 모든 구역 꼬리말(양 쪽)을 가운데 쪽 번호로 다시 만든 뒤 모양을 붙인다. 다시 눌러도 같은 꼬리말.
// 꼬리말 필드 1=쪽 번호, 2=총 쪽수(엔진 마당 2번이 「가운데 쪽 번호」).
export const PAGE_NUMBER_STYLES = { dash: '- 1 -', total: '1 / 4', dashTotal: '- 1 / 4 -' }
export function insertPageNumbers(bridge: LayoutBridge, style: keyof typeof PAGE_NUMBER_STYLES = 'dash') {
  requireInput(bridge)
  if (!PAGE_NUMBER_STYLES[style]) throw new Error('쪽 번호 모양을 다시 고르세요.')
  const doc = bridge.wasm.borrowDocumentHandle()
  const ok = (value: EditResult) => checkedResult(value, '꼬리말을 만들지 못했습니다.')
  edit(bridge, 'page-numbers', () => {
    for (let sec = 0; sec < doc.getSectionCount(); sec++) {
      ok(doc.applyHfTemplate(sec, false, 0, 2))
      const text = String(parse(doc.getHeaderFooter(sec, false, 0)).text || ''),
        at = text.indexOf('\u0015')
      if (at < 0) throw new Error('쪽 번호 칸을 만들지 못했습니다.')
      const dash = style !== 'total'
      if (dash) ok(doc.insertTextInHeaderFooter(sec, false, 0, 0, at, '- '))
      let end = at + (dash ? 3 : 1)
      if (style !== 'dash') {
        ok(doc.insertTextInHeaderFooter(sec, false, 0, 0, end, ' / '))
        end += 3
        ok(doc.insertFieldInHf(sec, false, 0, 0, end, 2))
        end += 1
      }
      if (dash) ok(doc.insertTextInHeaderFooter(sec, false, 0, 0, end, ' -'))
    }
    return true
  })
  return PAGE_NUMBER_STYLES[style]
}
// 머리말: 모든 구역 머리말(양 쪽)을 가운데 맞춘 한 줄(시험 이름 등)로 다시 만든다. 빈 글이면 머리말 글을 지운다.
export function insertRunningHeader(bridge: LayoutBridge, text: string) {
  requireInput(bridge)
  const doc = bridge.wasm.borrowDocumentHandle(),
    line = String(text || '').trim()
  const ok = (value: EditResult) => checkedResult(value, '머리말을 만들지 못했습니다.')
  edit(bridge, 'running-header', () => {
    for (let sec = 0; sec < doc.getSectionCount(); sec++) {
      ok(doc.applyHfTemplate(sec, true, 0, 0))
      if (!line) continue
      ok(doc.insertTextInHeaderFooter(sec, true, 0, 0, 0, line))
      try {
        doc.applyParaFormatInHf(sec, true, 0, 0, JSON.stringify({ alignment: 'center' }))
      } catch {}
    }
    return true
  })
  return line
}
// 고른 문항만 새 파일로: 「3, 5, 7-9」처럼 고른 번호의 문항만 남긴 사본(번호 다시 매김). 지금 문서는 그대로. {bytes, count, numbers}
export function parseNumberList(text: string) {
  const out = new Set<number>()
  for (const part of String(text || '')
    .split(/[,\s]+/)
    .filter(Boolean)) {
    const m = /^(\d{1,3})(?:\s*[-~～]\s*(\d{1,3}))?$/.exec(part)
    if (!m) throw new Error(`「${part}」를 번호로 읽지 못했습니다. 예: 3, 5, 7-9`)
    const a = Number(m[1]),
      b = Number(m[2] || m[1])
    for (let n = Math.min(a, b); n <= Math.max(a, b); n++) out.add(n)
  }
  return [...out].sort((a, b) => a - b)
}
export function pickQuestionsCopy(bridge: LayoutBridge, text: string) {
  requireInput(bridge)
  const numbers = parseNumberList(text)
  if (!numbers.length) throw new Error('뽑을 문항 번호를 쓰세요. 예: 3, 5, 7-9')
  const doc = bridge.wasm.borrowDocumentHandle(),
    keep = new Set(numbers)
  const chosen = allQuestionBlocks(doc).filter((q) => !q.essay && keep.has(q.number))
  if (!chosen.length) throw new Error('그 번호의 선택형 문항을 찾지 못했습니다.')
  return withDocumentCopy(doc, (copy) => {
    // 뒤에서부터 남기지 않을 문항(묶음 머리·지문 포함 범위)을 지운다. 첫 문항 앞 머리(시험지 머리 등)는 남긴다.
    for (let sec = copy.getSectionCount() - 1; sec >= 0; sec--) {
      const blocks = questionBlocks(copy, sec)
      for (let i = blocks.length - 1; i >= 0; i--) {
        const q = blocks[i]
        if (!q.essay && keep.has(q.number)) continue
        if (q.end < copy.getParagraphCount(sec)) parse(copy.deleteRange(sec, q.start, 0, q.end, 0))
        else if (q.start > 0)
          parse(
            copy.deleteRange(
              sec,
              q.start - 1,
              copy.getParagraphLength(sec, q.start - 1),
              q.end - 1,
              copy.getParagraphLength(sec, q.end - 1),
            ),
          )
        else parse(copy.deleteRange(sec, 0, 0, q.end - 1, copy.getParagraphLength(sec, q.end - 1)))
      }
    }
    renumberDocument(copy)
    return { bytes: copy.exportHwpx(), count: chosen.length, numbers: chosen.map((q) => q.number) }
  })
}
