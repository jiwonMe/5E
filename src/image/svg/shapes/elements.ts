import type { Box, BoxShape, Point, ShapePorts } from './model'

import { svg } from '../core/elements'
export { svg }

export function identify<T extends SVGElement>(el: T, id?: string) {
  if (id) el.dataset.id = id
  return el
}

export function listed(points: readonly Point[]) {
  return points.map(({ x, y }) => `${x},${y}`).join(' ')
}

export const bounds = ({ x, y, w, h }: Box) => ({ x, y, width: w, height: h })

export function trianglePoints({ x, y, w, h, flipX, flipY }: BoxShape) {
  const left = flipX ? x + w : x
  const right = flipX ? x : x + w
  const bottom = flipY ? y : y + h
  const top = flipY ? y + h : y
  return `${left},${bottom} ${right},${bottom} ${left},${top}`
}

export function boxRenderers({ resolveFill, grayHex, applyDash, withBoxLabel }: ShapePorts) {
  function paint(element: SVGElement, obj: BoxShape) {
    element.setAttribute('fill', resolveFill(obj))
    element.setAttribute('stroke', grayHex(obj.strokeLevel))
    element.setAttribute('stroke-width', String(obj.strokeWidth))
    applyDash(element, obj)
    if (obj.rotation)
      element.setAttribute('transform', `rotate(${obj.rotation} ${obj.x + obj.w / 2} ${obj.y + obj.h / 2})`)
    return identify(element, obj.id)
  }
  return {
    renderRect: (obj: BoxShape) => withBoxLabel(paint(svg('rect', bounds(obj)), obj), obj),
    renderEllipse(obj: BoxShape) {
      const rx = obj.w / 2,
        ry = obj.h / 2
      return withBoxLabel(paint(svg('ellipse', { cx: obj.x + rx, cy: obj.y + ry, rx, ry }), obj), obj)
    },
    renderTriangle: (obj: BoxShape) => paint(svg('polygon', { points: trianglePoints(obj) }), obj),
  }
}
