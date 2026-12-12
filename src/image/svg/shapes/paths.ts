import { identify, listed, svg } from './elements'
import { LINE_ARROW_OPTS } from './line-geometry'
import type { Curve, Point, Polyline, ShapePorts } from './model'

export function cutBorder(points: readonly Point[], cuts: ReadonlySet<number>) {
  // 자른 변 바로 다음 점부터 시작해야 꼭짓점의 선 이음이 끊기지 않는다.
  const n = points.length
  let start = 0
  while (start < n && !cuts.has((start - 1 + n) % n)) start++
  let d = '',
    open = false
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n
    if (cuts.has(i)) {
      open = false
      continue
    }
    const a = points[i],
      b = points[(i + 1) % n]
    if (!open) {
      d += `M${a.x} ${a.y}`
      open = true
    }
    d += `L${b.x} ${b.y}`
  }
  return d
}

function cutPiece(obj: Polyline, cuts: Set<number>, color: string, stroke: number, ports: ShapePorts) {
  const group = identify(svg('g'), obj.id)
  const fill = ports.resolveFill(obj)
  const pts = obj.points
  group.appendChild(svg('polygon', { points: listed(pts), fill, stroke: 'none' }))
  // 조각끼리 맞닿는 이음매에 채움색으로 화면 1px 선을 긋는다.
  if (fill !== 'transparent' && fill !== 'none') {
    const d = [...cuts]
      .map((i) => {
        const a = pts[i],
          b = pts[(i + 1) % pts.length]
        return `M${a.x} ${a.y}L${b.x} ${b.y}`
      })
      .join('')
    const seam = svg('path', {
      d,
      fill: 'none',
      stroke: fill,
      'stroke-width': '1',
      'vector-effect': 'non-scaling-stroke',
    })
    seam.dataset.cutSeam = ''
    group.appendChild(seam)
  }
  const d = cutBorder(pts, cuts)
  if (d) {
    const border = svg('path', { d, fill: 'none', stroke: color, 'stroke-width': stroke })
    ports.applyDash(border, obj)
    border.dataset.cutBorder = ''
    group.appendChild(border)
  }
  return group
}

function direction(a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy)
  return len > 0 ? { x: dx / len, y: dy / len } : null
}

// 원본의 첫 점과 끝 점은 화살촉에 쓰고, 선의 끝은 촉의 홈까지 당긴다.
export function openPolyline(pts: readonly Point[], head: Polyline['arrowHead'], width: number) {
  const n = pts.length
  const end = (head === 'end' || head === 'both') && n >= 2 ? direction(pts[n - 2], pts[n - 1]) : null
  const start = (head === 'start' || head === 'both') && n >= 2 ? direction(pts[0], pts[1]) : null
  const draw = pts.slice()
  const shift = width * 4.5 * 0.7
  if (end) draw[n - 1] = { x: pts[n - 1].x - end.x * shift, y: pts[n - 1].y - end.y * shift }
  if (start) draw[0] = { x: pts[0].x + start.x * shift, y: pts[0].y + start.y * shift }
  return { draw, start, end }
}

function renderPolyline(obj: Polyline, ports: ShapePorts) {
  const sw = obj.strokeWidth ?? 0.2,
    color = ports.grayHex(obj.strokeLevel)
  const pts = obj.points || [],
    n = pts.length
  if (obj.markerOnly === true) {
    const group = svg('g')
    const size = obj.markerSize
    const r = (size !== undefined && Number.isFinite(size) && size > 0 ? size : sw * 4) / 2
    for (const p of pts)
      group.appendChild(
        svg('circle', {
          cx: p.x,
          cy: p.y,
          r,
          fill: obj.markerOpen ? '#ffffff' : color,
          stroke: color,
          'stroke-width': sw,
        }),
      )
    return identify(group, obj.id)
  }

  const rounded = obj.rounded === true && n >= 3
  const radius = obj.cornerRadius ?? 10
  if (obj.closed === true) {
    if (!rounded && n >= 3 && Array.isArray(obj.cutEdges) && obj.cutEdges.length) {
      const cuts = new Set<number>(obj.cutEdges.filter((i) => Number.isInteger(i) && i >= 0 && i < n))
      if (cuts.size) return cutPiece(obj, cuts, color, sw, ports)
    }
    const shape = rounded
      ? svg('path', { d: ports.roundedPolylinePath(pts, radius, true) })
      : svg('polygon', { points: listed(pts) })
    shape.setAttribute('fill', ports.resolveFill(obj))
    shape.setAttribute('stroke', color)
    shape.setAttribute('stroke-width', String(sw))
    ports.applyDash(shape, obj)
    return identify(shape, obj.id)
  }

  const head = obj.arrowHead ?? 'none'
  const { draw, start, end } = openPolyline(pts, head, sw)
  const paint = { fill: 'none', stroke: color, 'stroke-width': sw }
  const shape = rounded
    ? svg('path', { d: ports.roundedPolylinePath(draw, radius, false), ...paint })
    : svg('polyline', { points: listed(draw), ...paint })
  ports.applyDash(shape, obj)
  if (head === 'none' || n < 2) return identify(shape, obj.id)

  const group = identify(svg('g'), obj.id)
  group.appendChild(shape)
  const arrow = (tip: Point, x: number, y: number) =>
    group.appendChild(ports.makeArrowHead(tip.x, tip.y, x, y, sw, color, LINE_ARROW_OPTS))
  if (end) arrow(pts[n - 1], end.x, end.y)
  if (start) arrow(pts[0], -start.x, -start.y)
  if (head === 'center') {
    const m = ports.polylineMidpoint(pts)
    const flip = obj.arrowVariant === 'left' ? -1 : 1
    if (m) arrow(m, m.dx * flip, m.dy * flip)
  }
  return group
}

function pathSampler(el: SVGPathElement, length: number) {
  const point = (d: number) => el.getPointAtLength(Math.max(0, Math.min(length, d)))
  return (d: number) => {
    const p = point(d),
      q = point(d + 0.4)
    const vx = q.x - p.x,
      vy = q.y - p.y,
      len = Math.hypot(vx, vy) || 1
    return { x: p.x, y: p.y, tx: vx / len, ty: vy / len }
  }
}
type Sample = ReturnType<ReturnType<typeof pathSampler>>

// 정체 전선은 반원과 삼각을 서로 반대쪽에, 폐색 전선은 같은 쪽에 번갈아 놓는다.
function frontSymbol(p: Sample, side: number, size: number, cold: boolean, color: string, stroke: number) {
  const sx = p.ty * side,
    sy = -p.tx * side
  const attrs = { fill: color, stroke: color, 'stroke-width': stroke * 0.5 }
  if (cold) {
    const a = { x: p.x - p.tx * size * 0.6, y: p.y - p.ty * size * 0.6 }
    const b = { x: p.x + p.tx * size * 0.6, y: p.y + p.ty * size * 0.6 }
    const tip = { x: p.x + sx * size, y: p.y + sy * size }
    return svg('polygon', { points: listed([a, tip, b]), ...attrs })
  }
  const r = size * 0.6
  const a = { x: p.x - p.tx * r, y: p.y - p.ty * r },
    b = { x: p.x + p.tx * r, y: p.y + p.ty * r }
  const sweep = p.tx * sy - p.ty * sx > 0 ? 1 : 0
  return svg('path', { d: `M ${a.x} ${a.y} A ${r} ${r} 0 0 ${sweep} ${b.x} ${b.y}`, ...attrs })
}

function inlineLabel(
  group: SVGGElement,
  p: Sample,
  text: string,
  size: number,
  type: string | undefined,
  ports: ShapePorts,
) {
  // 등치선 값은 접선과 나란히 두되 아래위가 뒤집히지 않도록 각도를 맞춘다.
  let deg = (Math.atan2(p.ty, p.tx) * 180) / Math.PI
  if (deg > 90) deg -= 180
  else if (deg < -90) deg += 180
  const halfW = size * 0.34 * text.length + size * 0.18
  const transform = `rotate(${deg},${p.x},${p.y})`
  group.appendChild(
    svg('rect', {
      x: p.x - halfW,
      y: p.y - size * 0.62,
      width: halfW * 2,
      height: size * 1.24,
      fill: '#ffffff',
      transform,
    }),
  )
  const label = svg('text', {
    x: p.x,
    y: p.y + size * ports.LABEL_OPTICAL_CENTER_EM,
    fill: ports.LABEL_INK,
    'font-size': size,
    'text-anchor': 'middle',
    transform,
  })
  ports.applyObjectLabelFont(label, type, 'label')
  ports.fillTextWithRomanRuns(label, text)
  group.appendChild(label)
}

function renderCurve(obj: Curve, ports: ShapePorts) {
  const closed = obj.closed === true && (obj.points || []).length >= 3
  const el = svg('path', {
    d: closed ? ports.catmullRomClosedPath(obj.points) : ports.catmullRomPath(obj.points),
    fill: closed ? (obj.fillNone ? 'transparent' : ports.resolveFill(obj)) : 'none',
    stroke: ports.grayHex(obj.strokeLevel),
    'stroke-width': obj.strokeWidth,
  })
  ports.applyDash(el, obj)
  identify(el, obj.id)
  if (!(obj.frontKind || obj.inlineLabel) || !(obj.points || []).length) return el
  const group = identify(svg('g'), obj.id)
  group.appendChild(el)
  let length: number
  try {
    length = el.getTotalLength()
  } catch {
    return group
  }
  if (!(length > 0)) return group
  const sample = pathSampler(el, length)
  const sw = obj.strokeWidth ?? 0.2
  if (obj.frontKind) {
    const kind = obj.frontKind
    const color = ports.grayHex(obj.strokeLevel)
    const gap =
      obj.frontGap !== undefined && Number.isFinite(obj.frontGap) && obj.frontGap > 1 ? obj.frontGap : 7
    const size =
      obj.frontSize !== undefined && Number.isFinite(obj.frontSize) && obj.frontSize > 0
        ? obj.frontSize
        : gap * 0.34
    const side = obj.flipSide ? -1 : 1
    let k = 0
    for (let d = gap * 0.6; d <= length - size; d += gap, k++) {
      const alternate = k % 2 === 1
      const warm = kind === 'warm' || ((kind === 'stationary' || kind === 'occluded') && alternate)
      const edge = kind === 'stationary' && alternate ? -side : side
      group.appendChild(frontSymbol(sample(d), edge, size, !warm, color, sw))
    }
  }
  if (obj.inlineLabel) {
    const t =
      obj.inlineLabelT !== undefined && Number.isFinite(obj.inlineLabelT)
        ? Math.max(0, Math.min(1, obj.inlineLabelT))
        : 0.5
    inlineLabel(
      group,
      sample(length * t),
      String(obj.inlineLabel),
      obj.inlineLabelSize || Math.max(2.2, sw * 7),
      obj.labelType,
      ports,
    )
  }
  return group
}

export function pathRenderers(ports: ShapePorts) {
  return {
    renderPolyline: (obj: Polyline) => renderPolyline(obj, ports),
    renderCurve: (obj: Curve) => renderCurve(obj, ports),
  }
}
