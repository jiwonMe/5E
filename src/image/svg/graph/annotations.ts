import { finite, type Plane, type Legend } from './model'
import { markerRadius, graphLabelUpright, type GraphContext } from './marks'
import type { Stroke } from '../shapes/model'
type Frame = {
  g: SVGGElement
  obj: Plane
  worldX0: number
  worldY0: number
  boxFrame: boolean
  sw: number
  color: string
  nameSize: number
  tIn: number
  tickColor: string
  tickSw: number
  addLine: (x1: number, y1: number, x2: number, y2: number, stroke: string, w: number) => void
}
export function graphAnnotations(context: GraphContext) {
  const {
    svg,
    graphLabelRenderer,
    grayHex,
    worldXFromMathX,
    worldYFromMathY,
    worldYFromMathY2,
    isExamStyle,
    smoothArrowHead,
    makeArrowHead,
    measureGraphLabel,
    EXAM_STYLE,
    graphMarker,
  } = context
  /* 범례 박스 렌더(요구 3): 평가원 양식 — 작고 직각인 박스, 각 줄 [선 견본 ──][글씨].
   * lg.size=글씨 크기, lg.swatch=선 견본 길이(둘 다 mm, 없으면 기본). 박스는 실제 글씨 폭에
   * 맞춰 딱 맞게(auto-fit). 텍스트 자간은 현행 대비 +50%(요구). 선 견본은 dash로 스타일 표현. */
  function renderLegendBox(g: SVGGElement, lg: Legend, x0: number, y0: number, obj: Plane, li: number) {
    const renderGraphLabel = graphLabelRenderer(obj)
    const color = grayHex(obj.strokeLevel)
    const sw = obj.strokeWidth || 0.3
    // 기본값을 평가원 양식에 맞게 작게(종전보다 축소).
    const size = finite(lg.size) && lg.size > 0 ? lg.size : 2.2
    const swatch = finite(lg.swatch) && lg.swatch > 0 ? lg.swatch : size * 2.4
    const pad = finite(lg.pad) && lg.pad >= 0 ? lg.pad : size * 0.5
    const rowH = size * 1.5,
      gap = size * 0.55
    const ls = size * 0.18 // 자간(+50% 느낌): 글자 사이를 벌린다(요구).
    const rows = lg.rows
    const sourceSwatch =
      !!obj.reconstruction?.schema && lg.frame !== true && rows.length === 1 && rows[0].text === '' && pad === 0
    const framed = lg.frame === true || (lg.frame !== false && !obj.reconstruction?.schema)
    // 박스 폭 = 여백 + 견본 + 간격 + 가장 넓은 글씨 폭(자간 반영) + 여백.
    let maxText = 0
    rows.forEach((r) => {
      const t = String(r.text || '')
      const measured = isExamStyle(obj)
        ? (measureGraphLabel(
            t,
            EXAM_STYLE.label,
            graphLabelUpright(obj, obj.graphStyle?.descriptionLayout ? true : undefined),
            obj.labelWeight ?? 400,
            true,
          ).w *
            size) /
          EXAM_STYLE.label
        : measureGraphLabel(
            t,
            size,
            !!obj.reconstruction,
            obj.labelWeight ?? 400,
            obj.reconstruction?.labelSizeMode === 'source-height',
          ).w
      const w = measured + ls * Math.max(0, t.replace(/\s/g, '').length - 1)
      if (w > maxText) maxText = w
    })
    const boxW = pad * 2 + swatch + gap + maxText
    const boxH = pad * 2 + rowH * rows.length
    const rect = svg('rect', {
      x: x0,
      y: sourceSwatch ? y0 - rowH / 2 : y0,
      width: boxW,
      height: boxH,
      fill: '#ffffff',
      'fill-opacity': framed ? '0.9' : '0',
      stroke: framed ? color : 'none',
      'stroke-width': sw * 0.5,
    })
    // 직각 박스(요구): rx 제거.
    if (finite(li)) rect.setAttribute('data-legend', String(li)) // 미리보기 드래그 이동용
    g.appendChild(rect)
    rows.forEach((r, i) => {
      const cy = sourceSwatch ? y0 : y0 + pad + rowH * i + rowH / 2
      const l = svg('line', {
        x1: x0 + pad,
        y1: cy,
        x2: x0 + pad + swatch,
        y2: cy,
        stroke: color,
        'stroke-width': r.strokeWidth ?? sw * 1.3,
        'stroke-linecap': 'round',
      })
      if (Array.isArray(r.dash) && r.dash.length === 2 && (r.dash[0] || r.dash[1])) {
        l.setAttribute('stroke-dasharray', `${r.dash[0]} ${r.dash[1]}`)
      }
      if (r.lineVisible !== false) g.appendChild(l)
      if (r.markerShape && r.markerShape !== 'none')
        g.appendChild(
          graphMarker(
            x0 + pad + swatch / 2,
            cy,
            r.markerShape,
            r.markerSize !== undefined && r.markerSize > 0 ? r.markerSize : size * 0.25,
            r.markerStrokeWidth !== undefined && r.markerStrokeWidth > 0 ? r.markerStrokeWidth : sw,
            color,
          ),
        )
      const lbl = renderGraphLabel(String(r.text || ''), {
        x: x0 + pad + swatch + gap,
        y: cy,
        size,
        color,
        anchor: 'start',
        vAlign: 'middle',
        halo: false,
        upright: obj.graphStyle?.descriptionLayout ? true : undefined,
      })
      if (lbl) {
        if (finite(li)) lbl.setAttribute('data-legend-text', `${li}:${i}`)
        // 자간 +50%(요구): formula/한글 런의 <text>에 letter-spacing 적용(textContent 기반이라 반영됨).
        lbl
          .querySelectorAll('text')
          .forEach((t) =>
            t.setAttribute('letter-spacing', String(isExamStyle(obj) ? EXAM_STYLE.label * 0.18 : ls)),
          )
        g.appendChild(lbl)
      }
    })
  }

  return function drawAnnotations({
    g,
    obj,
    worldX0,
    worldY0,
    boxFrame,
    sw,
    color,
    nameSize,
    tIn,
    tickColor,
    tickSw,
    addLine,
  }: Frame) {
    const P = obj,
      left = obj.x,
      right = obj.x + obj.w,
      top = obj.y,
      bottom = obj.y + obj.h
    const renderGraphLabel = graphLabelRenderer(obj)
    // ----- '표시' 레이어(요구 ③): 곡선에 종속되지 않는 독립 주석 -----
    // 전부 평면 객체에 math 좌표로 저장되고 여기서 P로 world 변환 → 평면을 리사이즈해도 함께 따라온다.
    // 표시점 ●, 수선의 발(축까지 점선), 화살촉, 가이드라인(두 점 점선), 범례(선 견본+글씨) 박스.
    const arrowLength = obj.axisArrowLength ?? sw * 9
    const annColor = grayHex(obj.strokeLevel)
    const annSw = obj.strokeWidth || 0.3
    const styleGuide = (line: SVGLineElement, override: Stroke) => {
      const hasOverride =
        override &&
        (['strokeWidth', 'dashLength', 'dashGap', 'strokeLevel'] as const).some((key) => finite(override[key]))
      const style = hasOverride ? { ...obj.guideStyle, ...override } : obj.guideStyle
      if (!style) return
      if (finite(style.strokeWidth) && style.strokeWidth > 0)
        line.setAttribute('stroke-width', String(style.strokeWidth))
      if (finite(style.strokeLevel)) line.setAttribute('stroke', grayHex(style.strokeLevel))
      if (style.dashLength === 0 || style.dashGap === 0) {
        line.removeAttribute('stroke-dasharray')
        line.setAttribute('stroke-linecap', 'butt')
      } else if (
        finite(style.dashLength) &&
        style.dashLength > 0 &&
        finite(style.dashGap) &&
        style.dashGap > 0
      ) {
        line.setAttribute('stroke-dasharray', `${style.dashLength} ${style.dashGap}`)
        line.setAttribute('stroke-linecap', 'butt')
      }
      line.setAttribute('data-graph-guide', '')
    }
    const wmX = (mx: number) => worldXFromMathX(P, mx),
      wmY = (my: number) => worldYFromMathY(P, my)
    // 수선의 발: 점 (x,y)에서 두 축으로 점선을 내린다(곡선 불필요 — 자유 표시점에서도 동작).
    ;(obj.annGuides || []).forEach((p, index) => {
      if (!p || !finite(p.x) || !finite(p.y)) return
      const wx = wmX(p.x),
        wy = wmY(p.y)
      const seg = (x1: number, y1: number, x2: number, y2: number) => {
        const l = svg('line', {
          'data-display-kind': 'guide',
          'data-display-index': String(index),
          x1,
          y1,
          x2,
          y2,
          stroke: annColor,
          'stroke-width': annSw * 0.55,
          'stroke-dasharray': '0.54 0.42',
          'stroke-linecap': 'round',
        })
        styleGuide(l, p)
        g.appendChild(l)
      }
      if (Math.abs(wy - worldY0) > 1e-6) seg(wx, wy, wx, worldY0) // → x축(수직)
      if (Math.abs(wx - worldX0) > 1e-6) seg(wx, wy, worldX0, wy) // → y축(수평)
    })
    // 가이드라인: 두 점을 잇는 점선(수선의 발보다 대시가 큼 — 안내선 성격).
    ;(obj.guideLines || []).forEach((gl, index) => {
      if (!gl || !finite(gl.x1)) return
      const l = svg('line', { 'data-display-kind': 'guideline', 'data-display-index': String(index) })
      l.setAttribute('x1', String(wmX(gl.x1)))
      l.setAttribute('y1', String(wmY(gl.y1)))
      l.setAttribute('x2', String(wmX(gl.x2)))
      l.setAttribute('y2', String(wmY(gl.y2)))
      // 가이드라인: 수선의 발보다 더 촘촘하고 얇게(요구 2, 평가원 양식).
      l.setAttribute('stroke', annColor)
      l.setAttribute('stroke-width', String(annSw * 0.45))
      l.setAttribute('stroke-dasharray', '0.45 0.35')
      l.setAttribute('stroke-linecap', 'round')
      styleGuide(l, gl)
      g.appendChild(l)
    })
    // 화살촉: (x,y)=곡선 위 지점, (dx,dy)=그 지점 접선(요구 5, 클릭 한 번). 옛 데이터(tx,ty)도 호환.
    // 클릭한 지점이 화살촉의 '정중앙'에 오도록 촉을 진행 방향으로 길이 절반만큼 앞당긴다(요구 4).
    ;(obj.annArrows || []).forEach((a, index) => {
      if (!a || !finite(a.x) || !finite(a.y)) return
      const cx = wmX(a.x),
        cy = wmY(a.y)
      let dx, dy
      if (finite(a.dx) && finite(a.dy)) {
        dx = a.dx
        dy = a.dy
      } else {
        dx = cx - wmX(finite(a.tx) ? a.tx : a.x - 1)
        dy = cy - wmY(finite(a.ty) ? a.ty : a.y)
      }
      const len = Math.hypot(dx, dy) || 1
      dx /= len
      dy /= len
      // 방향표시 화살표(표시 탭)는 기존 화살촉(makeArrowHead)을 그대로 쓴다 — 좌표축 화살표만
      // smoothArrowHead(요구 5)로 바뀌었고, 이 화살표·직선 끝 화살표는 원래 것을 유지한다.
      const headSw = annSw * 1.75,
        headLen = headSw * 4.5 // makeArrowHead의 length와 동일
      // 클릭 지점이 화살촉 정중앙(요구 4) — 촉을 진행방향으로 절반 앞당긴다.
      const head = isExamStyle(obj)
        ? smoothArrowHead(
            cx + (dx * arrowLength) / 2,
            cy + (dy * arrowLength) / 2,
            dx,
            dy,
            arrowLength / (1.1551 * 6),
            annColor,
          )
        : makeArrowHead(cx + (dx * headLen) / 2, cy + (dy * headLen) / 2, dx, dy, headSw, annColor)
      head.setAttribute('data-display-kind', 'arrow')
      head.setAttribute('data-display-index', String(index))
      g.appendChild(head)
    })
    // 표시점: 검은 원(반지름 = 선 굵기 연동, 계열 표시점과 동일 식).
    ;(obj.annMarkers || []).forEach((p, index) => {
      if (!p || !finite(p.x) || !finite(p.y)) return
      const c = svg('circle', {
        'data-display-kind': 'marker',
        'data-display-index': String(index),
        cx: wmX(p.x),
        cy: wmY(p.y),
        r: obj.markerSize || markerRadius(annSw),
        fill: annColor,
        stroke: 'none',
      })
      g.appendChild(c)
    })
    // 라벨러 표시점(요구 ⑥): 점 + A·B·C… 라벨. 라벨은 점에서 dist(mm)만큼 angle(도, 0=오른쪽,
    // +=반시계) 방향에 놓인다. 화면 y는 아래로 증가하므로 반시계로 보이려면 dy를 -sin으로 뒤집는다.
    ;(obj.annLabelPoints || []).forEach((lp, li) => {
      if (!lp || !finite(lp.x) || !finite(lp.y)) return
      const wx = wmX(lp.x),
        wy = wmY(lp.y)
      const c = svg('circle', {
        cx: wx,
        cy: wy,
        r: obj.markerSize || markerRadius(annSw),
        fill: annColor,
        stroke: 'none',
      })
      if (finite(li)) c.setAttribute('data-labelpt', String(li)) // 미리보기 드래그용(향후)
      g.appendChild(c)
      const dist = finite(lp.dist) ? lp.dist : 5
      const angleDeg = finite(lp.angle) ? lp.angle : 45
      const rad = (angleDeg * Math.PI) / 180
      const lx = wx + Math.cos(rad) * dist,
        ly = wy - Math.sin(rad) * dist
      const size = finite(lp.size) ? lp.size : 5.29 // 15pt ≈ 5.29mm
      // 점 이름(A·B·C…)은 변수가 아니라 이름표 — 기울임 없이 정자로 쓴다(요구).
      const lbl = renderGraphLabel(String(lp.text ?? ''), {
        x: lx,
        y: ly,
        size,
        color: annColor,
        anchor: 'middle',
        vAlign: 'middle',
        halo: true,
        upright: true,
        haloRatio: obj.haloRatio,
        weight: obj.labelWeight,
      })
      if (lbl) {
        lbl.setAttribute('data-labelpoint-text', String(li))
        g.appendChild(lbl)
      }
    })
    // 범례 박스: 선 견본 + 글씨 여러 줄. anchor(x,y)=박스 좌상단(math). 크기는 world mm.
    ;(obj.legends || []).forEach((lg, li) => {
      if (!lg || !Array.isArray(lg.rows) || !lg.rows.length) return
      renderLegendBox(g, lg, wmX(lg.x), wmY(lg.y), obj, li)
    })

    // Opposite-side frame ticks are explicit; ordinary boxed exams use bottom/left.
    if (boxFrame && obj.showTicks)
      for (const line of [...g.querySelectorAll('line')]) {
        if (Number(line.getAttribute('stroke-width')) !== tickSw) continue
        const x1 = Number(line.getAttribute('x1')),
          x2 = Number(line.getAttribute('x2')),
          y1 = Number(line.getAttribute('y1')),
          y2 = Number(line.getAttribute('y2'))
        if (obj.boxTickTop === true && x1 === x2 && y2 === bottom && y1 < bottom)
          addLine(x1, top, x1, top + tIn, tickColor, tickSw)
        else if (obj.boxTickRight === true && !obj.y2?.enabled && y1 === y2 && x1 === left && x2 > left)
          addLine(right - tIn, y1, right, y1, tickColor, tickSw)
      }

    // ----- rotation: whole plane turns about its bbox center -----
    const rot = obj.rotation ?? 0
    if (rot) {
      const cx = obj.x + obj.w / 2,
        cy = obj.y + obj.h / 2
      g.setAttribute('transform', `rotate(${rot} ${cx} ${cy})`)
    }
    ;(obj.graphAnnotations || []).forEach((annotation) => {
      if (!annotation || !finite(annotation.x) || !finite(annotation.y)) return
      const x = worldXFromMathX(P, annotation.x)
      const y = annotation.axis === 'y2' ? worldYFromMathY2(P, annotation.y) : worldYFromMathY(P, annotation.y)
      if (annotation.kind === 'point' && annotation.endStyle !== 'none') {
        const pointSw =
          annotation.strokeWidth !== undefined && annotation.strokeWidth > 0 ? annotation.strokeWidth : sw
        const dot = svg('circle', {
          cx: x,
          cy: y,
          r:
            annotation.markerSize !== undefined && annotation.markerSize > 0
              ? annotation.markerSize
              : Math.max(pointSw * 1.6, 0.5),
          stroke: color,
          'stroke-width': pointSw,
          fill:
            annotation.endStyle === 'open'
              ? '#fff'
              : finite(annotation.fillLevel)
                ? grayHex(annotation.fillLevel)
                : color,
        })
        g.appendChild(dot)
        dot.setAttribute('data-graph-annotation-shape', annotation.id || '')
        dot.setAttribute('data-graph-annotation-kind', annotation.kind)
      }
      if (
        (annotation.kind === 'leader' || annotation.kind === 'arrow') &&
        finite(annotation.to?.x) &&
        finite(annotation.to?.y)
      ) {
        const tx = worldXFromMathX(P, annotation.to.x)
        const ty =
          annotation.axis === 'y2' ? worldYFromMathY2(P, annotation.to.y) : worldYFromMathY(P, annotation.to.y)
        const width =
          finite(annotation.strokeWidth) && annotation.strokeWidth > 0 ? annotation.strokeWidth : sw * 0.7
        const line = svg('line', {
          x1: x,
          y1: y,
          x2: tx,
          y2: ty,
          stroke: color,
          'stroke-width': width,
          'data-graph-annotation-shape': annotation.id || '',
          'data-graph-annotation-kind': annotation.kind,
        })
        g.appendChild(line)
        const length = Math.hypot(tx - x, ty - y)
        if (annotation.kind === 'arrow' && length > 1e-9)
          g.appendChild(
            isExamStyle(obj)
              ? smoothArrowHead(tx, ty, (tx - x) / length, (ty - y) / length, arrowLength / (1.1551 * 6), color)
              : makeArrowHead(tx, ty, (tx - x) / length, (ty - y) / length, width * 1.75, color),
          )
      }
      if (annotation.kind === 'guide') {
        const line = svg('line', { x1: x, y1: y })
        const endpoint = finite(annotation.to?.x) && finite(annotation.to?.y) ? annotation.to : undefined
        line.setAttribute(
          'x2',
          String(endpoint ? wmX(endpoint.x) : annotation.orientation === 'horizontal' ? worldX0 : x),
        )
        line.setAttribute(
          'y2',
          String(
            endpoint
              ? annotation.axis === 'y2'
                ? worldYFromMathY2(P, endpoint.y)
                : wmY(endpoint.y)
              : annotation.orientation === 'horizontal'
                ? y
                : worldY0,
          ),
        )
        line.setAttribute('stroke', color)
        line.setAttribute('stroke-width', String(sw * 0.55))
        line.setAttribute('data-graph-annotation-shape', annotation.id || '')
        line.setAttribute('data-graph-annotation-kind', annotation.kind)
        styleGuide(line, annotation)
        g.appendChild(line)
      }
      const label = renderGraphLabel(annotation.displayText ?? annotation.text, {
        x,
        y,
        size: annotation.fontSize || annotation.size || nameSize,
        sourceHeight: annotation.labelSizeMode === 'source-height' ? true : undefined,
        anchor: 'middle',
        vAlign: 'middle',
        orientation: annotation.orientation,
        haloRatio: obj.haloRatio,
        weight: annotation.fontWeight ?? obj.labelWeight,
        upright: obj.graphStyle?.descriptionLayout && annotation.labelRole === 'name' ? true : undefined,
      })
      if (label) {
        label.setAttribute('data-graph-annotation', annotation.id || '')
        g.appendChild(label)
      }
    })
    return g
  }
}
