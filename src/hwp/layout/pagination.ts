import {
  parse,
  type LayoutBridge,
  type LayoutDocument,
  type PageLayout,
  type Question,
  type Position,
} from './native'
import { edit, requireDocument, checkedResult } from './operations'
import { allQuestionBlocks, paragraphText, questionBlocks } from './questions'
import { columnAt } from './geometry'

// 쪽·단 경계에서 나뉜 문항 찾기: 문항 묶음의 글이 두 쪽(또는 두 단)에 걸치면 알린다.
export function splitQuestions(
  doc: LayoutDocument,
  sec: number | null = null,
): { text: string; at: Position }[] {
  if (sec === null) {
    const out = []
    for (let s = 0; s < doc.getSectionCount(); s++) out.push(...splitQuestions(doc, s))
    return out
  }
  const blocks = questionBlocks(doc, sec)
  if (!blocks.length) return []
  // 편집 묶음 안에서는 쪽 배치가 미뤄진다 — 재기 전에 마저 한다(없으면 아무 일 없음).
  try {
    doc.flushDeferredPagination?.()
  } catch {}
  const columns = Math.max(1, parse(doc.getColumnDef(sec))?.columnCount || 1),
    page = parse(doc.getPageDef(sec))
  const where = new Map<number, Set<string>>()
  // 글자 위치(x, px)는 쪽 원점 기준이 아니다 — 쪽마다 가장 왼쪽 글자를 첫 단 시작으로 보고 단 폭(px = HWPUNIT/75)으로 나눈다.
  const columnPx = (page.width - page.marginLeft - page.marginRight) / columns / 75
  for (let pg = 0; pg < doc.pageCount(); pg++) {
    const runs = (parse(doc.getPageTextLayout(pg)).runs || []).filter(
      (r) => r.secIdx === sec && !r.cellPath?.length && String(r.text || '').trim(),
    )
    const left = Math.min(...runs.map((r) => r.x))
    for (const r of runs) {
      const col = columns > 1 ? Math.min(columns - 1, Math.max(0, Math.floor((r.x - left) / columnPx))) : 0
      if (!where.has(r.paraIdx)) where.set(r.paraIdx, new Set())
      where.get(r.paraIdx)!.add(`${pg}:${Number.isFinite(col) ? col : 0}`)
    }
  }
  const issues = []
  for (const b of blocks) {
    const spots = new Set<string>()
    for (let p = b.start; p < b.end; p++) for (const s of where.get(p) || []) spots.add(s)
    if (spots.size > 1)
      issues.push({
        text: `${b.label} 문항이 ${columns > 1 ? '쪽·단' : '쪽'} 경계에서 나뉩니다(${[...spots]
          .map((s) => {
            const [pg, c] = s.split(':')
            return columns > 1 ? `${+pg + 1}쪽 ${+c + 1}단` : `${+pg + 1}쪽`
          })
          .join(' → ')}).`,
        at: { sectionIndex: sec, paragraphIndex: b.start, charOffset: 0 },
      })
  }
  return issues
}

// 쪽·단 경계에서 나뉜 문항을 통째로 다음 단(1단이면 다음 쪽)으로 넘긴다. 단 하나보다 긴 문항은 넘겨도 나뉘므로 그대로 둔다.
// 앞에서부터 하나씩 넘기고 다시 잰다(앞 문항을 넘기면 뒤 문항 자리가 바뀐다). {moved, left}를 돌려준다.
export function keepQuestionsWhole(bridge: LayoutBridge) {
  const { doc } = requireDocument(bridge)
  let moved = 0,
    left = 0
  edit(bridge, 'keep-questions-whole', () => {
    for (let sec = 0; sec < doc.getSectionCount(); sec++) {
      const r = keepSectionWhole(doc, sec)
      moved += r.moved
      left += r.left
    }
    return true
  })
  return { moved, left }
}
function keepSectionWhole(doc: LayoutDocument, sec: number) {
  const columns = Math.max(1, parse(doc.getColumnDef(sec))?.columnCount || 1)
  let moved = 0
  const skipped = new Set<number>()
  {
    for (let guard = 0; guard < 60; guard++) {
      // 맨 앞 문단(0번)은 구역·단 설정을 품고 있어 앞에 나누기를 넣거나 지우면 안 된다 — 문서 첫 문항은 넘기지 않는다.
      const next = splitQuestions(doc, sec).find(
        (issue) => issue.at.paragraphIndex > 0 && !skipped.has(issue.at.paragraphIndex),
      )
      if (!next) break
      const start = next.at.paragraphIndex,
        count = doc.getParagraphCount(sec)
      checkedResult(columns > 1 ? doc.insertColumnBreak(sec, start, 0) : doc.insertPageBreak(sec, start, 0))
      // 나누기를 넣으면 앞에 빈 문단이 하나 생긴다 — 지워서 앞 단 끝에 빈 줄이 남지 않게 한다.
      let first = start
      if (doc.getParagraphCount(sec) > count && !doc.getParagraphLength(sec, start))
        checkedResult(doc.deleteParagraph(sec, start))
      const still = splitQuestions(doc, sec).some((issue) => issue.at.paragraphIndex === first)
      if (still) skipped.add(first)
      else moved++
    }
  }
  const first = splitQuestions(doc, sec).some((issue) => issue.at.paragraphIndex === 0)
  return { moved, left: skipped.size + (first ? 1 : 0) }
}

// 단 채우기: 단마다 마지막 문항 아래 남는 빈 공간을 그 단의 문항 사이에 고르게 나눠 준다(풀이 공간이 문항마다 비슷해진다).
// 다시 눌러도 같은 결과가 나오게, 먼저 문항 위 간격을 0으로 되돌린 뒤 잰다(「문항 간격」으로 맞춘 값은 이 고른 간격으로 바뀐다).
// 단을 넘긴 문항이 있는 단은 건드리지 않는다. 문단 위 간격 값은 1pt=200, 화면 1px=0.75pt=150.
export function fillColumns(bridge: LayoutBridge) {
  const { doc } = requireDocument(bridge)
  if (allQuestionBlocks(doc).length < 2)
    throw new Error('번호가 붙은 문항이 둘 이상 있어야 단을 채울 수 있습니다.')
  let result = { changed: 0, columns: 0 }
  edit(bridge, 'fill-columns', () => {
    result = fillColumnsDoc(doc)
    return true
  })
  return result
}
// 문서 손잡이만 쓰는 단 채우기.
export function fillColumnsDoc(doc: LayoutDocument) {
  const all = allQuestionBlocks(doc)
  let changed = 0,
    columnsFilled = 0
  {
    for (let sec = 0; sec < doc.getSectionCount(); sec++) {
      const blocks = all.filter((b) => b.sec === sec)
      if (blocks.length < 2) continue
      const base = 0
      for (const b of blocks.slice(1))
        doc.applyParaFormat(sec, b.start, JSON.stringify({ spacingBefore: base }))
      try {
        doc.flushDeferredPagination?.()
      } catch {}
      const before = new Set(splitQuestions(doc, sec).map((i) => i.at.paragraphIndex))
      // 단마다: 그 단에서 시작하는 문항, 그 단의 맨 아래 글·개체 위치.
      const spots = new Map<string, { bottom: number; low: number }>(),
        firstSpot = new Map<number, string>()
      for (let pg = 0; pg < doc.pageCount(); pg++) {
        const info = parse(doc.getPageInfo(pg))
        if (
          info.sectionIndex !== sec &&
          !(parse(doc.getPageTextLayout(pg)).runs || []).some((r) => r.secIdx === sec)
        )
          continue
        const cols = info.columns?.length
          ? info.columns
          : [{ x: info.bodyLeft, width: info.bodyRight - info.bodyLeft }]
        const colOf = columnAt(cols)
        const bottom = info.footerArea?.y ?? info.height - info.marginBottom - info.marginFooter
        const add = (paraIdx: number, x: number, y: number, hgt: number) => {
          const key = `${pg}:${colOf(x)}`
          spots.set(key, { bottom, low: Math.max(spots.get(key)?.low ?? 0, y + hgt) })
          if (!firstSpot.has(paraIdx)) firstSpot.set(paraIdx, key)
        }
        for (const r of parse(doc.getPageTextLayout(pg)).runs || [])
          if (r.secIdx === sec && !r.cellPath?.length) add(r.paraIdx, r.x, r.y, r.h)
        for (const c of parse(doc.getPageControlLayout(pg)).controls || [])
          if (
            (c.secIdx ?? sec) === sec &&
            !c.cellPath?.length &&
            Number.isFinite(c.y) &&
            Number.isFinite(c.h)
          )
            add(c.paraIdx, c.x, c.y, c.h)
      }
      const plans = []
      for (const [key, s] of spots) {
        const starts = blocks.filter((b) => firstSpot.get(b.start) === key)
        if (starts.length < 2) continue
        // 단 끝 문항이 다음 단으로 이어지면(나뉜 문항) 이 단은 이미 꽉 찼다.
        if (starts.some((b) => before.has(b.start))) continue
        const leftover = s.bottom - s.low - 6
        if (leftover < 8) continue
        const extra = Math.floor(((leftover / starts.length) * 150) / 100) * 100
        if (extra <= 0) continue
        plans.push({ starts: starts.slice(1), extra })
      }
      for (const p of plans)
        for (const b of p.starts) {
          doc.applyParaFormat(sec, b.start, JSON.stringify({ spacingBefore: base + p.extra }))
          changed++
        }
      try {
        doc.flushDeferredPagination?.()
      } catch {}
      // 늘린 간격 때문에 새로 나뉜 문항이 생기면 이 구역은 기준 간격으로 되돌린다.
      if (splitQuestions(doc, sec).some((i) => !before.has(i.at.paragraphIndex))) {
        for (const p of plans)
          for (const b of p.starts) {
            doc.applyParaFormat(sec, b.start, JSON.stringify({ spacingBefore: base }))
            changed--
          }
      } else columnsFilled += plans.length
    }
  }
  return { changed, columns: columnsFilled }
}

// 문항을 그림으로: 문항이 처음 놓인 쪽·단에서 그 문항 글·표·그림·수식이 차지한 영역(px, 쪽 원점). 교사용 줄([정답]·[해설] 등)은 뺀다.
// {page, x, y, w, h} — 문항이 다음 단·쪽으로 이어지면 첫 단만.
// layouts(Map): 여러 문항을 잇달아 뽑을 때 읽은 쪽 배치를 담아 다시 쓴다 — 없으면 문항마다 1쪽부터 쪽 배치 JSON을 다시 풀었다.
const TEACHER_LINE =
  /^\s*(?:[\[【〈<(]\s*(?:정답|해설|풀이|채점\s*기준|교사용|출처|메모|성취기준|난이도|내용\s*영역)|(?:정답|해설|풀이)\s*[:：])/
export function questionRegion(
  doc: LayoutDocument,
  q: Pick<Question, 'start' | 'end'> & { sec?: number },
  layouts: Map<number, PageLayout> | null = null,
) {
  const sec = q.sec ?? 0,
    keep = new Set<number>()
  for (let p = q.start; p < q.end; p++) if (!TEACHER_LINE.test(paragraphText(doc, sec, p))) keep.add(p)
  try {
    doc.flushDeferredPagination?.()
  } catch {}
  const read = (pg: number) => {
    let layout = layouts?.get(pg)
    if (!layout) {
      layout = {
        info: parse(doc.getPageInfo(pg)),
        runs: parse(doc.getPageTextLayout(pg)).runs || [],
        controls: parse(doc.getPageControlLayout(pg)).controls || [],
      }
      layouts?.set(pg, layout)
    }
    return layout
  }
  for (let pg = 0; pg < doc.pageCount(); pg++) {
    const { info, runs, controls } = read(pg),
      boxes = []
    for (const r of runs)
      if (r.secIdx === sec && !r.cellPath?.length && keep.has(r.paraIdx) && String(r.text || '').trim())
        boxes.push({ x: r.x, y: r.y, w: r.w, h: r.h })
    for (const c of controls)
      if (
        (c.secIdx ?? sec) === sec &&
        !c.cellPath?.length &&
        !Number.isInteger(c.cellIdx) &&
        keep.has(c.paraIdx) &&
        Number.isFinite(c.y)
      )
        boxes.push({ x: c.x, y: c.y, w: c.w, h: c.h })
    if (!boxes.length) continue
    const cols = info.columns?.length
      ? info.columns
      : [{ x: info.bodyLeft, width: info.bodyRight - info.bodyLeft }]
    const colOf = columnAt(cols)
    const first = boxes.reduce((a, b) =>
        colOf(a.x) < colOf(b.x) || (colOf(a.x) === colOf(b.x) && a.y <= b.y) ? a : b,
      ),
      col = cols[colOf(first.x)]
    const inCol = boxes.filter((b) => colOf(b.x) === colOf(first.x)),
      top = Math.min(...inCol.map((b) => b.y)),
      bottom = Math.max(...inCol.map((b) => b.y + b.h))
    return {
      page: pg,
      x: col.x - 4,
      y: top - 6,
      w: col.width + 8,
      h: bottom - top + 12,
      width: info.width,
      height: info.height,
    }
  }
  return null
}
