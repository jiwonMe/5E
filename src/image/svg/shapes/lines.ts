import { identify, listed, svg } from './elements'
import {
  arrowPositions,
  dimensionSize,
  LINE_ARROW_OPTS,
  lineBody,
  lineBounds,
  lineStyle,
  wavePath,
} from './line-geometry'
import type { Line, Point, ShapePorts } from './model'

function dimensionHead({ arrowShape, arrowLenMul }: Line) {
  const length =
    arrowLenMul !== undefined && Number.isFinite(arrowLenMul) && arrowLenMul > 0 ? arrowLenMul : undefined
  if (arrowShape === 'exam') return { shape: 'exam', lenMul: length }
  return length ? { ...LINE_ARROW_OPTS, lenMul: length, widthMul: length * 0.4 } : LINE_ARROW_OPTS
}

type Dimensions = {
  obj: Line
  style: ReturnType<typeof lineStyle>
  color: string
  nx: number
  ny: number
  gapApplied: boolean
}

function addDimensions(
  group: SVGGElement,
  { obj, style, color, nx, ny, gapApplied }: Dimensions,
  ports: ShapePorts,
) {
  const { stroke, mode, scale } = style
  const { p1, p2 } = obj
  const mx = (p1.x + p2.x) / 2,
    my = (p1.y + p2.y) / 2
  const defaultHalf = Math.max(stroke * 4, 1.2)
  const half =
    mode === 'lengthArrow' && obj.capHalf !== undefined && Number.isFinite(obj.capHalf) && obj.capHalf > 0
      ? obj.capHalf
      : defaultHalf
  const addCap = ({ x, y }: Point) =>
    group.appendChild(
      svg('line', {
        x1: x - ny * half,
        y1: y + nx * half,
        x2: x + ny * half,
        y2: y - nx * half,
        stroke: color,
        'stroke-width': stroke,
      }),
    )
  const size = dimensionSize(obj, stroke)
  const baseline = my + size * ports.LABEL_OPTICAL_CENTER_EM

  if (mode === 'scaleBar') {
    if (scale === 'alt') {
      const thickness = Math.max(stroke * 3, 0.9)
      const mid = { x: mx, y: my }
      function band(a: Point, b: Point, fill: string) {
        const points = listed([
          { x: a.x - ny * thickness, y: a.y + nx * thickness },
          { x: b.x - ny * thickness, y: b.y + nx * thickness },
          { x: b.x + ny * thickness, y: b.y - nx * thickness },
          { x: a.x + ny * thickness, y: a.y - nx * thickness },
        ])
        group.appendChild(svg('polygon', { points, stroke: color, 'stroke-width': stroke, fill }))
      }
      band(p1, mid, color)
      band(mid, p2, '#ffffff')
    } else if (scale === 'bars') {
      addCap(p1)
      addCap(p2)
    }

    // 축척 라벨은 막대의 법선 반대쪽으로 띄운다.
    if (obj.dimensionLabel) {
      const gap = defaultHalf + size * 0.9
      const label = svg('text', {
        x: mx + ny * gap,
        y: my - nx * gap + size * ports.LABEL_OPTICAL_CENTER_EM,
        fill: ports.LABEL_INK,
        'font-size': size,
        'text-anchor': 'middle',
      })
      ports.applyObjectLabelFont(label, obj.labelType, 'label')
      ports.fillTextWithRomanRuns(label, obj.dimensionLabel)
      group.appendChild(label)
    }
    return
  }

  if (style.leftBar) addCap(p1)
  if (style.rightBar) addCap(p2)
  const text = obj.dimensionLabel || 'd'
  const label = svg('text', { x: mx, y: baseline, fill: ports.LABEL_INK, 'font-size': size })
  ports.applyObjectLabelFont(label, obj.labelType)
  label.setAttribute('text-anchor', 'middle')
  ports.fillTextWithRomanRuns(label, text)
  // 바탕이 빗금·회색일 수 있으므로 선을 이미 끊었다면 흰 테두리는 기본으로 끈다.
  ports.applyGlyphHalo(label, size, obj.haloRatio ?? (gapApplied ? 0 : ports.DIM_HALO_RATIO))
  if (obj.labelBg) {
    const bg = ports.makeLabelKnockout([text], mx, baseline, size, {
      anchor: 'middle',
      fontFamily: label.getAttribute('font-family') || undefined,
      fontStyle: label.getAttribute('font-style') || undefined,
      fontWeight: label.getAttribute('font-weight') || undefined,
    })
    if (bg) group.appendChild(bg)
  }
  // AI 길이 표시의 글자는 자체 편집 라벨로 따로 그린다.
  if (!obj.aiDimensionLine) group.appendChild(label)
}

export function lineRenderers(ports: ShapePorts) {
  function renderLine(obj: Line) {
    const style = lineStyle(obj)
    const { mode, stroke } = style
    const color = ports.grayHex(obj.strokeLevel)
    const dx = obj.p2.x - obj.p1.x,
      dy = obj.p2.y - obj.p1.y
    const length = Math.sqrt(dx * dx + dy * dy)
    const nx = length ? dx / length : 0,
      ny = length ? dy / length : 0

    let body: SVGElement[]
    let gapApplied = false
    if (mode === 'wavyArrow' && length > 0) {
      const path = svg('path', {
        d: wavePath(obj, stroke, length, nx, ny),
        fill: 'none',
        stroke: color,
        'stroke-width': stroke,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
      ports.applyDash(path, obj)
      body = [path]
    } else {
      const plan = lineBody(obj, style, length, nx, ny, ports)
      gapApplied = plan.gapApplied
      body = plan.segments.map(({ x1, y1, x2, y2, dashed }) => {
        const line = svg('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': stroke })
        if (dashed) ports.applyDash(line, obj)
        return line
      })
    }

    const simple = mode === 'solid' || length === 0
    if (simple && body.length === 1) return ports.withLineLabel(identify(body[0], obj.id), obj)
    const group = identify(svg('g'), obj.id)
    for (const el of body) group.appendChild(el)
    if (!simple) {
      const head = mode === 'lengthArrow' ? dimensionHead(obj) : LINE_ARROW_OPTS
      for (const { tip, dx, dy } of arrowPositions(obj, style, nx, ny)) {
        group.appendChild(ports.makeArrowHead(tip.x, tip.y, dx, dy, stroke, color, head))
      }
      if (mode === 'scaleBar' || mode === 'lengthArrow')
        addDimensions(group, { obj, style, color, nx, ny, gapApplied }, ports)
    }
    return ports.withLineLabel(group, obj)
  }
  return { renderLine, getLineDecorationBounds: (obj: Line) => lineBounds(obj, ports) }
}
