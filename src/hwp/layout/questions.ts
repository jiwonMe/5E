import {
  parse,
  type LayoutDocument,
  type LayoutBridge,
  type LineLocation,
  type Line,
  type Cell,
  type Font,
  type QuestionStart,
  type DocumentQuestion,
  type Question,
} from './native'
import { edit, requireDocument, checkedResult } from './operations'

type Tables = Map<string, number[]>

export const paragraphText = (doc: LayoutDocument, sec: number, para: number) => {
  const len = doc.getParagraphLength(sec, para)
  return len ? String(doc.getTextRange(sec, para, 0, len) ?? '') : ''
}

// 본문 표(한 겹) 자리: Map(「구역:문단」 → [표 번호…]). 문항이 표 하나로 된 학교 시험 틀(첫 칸 「1.」)을 찾을 때 쓴다.
export function topTables(doc: LayoutDocument) {
  const map: Tables = new Map()
  for (let pg = 0; pg < doc.pageCount(); pg++)
    for (const c of parse(doc.getPageControlLayout(pg)).controls || []) {
      if (c.type !== 'table' || c.cellPath?.length) continue
      const key = `${c.secIdx ?? 0}:${c.paraIdx}`,
        ci = c.controlIdx ?? c.ci,
        list = map.get(key) || []
      if (!list.includes(ci)) {
        list.push(ci)
        list.sort((a, b) => a - b)
      }
      map.set(key, list)
    }
  return map
}
const cellText = (doc: LayoutDocument, sec: number, para: number, ci: number, cell: number, cp: number) => {
  const len = doc.getCellParagraphLength(sec, para, ci, cell, cp)
  return len ? String(doc.getTextInCell(sec, para, ci, cell, cp, 0, len) ?? '') : ''
}
// 표 문항 머리: 문단에 글이 없고 첫 표의 첫 칸이 「1.」이나 「[서술형 1]」뿐이면 그 표가 문항 하나다(팔레트 학교 시험 틀).
function tableHead(doc: LayoutDocument, sec: number, para: number, tables: Tables) {
  const ci = tables?.get(`${sec}:${para}`)?.[0]
  if (ci === undefined || paragraphText(doc, sec, para).trim()) return null
  let t
  try {
    t = cellText(doc, sec, para, ci, 0, 0)
  } catch {
    return null
  }
  const e = /^(\s*\[?\s*서술형\s*)(\d{1,2})\s*[\].)]?\s*$/.exec(t)
  if (e)
    return {
      essay: true,
      number: Number(e[2]),
      offset: e[1].length,
      digits: e[2],
      cell: { ci, cell: 0, cp: 0 },
    }
  const m = /^(\s*)(\d{1,3})\.\s*$/.exec(t)
  return m
    ? { essay: false, number: Number(m[2]), offset: m[1].length, digits: m[2], cell: { ci, cell: 0, cp: 0 } }
    : null
}
// 문항 안의 줄: 본문 문단과 그 문단에 든 표(한 겹) 칸의 문단. [{text, where:{kind:'body',sec,p}|{kind:'cell',sec,p,ci,cell,cp}}]
export function blockLines(
  doc: LayoutDocument,
  sec: number,
  q: Pick<Question, 'head' | 'end'>,
  tables = topTables(doc),
) {
  const out: Line[] = []
  for (let p = q.head; p < q.end; p++) {
    out.push({ text: paragraphText(doc, sec, p), where: { kind: 'body', sec, p } })
    for (const ci of tables.get(`${sec}:${p}`) || []) {
      let cells = 0
      try {
        cells = parse(doc.getTableDimensions(sec, p, ci)).cellCount
      } catch {}
      for (let cell = 0; cell < cells; cell++)
        for (let cp = 0; cp < doc.getCellParagraphCount(sec, p, ci, cell); cp++)
          out.push({
            text: cellText(doc, sec, p, ci, cell, cp),
            where: { kind: 'cell', sec, p, ci, cell, cp },
          })
    }
  }
  return out
}
// 수식·그림 개체가 든 자리인지: 본문 문단들(paras) 또는 그 문단의 표(ci) 안. 개체는 글 위치에 잡히지 않아 글만 옮기면 떨어져 남는다.
export function hasInlineObjects(
  doc: LayoutDocument,
  sec: number,
  paras: number[],
  ci: number | null = null,
) {
  for (let pg = 0; pg < doc.pageCount(); pg++)
    for (const c of parse(doc.getPageControlLayout(pg)).controls || []) {
      if (
        (c.secIdx ?? 0) !== sec ||
        !['equation', 'image', 'shape'].includes(c.type) ||
        !paras.includes(c.paraIdx)
      )
        continue
      const inCell = Number.isInteger(c.cellIdx) || c.cellPath?.length
      const topCell = c.cellPath?.[0]
      if (ci === null ? !inCell : inCell && (topCell?.controlIndex ?? ci) === ci) return true
    }
  return false
}
export function formatLine(
  doc: LayoutDocument,
  where: LineLocation,
  start: number,
  end: number,
  props: Partial<Font>,
) {
  if (where.kind === 'body') doc.applyCharFormat(where.sec, where.p, start, end, JSON.stringify(props))
  else
    doc.applyCharFormatInCell(
      where.sec,
      where.p,
      where.ci,
      where.cell,
      where.cp,
      start,
      end,
      JSON.stringify(props),
    )
}
export function lineCharProps(doc: LayoutDocument, where: LineLocation, offset: number) {
  return parse(
    where.kind === 'body'
      ? doc.getCharPropertiesAt(where.sec, where.p, offset)
      : doc.getCellCharPropertiesAt(where.sec, where.p, where.ci, where.cell, where.cp, offset),
  )
}

// 본문 문단 머리의 「3.」 같은 문항 번호를 1부터 차례로 다시 매긴다(표·머리말 안은 건드리지 않음).
// 번호 다시 매기기 계획: 문단 머리 「n.」 번호와, 묶음 문항 머리 「[a~b]」의 범위(뒤따르는 첫 문항 번호부터 같은 개수).
export const GROUP_HEAD = /^(\s*)\[(\d{1,3})\s*([~～∼\-–])\s*(\d{1,3})\]/
// 서술형 문항 머리: 「[서술형 1]」「서술형 2.」「서술형 3)」 — 선택형과 따로 번호를 매긴다.
export const ESSAY_HEAD = /^(\s*\[?\s*서술형\s*)(\d{1,2})(?=\s*[\].)]|\s)/
function numberingPlan(doc: LayoutDocument) {
  type NumberEdit = {
    sec: number
    para: number
    offset: number
    digits: string
    next: string
    essay?: boolean
    cell?: Cell
  }
  type GroupHead = {
    sec: number
    para: number
    offset: number
    length: number
    sep: string
    count: number
    old: string
  }
  const found: NumberEdit[] = [],
    groups: (GroupHead & { want: string })[] = [],
    tables = topTables(doc)
  let pending: GroupHead | null = null,
    n = 0,
    essay = 0
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (let para = 0; para < doc.getParagraphCount(sec); para++) {
      const text = paragraphText(doc, sec, para),
        g = GROUP_HEAD.exec(text)
      if (g) {
        pending = {
          sec,
          para,
          offset: g[1].length,
          length: g[0].length - g[1].length,
          sep: g[3],
          count: Math.max(1, Number(g[4]) - Number(g[2]) + 1),
          old: g[0].slice(g[1].length),
        }
        continue
      }
      const e = ESSAY_HEAD.exec(text)
      if (e) {
        const next = String(++essay)
        found.push({ sec, para, offset: e[1].length, digits: e[2], next, essay: true })
        continue
      }
      const m = /^(\s*)(\d{1,3})\.(?=\s|\S)/.exec(text)
      if (!m) {
        const th = tableHead(doc, sec, para, tables)
        if (!th) continue
        found.push({
          sec,
          para,
          offset: th.offset,
          digits: th.digits,
          next: String(th.essay ? ++essay : ++n),
          essay: th.essay,
          cell: th.cell,
        })
        if (th.essay) continue
      } else found.push({ sec, para, offset: m[1].length, digits: m[2], next: String(++n) })
      if (pending) {
        const want = `[${n}${pending.sep}${n + pending.count - 1}]`
        if (want !== pending.old) groups.push({ ...pending, want })
        pending = null
      }
    }
  return { found, changes: found.filter((f) => f.next !== f.digits), groups }
}
function applyNumbering(doc: LayoutDocument, plan: ReturnType<typeof numberingPlan>) {
  for (const f of plan.changes) {
    if (f.cell) {
      doc.deleteTextInCell(f.sec, f.para, f.cell.ci, f.cell.cell, f.cell.cp, f.offset, f.digits.length)
      doc.insertTextInCell(f.sec, f.para, f.cell.ci, f.cell.cell, f.cell.cp, f.offset, f.next)
    } else {
      doc.deleteText(f.sec, f.para, f.offset, f.digits.length)
      doc.insertText(f.sec, f.para, f.offset, f.next)
    }
  }
  for (const g of plan.groups) {
    doc.deleteText(g.sec, g.para, g.offset, g.length)
    doc.insertText(g.sec, g.para, g.offset, g.want)
  }
}
export function renumberQuestions(bridge: LayoutBridge) {
  const { doc } = requireDocument(bridge)
  const plan = numberingPlan(doc)
  if (!plan.found.length) throw new Error('문단 머리에 「1.」처럼 번호가 붙은 문항을 찾지 못했습니다.')
  const changes = plan.changes
  if (!changes.length && !plan.groups.length) return 0
  edit(bridge, 'renumber-questions', () => {
    applyNumbering(doc, plan)
    return true
  })
  return changes.length + plan.groups.length
}

// ── 문항 묶음: 「1.」로 시작하는 본문 문단부터 다음 번호 문단 앞까지 ──
// 묶음 문항: 「[1~2] 다음 글을 읽고 …」 머리와 지문은 앞 문항이 아니라 묶음 첫 문항 쪽에 붙인다(start=머리, head=번호 문단).
// 묶음에 든 문항은 group={head, from, to}를 가진다 — 순서 바꾸기는 묶음을 깨므로 막는다.
export function questionBlocks(doc: LayoutDocument, sec = 0, tables = topTables(doc)) {
  const count = doc.getParagraphCount(sec),
    starts: QuestionStart[] = []
  let pending: QuestionStart['group'] | null = null,
    group: QuestionStart['group'] | null = null
  for (let p = 0; p < count; p++) {
    const text = paragraphText(doc, sec, p),
      g = GROUP_HEAD.exec(text)
    if (g) {
      pending = { head: p, from: Number(g[2]), to: Number(g[4]) }
      continue
    }
    let head: { essay: boolean; number: number; cell?: Cell } | null = null
    const e = ESSAY_HEAD.exec(text),
      m = e ? null : /^\s*(\d{1,3})\./.exec(text)
    if (e) head = { essay: true, number: Number(e[2]) }
    else if (m) head = { essay: false, number: Number(m[1]) }
    else {
      const th = tableHead(doc, sec, p, tables)
      if (th) head = { essay: th.essay, number: th.number, cell: th.cell }
    }
    if (!head) continue
    const extra = head.cell ? { cell: head.cell } : {}
    if (head.essay) {
      group = null
      pending = null
      starts.push({ start: p, head: p, number: head.number, essay: true, ...extra })
      continue
    }
    const number = head.number
    if (pending) {
      group = { ...pending, to: number + (pending.to - pending.from) }
      starts.push({ start: pending.head, head: p, number, group, ...extra })
      pending = null
      continue
    }
    if (group && number > group.to) group = null
    starts.push({ start: p, head: p, number, ...(group ? { group } : {}), ...extra })
  }
  const preview = (s: QuestionStart) => {
    if (s.cell) {
      try {
        for (let cell = 1; cell < 4; cell++) {
          const t = cellText(doc, sec, s.head, s.cell.ci, cell, 0).trim()
          if (t) return t
        }
      } catch {}
      return ''
    }
    return paragraphText(doc, sec, s.head).replace(
      s.essay ? /^\s*\[?\s*서술형\s*\d{1,2}\s*[\].)]?\s*/ : /^\s*\d{1,3}\.\s*/,
      '',
    )
  }
  return starts.map((s, i) => ({
    ...s,
    label: s.essay ? `서술형 ${s.number}` : `${s.number}번`,
    end: i + 1 < starts.length ? starts[i + 1].start : count,
    preview: preview(s).slice(0, 40),
  }))
}

// 모든 구역의 문항(학교 시험지는 보통 1쪽 머리 구역 + 2단 본문 구역). index는 문서 전체 순서.
export function allQuestionBlocks(doc: LayoutDocument) {
  const out = [],
    tables = topTables(doc)
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (const b of questionBlocks(doc, sec, tables)) out.push({ ...b, sec })
  return out
}
// 문서 전체 index → 그 구역 안 순서
const localIndex = (all: DocumentQuestion[], index: number) =>
  all.slice(0, index).filter((b) => b.sec === all[index].sec).length

// 문항 순서 바꾸기: index번째 문항을 위(-1)·아래(+1) 문항과 바꾼 뒤 번호를 다시 매긴다. 서식·표·그림은 내부 복사로 그대로 옮긴다.
export function moveQuestion(bridge: LayoutBridge, index: number, direction: number) {
  const { doc } = requireDocument(bridge),
    all = allQuestionBlocks(doc),
    to = index + (direction < 0 ? -1 : 1)
  if (!all[to]) throw new Error(direction < 0 ? '맨 위 문항입니다.' : '맨 아래 문항입니다.')
  return moveQuestionTo(bridge, index, to)
}
// 문항을 from번째에서 to번째 자리로(문서 전체 순서). 이웃 바꾸기를 이어 하고 번호를 다시 매기는 것까지 한 번에(되돌리기 한 번).
// 같은 구역·같은 종류(선택형/서술형)·묶음 아닌 문항 사이에서만.
export function moveQuestionTo(bridge: LayoutBridge, from: number, to: number) {
  const { doc } = requireDocument(bridge),
    all = allQuestionBlocks(doc)
  if (!all[from] || !all[to]) throw new Error('문항을 찾지 못했습니다.')
  if (from === to) return to
  const lo = Math.min(from, to),
    hi = Math.max(from, to),
    span = all.slice(lo, hi + 1)
  if (span.some((q) => q.sec !== all[from].sec))
    throw new Error('구역(쪽 설정)이 다른 문항끼리는 순서를 바꿀 수 없습니다.')
  if (span.some((q) => !!q.essay !== !!all[from].essay))
    throw new Error('선택형과 서술형 문항끼리는 순서를 바꿀 수 없습니다.')
  if (span.some((q) => q.group))
    throw new Error('묶음 문항([1~2] 같은)은 지문과 함께 있어야 해서 순서를 바꿀 수 없습니다.')
  const sec = all[from].sec,
    base = localIndex(all, lo),
    steps: number[] = []
  if (to > from) for (let a = 0; a < to - from; a++) steps.push(base + a)
  else for (let a = from - to - 1; a >= 0; a--) steps.push(base + a)
  edit(bridge, 'move-question-to', () => {
    for (const a of steps) swapAdjacentQuestions(doc, sec, questionBlocks(doc, sec), a)
    renumberDocument(doc)
    return true
  })
  return to
}
// a번째와 a+1번째 문항 묶음을 바꾼다(문서 손잡이만 씀 — 복사본에도 쓴다).
export function swapAdjacentQuestions(doc: LayoutDocument, sec: number, blocks: Question[], a: number) {
  {
    let { start: bs, end: be } = blocks[a + 1]
    const last = be === doc.getParagraphCount(sec)
    // 마지막 문항은 뒤에 문단 나눔이 없어 붙여 넣으면 앞 문항 첫 줄과 합쳐진다 — 빈 문단을 하나 덧대 옮긴 뒤 지운다.
    if (last) parse(doc.splitParagraph(sec, be - 1, doc.getParagraphLength(sec, be - 1))) // 덧댄 빈 문단(번호 be)의 맨 앞까지가 옮길 범위
    checkedResult(doc.copySelection(sec, bs, 0, be, 0))
    checkedResult(doc.deleteRange(sec, bs, 0, be, 0))
    checkedResult(doc.pasteInternal(sec, blocks[a].start, 0))
    if (last) {
      const n = doc.getParagraphCount(sec)
      if (n > 1 && !doc.getParagraphLength(sec, n - 1)) doc.mergeParagraph(sec, n - 1)
    }
    return true
  }
}
// 문서 손잡이만으로 번호 다시 매기기(복사본용).
export function renumberDocument(doc: LayoutDocument) {
  const plan = numberingPlan(doc)
  applyNumbering(doc, plan)
  return plan.found.length
}

// 문항 복제: index번째 문항을 바로 뒤에 한 벌 더 넣고 번호를 다시 매긴다.
export function duplicateQuestion(bridge: LayoutBridge, index: number) {
  const { doc } = requireDocument(bridge),
    q = allQuestionBlocks(doc)[index],
    sec = q?.sec
  if (!q) throw new Error('문항을 찾지 못했습니다.')
  edit(bridge, 'duplicate-question', () => {
    let end = q.end
    const last = end === doc.getParagraphCount(sec)
    if (last) parse(doc.splitParagraph(sec, end - 1, doc.getParagraphLength(sec, end - 1)))
    // 묶음 첫 문항은 묶음 머리·지문 없이 문항만 복제한다.
    checkedResult(doc.copySelection(sec, q.head, 0, end, 0))
    checkedResult(doc.pasteInternal(sec, end, 0))
    if (last) {
      const n = doc.getParagraphCount(sec)
      if (n > 1 && !doc.getParagraphLength(sec, n - 1)) doc.mergeParagraph(sec, n - 1)
    }
    renumberDocument(doc) // 번호 다시 매기기까지 한 묶음(되돌리기 한 번)
    return true
  })
  return index + 1
}
// 문항 지우기: index번째 문항 묶음을 통째로 지우고 번호를 다시 매긴다.
export function deleteQuestion(bridge: LayoutBridge, index: number) {
  const { doc } = requireDocument(bridge),
    q = allQuestionBlocks(doc)[index],
    sec = q?.sec
  if (!q) throw new Error('문항을 찾지 못했습니다.')
  edit(bridge, 'delete-question', () => {
    // 묶음 첫 문항을 지울 때도 묶음 머리·지문은 남긴다(다른 문항이 쓴다).
    const from = q.group ? q.head : q.start
    // 1.7.1 R1: 예전에는 deleteRange로 지웠는데, 엔진은 문단 사이의 글만 지우고 표·그림 같은 개체는 남긴다 —
    // 판 구조(문항 하나 = 표 하나) 문항을 지우면 그 표가 다음 문항 문단에 붙어(한 문단에 표 둘) 글·그림이 겹쳤다.
    // 그래서 문단째 지운다. 0번 문단은 구역·단 설정을 품고 있어 지우지 않고 비운 뒤 다음 문단을 끌어 붙인다.
    for (let p = q.end - 1; p >= Math.max(from, 1); p--) checkedResult(doc.deleteParagraph(sec, p))
    if (from === 0) {
      clearParagraph(doc, sec, 0)
      if (doc.getParagraphCount(sec) > 1) checkedResult(doc.mergeParagraph(sec, 1))
    }
    renumberDocument(doc) // 번호 다시 매기기까지 한 묶음(되돌리기 한 번)
    return true
  })
  return q.number
}
// 문단 하나를 비운다: 구역·단 정의는 두고, 그 문단에 놓인 표·그림·수식·도형(쪽 배치에 보이는 것)과 글을 지운다(뒤 개체부터).
function clearParagraph(doc: LayoutDocument, sec: number, para: number) {
  const remove: Record<string, LayoutDocument['deleteShapeControl']> = {
      table: doc.deleteTableControl,
      equation: doc.deleteEquationControl,
      image: doc.deletePictureControl,
    },
    found = new Map<number, string>()
  for (let page = 0; page < doc.pageCount(); page++)
    for (const c of parse(doc.getPageControlLayout(page)).controls || []) {
      if ((c.secIdx ?? 0) !== sec || c.paraIdx !== para || c.cellPath?.length || Number.isInteger(c.cellIdx))
        continue
      const ci = c.controlIdx ?? c.ci
      if (Number.isInteger(ci) && !found.has(ci)) found.set(ci, c.type)
    }
  for (const [ci, type] of [...found].sort((a, b) => b[0] - a[0]))
    checkedResult((remove[type] || doc.deleteShapeControl).call(doc, sec, para, ci))
  const length = doc.getParagraphLength(sec, para)
  if (length) checkedResult(doc.deleteText(sec, para, 0, length))
}
