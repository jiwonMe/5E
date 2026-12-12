import { svg, type Point, type Guide, type SceneState } from './model'

type Snap = { from: Point; to: Point }
type Alignment = Omit<Guide, 'id'> & { from: number; to: number }
const validPoint = (p: Point) => p && Number.isFinite(p.x) && Number.isFinite(p.y)

// 자석·정렬 미리보기는 저장소와 내보내기에 들어가지 않는다.
export function previews() {
  let snap: Snap | null = null
  let guides: Alignment[] = []
  function setSnapPreview(value: Snap | null) {
    snap = value && validPoint(value.from) && validPoint(value.to) ? value : null
  }
  function setSmartGuides(value: Alignment[]) {
    guides = Array.isArray(value)
      ? value.filter(
          (g) =>
            g &&
            (g.axis === 'x' || g.axis === 'y') &&
            Number.isFinite(g.position) &&
            Number.isFinite(g.from) &&
            Number.isFinite(g.to),
        )
      : []
  }
  function append(scene: SVGGElement, zoom: number) {
    const scale = zoom > 0 ? zoom : 1
    if (guides.length) {
      const group = svg('g', { id: 'smart-guides', 'pointer-events': 'none' })
      for (const { axis, position, from, to } of guides) {
        const ends =
          axis === 'x'
            ? { x1: position, x2: position, y1: from, y2: to }
            : { x1: from, x2: to, y1: position, y2: position }
        group.appendChild(
          svg('line', {
            ...ends,
            stroke: '#d63384',
            'stroke-width': 1.2 / scale,
            'stroke-dasharray': `${5 / scale} ${3 / scale}`,
          }),
        )
      }
      scene.appendChild(group)
    }
    if (!snap) return
    const { from, to } = snap
    const group = svg('g', { id: 'snap-preview', 'pointer-events': 'none' })
    const same = Math.hypot(to.x - from.x, to.y - from.y) < 0.5 / scale
    if (!same)
      group.appendChild(
        svg('line', {
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          stroke: '#e03131',
          'stroke-width': 1 / scale,
          'stroke-dasharray': `${4 / scale} ${3 / scale}`,
        }),
      )
    for (const p of same ? [to] : [from, to])
      group.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 4 / scale, fill: '#e03131' }))
    scene.appendChild(group)
  }
  return { setSnapPreview, setSmartGuides, append }
}

export function drawGuides(state: SceneState, scene: SVGGElement) {
  const vb = state.viewBox
  for (const { axis, position, id } of state.guides ?? []) {
    const group = svg('g', { 'data-guide-id': id })
    const vertical = axis === 'x',
      selected = state.selectedGuideId === id
    const start = vertical ? vb.y : vb.x,
      size = vertical ? vb.h : vb.w
    const half = (vertical ? state.artboard.h : state.artboard.w) / 2
    const ends = (from: number, to: number) =>
      vertical
        ? { x1: position, y1: from, x2: position, y2: to }
        : { x1: from, y1: position, x2: to, y2: position }
    group.appendChild(
      svg('line', {
        ...ends(start - size, start + size * 2),
        stroke: selected ? '#0550ae' : '#0969da',
        'stroke-width': selected ? '2.5' : '1',
        'stroke-opacity': selected ? '1' : '0.65',
        'vector-effect': 'non-scaling-stroke',
        'pointer-events': 'none',
      }),
    )
    // 도형 선택을 가로채지 않도록 종이 바깥쪽의 선분만 끌 수 있다.
    for (const [from, to] of [
      [start, Math.min(-half, start + size)],
      [Math.max(half, start), start + size],
    ]) {
      if (to <= from) continue
      const hit = svg('line', {
        ...ends(from, to),
        stroke: 'transparent',
        'stroke-width': 10,
        'vector-effect': 'non-scaling-stroke',
        'data-guide-id': id,
      })
      hit.style.cursor = vertical ? 'col-resize' : 'row-resize'
      group.appendChild(hit)
    }
    scene.appendChild(group)
  }
}
