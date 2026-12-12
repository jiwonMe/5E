import { svg, type Item, type ScenePorts, type Point, type Box } from './model'

export const pointsText = (points: readonly Point[]) => points.map((p) => `${p.x},${p.y}`).join(' ')
export const boxRect = ({ x, y, w, h }: Box) => svg('rect', { x, y, width: w, height: h })
export function rotateBox(el: SVGElement, box: Box & { rotation?: number }) {
  if (box.rotation)
    el.setAttribute('transform', `rotate(${box.rotation} ${box.x + box.w / 2} ${box.y + box.h / 2})`)
}

// 확대해도 같은 12px 폭에서 선을 잡을 수 있게 한다. 실제 도형과 별도이므로 내보내기에 들어가지 않는다.
export function hitTwin(obj: Item, zoom: number, p: ScenePorts) {
  const width = 12 / zoom
  let twin: SVGGraphicsElement
  switch (obj.type) {
    case 'line':
      twin = svg('line', { x1: obj.p1.x, y1: obj.p1.y, x2: obj.p2.x, y2: obj.p2.y })
      break
    case 'polyline':
    case 'funcgraph':
    case 'curve':
      if (obj.type !== 'funcgraph' && obj.closed === true) return null
      twin =
        obj.type === 'polyline' ||
        (obj.type === 'funcgraph' && (obj.curveStyle === 'straight' || obj.sourceKind === 'points'))
          ? svg('polyline', { points: pointsText(obj.points || []) })
          : svg('path', { d: p.catmullRomPath(obj.points || []) })
      break
    case 'rect':
    case 'ellipse':
    case 'triangle':
    case 'image':
    case 'svgAsset':
    case 'axes':
    case 'coordplane':
    case 'optics':
    case 'apparatus':
      twin = boxRect(p.isLabApparatus(obj) ? p.labBBox(obj) : obj)
      rotateBox(twin, obj)
      break
    case 'anglearc':
    case 'rightangle': {
      const r = obj.type === 'anglearc' ? obj.radius || 0 : (obj.size || 0) * 1.6
      twin = boxRect({ x: obj.x - r, y: obj.y - r, w: 2 * r, h: 2 * r })
      break
    }
    case 'labeler': {
      twin = p.renderLabeler(obj, { leadersOnly: true })
      for (const part of twin.querySelectorAll('line, path, polyline, circle')) {
        part.setAttribute('stroke', 'transparent')
        part.setAttribute('fill', 'none')
        part.setAttribute('stroke-width', String(width))
        part.setAttribute('pointer-events', 'stroke')
      }
      let hit: SVGElement
      if (obj.leaderRoutes?.length)
        hit = svg('polygon', { points: pointsText(p.deriveLabelLeaderGeometry(obj).label.polygon) })
      else {
        const size = obj.labelSize || p.DEFAULT_TEXT_SIZE_MM
        const m = p.measureLabelTypography(obj, size)
        const w = Math.max(m.rotatedW, size),
          h = Math.max(m.rotatedH, size)
        hit = boxRect({ x: obj.p2.x - w / 2, y: obj.p2.y - h / 2, w, h })
      }
      hit.setAttribute('fill', 'transparent')
      hit.setAttribute('pointer-events', 'all')
      twin.appendChild(hit)
      break
    }
    default:
      return null
  }
  const rect = twin.localName === 'rect'
  twin.setAttribute('fill', rect ? 'transparent' : 'none')
  twin.setAttribute('stroke', 'transparent')
  twin.setAttribute('stroke-width', String(width))
  twin.setAttribute('stroke-linecap', 'round')
  twin.setAttribute('stroke-linejoin', 'round')
  twin.setAttribute('pointer-events', rect ? 'all' : 'stroke')
  if (obj.id) twin.dataset.id = String(obj.id)
  twin.dataset.ui = 'hit-twin'
  return twin
}
