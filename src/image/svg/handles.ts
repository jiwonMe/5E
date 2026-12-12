import { svg, type Box, type Item, type ScenePorts, type Point } from './model'
import type { Geometry } from './geometry'

export function handles(
  sel: Item,
  scene: SVGGElement,
  zoom: number,
  activeTool: string,
  geometry: Geometry,
  p: ScenePorts,
) {
  const { handleWorld, hitWorld } = p.selectionVisualMetrics(zoom)
  const g = svg('g', { id: 'handles', 'data-handle-count': p.SELECTION_HANDLE_COUNT })
  function handle({ x, y }: Point, name: string) {
    const data = { 'data-handle': name, 'data-id': sel.id }
    const square = (size: number) => ({ x: x - size / 2, y: y - size / 2, width: size, height: size })
    g.appendChild(svg('rect', { ...square(hitWorld), fill: 'transparent', ...data }))
    g.appendChild(
      svg('rect', {
        ...square(handleWorld),
        fill: '#ffffff',
        stroke: p.SELECTION_COLOR,
        'stroke-width': p.SELECTION_STROKE_PX,
        'vector-effect': 'non-scaling-stroke',
        ...data,
      }),
    )
  }
  function corner({ x, y }: Point, name: string, angle: number) {
    g.appendChild(
      svg('circle', {
        cx: x,
        cy: y,
        r: handleWorld / 2,
        fill: '#0969da',
        stroke: 'none',
        'data-handle': name,
        'data-id': sel.id,
      }),
    )
    const r = 28 / zoom
    const pos = (deg: number) => {
      const a = (deg * Math.PI) / 180
      return `${x + r * Math.cos(a)} ${y + r * Math.sin(a)}`
    }
    g.appendChild(
      svg('path', {
        d: `M ${pos(angle)} A ${r} ${r} 0 0 1 ${pos(angle + 90)}`,
        fill: 'none',
        stroke: '#0969da',
        'stroke-width': 1.5 / zoom,
        'pointer-events': 'none',
      }),
    )
  }
  function frame({ x, y, w, h }: Box, deg: number, onlyCorners = false) {
    const cx = x + w / 2,
      cy = y + h / 2
    const point = (px: number, py: number) => p.rotPt(px, py, cx, cy, deg)
    const nw = point(x, y),
      ne = point(x + w, y),
      se = point(x + w, y + h),
      sw = point(x, y + h)
    const n = point(cx, y),
      e = point(x + w, cy),
      s = point(cx, y + h),
      west = point(x, cy)
    if (activeTool === 'rotate') {
      if (!onlyCorners) {
        handle(n, 'n')
        handle(e, 'e')
        handle(s, 's')
        handle(west, 'w')
      }
      corner(nw, 'nw', 180 + deg)
      corner(ne, 'ne', 270 + deg)
      corner(se, 'se', deg)
      corner(sw, 'sw', 90 + deg)
    } else {
      handle(nw, 'nw')
      handle(n, 'n')
      handle(ne, 'ne')
      handle(e, 'e')
      handle(se, 'se')
      handle(s, 's')
      handle(sw, 'sw')
      handle(west, 'w')
    }
  }
  if (p.isSized(sel)) frame(sel, sel.rotation || 0)
  else if (
    sel.type === 'anglearc' ||
    sel.type === 'rightangle' ||
    ((sel.type === 'polyline' || sel.type === 'curve') &&
      (sel.closed === true || activeTool === 'rotate' || (sel.type === 'curve' && sel.delayedCut === true)))
  ) {
    const box = geometry.single(sel)
    if (!box) return
    frame(box, 0)
    // 닫힌 선은 크기 손잡이와 꼭짓점을 모두 제공한다. 회전 중에는 둘이 겹치지 않게 한다.
    if (sel.closed && 'points' in sel && activeTool !== 'rotate')
      sel.points.forEach((pt, i) => handle(pt, `p${i}`))
  } else if (sel.type === 'labeler' && activeTool === 'rotate') {
    const box = geometry.single(sel)
    if (box) frame(box, 0, true)
  } else if (p.hasEndpoints(sel)) {
    if (sel.type === 'labeler') {
      const label = sel.leaderRoutes?.length ? p.deriveLabelLeaderGeometry(sel) : null
      if (
        !label &&
        (sel.elbow ||
          sel.p3 ||
          sel.extraAnchors?.length ||
          Math.hypot(sel.p1.x - sel.p2.x, sel.p1.y - sel.p2.y) > 0.05)
      )
        handle(sel.p1, 'p0')
      handle(sel.p2, 'p1')
      if (label)
        label.routes.forEach((route, i) => {
          if (route.attachment === 'frame') handle(route.start, `route-${i}-start-0`)
          handle(route.target, `route-${i}-target-0`)
          route.controls.forEach((point, j) => handle(point, `route-${i}-control-${j}`))
        })
      else {
        if (sel.p3) handle(sel.p3, 'p2')
        if (sel.elbow) handle(sel.elbow, 'elbow')
        sel.extraAnchors?.forEach((point, i) => handle(point, `anchor-${i}`))
      }
    } else {
      handle(sel.p1, 'p0')
      handle(sel.p2, 'p1')
    }
  } else if ((sel.type === 'polyline' || sel.type === 'curve') && !sel.closed) {
    sel.points.forEach((pt, i) => handle(pt, `p${i}`))
  }
  scene.appendChild(g)
}
