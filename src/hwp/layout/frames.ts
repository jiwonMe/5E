import { parse, type LayoutBridge, type LayoutDocument, type TextRun } from './native'
import { edit, requireDocument } from './operations'
import { columnAt } from './geometry'

type Overlap = { page: number; col: number; sec: number; paraIdx: number; topY: number; targetY: number }

// 12-08: 1쪽 머리 틀(코드 번호·시행일시 등 떠 있는 표/프레임/머리말)과 2단 본문 글자가 겹치는 현상 감지·보정.
export function findFrameOverlaps(
  doc: Pick<LayoutDocument, 'pageCount' | 'getPageInfo' | 'getPageTextLayout' | 'getPageControlLayout'>,
) {
  const hits = []
  const pages = Math.min(doc.pageCount?.() || 0, 20)
  const topParaOf = (r: TextRun) => (r.cellPath?.length ? (r.parentParaIdx ?? r.paraIdx) : r.paraIdx)
  for (let pg = 0; pg < pages; pg++) {
    let info, runs, controls
    try {
      info = parse(doc.getPageInfo(pg))
      runs = parse(doc.getPageTextLayout(pg)).runs || []
      controls = parse(doc.getPageControlLayout(pg)).controls || []
    } catch {
      continue
    }
    const pageH = Number(info?.height) || 1000
    const cols = info?.columns?.length
      ? info.columns
      : [{ x: info?.bodyLeft || 0, width: (info?.bodyRight || 600) - (info?.bodyLeft || 0) }]
    const colOf = columnAt(cols)
    const topLimit = pageH * 0.45

    // 1) 상단 표/개체 프레임(controls) + 머리말 영역(headerArea)
    const frames = controls
      .filter(
        (c) =>
          !(c.cellPath || []).length &&
          Number.isFinite(c.x) &&
          Number.isFinite(c.y) &&
          Number.isFinite(c.w) &&
          Number.isFinite(c.h) &&
          c.w > 40 &&
          c.h > 14 &&
          c.y < topLimit,
      )
      .map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, paraIdx: c.paraIdx }))
    const ha = info?.headerArea
    if (ha && Number.isFinite(ha.y) && Number.isFinite(ha.height) && ha.height > 10) {
      frames.push({ x: ha.x ?? 0, y: ha.y, w: ha.width ?? (info.width || 1000), h: ha.height, paraIdx: -1 })
    }

    // 2) 상단 표 안 글자(cellPath 있음, 주로 머리 틀)가 다른 본문 글자와 직접 겹치는 경우까지 함께 수집
    const topRuns = runs.filter(
      (r) => String(r.text || '').trim() && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.y < topLimit,
    )
    const byCol = new Map<string, Overlap>()
    const record = (r: TextRun, maxBottom: number) => {
      const pIdx = topParaOf(r)
      if (!Number.isInteger(pIdx) || pIdx <= 0) return // 0번 문단(머리 틀 자체)은 내리지 않음
      const col = colOf(r.x + r.w / 2)
      const key = `${pg}:${col}`
      const prev = byCol.get(key)
      if (!prev || r.y < prev.topY) {
        byCol.set(key, {
          page: pg,
          col,
          sec: r.secIdx ?? 0,
          paraIdx: pIdx,
          topY: r.y,
          targetY: maxBottom + 10,
        })
      } else {
        prev.targetY = Math.max(prev.targetY, maxBottom + 10)
      }
    }

    for (const r of topRuns) {
      const pIdx = topParaOf(r)
      if (!Number.isInteger(pIdx) || pIdx <= 0) continue
      // 프레임(controls / headerArea)과의 겹침
      const hitFrames = frames.filter(
        (c) =>
          c.paraIdx !== pIdx &&
          r.x < c.x + c.w - 2 &&
          r.x + r.w > c.x + 2 &&
          r.y < c.y + c.h - 1 &&
          r.y + r.h > c.y + 1,
      )
      if (hitFrames.length) {
        record(r, Math.max(...hitFrames.map((c) => c.y + c.h)))
        continue
      }
      // 앞 문단(머리 틀 표 칸 등, topPara < pIdx)의 글자와 직접 겹침
      const hitRuns = topRuns.filter((o) => {
        const op = topParaOf(o)
        return (
          Number.isInteger(op) &&
          op < pIdx &&
          r.x < o.x + o.w - 1 &&
          r.x + r.w > o.x + 1 &&
          r.y < o.y + o.h - 1 &&
          r.y + r.h > o.y + 1
        )
      })
      if (hitRuns.length) {
        record(r, Math.max(...hitRuns.map((o) => o.y + o.h)))
      }
    }

    for (const h of byCol.values()) {
      const pushPx = Math.ceil(h.targetY - h.topY)
      if (pushPx > 2) hits.push({ ...h, pushPx })
    }
  }
  return hits
}

export function fixFrameOverlaps(bridge: LayoutBridge) {
  const { doc } = requireDocument(bridge)
  const overlaps = findFrameOverlaps(doc)
  if (!overlaps.length) return 0
  let fixed = 0
  const ordered = [...overlaps].sort((a, b) => b.sec - a.sec || b.paraIdx - a.paraIdx)
  edit(bridge, 'fix-frame-overlap', () => {
    for (const h of ordered) {
      const extraUnits = Math.ceil((h.pushPx * 150) / 100) * 100
      let curBefore = 0
      try {
        const pp = parse(doc.getParaPropertiesAt(h.sec, h.paraIdx, 0))
        curBefore = Math.round((pp?.spacingBefore || 0) * 75)
      } catch {}
      // 1차: 문단 위 간격(spacingBefore) 적용
      try {
        doc.applyParaFormat(h.sec, h.paraIdx, JSON.stringify({ spacingBefore: curBefore + extraUnits }))
      } catch {}
      try {
        doc.flushDeferredPagination?.()
      } catch {}
      // 2차: 단 맨 첫 문단이라 spacingBefore가 접히면, 바로 위에 단 나누기 + 정확한 높이의 여백 문단 1개를 넣어 2단 맨 위에서 밀어 내린다.
      const still = findFrameOverlaps(doc).some(
        (x) => x.page === h.page && x.col === h.col && x.paraIdx === h.paraIdx,
      )
      if (still) {
        try {
          doc.applyParaFormat(h.sec, h.paraIdx, JSON.stringify({ spacingBefore: curBefore }))
        } catch {}
        try {
          doc.insertParagraph(h.sec, h.paraIdx)
          if (h.col > 0) {
            try {
              doc.insertColumnBreak(h.sec, h.paraIdx, 0)
            } catch {}
          }
          const afterUnits = Math.max(0, Math.ceil(((h.pushPx - 12) * 150) / 100) * 100)
          doc.applyParaFormat(
            h.sec,
            h.paraIdx,
            JSON.stringify({
              spacingBefore: 0,
              spacingAfter: afterUnits,
              lineSpacing: 100,
              indent: 0,
              marginLeft: 0,
              marginRight: 0,
            }),
          )
          try {
            doc.flushDeferredPagination?.()
          } catch {}
        } catch {}
      }
      fixed++
    }
    return fixed > 0
  })
  return fixed
}
