import { geometry } from './geometry'
import { handles } from './handles'
import { boxRect, rotateBox, pointsText } from './hit'
import { layerHidden, svg, type SceneState, type Box, type ScenePorts, type Item, type Id } from './model'

function lockMarker(box: Box, zoom: number) {
  const cx = box.x + box.w / 2,
    cy = box.y + box.h / 2
  const arm = 6 / zoom,
    gap = 2 / zoom,
    sw = 1.5 / zoom
  const marker = svg('g', { 'data-ui': 'position-lock-anchor', 'pointer-events': 'none' })
  for (const [x1, y1, x2, y2] of [
    [cx - arm, cy, cx - gap, cy],
    [cx + gap, cy, cx + arm, cy],
    [cx, cy - arm, cx, cy - gap],
    [cx, cy + gap, cx, cy + arm],
  ])
    marker.appendChild(
      svg('line', { x1, y1, x2, y2, stroke: '#8b5cf6', 'stroke-width': sw, 'stroke-linecap': 'round' }),
    )
  marker.appendChild(svg('circle', { cx, cy, r: sw, fill: '#8b5cf6' }))
  return marker
}

export function selection(state: SceneState, scene: SVGGElement, zoom: number, scale: number, p: ScenePorts) {
  if (state.activeTool === 'CROP' || !state.selectedIds?.length) return
  const ids = state.selectedIds,
    multi = ids.length > 1
  const measure = geometry(p, scene)
  const object = (id: Id) =>
    id === p.IMAGE_EDIT_SESSION_ID ? state.imageEditSession : state.objects.find((o) => o.id === id)
  const members = ids.map(object).filter((o) => o != null)
  const group = members[0]?.groupId
  const whole =
    multi &&
    group &&
    members.length === ids.length &&
    members.every((o) => o.groupId === group) &&
    state.objects.filter((o) => o.groupId === group).length === ids.length
  const color = whole ? p.GROUP_SELECTION_COLOR : p.SELECTION_COLOR
  const outer = multi ? measure.combined(members) : null
  const editing = state.draftText?.editingId

  function style(el: Element, stroke: string, enclosing = false) {
    el.setAttribute('data-selection-frame', enclosing ? 'multi-outer' : multi ? 'multi-member' : 'single')
    el.setAttribute('fill', 'none')
    el.setAttribute('stroke', stroke)
    el.setAttribute('stroke-width', String(p.SELECTION_STROKE_PX))
    el.setAttribute('vector-effect', 'non-scaling-stroke')
    if (multi && !enclosing) el.setAttribute('stroke-dasharray', p.SELECTION_DASH_PX.join(' '))
    else el.removeAttribute('stroke-dasharray')
    el.setAttribute('pointer-events', 'none')
  }
  if (outer) {
    const box = boxRect(outer)
    style(box, color, true)
    if (whole) box.setAttribute('data-selection-group', String(group))
    scene.appendChild(box)
  }
  function frame(sel: Item) {
    if (sel.id === editing || layerHidden(state, sel)) return
    if (sel.positionLocked) {
      const box = measure.single(sel)
      if (box) scene.appendChild(lockMarker(box, zoom))
    }
    const stroke = state.targetedId === sel.id ? '#e67700' : color
    const add = (el: SVGElement) => {
      el.style.stroke = stroke
      style(el, stroke)
      scene.appendChild(el)
    }
    if (sel.type === 'labeler') {
      const guide = p.renderLabeler(sel, { leadersOnly: true })
      guide.removeAttribute('data-id')
      guide.dataset.ui = 'labeler-selection'
      guide.setAttribute('pointer-events', 'none')
      for (const part of guide.querySelectorAll('line, path, polyline, circle')) style(part, stroke)
      scene.appendChild(guide)
    } else if (p.hasEndpoints(sel)) {
      add(svg('line', { x1: sel.p1.x, y1: sel.p1.y, x2: sel.p2.x, y2: sel.p2.y }))
    } else if (sel.type === 'polyline' && !sel.closed) {
      add(svg('polyline', { points: pointsText(sel.points) }))
    } else if (sel.type === 'curve' && !sel.closed) {
      add(svg('path', { d: p.catmullRomPath(sel.points) }))
    } else if (p.isText(sel)) {
      const b = measure.textBounds(sel, true)
      if (!b) return
      const box = boxRect(b)
      if (sel.rotation && !p.hasLabelTypography(sel)) {
        const x = sel.type === 'formula' ? sel.x + (sel.w || 0) / 2 : sel.x
        const y = sel.type === 'formula' ? sel.y + (sel.h || 0) / 2 : sel.y
        box.setAttribute('transform', `rotate(${sel.rotation} ${x} ${y})`)
      }
      add(box)
    } else if (p.isSized(sel)) {
      const box = boxRect(p.isLabApparatus(sel) ? p.labBBox(sel) : sel)
      rotateBox(box, sel)
      add(box)
    } else {
      if (sel.type === 'anglearc') {
        const r = sel.radius || 0,
          start = sel.startAngle || 0
        for (const angle of [start, start + (sel.sweepAngle ?? 0)]) {
          const rad = (angle * Math.PI) / 180
          add(
            svg('line', {
              x1: sel.x,
              y1: sel.y,
              x2: sel.x + r * Math.cos(rad),
              y2: sel.y - r * Math.sin(rad),
            }),
          )
        }
      }
      const b = measure.single(sel)
      if (b) add(boxRect(b))
    }
  }
  members.forEach(frame)
  if (state.targetedId) return
  if (!multi) {
    const item = members[0]
    if (!item || item.id === editing || layerHidden(state, item)) return
    if (p.isLabApparatus(item)) {
      if (['V', 'rotate'].includes(state.activeTool))
        p.renderLabApparatusHandles(item, scene, scale, state.activeTool)
    } else handles(item, scene, scale, state.activeTool, measure, p)
    if (p.isOpticalBench(item) && !item.locked && state.activeTool === 'V')
      p.renderOpticalBenchHandles(item, scene, scale)
  } else if (
    outer &&
    members.length === ids.length &&
    !members.some((o) => o.locked || o.id === p.IMAGE_EDIT_SESSION_ID)
  ) {
    handles(
      { type: 'rect', id: '__group__', ...outer, rotation: 0 },
      scene,
      scale,
      state.activeTool,
      measure,
      p,
    )
  }
}
