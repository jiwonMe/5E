import {
  parse,
  type LayoutDocument,
  type LayoutBridge,
  type InsertTable,
  type Grid,
  type TableOptions,
} from './native'
import { edit, requireInput, splitAtEnd } from './operations'
import { columnWidth, mmUnits } from './geometry'

// 쪽 배치가 「표」라고 알려 준 개체가 엔진에서는 표가 아닐 때가 있다(10-27 D2: 기출 변형 문항의 그림·수식) —
// 엔진이 「지정된 컨트롤이 표가 아닙니다」를 던져 점검 전체가 멈췄다. 표로 읽지 못하면 칸 0개로 보고 건너뛴다.
const tableCellCount = (doc: LayoutDocument, sec: number, para: number, ci: number) => {
  try {
    return parse(doc.getTableDimensions(sec, para, ci)).cellCount || 0
  } catch {
    return 0
  }
}

// 자주 쓰는 발문(평가원 과학탐구에서 많이 쓰는 꼴).
export const STEMS = [
  '이에 대한 설명으로 옳은 것만을 〈보기〉에서 있는 대로 고른 것은?',
  '이에 대한 설명으로 옳은 것은?',
  '이에 대한 설명으로 옳지 않은 것은?',
  '이에 대한 옳은 설명만을 〈보기〉에서 있는 대로 고른 것은?',
  '제시한 내용이 옳은 학생만을 있는 대로 고른 것은?',
  '다음은 이에 대한 학생 A, B, C의 대화이다.',
  '(가)와 (나)에 들어갈 내용으로 가장 적절한 것은?',
  '다음은 ○○에 대한 실험이다.',
  '이 실험에 대한 설명으로 옳은 것만을 〈보기〉에서 있는 대로 고른 것은?',
  '[3점]',
  '(단, 다른 조건은 동일하다.)',
]

// 표 머리 줄 음영: 커서가 있는 표의 첫 줄 칸에 음영과 굵게.
export function shadeHeaderRow(bridge: LayoutBridge, color = '#eef2f7') {
  const input = requireInput(bridge)
  if (!input.cursor.isInCell?.()) throw new Error('음영을 넣을 표의 칸을 먼저 누르세요.')
  const pos = input.getCursorPosition()
  if ((pos.cellPath?.length || 1) > 1) throw new Error('표 안의 표는 아직 머리 줄을 칠할 수 없습니다.')
  const doc = bridge.wasm.borrowDocumentHandle(),
    sec = pos.sectionIndex,
    para = pos.parentParaIndex,
    ci = pos.controlIndex
  const count = tableCellCount(doc, sec, para, ci),
    heads: number[] = []
  for (let cell = 0; cell < count; cell++) {
    const info = parse(doc.getCellInfo(sec, para, ci, cell))
    if (info.row === 0) heads.push(cell)
  }
  edit(bridge, 'shade-header', () => {
    for (const cell of heads) {
      doc.setCellProperties(sec, para, ci, cell, JSON.stringify({ fillType: 'solid', fillColor: color }))
      for (let cp = 0; cp < doc.getCellParagraphCount(sec, para, ci, cell); cp++) {
        const len = doc.getCellParagraphLength(sec, para, ci, cell, cp)
        if (len) doc.applyCharFormatInCell(sec, para, ci, cell, cp, 0, len, JSON.stringify({ bold: true }))
      }
    }
    return true
  })
  return heads.length
}

// 시험지 머리: 문서 맨 앞에 제목 줄과 「학년·반·번호·이름」 칸 표를 넣는다.
export function insertExamHeader(
  insertTable: InsertTable,
  bridge: LayoutBridge,
  { title = '', subject = '', grade = '' } = {},
) {
  requireInput(bridge)
  const doc = bridge.wasm.borrowDocumentHandle(),
    sec = 0,
    width = columnWidth(doc, sec)
  const heading =
    [title.trim(), subject.trim() && `${subject.trim()}`].filter(Boolean).join(' — ') || '시험지'
  edit(bridge, 'exam-header', () => {
    parse(doc.splitParagraph(sec, 0, 0))
    parse(doc.splitParagraph(sec, 0, 0))
    doc.insertText(sec, 0, 0, heading)
    doc.applyCharFormat(sec, 0, 0, [...heading].length, JSON.stringify({ bold: true, fontSize: 1500 }))
    doc.applyParaFormat(sec, 0, JSON.stringify({ alignment: 'center' }))
    const at = { sectionIndex: sec, paragraphIndex: 1, charOffset: 0 }
    insertTable(doc, at, 1, 4, [[`${grade.trim() || '  '}학년`, '   반', '   번', '이름:']], new Map(), {
      width,
      border: 'Solid',
    })
    return true
  })
  return heading
}

// ── 수업 자료 틀: 상자·답란·평가 기준표 ──
const NO_LINE = { type: 0, width: 0, color: '#000000' }

// 커서 문단 뒤에 새 문단을 만들고 그 자리에 표를 넣는다(지금 글을 가르지 않게). 만든 표의 {para, ci}를 돌려준다.
function tableAfterCursor(
  insertTable: InsertTable,
  bridge: LayoutBridge,
  doc: LayoutDocument,
  rows: number,
  cols: number,
  grid: Grid,
  options: TableOptions,
) {
  const pos = bridge.input.getCursorPosition()
  if (pos.cellPath?.length || bridge.input.cursor.isInCell?.())
    throw new Error('표 밖 본문에 커서를 두고 누르세요.')
  const sec = pos.sectionIndex,
    para = pos.paragraphIndex
  parse(splitAtEnd(doc, sec, para))
  const tablesIn = (p: number) => {
    const out = []
    for (let pg = 0; pg < doc.pageCount(); pg++)
      for (const c of parse(doc.getPageControlLayout(pg)).controls || [])
        if (c.type === 'table' && c.secIdx === sec && c.paraIdx === p && !(c.cellPath || []).length)
          out.push(c.controlIdx ?? c.ci)
    return out
  }
  insertTable(
    doc,
    { sectionIndex: sec, paragraphIndex: para + 1, charOffset: 0 },
    rows,
    cols,
    grid,
    new Map(),
    options,
  )
  for (let p = para + 1; p < doc.getParagraphCount(sec); p++) {
    const found = tablesIn(p)
    if (found.length) return { sec, para: p, ci: found[0] }
  }
  throw new Error('표를 넣었지만 위치를 찾지 못했습니다.')
}
const setCell = (
  doc: LayoutDocument,
  t: { sec: number; para: number; ci: number },
  cell: number,
  props: Record<string, unknown>,
) => doc.setCellProperties(t.sec, t.para, t.ci, cell, JSON.stringify(props))

// [제목, 머리 음영, 미리 채울 줄(없으면 빈 칸)]
export const BOX_PRESETS: [string, string, string[]?][] = [
  ['개념 정리', '#eef2f7'],
  ['탐구 활동', '#eef6ee'],
  ['생각해 보기', '#fbf3e4'],
  ['주의', '#fbeaea'],
  [
    '유의 사항',
    '#eef2f7',
    [
      '1. 답안지에 학년·반·번호·이름을 정확히 쓰시오.',
      '2. 선택형은 컴퓨터용 사인펜으로 답안지에 표기하시오.',
      '3. 서술형은 검은색 볼펜으로 답란 안에 쓰시오.',
      '4. 문항에 따라 배점이 다르니 각 물음의 끝에 표시된 배점을 참고하시오.',
    ],
  ],
]
// 제목 줄(음영·굵게)과 내용 칸 하나로 된 상자.
export function insertBox(insertTable: InsertTable, bridge: LayoutBridge, title = '개념 정리') {
  requireInput(bridge)
  const doc = bridge.wasm.borrowDocumentHandle(),
    [, shade, lines] = BOX_PRESETS.find(([t]) => t === title) || BOX_PRESETS[0]
  edit(bridge, 'insert-box', () => {
    const t = tableAfterCursor(
      insertTable,
      bridge,
      doc,
      2,
      1,
      [[title], [lines ? { kind: 'multiline', lines } : '']],
      {
        width: columnWidth(doc),
        border: 'Solid',
        heights: [mmUnits(7), mmUnits(lines ? 6 * lines.length : 30)],
      },
    )
    setCell(doc, t, 0, { fillType: 'solid', fillColor: shade })
    doc.applyCharFormatInCell(t.sec, t.para, t.ci, 0, 0, 0, [...title].length, JSON.stringify({ bold: true }))
    return true
  })
  return title
}
// 서술형 답란: 아래 줄만 있는 칸 n줄(줄 간격 10mm).
export function insertAnswerLines(insertTable: InsertTable, bridge: LayoutBridge, lines = 5) {
  requireInput(bridge)
  if (!(lines >= 1 && lines <= 20)) throw new Error('답란은 1~20줄로 고르세요.')
  const doc = bridge.wasm.borrowDocumentHandle()
  edit(bridge, 'answer-lines', () => {
    const t = tableAfterCursor(
      insertTable,
      bridge,
      doc,
      lines,
      1,
      Array.from({ length: lines }, () => ['']),
      { width: columnWidth(doc), border: 'None', heights: Array(lines).fill(mmUnits(10)) },
    )
    for (let cell = 0; cell < lines; cell++)
      setCell(doc, t, cell, {
        borderBottom: { type: 1, width: 1, color: '#8a8f98' },
        borderTop: NO_LINE,
        borderLeft: NO_LINE,
        borderRight: NO_LINE,
      })
    return true
  })
  return lines
}
// 평가 기준표: 평가 요소 | 상 | 중 | 하, 머리 줄 음영.
export function insertRubric(insertTable: InsertTable, bridge: LayoutBridge, items = 3) {
  requireInput(bridge)
  const doc = bridge.wasm.borrowDocumentHandle(),
    rows = items + 1
  edit(bridge, 'rubric', () => {
    const t = tableAfterCursor(
      insertTable,
      bridge,
      doc,
      rows,
      4,
      [['평가 요소', '상', '중', '하'], ...Array.from({ length: items }, () => ['', '', '', ''])],
      { width: columnWidth(doc), border: 'Solid', heights: [mmUnits(7), ...Array(items).fill(mmUnits(14))] },
    )
    for (let cell = 0; cell < 4; cell++) {
      setCell(doc, t, cell, { fillType: 'solid', fillColor: '#eef2f7' })
      const label = ['평가 요소', '상', '중', '하'][cell]
      doc.applyCharFormatInCell(
        t.sec,
        t.para,
        t.ci,
        cell,
        0,
        0,
        [...label].length,
        JSON.stringify({ bold: true }),
      )
      doc.applyParaFormatInCell(t.sec, t.para, t.ci, cell, 0, JSON.stringify({ alignment: 'center' }))
    }
    return true
  })
  return items
}

// 학습지 표 틀: 머리 줄(음영·굵게·가운데) + 빈 줄. [이름, 머리 칸들, 빈 줄 수, 줄 높이 mm]
export const TABLE_PRESETS: [string, string[], number, number][] = [
  ['KWL 표', ['알고 있는 것(K)', '알고 싶은 것(W)', '새로 배운 것(L)'], 1, 40],
  ['비교표', ['비교 항목', '(가)', '(나)'], 4, 10],
  ['실험 결과 표', ['구분', '1회', '2회', '3회', '평균'], 3, 9],
  ['용어 정리표', ['용어', '뜻', '예'], 5, 10],
]
export function insertTablePreset(insertTable: InsertTable, bridge: LayoutBridge, name: string) {
  requireInput(bridge)
  const preset = TABLE_PRESETS.find(([n]) => n === name)
  if (!preset) throw new Error('표 틀을 다시 고르세요.')
  const [, head, empty, rowMm] = preset,
    cols = head.length,
    doc = bridge.wasm.borrowDocumentHandle()
  edit(bridge, 'table-preset', () => {
    const t = tableAfterCursor(
      insertTable,
      bridge,
      doc,
      empty + 1,
      cols,
      [head, ...Array.from({ length: empty }, () => Array(cols).fill(''))],
      {
        width: columnWidth(doc),
        border: 'Solid',
        heights: [mmUnits(8), ...Array(empty).fill(mmUnits(rowMm))],
      },
    )
    head.forEach((label, cell) => {
      setCell(doc, t, cell, { fillType: 'solid', fillColor: '#eef2f7' })
      doc.applyCharFormatInCell(
        t.sec,
        t.para,
        t.ci,
        cell,
        0,
        0,
        [...label].length,
        JSON.stringify({ bold: true }),
      )
      doc.applyParaFormatInCell(t.sec, t.para, t.ci, cell, 0, JSON.stringify({ alignment: 'center' }))
    })
    return true
  })
  return name
}
