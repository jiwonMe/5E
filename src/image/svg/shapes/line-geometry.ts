import type { Line, LineMetrics, Point } from './model'

// 직선과 꺾은선은 다른 부호보다 촉이 크고 뒤쪽 홈이 얕다.
export const LINE_ARROW_OPTS = { lenMul: 6.5, widthMul: 2.6, notchRatio: 0.16 }
export const WAVY_DEFAULTS = { waveLength: 5, waveAmp: 1.1, tailRatio: 0.35 }

const modes = ['solid', 'arrow', 'middleArrow', 'midInward', 'lengthArrow', 'wavyArrow', 'scaleBar'] as const

export function lineStyle(obj: Line) {
  const saved = obj.arrowHead ?? 'none'
  const value =
    obj.lineMode ??
    obj.lineStyle ??
    (saved === 'center' ? 'middleArrow' : saved === 'none' ? 'solid' : 'arrow')
  const mode = value === 'dimensionArrow' ? 'lengthArrow' : (modes.find((m) => m === value) ?? 'solid')
  const head =
    obj.arrowVariant === 'right'
      ? 'end'
      : obj.arrowVariant === 'left'
        ? 'start'
        : obj.arrowVariant === 'both'
          ? 'both'
          : saved
  return {
    mode,
    head: mode === 'arrow' ? head : 'none',
    stroke: obj.strokeWidth ?? 0.2,
    scale: obj.scaleBarVariant === 'alt' || obj.scaleBarVariant === 'simple' ? obj.scaleBarVariant : 'bars',
    leftBar: obj.dimensionVariant === 'leftBar' || obj.dimensionVariant === 'bothBars',
    rightBar: obj.dimensionVariant === 'rightBar' || obj.dimensionVariant === 'bothBars',
  } as const
}

type Style = ReturnType<typeof lineStyle>
type End = { tip: Point; dx: number; dy: number }

export function arrowPositions(obj: Line, { mode, head }: Style, nx: number, ny: number): End[] {
  const { p1, p2 } = obj
  const end = { tip: p2, dx: nx, dy: ny },
    start = { tip: p1, dx: -nx, dy: -ny }
  if (head === 'end' || mode === 'wavyArrow') return [end]
  if (head === 'start') return [start]
  if (head === 'both' || mode === 'lengthArrow') return [end, start]
  if (mode === 'middleArrow') {
    const direction = obj.arrowVariant === 'left' ? -1 : 1
    return [{ tip: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, dx: nx * direction, dy: ny * direction }]
  }
  if (mode === 'midInward') {
    const dx = p2.x - p1.x,
      dy = p2.y - p1.y
    return [
      { tip: { x: p1.x + dx / 3, y: p1.y + dy / 3 }, dx: nx, dy: ny },
      { tip: { x: p1.x + (dx * 2) / 3, y: p1.y + (dy * 2) / 3 }, dx: -nx, dy: -ny },
    ]
  }
  return []
}

export function waveGeometry(obj: Line, stroke: number, length: number) {
  const waveLen = Math.max(0.5, obj.waveLength ?? WAVY_DEFAULTS.waveLength)
  const tail = waveLen * Math.max(0, obj.tailRatio ?? WAVY_DEFAULTS.tailRatio)
  const body = Math.max(waveLen, length - stroke * 4.5 - tail)
  const amp = Math.max(0, obj.waveAmp ?? WAVY_DEFAULTS.waveAmp)
  return { waveLen, tail, body, amp }
}

// 정수 파장에서 물결을 멈추면 끝점이 항상 축 위에 있고 직선부와 화살촉의 방향도 맞는다.
export function wavePath(obj: Line, stroke: number, length: number, nx: number, ny: number) {
  const { body, waveLen, amp, tail } = waveGeometry(obj, stroke, length)
  const waves = Math.max(1, Math.round(body / waveLen))
  const steps = Math.max(96, waves * 36)
  const { x, y } = obj.p1
  let d = ''
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const distance = body * u
    const s = amp * Math.sin(2 * Math.PI * waves * u)
    d +=
      (i ? ' L ' : 'M ') +
      (x + nx * distance - ny * s).toFixed(3) +
      ' ' +
      (y + ny * distance + nx * s).toFixed(3)
  }
  return d + ` L ${(x + nx * (body + tail)).toFixed(3)} ${(y + ny * (body + tail)).toFixed(3)}`
}

export function dimensionSize(obj: Line, sw: number) {
  return obj.dimensionLabelSize || Math.max(2.5, sw * 8)
}

function lengthArrowGap(obj: Line, sw: number, ux: number, uy: number, metrics: LineMetrics) {
  if (obj.dimensionGap !== undefined && Number.isFinite(obj.dimensionGap))
    return Math.max(0, obj.dimensionGap)
  const size = dimensionSize(obj, sw)
  const { hw, hh } = metrics.estimateLabelBlock(obj.dimensionLabel || 'd', size, 0)
  return Math.abs(ux) * hw * 2 + Math.abs(uy) * hh * 2 * 0.8 + size * 0.5
}

type Segment = { x1: number; y1: number; x2: number; y2: number; dashed: boolean }
type Body = { segments: Segment[]; gapApplied: boolean }

export function lineBody(
  obj: Line,
  { mode, head, stroke }: Style,
  length: number,
  nx: number,
  ny: number,
  metrics: LineMetrics,
): Body {
  let { x: x1, y: y1 } = obj.p1,
    { x: x2, y: y2 } = obj.p2
  const arrow = stroke * 4.5 * 0.7
  if (length > 0 && (head === 'end' || head === 'both' || mode === 'lengthArrow')) {
    x2 -= nx * arrow
    y2 -= ny * arrow
  }
  if (length > 0 && (head === 'start' || head === 'both' || mode === 'lengthArrow')) {
    x1 += nx * arrow
    y1 += ny * arrow
  }

  // 부분 점선은 실선을 먼저 그리고 반전할 때도 순서를 유지한다.
  if (obj.partialDash === true && length > 0 && (obj.dashLength ?? 0) > 0) {
    const span = Math.hypot(x2 - x1, y2 - y1)
    const ux = span ? (x2 - x1) / span : 0,
      uy = span ? (y2 - y1) / span : 0
    const solid = Math.max(0, Math.min(1, obj.dashRatio ?? 0.5)) * span
    const x = obj.dashFlip ? x2 - ux * solid : x1 + ux * solid
    const y = obj.dashFlip ? y2 - uy * solid : y1 + uy * solid
    return {
      gapApplied: false,
      segments: obj.dashFlip
        ? [
            { x1: x, y1: y, x2, y2, dashed: false },
            { x1, y1, x2: x, y2: y, dashed: true },
          ]
        : [
            { x1, y1, x2: x, y2: y, dashed: false },
            { x1: x, y1: y, x2, y2, dashed: true },
          ],
    }
  }
  // 치수 글자가 들어갈 때만 선을 끊는다. 별도 라벨이 있는 AI 그림은 지정된 폭을 쓴다.
  if (mode === 'lengthArrow' && length > 0) {
    const gap = lengthArrowGap(obj, stroke, nx, ny, metrics)
    if (gap > 0 && gap < Math.hypot(x2 - x1, y2 - y1) - stroke * 4) {
      const mx = (obj.p1.x + obj.p2.x) / 2,
        my = (obj.p1.y + obj.p2.y) / 2,
        h = gap / 2
      return {
        gapApplied: true,
        segments: [
          { x1, y1, x2: mx - nx * h, y2: my - ny * h, dashed: true },
          { x1: mx + nx * h, y1: my + ny * h, x2, y2, dashed: true },
        ],
      }
    }
  }
  return { gapApplied: false, segments: [{ x1, y1, x2, y2, dashed: true }] }
}

export function lineBounds(obj: Line, metrics: LineMetrics) {
  if (!obj?.p1 || !obj?.p2) return null
  const { p1, p2 } = obj
  const points: Point[] = [p1, p2]
  const style = lineStyle(obj)
  const { mode, stroke, scale } = style
  const dx = p2.x - p1.x,
    dy = p2.y - p1.y
  const length = Math.hypot(dx, dy),
    ux = length ? dx / length : 0,
    uy = length ? dy / length : 0
  const mx = (p1.x + p2.x) / 2,
    my = (p1.y + p2.y) / 2
  const cap = (point: Point, half: number) =>
    points.push(
      { x: point.x - uy * half, y: point.y + ux * half },
      { x: point.x + uy * half, y: point.y - ux * half },
    )
  const label = (cx: number, cy: number, text: string, size: number) => {
    const { hw, hh } = metrics.estimateLabelBlock(text, size, size * 0.2)
    points.push({ x: cx - hw, y: cy - hh }, { x: cx + hw, y: cy + hh })
  }
  if (length > 0) {
    if (mode === 'wavyArrow') {
      const { body, tail, amp } = waveGeometry(obj, stroke, length)
      cap(p1, amp)
      cap({ x: p1.x + ux * body, y: p1.y + uy * body }, amp)
      points.push({ x: p1.x + ux * (body + tail), y: p1.y + uy * (body + tail) })
    }
    for (const { tip, dx, dy } of arrowPositions(obj, style, ux, uy)) {
      const headLength = stroke * LINE_ARROW_OPTS.lenMul,
        half = stroke * LINE_ARROW_OPTS.widthMul
      const x = tip.x - dx * headLength,
        y = tip.y - dy * headLength
      points.push(tip, { x: x - dy * half, y: y + dx * half }, { x: x + dy * half, y: y - dx * half })
    }
    const size = dimensionSize(obj, stroke)
    if (mode === 'lengthArrow') {
      const half = Math.max(stroke * 4, 1.2)
      if (style.leftBar) cap(p1, half)
      if (style.rightBar) cap(p2, half)
      label(mx, my + size * metrics.LABEL_OPTICAL_CENTER_EM, obj.dimensionLabel || 'd', size)
    } else if (mode === 'scaleBar') {
      const half = scale === 'alt' ? Math.max(stroke * 3, 0.9) : Math.max(stroke * 4, 1.2)
      if (scale !== 'simple') {
        cap(p1, half)
        cap(p2, half)
      }
      const gap = half + size * 0.9
      if (obj.dimensionLabel)
        label(mx + uy * gap, my - ux * gap + size * metrics.LABEL_OPTICAL_CENTER_EM, obj.dimensionLabel, size)
    }
  }
  if (mode !== 'lengthArrow' && obj.labelShow && String(obj.label ?? '')) {
    const size = obj.labelSize || metrics.DEFAULT_TEXT_SIZE_MM
    let nx = length ? -uy : 0,
      ny = length ? ux : -1
    if (ny > 0) {
      nx = -nx
      ny = -ny
    }
    const side = obj.labelFlip ? -1 : 1
    label(mx + nx * size * side, my + ny * size * side, String(obj.label), size)
  }
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y)
  const x = Math.min(...xs),
    y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
