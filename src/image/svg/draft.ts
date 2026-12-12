import { svg, type ScenePorts, type Paint, type SceneState } from './model'
import { boxRect } from './hit'

const color = 'var(--c-main, #0969da)'
function outline(node: SVGElement, width: number | undefined) {
  node.setAttribute('fill', 'none')
  node.style.stroke = color
  node.setAttribute('stroke-width', String(width))
  node.setAttribute('stroke-dasharray', '0.6 0.6')
}

export function drawDraft(state: SceneState, scene: SVGGElement, scale: number, paint: Paint, p: ScenePorts) {
  const d = state.draft
  if (d) {
    if (d.type !== 'rect' && p.isSized(d)) {
      const box = boxRect(d)
      outline(box, d.strokeWidth)
      scene.appendChild(box)
    }
    if (d.type === 'anglearc') {
      const rad = ((d.startAngle || 0) * Math.PI) / 180
      const line = svg('line', {
        x1: d.x,
        y1: d.y,
        x2: d.x + (d.radius || 0) * Math.cos(rad),
        y2: d.y - (d.radius || 0) * Math.sin(rad),
      })
      outline(line, 0.3)
      line.setAttribute('pointer-events', 'none')
      scene.appendChild(line)
    }
    const el = paint(d)
    if (el) scene.appendChild(el)
    if (d.type === 'labeler') {
      for (const pt of [d.p1, d.elbow])
        if (pt) {
          const dot = svg('circle', {
            cx: pt.x,
            cy: pt.y,
            r: 4 / scale,
            'pointer-events': 'none',
            'data-ui': 'labeler-draft-point',
          })
          dot.style.fill = color
          scene.appendChild(dot)
        }
    }
  }
  const text = state.draftText
  if (!text || text.nativeEditor || !text.text?.length) return
  const node = p.renderText(text)
  node.dataset.ui = 'draft-text'
  scene.appendChild(node)
  try {
    const b = p.scaleBBoxForWidth(text, node.getBBox())
    const pad = 3 / p.getRenderScale()
    const box = boxRect({ x: b.x - pad, y: b.y - pad, w: b.width + pad * 2, h: b.height + pad * 2 })
    outline(box, 0.4)
    box.setAttribute('pointer-events', 'none')
    box.dataset.ui = 'draft-text-outline'
    scene.appendChild(box)
  } catch {
    /* 브라우저가 아직 글자를 배치하지 않은 경우 */
  }
}
