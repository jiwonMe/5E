import { elementFactory } from '../core/elements'
import type { Point } from '../core/geometry'
import type { Axes, AngleArc, RightAngle, Labeler, AnnotationPorts } from './model'

export function createSvgAnnotations(
  {
    renderLeaderRoutes,
    deriveLabelLeaderGeometry,
    LABEL_INK,
    applyDash,
    grayHex,
    makeArrowHead,
    fillTextWithRomanRuns,
    applyObjectLabelFont,
    makeUprightLabel,
    renderLabelTypography,
    labelerTargetDots,
    renderFormula,
    measureFormula,
    DEFAULT_TEXT_FONT,
    OBJECT_LABEL_QUANTITY_FONT_FAMILY,
    EQUATION_FONT_STYLE,
    normalizeTextRuns,
    hasStyledTextRuns,
  }: AnnotationPorts,
  owner: () => Document = () => document,
) {
  const svg = elementFactory(owner)
  function renderAxes(obj: Axes) {
    const g = svg('g')
    if (obj.id) g.dataset.id = obj.id

    const body = svg('rect', { x: obj.x, y: obj.y, width: obj.w, height: obj.h, fill: 'transparent' })
    g.appendChild(body)

    const color = grayHex(obj.strokeLevel)
    const sw = obj.strokeWidth || 0.2
    const cx = obj.x + obj.w / 2
    const cy = obj.y + obj.h / 2
    const left = obj.x,
      right = obj.x + obj.w
    const top = obj.y,
      bottom = obj.y + obj.h

    const addLine = (x1: number, y1: number, x2: number, y2: number) => {
      const l = svg('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color, 'stroke-width': sw })
      g.appendChild(l)
    }

    const variant = obj.axisVariant || 'cross'
    const hasYArm = variant !== 'single'
    const bothSides = variant === 'cross'

    const headSw = sw * 1.5
    const head = headSw * 4.5

    addLine(bothSides ? left : cx, cy, right - head * 0.6, cy)
    if (hasYArm) addLine(cx, bothSides ? bottom : cy, cx, top + head * 0.6)

    g.appendChild(makeArrowHead(right, cy, 1, 0, headSw, color))
    if (hasYArm) g.appendChild(makeArrowHead(cx, top, 0, -1, headSw, color))

    if (obj.showTicks) {
      const step = Math.max(obj.tickSpacing || 5, 0.5)
      const tHalf = sw * 4

      for (let d = step; d <= obj.w / 2 - head * 0.6; d += step) {
        addLine(cx + d, cy - tHalf, cx + d, cy + tHalf)
        if (bothSides) addLine(cx - d, cy - tHalf, cx - d, cy + tHalf)
      }

      if (hasYArm) {
        for (let d = step; d <= obj.h / 2 - head * 0.6; d += step) {
          addLine(cx - tHalf, cy - d, cx + tHalf, cy - d)
          if (bothSides) addLine(cx - tHalf, cy + d, cx + tHalf, cy + d)
        }
      }
    }

    const labelSize = Math.max(sw * 14, 3)
    const addLabel = (text: string | undefined, lx: number, ly: number, anchor: string, baseline: string) => {
      if (!text) return
      const t = svg('text', { x: lx, y: ly, 'font-size': labelSize })
      applyObjectLabelFont(t, obj.labelType)
      t.setAttribute('fill', String(color))
      t.setAttribute('text-anchor', String(anchor))
      t.setAttribute('dominant-baseline', String(baseline))
      fillTextWithRomanRuns(t, text)
      g.appendChild(t)
    }
    addLabel(obj.labelX, right, cy + labelSize * 0.9, 'end', 'hanging')
    if (hasYArm) addLabel(obj.labelY, cx - labelSize * 0.5, top, 'end', 'hanging')

    const rot = obj.rotation ?? 0
    if (rot) g.setAttribute('transform', `rotate(${rot} ${cx} ${cy})`)

    return g
  }

  function renderAngleArc(obj: AngleArc) {
    const g = svg('g')
    if (obj.id) g.dataset.id = obj.id

    const vx = obj.x,
      vy = obj.y
    const r = Math.max(obj.radius || 0, 0.0001)
    const a0 = obj.startAngle || 0
    const sweep = obj.sweepAngle ?? 0
    const a1 = a0 + sweep
    const color = grayHex(obj.strokeLevel)
    const sw = obj.strokeWidth || 0.2

    const pt = (deg: number) => {
      const rad = (deg * Math.PI) / 180
      return { x: vx + r * Math.cos(rad), y: vy - r * Math.sin(rad) }
    }
    const p0 = pt(a0),
      p1 = pt(a1)
    const largeArc = Math.abs(sweep) > 180 ? 1 : 0

    const sweepFlag = sweep >= 0 ? 0 : 1

    const body = svg('path', {
      d: `M ${vx} ${vy} L ${p0.x} ${p0.y} ` + `A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${p1.x} ${p1.y} Z`,
      fill: 'transparent',
      stroke: 'none',
    })
    g.appendChild(body)

    const arc = svg('path', {
      d: `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${p1.x} ${p1.y}`,
      fill: 'none',
      stroke: color,
      'stroke-width': sw,
    })
    g.appendChild(arc)

    if (obj.showLabel !== false && obj.label) {
      const labelSize = Math.max(sw * 14, 3)
      const mid = a0 + sweep / 2
      const rad = (mid * Math.PI) / 180
      const lr = r + labelSize * 0.9
      const lx = vx + lr * Math.cos(rad)
      const ly = vy - lr * Math.sin(rad)
      if (obj.labelType !== 'label') {
        // 물리량(기본): 수식 엔진으로 렌더 — 입력은 theta_2 그대로 두고 화면만 θ₂로.
        // 그리스 이름·아래첨자(_)·위첨자(^)가 수식 객체와 동일하게 변환된다.
        // 글꼴은 물리량 라벨 정책 그대로 수식 글꼴(EQUATION = Latin Modern 이탤릭) —
        // 여기서 일반 텍스트 글꼴을 넘기면 θ가 정체 Θ로 나와 평가원 표기와 어긋난다.
        // renderFormula의 앵커는 top-left이므로 실측 폭/높이 절반만큼 되끌어 중앙 정렬.
        const fmFamily = obj.fontFamily || OBJECT_LABEL_QUANTITY_FONT_FAMILY
        const fm = measureFormula(obj.label, labelSize, {
          family: fmFamily,
          weight: 'normal',
          style: EQUATION_FONT_STYLE,
        })
        const fmEl = renderFormula({
          x: lx - fm.w / 2,
          y: ly - fm.h / 2,
          source: obj.label,
          fontSize: labelSize,
          fontFamily: fmFamily,
        })
        if (fmEl) g.appendChild(fmEl)
      } else {
        // "라벨"(정체) 종류: 일반 텍스트 경로 유지({romanN}·구간 세리프 처리 포함).
        const t = svg('text', { x: lx, y: ly, 'font-size': labelSize })
        applyObjectLabelFont(t, obj.labelType)
        t.setAttribute('fill', String(color))
        t.setAttribute('text-anchor', 'middle')
        t.setAttribute('dominant-baseline', 'middle')
        // 흰 테두리 — renderText와 동일 정책(기본 켜짐)
        if (obj.halo !== false) {
          t.setAttribute('paint-order', 'stroke')
          t.setAttribute('stroke', 'white')
          t.setAttribute('stroke-width', String(labelSize * 0.16))
          t.setAttribute('stroke-linejoin', 'round')
        }
        fillTextWithRomanRuns(t, obj.label)
        g.appendChild(t)
      }
    }

    return g
  }

  function renderRightAngle(obj: RightAngle) {
    const g = svg('g')
    if (obj.id) g.dataset.id = obj.id
    const color = grayHex(obj.strokeLevel)
    const sw = obj.strokeWidth || 0.2
    const size = Math.max(obj.size || 4, 0.1)
    const angle = ((obj.angle || 0) * Math.PI) / 180
    const side = (obj.orientation ?? 1) >= 0 ? 1 : -1
    const ux = Math.cos(angle),
      uy = Math.sin(angle)
    const vx = -uy * side,
      vy = ux * side
    const p0 = { x: obj.x, y: obj.y }
    const p1 = { x: p0.x + ux * size, y: p0.y + uy * size }
    const p2 = { x: p1.x + vx * size, y: p1.y + vy * size }
    const p3 = { x: p0.x + vx * size, y: p0.y + vy * size }

    const body = svg('polygon', {
      points: `${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}`,
      fill: 'transparent',
      stroke: 'none',
    })
    g.appendChild(body)

    const path = svg('path', {
      d: `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y}`,
      fill: 'none',
      stroke: color,
      'stroke-width': sw,
    })
    g.appendChild(path)
    return g
  }

  function renderLabeler(obj: Labeler, { leadersOnly = false } = {}) {
    const g = svg('g')
    if (obj.id) g.dataset.id = obj.id
    const color = grayHex(obj.strokeLevel)
    const sw = obj.strokeWidth || 0.2
    const a = obj.p1 || { x: 0, y: 0 }
    const b = obj.p2 || a
    const geometry = deriveLabelLeaderGeometry(obj)
    const { size, semantic, formula: fm, formulaSource: fmSource, formulaFont: fmFont } = geometry

    const pad =
      obj.labelGap !== undefined && Number.isFinite(obj.labelGap) && obj.labelGap >= 0
        ? obj.labelGap
        : size * 0.15 // 11-11: 글자와 조금 띄움

    const hw = geometry.label.bounds.w / 2 + pad,
      hh = geometry.label.bounds.h / 2 + pad

    const drawSeg = (from: Point, to: Point) => {
      const l = svg('line', {
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        stroke: color,
        'stroke-width': sw,
        'stroke-linecap': 'round',
      })
      applyDash(l, obj)
      g.appendChild(l)
    }
    const drawLeader = (from: Point) => {
      if (!from) return
      const dx = b.x - from.x,
        dy = b.y - from.y
      const dist = Math.hypot(dx, dy)
      const ux = dist ? dx / dist : 0,
        uy = dist ? dy / dist : 0
      const tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity
      const ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity
      const lead = dist - Math.min(tx, ty)

      if (!(lead > 0.05)) return false
      drawSeg(from, { x: from.x + ux * lead, y: from.y + uy * lead })
      return true
    }
    const drawTargetArrow = (anchor: Point, from: Point) => {
      if (obj.leaderArrowHead !== 'target') return
      const dx = anchor.x - from.x,
        dy = anchor.y - from.y,
        distance = Math.hypot(dx, dy)
      if (!(distance > 0.05)) return
      g.appendChild(makeArrowHead(anchor.x, anchor.y, dx / distance, dy / distance, sw, color))
    }
    if (obj.leaderRoutes?.length) {
      renderLeaderRoutes(g, geometry.routes, { color, sw, applyDash, obj })
    } else {
      const anchors = [a, obj.p3, ...(obj.extraAnchors || [])].filter((p): p is Point => Boolean(p))
      const elbow = obj.elbow
      if (elbow && Number.isFinite(elbow.x) && Number.isFinite(elbow.y)) {
        anchors.forEach((anchor) => {
          drawSeg(anchor, elbow)
          drawTargetArrow(anchor, elbow)
        })
        drawLeader(elbow)
      } else {
        anchors.forEach((anchor) => {
          if (drawLeader(anchor)) drawTargetArrow(anchor, b)
        })
      }
    }
    for (const dot of labelerTargetDots(obj)) {
      const c = svg('circle', { cx: dot.x, cy: dot.y, r: dot.r, fill: color, stroke: 'none' })
      c.dataset.labelerTargetDot = 'true'
      g.appendChild(c)
    }
    if (leadersOnly) return g

    if (semantic) {
      // 자동 라벨 글자는 선 색(strokeLevel)을 따르지 않고 검정(LABEL_INK)이다 — 일반 텍스트 경로와 같다.
      // 검토 대상(aiTargetReviewRequired)으로 표시된 것만 기존처럼 선 색을 따른다.
      const textInk = obj.aiAutoLabel === true && obj.aiTargetReviewRequired !== true ? LABEL_INK : color
      g.appendChild(renderLabelTypography(obj, b, textInk))
      return g
    }
    // 수식은 왼쪽 위 점을 기준으로 그리므로 폭·높이의 절반을 빼서 p2에 중심을 맞춘다.
    if (fm) {
      const fmEl = renderFormula({
        x: b.x - fm.w / 2,
        y: b.y - fm.h / 2,
        source: fmSource,
        fontSize: size,
        fontFamily: fmFont.family,
        fontWeight: fmFont.weight,
        italic: obj.italic === true,
      })
      if (fmEl) g.appendChild(fmEl)
      return g
    }
    // 일반 텍스트 라벨은 개별 글꼴 설정이 있으면 기본 글꼴보다 우선한다.
    // 팔레트로 삽입한 구간(Times 정체) styled run이 있으면 런 단위로 렌더한다(편집기
    // 미리보기와 일치). 없으면 일반 텍스트(구간 I/II/III 세리프 자동) 경로 그대로.
    const styled = hasStyledTextRuns(obj)
    const lbl = makeUprightLabel(obj.text, b.x, b.y, color, size, {
      labelBg: obj.labelBg,
      haloRatio: obj.haloRatio,
      fontFamily: obj.fontFamily || DEFAULT_TEXT_FONT,
      fontStyle: obj.italic === true ? 'italic' : 'normal',
      fontWeight: obj.fontWeight || 'normal',
      styled,
      runs: styled ? normalizeTextRuns(obj) : null,
    })
    if (lbl) g.appendChild(lbl)

    return g
  }

  return { renderAxes, renderAngleArc, renderRightAngle, renderLabeler }
}
