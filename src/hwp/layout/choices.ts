import { parse, type LayoutBridge, type InsertTable } from './native'
import { edit, requireDocument } from './operations'
import { columnWidth } from './geometry'
import { hasInlineObjects, paragraphText } from './questions'

type ChoiceBlock =
  | { kind: 'table'; sec: number; para: number; ci: number; texts: string[] }
  | { kind: 'paragraphs'; sec: number; first: number; last: number; texts: string[]; keep: number }

const CIRCLED = '①②③④⑤'

// 커서 근처의 선지(①~⑤)를 1열(줄마다)·3열(①②③ / ④⑤)·5열(한 줄)로 다시 놓는다. 팔레트의 선지 조판과 같은 방식(테두리 없는 표).
export function relayoutChoices(insertTable: InsertTable, bridge: LayoutBridge, columns: number | 'auto') {
  if (![1, 3, 5, 'auto'].includes(columns)) throw new Error('선지는 1열·3열·5열로 놓을 수 있습니다.')
  const { input, wasm, doc } = requireDocument(bridge)
  const pos = input.getCursorPosition()
  if ((pos.cellPath?.length ?? 0) > 1) throw new Error('표 안 표의 선지는 바꿀 수 없습니다.')
  let block: ChoiceBlock
  if (input.cursor.isInCell?.()) {
    // 테두리 없는 선지 표 안에 커서가 있는 경우
    const dims = parse(wasm.getTableDimensions(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex)),
      texts = []
    for (let cell = 0; cell < dims.cellCount; cell++) {
      const paras = wasm.getCellParagraphCount(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex, cell)
      let text = ''
      for (let p = 0; p < paras; p++)
        text +=
          (p ? ' ' : '') +
          String(
            wasm.getTextInCell(
              pos.sectionIndex,
              pos.parentParaIndex,
              pos.controlIndex,
              cell,
              p,
              0,
              wasm.getCellParagraphLength(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex, cell, p),
            ) ?? '',
          )
      if (text.trim()) texts.push(text.trim())
    }
    block = { kind: 'table', sec: pos.sectionIndex, para: pos.parentParaIndex, ci: pos.controlIndex, texts }
  } else {
    // 본문 문단: 커서 문단부터 위아래로 ①~⑤가 든 문단을 모은다.
    // 「[정답] ②」「해설: ③」 같은 교사용 줄은 선지가 아니다(선지 바로 아래에 붙는 일이 많다).
    const teacherLine = /^\s*(?:[\[【〈<(]\s*(?:정답|해설|풀이)|(?:정답|해설|풀이)\s*[:：])/
    const sec = pos.sectionIndex,
      has = (p: number) =>
        p >= 0 &&
        p < doc.getParagraphCount(sec) &&
        /[①②③④⑤]/.test(paragraphText(doc, sec, p)) &&
        !teacherLine.test(paragraphText(doc, sec, p))
    if (!has(pos.paragraphIndex)) throw new Error('선지(①~⑤)가 있는 줄이나 선지 표를 누르세요.')
    let first = pos.paragraphIndex,
      last = pos.paragraphIndex
    while (has(first - 1)) first--
    while (has(last + 1)) last++
    const texts = []
    for (let p = first; p <= last; p++) texts.push(paragraphText(doc, sec, p))
    // 첫 문단의 ① 앞 글(발문 등)은 남긴다.
    const keep = texts[0].search(/[①②③④⑤]/)
    texts[0] = texts[0].slice(keep)
    block = { kind: 'paragraphs', sec, first, last, texts, keep }
  }
  const joined = block.texts.join(' ')
  const options = joined
    .split(/(?=[①②③④⑤])/)
    .map((s) => s.trim())
    .filter((s) => /^[①②③④⑤]/.test(s))
    .map((s) =>
      s
        .replace(/^[①②③④⑤]\s*/, '')
        .replace(/\t+/g, ' ')
        .trim(),
    )
  if (options.length !== 5) throw new Error(`선지 다섯 개를 찾지 못했습니다(찾은 수 ${options.length}).`)
  if (/[^\S ]/.test(joined.replace(/\t/g, ' ')) && /￼/.test(joined))
    throw new Error('수식·그림이 든 선지는 아직 배열을 바꿀 수 없습니다.')
  if (
    block.kind === 'table'
      ? hasInlineObjects(doc, block.sec, [block.para], block.ci)
      : hasInlineObjects(
          doc,
          block.sec,
          Array.from({ length: block.last - block.first + 1 }, (_, i) => block.first + i),
        )
  )
    throw new Error('수식·그림이 든 선지는 아직 배열을 바꿀 수 없습니다(수식이 선지에서 떨어지지 않게 막음).')
  const labelled = options.map((s, i) => `${CIRCLED[i]} ${s}`)
  const width = columnWidth(doc, block.sec)
  const count = columns === 'auto' ? autoChoiceColumns(labelled, width) : columns
  edit(bridge, 'relayout-choices', () => {
    let at
    if (block.kind === 'table') {
      parse(doc.deleteTableControl(block.sec, block.para, block.ci))
      at = { sectionIndex: block.sec, paragraphIndex: block.para, charOffset: 0 }
    } else {
      for (let p = block.last; p > block.first; p--) {
        doc.deleteText(block.sec, p, 0, doc.getParagraphLength(block.sec, p))
        doc.mergeParagraph(block.sec, p) // p번 문단을 앞 문단에 붙인다
      }
      const length = doc.getParagraphLength(block.sec, block.first)
      if (length > block.keep) doc.deleteText(block.sec, block.first, block.keep, length - block.keep)
      let para = block.first
      if (block.keep > 0) {
        // 앞 글 끝의 빈칸·탭을 정리하고 선지는 다음 문단에서 시작한다.
        const head = paragraphText(doc, block.sec, block.first),
          trimmed = head.replace(/[ \t]+$/, '')
        if (trimmed.length < head.length)
          doc.deleteText(block.sec, block.first, trimmed.length, head.length - trimmed.length)
        doc.splitParagraph(block.sec, block.first, trimmed.length)
        para = block.first + 1
      }
      at = { sectionIndex: block.sec, paragraphIndex: para, charOffset: 0 }
    }
    if (count === 1) {
      let p = at.paragraphIndex
      labelled.forEach((text, i) => {
        if (i) {
          doc.splitParagraph(block.sec, p, doc.getParagraphLength(block.sec, p))
          p++
        }
        doc.insertText(block.sec, p, 0, text)
      })
    } else {
      const rows = count === 3 ? 2 : 1,
        grid = Array.from({ length: rows }, (_, r) => labelled.slice(r * count, (r + 1) * count))
      insertTable(doc, at, rows, count, grid, new Map(), { width, border: 'None' })
    }
    return true
  })
  return count
}
// 선지 길이로 열 수 고르기: 가장 긴 선지가 한 칸(단 폭 ÷ 열 수)에 한 줄로 들어가는 가장 많은 열(5 → 3 → 1).
// 글자 폭은 10pt 기준 한글·전각 3.6mm, 영문·숫자·기호 2mm, 칸 여백 4mm로 어림한다.
export function autoChoiceColumns(labelled: readonly string[], widthHwp: number) {
  const widthMm = (widthHwp / 7200) * 25.4
  const need = (text: string) =>
    [...text].reduce((mm, c) => mm + (/[\u0000-\u00ff]/.test(c) ? 2 : 3.6), 0) + 4
  const longest = Math.max(...labelled.map(need))
  for (const cols of [5, 3]) if (longest <= widthMm / cols) return cols
  return 1
}

// 조합 선지: 〈보기〉 ㄱㄴㄷ·학생 A B C를 「있는 대로 고른」 문항에서 흔히 쓰는 다섯 조합. 커서 문단 뒤에 넣고 5열로 놓는다.
export const CHOICE_COMBOS = [
  ['ㄱ', 'ㄷ', 'ㄱ, ㄴ', 'ㄴ, ㄷ', 'ㄱ, ㄴ, ㄷ'],
  ['ㄱ', 'ㄴ', 'ㄱ, ㄷ', 'ㄴ, ㄷ', 'ㄱ, ㄴ, ㄷ'],
  ['ㄴ', 'ㄷ', 'ㄱ, ㄴ', 'ㄱ, ㄷ', 'ㄱ, ㄴ, ㄷ'],
  ['ㄱ', 'ㄴ', 'ㄷ', 'ㄱ, ㄷ', 'ㄴ, ㄷ'],
  ['A', 'C', 'A, B', 'B, C', 'A, B, C'],
  ['A', 'B', 'A, C', 'B, C', 'A, B, C'],
]
export function insertChoiceCombo(insertTable: InsertTable, bridge: LayoutBridge, index: number) {
  const combo = CHOICE_COMBOS[index]
  if (!combo) throw new Error('조합을 다시 고르세요.')
  const { input, doc } = requireDocument(bridge),
    pos = input.getCursorPosition()
  if (pos.cellPath?.length || input.cursor.isInCell?.())
    throw new Error('표 밖 본문(발문 줄)에 커서를 두고 누르세요.')
  const sec = pos.sectionIndex,
    para = pos.paragraphIndex,
    line = combo.map((c, i) => `${CIRCLED[i]} ${c}`).join(' ')
  edit(bridge, 'choice-combo', () => {
    parse(doc.splitParagraph(sec, para, doc.getParagraphLength(sec, para)))
    doc.insertText(sec, para + 1, 0, line)
    return true
  })
  input.cursor.moveTo({ sectionIndex: sec, paragraphIndex: para + 1, charOffset: 0 })
  relayoutChoices(insertTable, bridge, 5)
  return line
}
