import { finite, type Plane, type Point, type Series } from './model'
import { markerRadius, type GraphContext } from './marks'
import {
  crBezierCP,
  smoothSamplePts,
  bezierPathD,
  bezierSamplePts,
  splitByBreaks,
  funcgraphPathD,
  straightPathD,
  clipRunByWorldX,
} from './curves'
export function createSeriesRenderer(context: GraphContext) {
  const {
    svg,
    grayHex,
    applyDash,
    makeArrowHead,
    graphLabelRenderer,
    worldXFromMathX,
    worldYFromMathY,
    planeAsY2,
    renderPolyline,
    resolveFill,
    makeFillPattern,
    isExamStyle,
    examSeriesStyle,
    smoothArrowHead,
    graphMarker,
  } = context
  let _barPatSeq = 0

  function graphAreaForRender(obj: Series, plane: Plane | null) {
    const area = obj.area
    if (
      !area ||
      area.frame ||
      !obj.reconstruction ||
      !plane ||
      !obj.mathPoints?.length ||
      obj.mathPoints.length !== obj.points?.length
    )
      return area
    const mapping = obj.axis === 'y2' ? planeAsY2(plane) : plane
    // Older files may contain shading left at the pre-insertion coordinates.
    // Recover only an attached curve that still matches its mathematical plane;
    // independently moved/rotated curves and custom world-only fills stay intact.
    if (
      !obj.mathPoints.every((point, i) => {
        const x = worldXFromMathX(mapping, point.x),
          y = worldYFromMathY(mapping, point.y)
        return (
          finite(x) && finite(y) && Math.abs(x - obj.points[i].x) < 1e-6 && Math.abs(y - obj.points[i].y) < 1e-6
        )
      })
    )
      return area
    const baseY = worldYFromMathY(mapping, 0)
    if (!finite(baseY)) return area
    const dx = finite(obj.offset?.dx) ? obj.offset.dx : 0
    const from = finite(area.from) ? worldXFromMathX(mapping, area.from + dx) : NaN
    const to = finite(area.to) ? worldXFromMathX(mapping, area.to + dx) : NaN
    return {
      ...area,
      baseY,
      ...(finite(from) ? { worldFrom: from } : {}),
      ...(finite(to) ? { worldTo: to } : {}),
    }
  }

  return function renderFuncgraph(obj: Series, plane: Plane | null = null) {
    obj = examSeriesStyle(obj, plane)
    const renderGraphLabel = graphLabelRenderer(obj)
    const g = svg('g')
    if (obj.id) g.dataset.id = obj.id

    const pts = obj.points || []
    if (obj.sourceKind === 'region') {
      if (pts.length >= 3) {
        const region = svg('path', {
          d: `M ${pts.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`,
          fill: grayHex(obj.regionFillLevel ?? 180),
          'fill-opacity': Math.max(0, Math.min(1, obj.regionOpacity ?? 0.35)),
          stroke:
            obj.lineVisible === true || (obj.regionSpec?.strokeWidth ?? 0) > 0
              ? grayHex(obj.strokeLevel)
              : 'none',
          'stroke-width': obj.regionSpec?.strokeWidth ?? obj.strokeWidth ?? 0.2,
          'data-graph-region': '',
        })
        if (obj.regionSpec?.id) region.setAttribute('data-graph-region-id', obj.regionSpec.id)
        g.appendChild(region)
      }
      return g
    }

    /* ----- 곡선 아래 면적 채움 (함수 하나에 붙는 옵션) -----
     * obj.area = { from, to, baseY, level, edges, label }
     *   from·to = 정의역 값(비우면 함수 정의역 전체). baseY = 기준선의 세계 y(mm) —
     *   평면의 y=0 위치를 만든 쪽(그래프 모달·MCP)이 구워 넣는다. 이 파일의 다른 그래프
     *   요소(guideSegs·markers)와 같은 규약이라 저장·미리보기·캔버스가 한 경로로 통일된다.
     * 곡선보다 먼저 그려 채움이 선 아래로 깔린다. */
    const area = graphAreaForRender(obj, plane)
    if (area && finite(area.baseY) && pts.length > 1) {
      const frame = area.frame
      const determinant = frame ? frame[0] * frame[3] - frame[1] * frame[2] : 1
      const local = (p: Point) =>
        !frame || Math.abs(determinant) < 1e-12
          ? p
          : {
              x: (frame[3] * (p.x - frame[4]) - frame[2] * (p.y - frame[5])) / determinant,
              y: (-frame[1] * (p.x - frame[4]) + frame[0] * (p.y - frame[5])) / determinant,
            }
      const areaPoints = frame ? pts.map(local) : pts
      const areaHandles = frame
        ? obj.handles?.map((h) => {
            const a = local({ x: h.inX, y: h.inY }),
              b = local({ x: h.outX, y: h.outY })
            return { inX: a.x, inY: a.y, outX: b.x, outY: b.y }
          })
        : obj.handles
      const areaGroup = frame ? svg('g') : g
      if (frame) {
        areaGroup.setAttribute('transform', `matrix(${frame.join(' ')})`)
        g.appendChild(areaGroup)
      }
      const dMin = obj.domainMin,
        dMax = obj.domainMax
      const hasDomain = finite(dMin) && finite(dMax) && dMax !== dMin
      const allX = areaPoints.map((point) => point.x)
      const dataXMin = Math.min(...allX),
        dataXMax = Math.max(...allX)
      let clipXMin = dataXMin,
        clipXMax = dataXMax
      if (hasDomain && (finite(area.from) || finite(area.to))) {
        const lo = Math.min(area.from ?? dMin, area.to ?? dMax)
        const hi = Math.max(area.from ?? dMin, area.to ?? dMax)
        const worldX = (value: number) =>
          dataXMin + ((value - Math.min(dMin, dMax)) / Math.abs(dMax - dMin)) * (dataXMax - dataXMin)
        clipXMin = finite(area.worldFrom) ? area.worldFrom : worldX(lo)
        clipXMax = finite(area.worldTo) ? area.worldTo : worldX(hi)
      }
      if (finite(area.worldFrom)) clipXMin = area.worldFrom
      if (finite(area.worldTo)) clipXMax = area.worldTo
      let areaOffset = 0
      const hasAreaHandles = Array.isArray(areaHandles) && areaHandles.length === pts.length
      const areaRuns = splitByBreaks(areaPoints, obj.breaks)
        .map((run) => {
          const offset = areaOffset
          areaOffset += run.length
          const geometry = hasAreaHandles
            ? bezierSamplePts(
                run,
                areaHandles.slice(offset, offset + run.length),
                32,
                obj.segmentModes?.slice(offset, offset + run.length - 1),
              )
            : (obj.curveStyle || (obj.sourceKind === 'points' ? 'straight' : 'smooth')) === 'smooth'
              ? smoothSamplePts(run, obj.curvature, 24)
              : run
          return clipRunByWorldX(geometry, Math.min(clipXMin, clipXMax), Math.max(clipXMin, clipXMax))
        })
        .filter((run) => run.length > 1)
      if (areaRuns.length) {
        const d = areaRuns
          .map(
            (seg) =>
              `M ${seg[0].x.toFixed(3)} ${area.baseY.toFixed(3)} ` +
              seg.map((p) => `L ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ') +
              ` L ${seg[seg.length - 1].x.toFixed(3)} ${area.baseY.toFixed(3)} Z`,
          )
          .join(' ')
        const fillEl = svg('path', { d, fill: grayHex(area.level ?? 220), stroke: 'none' })
        areaGroup.appendChild(fillEl)
        // 경계선: 채운 구간의 양 끝을 곡선에서 기준선까지 가는 실선으로 내린다(기본 켬).
        if (area.edges !== false) {
          ;[areaRuns[0][0], areaRuns[areaRuns.length - 1].at(-1)!].forEach((p) => {
            const l = svg('line', {
              x1: p.x,
              y1: p.y,
              x2: p.x,
              y2: area.baseY,
              stroke: grayHex(obj.strokeLevel),
              'stroke-width': (obj.strokeWidth ?? 0.3) * 0.55,
            })
            areaGroup.appendChild(l)
          })
        }
        // 면적 라벨: 채운 영역 한가운데에 흰 halo 글자(스타일 가이드 5장).
        if (area.label) {
          const seg = areaRuns.reduce(
            (longest, run) => (run.length > longest.length ? run : longest),
            areaRuns[0],
          )
          const mid = seg[Math.floor(seg.length / 2)]
          const lbl = renderGraphLabel(area.label, {
            x: (seg[0].x + seg[seg.length - 1].x) / 2,
            y: (mid.y + area.baseY) / 2,
            size: area.labelSize || Math.max((obj.strokeWidth || 0.3) * 11, 2.8),
            color: grayHex(obj.strokeLevel),
            anchor: 'middle',
            vAlign: 'middle',
            halo: true,
            haloRatio: finite(area.haloRatio) ? area.haloRatio : obj.haloRatio,
          })
          if (lbl) areaGroup.appendChild(lbl)
        }
      }
    }

    /* ----- 막대그래프 (obj.bars) -----
     * 새 객체 타입을 만들지 않고 funcgraph에 얹은 막대(생명과학 기출 관례: 세로 막대,
     * 회색 단색 + 검은 외곽선, 무늬 없음). 기하가 두 곳에 있는 이유:
     *   obj.bars.items = [{x,y,w,h,label}] — 구울 때의 축 정렬 사각형(원본 규격)
     *   obj.points     = 막대마다 네 꼭짓점(bl,tl,tr,br) — 이동·회전·리사이즈(transform.js)와
     *                    bbox·클릭(pick.js)이 실제로 보고 옮기는 배열
     * 그래서 개수가 맞으면 points를 진실로 삼는다 — 그래야 회전·리사이즈 결과가 그려진다.
     * 채우기는 js/render/fill.js의 공용 함수(resolveFill·makeFillPattern)를 재사용한다. */
    const bars = obj.bars
    const isBars = !!(bars && Array.isArray(bars.items) && bars.items.length)
    if (isBars) {
      const usePts = pts.length === bars.items.length * 4
      // 무늬 채우기는 객체별 <pattern>이 필요하다. id는 funcgraph id 기준(없으면 렌더 일련번호).
      const fillObj = {
        type: 'rect',
        id: `bars_${obj.id != null ? obj.id : 'p' + ++_barPatSeq}`,
        fillStyle: bars.fillStyle || 'solid',
        fillLevel: finite(bars.fillLevel) ? bars.fillLevel : 170,
        fillTile: bars.fillTile,
      }
      const pat = makeFillPattern(fillObj)
      if (pat) {
        const defs = svg('defs')
        defs.appendChild(pat)
        g.appendChild(defs)
      }
      const fillAttr = resolveFill(fillObj)
      const edge = grayHex(obj.strokeLevel)
      const esw = finite(bars.strokeWidth) ? bars.strokeWidth : (obj.strokeWidth ?? 0.3)
      const lblSize = finite(bars.labelSize) ? bars.labelSize : Math.max(esw * 11, 2.6)
      bars.items.forEach((r, i) => {
        const q = usePts
          ? pts.slice(i * 4, i * 4 + 4)
          : [
              { x: r.x, y: r.y + r.h },
              { x: r.x, y: r.y },
              { x: r.x + r.w, y: r.y },
              { x: r.x + r.w, y: r.y + r.h },
            ]
        if (q.length < 4 || q.some((p) => !p || !finite(p.x) || !finite(p.y))) return
        const bar = svg('path', {
          d: `M ${q[0].x} ${q[0].y} L ${q[1].x} ${q[1].y} L ${q[2].x} ${q[2].y} L ${q[3].x} ${q[3].y} Z`,
          fill: finite(r.fillLevel) ? grayHex(r.fillLevel) : fillAttr,
          stroke: edge,
          'stroke-width': esw,
          'stroke-linejoin': 'miter',
        })
        g.appendChild(bar)
        // 이름표: 막대 아래(밑변 바깥쪽). '아래'를 윗변→밑변 방향으로 구해 회전에도 따라간다.
        if (!r.label) return
        const bm = { x: (q[0].x + q[3].x) / 2, y: (q[0].y + q[3].y) / 2 }
        const tm = { x: (q[1].x + q[2].x) / 2, y: (q[1].y + q[2].y) / 2 }
        let ux = bm.x - tm.x,
          uy = bm.y - tm.y
        const ul = Math.hypot(ux, uy)
        if (ul > 1e-6) {
          ux /= ul
          uy /= ul
        } else {
          ux = 0
          uy = 1
        }
        const lbl = renderGraphLabel(r.label, {
          x: bm.x + ux * lblSize * 0.45,
          y: bm.y + uy * lblSize * 0.45,
          size: lblSize,
          color: edge,
          anchor: 'middle',
          vAlign: 'top',
        })
        if (lbl) g.appendChild(lbl)
      })
    }

    // curveStyle: "straight"(수동 계열 기본, 요구 ④의 직선/꺾은선) | "smooth"(함수식 기본, 기존 Catmull-Rom).
    // 막대 계열은 points가 '사각형 꼭짓점'이라 선으로 이으면 안 된다 — 선 경로를 건너뛴다.
    if (!isBars && obj.lineVisible !== false) {
      const style = obj.curveStyle || (obj.sourceKind === 'points' ? 'straight' : 'smooth')
      const el = svg('path')
      // 편집 가능한 베지어 핸들이 있으면(자유곡선 변환) 그 제어점으로 진짜 3차 베지어를 그린다.
      const handles =
        Array.isArray(obj.handles) && obj.handles.length === pts.length && pts.length >= 2 ? obj.handles : null
      const bezierD = (handles: NonNullable<Series['handles']>) => {
        const starts = [
          0,
          ...(obj.breaks || []).filter((i) => Number.isInteger(i) && i > 0 && i < pts.length),
          pts.length,
        ]
        return starts
          .slice(0, -1)
          .map((start, i) =>
            bezierPathD(
              pts.slice(start, starts[i + 1]),
              handles.slice(start, starts[i + 1]),
              obj.segmentModes?.slice(start, starts[i + 1] - 1),
            ),
          )
          .join(' ')
      }
      let pathD = handles
        ? bezierD(handles)
        : style === 'straight'
          ? straightPathD(pts, obj.breaks)
          : funcgraphPathD(pts, obj.curvature, obj.breaks)
      // Closure belongs to one continuous series, never to individual discontinuous
      // runs. Repeated endpoints already contain their closing geometry.
      if (
        obj.closed === true &&
        pts.length > 2 &&
        !(obj.breaks || []).some((i) => Number.isInteger(i) && i > 0 && i < pts.length) &&
        (pathD.match(/\bM\b/g) || []).length === 1
      ) {
        const first = pts[0],
          last = pts[pts.length - 1]
        const closingMode = obj.segmentModes?.[pts.length - 1]
        if (
          (first.x !== last.x || first.y !== last.y) &&
          closingMode !== 'line' &&
          (handles || style === 'smooth')
        ) {
          if (handles) {
            const a = handles[pts.length - 1],
              b = handles[0]
            pathD += ` C ${a.outX} ${a.outY} ${b.inX} ${b.inY} ${first.x} ${first.y}`
          } else {
            const cp = crBezierCP(pts[pts.length - 2], last, first, pts[1], obj.curvature)
            pathD += ` C ${cp.c1x} ${cp.c1y} ${cp.c2x} ${cp.c2y} ${first.x} ${first.y}`
          }
        }
        pathD += ' Z'
      }
      el.setAttribute('d', pathD)
      el.setAttribute('fill', 'none')
      el.setAttribute('stroke', grayHex(obj.strokeLevel))
      el.setAttribute('stroke-width', String(obj.strokeWidth ?? 0.2))
      el.setAttribute('stroke-linecap', 'round')
      el.setAttribute('stroke-linejoin', 'round')
      applyDash(el, obj)
      if (
        Array.isArray(obj.dashPattern) &&
        obj.dashPattern.length &&
        obj.dashPattern.every((n) => finite(n) && n >= 0) &&
        obj.dashPattern.some((n) => n > 0)
      )
        el.setAttribute('stroke-dasharray', obj.dashPattern.join(' '))
      // Reconstructed dash lengths describe visible ink and gaps. Round caps can
      // bridge a measured gap; zero-length dot strokes still need round caps.
      if (obj.reconstruction && el.hasAttribute('stroke-dasharray')) {
        const pattern = el.getAttribute('stroke-dasharray')!.trim().split(/[ ,]+/).map(Number)
        const effective = pattern.length % 2 ? pattern.concat(pattern) : pattern
        if (effective.every((n, i) => finite(n) && (i % 2 || n > 0))) el.setAttribute('stroke-linecap', 'butt')
      }
      g.appendChild(el)
    }

    // 끝 라벨(요구 ⑬): 계열의 마지막 점 옆에 이름을 붙인다. 혼합 라벨러 재사용(한글정자+
    // 영문이탤릭+수식+halo) — 그래프 선 위에 걸쳐도 부드럽게 끊긴다(요구 ⑯).
    if (obj.endLabel && pts.length && !isBars) {
      const last = pts[pts.length - 1]
      const prev = pts.length > 1 ? pts[pts.length - 2] : last
      const dx = last.x - prev.x,
        dy = last.y - prev.y
      const len = Math.hypot(dx, dy) || 1
      const size = obj.endLabelSize || Math.max((obj.strokeWidth || 0.2) * 14, 3)
      // 선의 진행 방향으로 아주 살짝만 띄워 끝에 더 바짝(요구: 더 가까이). 거의 수직이면 오른쪽에.
      const nx = dx / len,
        ny = dy / len
      const lx = last.x + nx * size * 0.18 + (Math.abs(nx) < 0.2 ? size * 0.28 : 0)
      const ly = last.y + ny * size * 0.18
      const lbl = renderGraphLabel(obj.endLabel, {
        x: lx,
        y: ly,
        size,
        color: grayHex(obj.strokeLevel),
        anchor: nx >= 0 ? 'start' : 'end',
        vAlign: 'middle',
        halo: true,
        haloRatio: obj.haloRatio,
        weight: obj.labelWeight,
        upright: obj.graphStyle?.descriptionLayout ? true : undefined,
      })
      if (lbl) {
        lbl.setAttribute('data-end-label', '')
        g.appendChild(lbl)
      }
    }

    // ----- 그래프 요소(표시점 ● / 수선의 발 / 구간 화살표) -----
    // 모달에서 세팅되어 fg에 세계좌표로 베이크된 것들. renderFuncgraph가 계열과 함께 그려
    // 미리보기·캔버스·저장이 한 경로로 통일된다(그래프 요소 원본 math 스펙은 markerXs/guideXs/
    // arrowSpecs로 함께 저장 — 재편집 시 모달이 되읽는다).
    const gc = grayHex(obj.strokeLevel)
    const gsw = obj.strokeWidth || 0.3
    ;(obj.guideSegs || []).forEach((seg) => {
      if (!seg || seg.length < 2) return
      const l = svg('line', {
        x1: seg[0].x,
        y1: seg[0].y,
        x2: seg[1].x,
        y2: seg[1].y,
        stroke: gc,
        'stroke-width': obj.guideStyle?.strokeWidth ?? gsw * 0.55,
        'stroke-dasharray': obj.guideStyle
          ? `${obj.guideStyle.dashLength} ${obj.guideStyle.dashGap}`
          : '0.54 0.42',
        'stroke-linecap': isExamStyle(obj) ? 'butt' : 'round',
        'data-graph-guide': '',
      })
      g.appendChild(l)
    })
    // 구간 화살표: 곡선 위 지정 지점에 화살촉만 접선 방향으로 얹는다(선을 덧그리지 않는다).
    ;(obj.arrowMarks || []).forEach((am) => {
      if (!am || !finite(am.x) || !finite(am.y)) return
      const head = am.examLength
        ? smoothArrowHead(am.x, am.y, am.dx, am.dy, am.examLength / (1.1551 * 6), gc)
        : makeArrowHead(am.x, am.y, am.dx, am.dy, am.strokeWidth || 0.525, gc)
      head.setAttribute('data-graph-direction', '')
      g.appendChild(head)
    })
    // arrowPolys는 옛 저장 파일 호환용(예전엔 화살표를 폴리라인으로 구웠다).
    ;(obj.arrowPolys || []).forEach((ap) => {
      if (!ap || !ap.points || ap.points.length < 2) return
      const el = renderPolyline({
        type: 'polyline',
        points: ap.points,
        arrowHead: ap.arrowHead,
        arrowVariant: ap.arrowVariant,
        strokeWidth: ap.strokeWidth || 0.525,
        strokeLevel: obj.strokeLevel,
      })
      if (el) g.appendChild(el)
    })
    const { markerShape } = obj
    if (markerShape && markerShape !== 'none')
      pts.forEach((p, i) => {
        if (obj.endpointMarkers?.some((e) => e.index === i)) return
        g.appendChild(
          graphMarker(
            p.x,
            p.y,
            markerShape,
            obj.markerSize !== undefined && obj.markerSize > 0 ? obj.markerSize : markerRadius(gsw),
            obj.markerStrokeWidth !== undefined && obj.markerStrokeWidth > 0 ? obj.markerStrokeWidth : gsw,
            gc,
          ),
        )
      })
    ;(obj.markers || []).forEach((m) => {
      if (!m) return
      const c = svg('circle', {
        cx: m.x,
        cy: m.y,
        r: obj.markerSize || markerRadius(gsw),
        fill: gc,
        stroke: 'none',
      })
      g.appendChild(c)
    })
    ;(obj.endpointMarkers?.length
      ? obj.endpointMarkers
      : pts.length === 1 && (!obj.markerShape || obj.markerShape === 'none')
        ? [{ index: 0, kind: 'closed' }]
        : []
    ).forEach((endpoint) => {
      const point = obj.points?.[endpoint.index]
      if (!point) return
      const circle = svg('circle', {
        cx: point.x,
        cy: point.y,
        r: endpoint.markerSize || obj.markerSize || Math.max(markerRadius(gsw), gsw * 1.6),
        fill: endpoint.kind === 'open' ? '#fff' : finite(endpoint.fillLevel) ? grayHex(endpoint.fillLevel) : gc,
        stroke: gc,
        'stroke-width': gsw,
        'data-graph-endpoint': endpoint.kind,
      })
      g.appendChild(circle)
    })
    return g
  }
}
