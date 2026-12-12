import type { ElementFactory } from './elements'
import type { Point } from './geometry'

export function grayHex(level = 0) {
  const v = Math.max(0, Math.min(255, Math.round(level)))
  const h = v.toString(16).padStart(2, '0')
  return `#${h}${h}${h}`
}

export function normalizeDashPattern(pattern: unknown) {
  if (!Array.isArray(pattern) || pattern.length < 2) return null
  const nums = pattern.map(Number)
  if (nums.some((v) => !Number.isFinite(v) || v < 0) || !nums.some((v) => v > 0)) return null
  return nums
}

// 일점쇄선·이점쇄선처럼 값이 여럿인 배열에 우선권이 있다.
type Dash = { dashPattern?: readonly number[]; dashLength?: number; dashGap?: number }
export function applyDash(el: SVGElement, obj: Dash) {
  const pattern = normalizeDashPattern(obj.dashPattern)
  if (pattern) {
    el.setAttribute('stroke-dasharray', pattern.join(' '))
    return
  }
  const length = obj.dashLength ?? 0,
    gap = obj.dashGap ?? 0
  if (length > 0 && gap > 0) el.setAttribute('stroke-dasharray', `${length} ${gap}`)
}

// 기출 화살촉 기준 그림에서 측정한 날개 끝(0)부터 촉 끝(88)까지의 반폭.
const EXAM_HEAD_PROFILE = [
  [0, 25.5],
  [6, 23.5],
  [12, 21.5],
  [18, 19],
  [24, 16.5],
  [30, 14.5],
  [36, 12.5],
  [42, 10.5],
  [48, 9],
  [54, 7],
  [60, 5.5],
  [66, 4.5],
  [72, 3],
  [78, 2.5],
  [84, 2],
  [88, 0],
] as const
export const EXAM_HEAD_LEN_MUL = 88 / 7
export type Head = { shape?: string; lenMul?: number; widthMul?: number; notchRatio?: number }

export function arrowPoints(x: number, y: number, dx: number, dy: number, stroke: number, opts: Head = {}) {
  if (opts.shape === 'exam') {
    const len = stroke * (opts.lenMul ?? EXAM_HEAD_LEN_MUL),
      k = len / 88
    function at(d: number, side: number) {
      const back = len - d * k
      return `${x - dx * back - dy * side},${y - dy * back + dx * side}`
    }
    const top = EXAM_HEAD_PROFILE.map(([d, h]) => at(d, h * k))
    const bottom = EXAM_HEAD_PROFILE.slice()
      .reverse()
      .map(([d, h]) => at(d, -h * k))
    return [at(11.5, 0), ...top, ...bottom].join(' ')
  }
  const len = stroke * (opts.lenMul ?? 4.5)
  const half = stroke * (opts.widthMul ?? 1.8)
  const depth = len * (opts.notchRatio ?? 0.3)
  const bx = x - dx * len,
    by = y - dy * len
  const notchX = x - dx * (len - depth),
    notchY = y - dy * (len - depth)
  return `${x},${y} ${bx - dy * half},${by + dx * half} ${notchX},${notchY} ${bx + dy * half},${by - dx * half}`
}

export function strokeRenderers(svg: ElementFactory) {
  function makeArrowHead(
    x: number,
    y: number,
    dx: number,
    dy: number,
    sw: number,
    color: string,
    opts?: Head,
  ) {
    return svg('polygon', { points: arrowPoints(x, y, dx, dy, sw, opts), fill: color, stroke: 'none' })
  }
  function cLine(a: Point, b: Point, sw: number, color: string) {
    return svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: color, 'stroke-width': sw })
  }
  function oLine(
    g: SVGElement,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    sw: number,
    color: string,
    width?: number,
  ) {
    g.appendChild(svg('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width || sw }))
  }
  function oQuad(
    g: SVGElement,
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    sw: number,
    color: string,
  ) {
    g.appendChild(
      svg('path', {
        d: `M ${x0} ${y0} Q ${cx} ${cy} ${x1} ${y1}`,
        fill: 'none',
        stroke: color,
        'stroke-width': sw,
      }),
    )
  }
  function oDot(g: SVGElement, cx: number, cy: number, r: number, color: string) {
    g.appendChild(svg('circle', { cx, cy, r, fill: color }))
  }
  function hatchVLine(
    g: SVGElement,
    x: number,
    top: number,
    bottom: number,
    sign: number,
    sw: number,
    color: string,
  ) {
    const n = 6,
      len = Math.min((bottom - top) * 0.12, 2) + 0.4
    for (let i = 1; i <= n; i++) {
      const y = top + (bottom - top) * (i / (n + 1))
      oLine(g, x, y, x + sign * len, y - len, sw, color)
    }
  }
  function oDashV(g: SVGElement, x: number, y1: number, y2: number, sw: number, color: string) {
    g.appendChild(
      svg('line', {
        x1: x,
        y1,
        x2: x,
        y2,
        stroke: color,
        'stroke-width': Math.max(sw * 0.6, 0.1),
        'stroke-dasharray': '1.2 1',
        fill: 'none',
      }),
    )
  }
  return { makeArrowHead, cLine, oLine, oQuad, oDot, hatchVLine, oDashV }
}
