import type { Box, Item, ScenePorts, Id, Point } from './model'

// 한 번의 그리기 안에서 글자 크기와 측정 실패를 함께 기억한다. 손잡이를 추가한 다음
// 같은 글자를 다시 재면 선택한 글자 수만큼 브라우저가 배치를 다시 계산하게 된다.
export function geometry(ports: ScenePorts, scene: SVGGElement) {
  const elements = new Map<Id, SVGGraphicsElement>()
  const boxes = new Map<SVGGraphicsElement, { box: DOMRect } | { error: unknown }>()
  function element(id: Id) {
    const node = elements.get(id) ?? scene.querySelector<SVGGraphicsElement>(`[data-id="${id}"]`)
    if (node) elements.set(id, node)
    return node
  }
  function measure(node: SVGGraphicsElement) {
    let result = boxes.get(node)
    if (!result) {
      try {
        result = { box: node.getBBox() }
      } catch (error) {
        result = { error }
      }
      boxes.set(node, result)
    }
    if ('error' in result) throw result.error
    return result.box
  }
  function textBounds(o: Item, native: boolean): Box | null {
    const node = element(o.id)
    if (!node) return null
    try {
      const measured = native && ports.hasLabelTypography(o) ? ports.nativeLabelBounds(o) : null
      if (measured) return measured
      const b = ports.scaleBBoxForWidth(o, measure(node))
      return { x: b.x, y: b.y, w: b.width, h: b.height }
    } catch {
      return null
    }
  }
  function single(o: Item): Box | null {
    if (ports.isLabApparatus(o)) {
      const b = ports.labBBox(o)
      return bounds(corners(b).map((p) => ports.labWorldPoint(o, p)))
    }
    if (ports.isSized(o)) {
      const { x, y, w, h, rotation = 0 } = o
      if (!rotation) return { x, y, w, h }
      return bounds(corners(o).map((p) => ports.rotPt(p.x, p.y, x + w / 2, y + h / 2, rotation)))
    }
    if (ports.isText(o)) return textBounds(o, false)
    if (ports.hasPoints(o)) return bounds(o.points || [])
    switch (o.type) {
      case 'anglearc': {
        const r = o.radius || 0
        return { x: o.x - r, y: o.y - r, w: 2 * r, h: 2 * r }
      }
      case 'rightangle': {
        const size = Math.max(o.size || 4, 0.1),
          angle = ((o.angle || 0) * Math.PI) / 180
        const side = (o.orientation ?? 1) >= 0 ? 1 : -1
        const ux = Math.cos(angle),
          uy = Math.sin(angle),
          vx = -uy * side,
          vy = ux * side
        return bounds([
          o,
          { x: o.x + ux * size, y: o.y + uy * size },
          { x: o.x + (ux + vx) * size, y: o.y + (uy + vy) * size },
          { x: o.x + vx * size, y: o.y + vy * size },
        ])
      }
      case 'line':
      case 'circuit':
        return bounds([o.p1, o.p2])
      case 'labeler': {
        if (o.leaderRoutes?.length) return ports.deriveLabelLeaderGeometry(o).bounds
        const a = o.p1 || { x: 0, y: 0 },
          b = o.p2 || a
        const size = (o.labelSize || ports.DEFAULT_TEXT_SIZE_MM) * 0.7
        const metrics = ports.hasLabelTypography(o) ? ports.measureLabelTypography(o) : null
        const hw = metrics ? metrics.rotatedW / 2 : size,
          hh = metrics ? metrics.rotatedH / 2 : size
        const points = [
          ...ports.leaderRoutePoints(o.leaderRoutes),
          a,
          o.elbow,
          o.p3,
          ...(o.extraAnchors || []),
        ].filter((p) => p != null)
        for (const dot of ports.labelerTargetDots(o))
          points.push({ x: dot.x - dot.r, y: dot.y - dot.r }, { x: dot.x + dot.r, y: dot.y + dot.r })
        points.push({ x: b.x - hw, y: b.y - hh }, { x: b.x + hw, y: b.y + hh })
        return bounds(points)
      }
      default:
        return ports.geometry[o.type]?.(o) ?? null
    }
  }
  function combined(items: Item[]) {
    const points: Point[] = []
    for (const item of items) {
      const b = single(item)
      if (b) points.push(b, { x: b.x + b.w, y: b.y + b.h })
    }
    return bounds(points)
  }
  return { single, combined, textBounds }
}
export type Geometry = ReturnType<typeof geometry>

export function corners({ x, y, w, h }: Box) {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ]
}
export function bounds(points: readonly Point[]): Box | null {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const p of points) {
    if (p.x < left) left = p.x
    if (p.y < top) top = p.y
    if (p.x > right) right = p.x
    if (p.y > bottom) bottom = p.y
  }
  return Number.isFinite(left) ? { x: left, y: top, w: right - left, h: bottom - top } : null
}
