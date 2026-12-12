export type Point = Readonly<{ x: number; y: number }>

export function rotPt(px: number, py: number, cx: number, cy: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad),
    sin = Math.sin(rad)
  const dx = px - cx,
    dy = py - cy
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos }
}

export function quadPt(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, t: number) {
  const u = 1 - t
  return { x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1 }
}

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

export function polylineMidpoint(points: readonly Point[]) {
  if (!points || points.length < 2) return null
  const lengths: number[] = []
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const length = distance(points[i - 1], points[i])
    lengths.push(length)
    total += length
  }
  if (total === 0) return null
  const target = total / 2
  let covered = 0
  for (let i = 0; i < lengths.length; i++) {
    if (covered + lengths[i] >= target) {
      const a = points[i],
        b = points[i + 1],
        length = lengths[i] || 1
      const t = (target - covered) / length
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        dx: (b.x - a.x) / length,
        dy: (b.y - a.y) / length,
      }
    }
    covered += lengths[i]
  }
  return null
}

function backoff(v: Point, t: Point, offset: number) {
  const length = distance(v, t)
  if (!length) return v
  return { x: v.x + ((t.x - v.x) / length) * offset, y: v.y + ((t.y - v.y) / length) * offset }
}

// 꼭짓점 양쪽에서 각 선분 길이의 1/4까지만 후퇴해 직선 구간의 절반 이상을 남긴다.
// 열린 경로의 양끝을 그대로 두면 끝 화살촉의 방향도 보존된다.
export function roundedPolylinePath(points: readonly Point[], radius: number, closed: boolean) {
  const n = points?.length ?? 0
  if (n < (closed ? 3 : 2)) return ''
  const r = Math.max(0, radius || 0)
  let d = closed ? '' : `M ${points[0].x} ${points[0].y}`
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    const v = points[i],
      a = points[(i - 1 + n) % n],
      b = points[(i + 1) % n]
    const offset = Math.min(r, 0.25 * distance(a, v), 0.25 * distance(v, b))
    const start = backoff(v, a, offset),
      end = backoff(v, b, offset)
    d += i === 0 ? `M ${start.x} ${start.y}` : ` L ${start.x} ${start.y}`
    d += ` Q ${v.x} ${v.y} ${end.x} ${end.y}`
  }
  return d + (closed ? ' Z' : ` L ${points[n - 1].x} ${points[n - 1].y}`)
}

// 스냅과 선택 판정에 쓰는 표본도 실제 SVG와 같은 Catmull–Rom 구간에서 구한다.
function segment(points: readonly Point[], i: number, closed: boolean) {
  const n = points.length
  const before = points[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)]
  const start = points[i],
    end = points[(i + 1) % n]
  const after = points[closed ? (i + 2) % n : Math.min(i + 2, n - 1)]
  return {
    start,
    end,
    c1x: start.x + (end.x - before.x) / 6,
    c1y: start.y + (end.y - before.y) / 6,
    c2x: end.x - (after.x - start.x) / 6,
    c2y: end.y - (after.y - start.y) / 6,
  }
}

function catmullRom(points: readonly Point[], closed: boolean) {
  if (!points || points.length < (closed ? 3 : 2)) return ''
  let d = `M ${points[0].x} ${points[0].y}`
  if (points.length === 2) return d + ` L ${points[1].x} ${points[1].y}`
  const count = closed ? points.length : points.length - 1
  for (let i = 0; i < count; i++) {
    const { end, c1x, c1y, c2x, c2y } = segment(points, i, closed)
    d += ` C ${c1x} ${c1y} ${c2x} ${c2y} ${end.x} ${end.y}`
  }
  return closed ? d + ' Z' : d
}

export const catmullRomPath = (points: readonly Point[]) => catmullRom(points, false)
export const catmullRomClosedPath = (points: readonly Point[]) => catmullRom(points, true)

export function curveSamplePoints(obj: { points: readonly Point[]; closed?: boolean }, samplesPerSeg = 12) {
  const pts = obj?.points || []
  if (pts.length < 3) return pts.map(({ x, y }) => ({ x, y }))
  const closed = obj.closed === true
  const count = closed ? pts.length : pts.length - 1
  const out = [{ x: pts[0].x, y: pts[0].y }]
  for (let i = 0; i < count; i++) {
    const { start, end, c1x, c1y, c2x, c2y } = segment(pts, i, closed)
    for (let s = 1; s <= samplesPerSeg; s++) {
      const t = s / samplesPerSeg,
        u = 1 - t
      out.push({
        x: u * u * u * start.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * end.x,
        y: u * u * u * start.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * end.y,
      })
    }
  }
  return out
}
