import { elementFactory, SVG_NS } from '../core/elements'
import type { Box, Item, Paint, ScenePorts, Sheet } from '../model'
import { bounds } from '../shapes/elements'
import { contentBounds, exportRegion, isExportHidden, type Geometry, type Include } from './geometry'

export interface DrawingPorts extends Geometry, Pick<ScenePorts, 'makeFillPattern' | 'zOrderObjects'> {
  owner(): Document
  renderObject: Paint
}

export function createVectorOutput(io: DrawingPorts, fontCss: () => string) {
  const svg = elementFactory(io.owner)

  // getBBox를 자식의 바깥에서 읽어 회전·화살표·축 눈금까지 포함한다.
  function measureGraphs(state: Sheet, objects: Item[]) {
    const measured = new Map<Item, Box>()
    const graphs = objects.filter(obj => obj.type === 'coordplane' || obj.type === 'funcgraph')
    if (!graphs.length) return measured
    let surface: SVGSVGElement | undefined
    try {
      const body = io.owner().body
      if (!body) return measured
      surface = svg('svg', { 'aria-hidden': 'true', 'data-export-measure': '' })
      surface.style.cssText = 'position:absolute;left:-10000px;top:0;width:1px;height:1px;overflow:visible;visibility:hidden;pointer-events:none;'
      const groups = new Map<Item, SVGGElement>()
      for (const obj of graphs) {
        const node = io.renderObject(obj, state.objects)
        if (!node) continue
        const group = svg('g')
        group.appendChild(node)
        surface.appendChild(group)
        groups.set(obj, group)
      }
      body.appendChild(surface)
      for (const [obj, group] of groups) {
        try {
          const { x, y, width: w, height: h } = group.getBBox()
          if ([x, y, w, h].every(Number.isFinite) && w >= 0 && h >= 0 && w + h > 0) {
            measured.set(obj, { x, y, w, h })
          }
        } catch { /* 이 그래프만 모델의 경계를 쓴다. */ }
      }
    } catch { /* 문서가 없는 호출에서도 도형의 기하 정보는 쓸 수 있다. */ }
    finally { surface?.remove() }
    return measured
  }

  function getContentBounds(state: Sheet, options: Include = {}, padding = 0) {
    const visible = state.objects.filter(obj => !isExportHidden(state, obj, options))
    return contentBounds(io, visible, measureGraphs(state, visible), padding)
  }

  // 1좌표 단위는 1mm다. 편집용 격자·선택 표시는 없이 같은 도형 렌더러를 쓴다.
  function buildExportSvg(state: Sheet, region: Box | null = null, options: Include = {}) {
    const box = exportRegion(state, region)
    const { x, y, w, h } = box
    const image = svg('svg', { xmlns: SVG_NS, width: `${w}mm`, height: `${h}mm`, viewBox: `${x} ${y} ${w} ${h}` })
    const defs = svg('defs')
    const css = fontCss()
    if (css) {
      const style = svg('style')
      style.textContent = css
      defs.appendChild(style)
    }
    const clip = svg('clipPath', { id: 'artboard-clip' })
    clip.appendChild(svg('rect', bounds(box)))
    defs.appendChild(clip)
    for (const obj of state.objects) {
      if (isExportHidden(state, obj, options)) continue
      const pattern = io.makeFillPattern(obj)
      if (pattern) defs.appendChild(pattern)
    }
    image.appendChild(defs)
    const group = svg('g', { 'clip-path': 'url(#artboard-clip)' })
    for (const obj of io.zOrderObjects(state.objects)) {
      if (isExportHidden(state, obj, options)) continue
      const element = io.renderObject(obj, state.objects)
      if (element) group.appendChild(element)
    }
    image.appendChild(group)
    return image
  }

  return { buildExportSvg, getContentBounds }
}

export function svgBlob(image: SVGSVGElement, type = 'image/svg+xml') {
  const source = new XMLSerializer().serializeToString(image)
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${source}`], { type })
}
