import { elementFactory } from './elements'
import { grayHex } from './strokes'

export type Fill = {
  id?: string
  fillNone?: boolean
  fillStyle?: string
  fillLevel?: number
  fillTile?: number
  fillDotStyle?: string
}
type PatternObject = Fill & { type: string; closed?: boolean }

function isFillable({ type, closed }: PatternObject) {
  return (
    type === 'rect' ||
    type === 'ellipse' ||
    type === 'triangle' ||
    type === 'optics' ||
    ((type === 'polyline' || type === 'curve') && closed === true)
  )
}

export function resolveFill(obj: Fill) {
  // 비어 있는 도형도 안쪽을 눌러 선택할 수 있어야 한다.
  if (obj.fillNone) return 'transparent'
  if ((obj.fillStyle ?? 'solid') === 'solid' || !obj.id) return grayHex(obj.fillLevel)
  return `url(#pat_${obj.id})`
}

// 한 타일을 붙여 칠할 때 상하·좌우의 무늬가 이어지도록 그린다. 좌표는 모두 mm다.
export function createSvgFills(
  resolveObjectStyle: (obj: PatternObject) => PatternObject,
  owner: () => Document = () => document,
) {
  const svg = elementFactory(owner)
  function makeFillPattern(raw: PatternObject) {
    const obj = resolveObjectStyle(raw)
    const style = obj.fillStyle ?? 'solid'
    if (!obj.id || obj.fillNone || style === 'solid' || !isFillable(obj)) return null
    const mark = grayHex(obj.fillLevel)
    const step = obj.fillTile
    const tile = Math.min(20, Math.max(0.8, step !== undefined && Number.isFinite(step) ? step : 3.2))
    const scale = tile / 3.2
    const strokeWidth = 0.35 * scale
    const pattern = svg('pattern', {
      id: `pat_${obj.id}`,
      patternUnits: 'userSpaceOnUse',
      width: tile,
      height: tile,
    })
    pattern.appendChild(svg('rect', { width: tile, height: tile, fill: 'transparent' }))
    const line = (x1: number, y1: number, x2: number, y2: number) => {
      pattern.appendChild(svg('line', { x1, y1, x2, y2, stroke: mark, 'stroke-width': strokeWidth }))
    }
    const half = tile / 2
    switch (style) {
      case 'dots': {
        const center = { cx: half, cy: half }
        if (obj.fillDotStyle === 'ring') {
          pattern.appendChild(
            svg('circle', {
              ...center,
              r: 0.55 * scale * 1.45,
              fill: 'none',
              stroke: mark,
              'stroke-width': strokeWidth,
            }),
          )
          pattern.appendChild(svg('circle', { ...center, r: 0.55 * scale * 0.42, fill: mark }))
        } else pattern.appendChild(svg('circle', { ...center, r: 0.55 * scale, fill: mark }))
        break
      }
      case 'cross': {
        const d = tile * 0.22
        line(half - d, half - d, half + d, half + d)
        line(half - d, half + d, half + d, half - d)
        break
      }
      case 'hatch':
        line(0, tile, tile, 0)
        line(-half, half, half, -half)
        line(half, tile * 1.5, tile * 1.5, half)
        break
      case 'brick':
        line(0, 0, tile, 0)
        line(0, half, tile, half)
        line(half, 0, half, half)
        line(0, half, 0, tile)
        line(tile, half, tile, tile)
        break
      case 'vees': {
        const d = tile * 0.22
        const vee = (x: number, y: number) => {
          line(x - d, y - d, x, y)
          line(x, y, x + d, y - d)
        }
        vee(tile * 0.28, tile * 0.34)
        vee(tile * 0.72, tile * 0.84)
        break
      }
      case 'plus': {
        const d = tile * 0.16
        const plus = (x: number, y: number) => {
          line(x - d, y, x + d, y)
          line(x, y - d, x, y + d)
        }
        plus(tile * 0.3, tile * 0.3)
        plus(tile * 0.75, tile * 0.75)
        break
      }
      case 'hlines':
        line(0, tile * 0.25, tile, tile * 0.25)
        line(0, tile * 0.75, tile, tile * 0.75)
        break
    }
    return pattern
  }
  return { resolveFill, makeFillPattern }
}
