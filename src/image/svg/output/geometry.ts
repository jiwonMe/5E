import { layerHidden, tracingImage, type Box, type Item, type Sheet, type Sized } from '../model'

export type Include = { includeReferenceImages?: boolean; excludeAllImages?: boolean }
export interface Geometry {
  getObjectBBox(obj: Item): Box | null
  getLineDecorationBounds(obj: Extract<Item, { type: 'line' }>): Box | null
  bubbleLayout(obj: Sized): Box
  vesselLayout(obj: Sized): Box
  isLabApparatus(obj: Item): obj is Sized
}

export function isExportHidden(state: Sheet, obj: Item, options: Include = {}) {
  // 자를 선은 도구 표시다. AI 라벨 작업의 배경은 잠겨 있어도 최종 그림에 포함한다.
  if (obj.delayedCut === true) return true
  if (obj.type === 'image') {
    if (options.excludeAllImages === true) return true
    if (options.includeReferenceImages === false && obj.aiLabelEditingBackground !== true && tracingImage(obj)) return true
  } else if (obj.exportable === false) return true
  return layerHidden(state, obj)
}

export function exportRegion(state: Pick<Sheet, 'artboard'>, bounds: Box | null) {
  if (bounds && bounds.w > 0 && bounds.h > 0) {
    const { x, y, w, h } = bounds
    return { x, y, w, h }
  }
  const { w, h } = state.artboard
  return { x: -w / 2, y: -h / 2, w, h }
}

// 꼬리·손잡이를 포함한 경계의 중심과 실제 회전축이 다를 수 있다.
function rotatedBox(box: Box, degrees: number, pivot: Box): Box {
  const angle = degrees * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle)
  const cx = pivot.x + pivot.w / 2, cy = pivot.y + pivot.h / 2
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const px of [box.x, box.x + box.w]) {
    for (const py of [box.y, box.y + box.h]) {
      const dx = px - cx, dy = py - cy
      const x = cx + dx * cos - dy * sin, y = cy + dx * sin + dy * cos
      x0 = Math.min(x0, x); x1 = Math.max(x1, x)
      y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

function extent(geometry: Geometry, obj: Item, rendered?: Box) {
  let box: Box | null
  try {
    box = obj.type === 'line' ? geometry.getLineDecorationBounds(obj) : geometry.getObjectBBox(obj)
  } catch { return null }
  if (!box || !isFinite(box.x) || !isFinite(box.y) || !(box.w >= 0) || !(box.h >= 0)) return null
  const rotation = Number(obj.rotation) || 0
  if (rotation) {
    const pivot = obj.type === 'bubble' ? geometry.bubbleLayout(obj)
      : obj.type === 'vessel' ? geometry.vesselLayout(obj)
      : geometry.isLabApparatus(obj) ? obj : box
    box = rotatedBox(box, rotation, pivot)
  }
  if (!rendered) return box
  const x = Math.min(box.x, rendered.x), y = Math.min(box.y, rendered.y)
  return {
    x, y,
    w: Math.max(box.x + box.w, rendered.x + rendered.w) - x,
    h: Math.max(box.y + box.h, rendered.y + rendered.h) - y,
  }
}

// 선택 경계 밖의 그래프 글자와 선의 양쪽으로 삐져나오는 획까지 담는다.
export function contentBounds(geometry: Geometry, objects: readonly Item[], graphs: ReadonlyMap<Item, Box>, padding: number) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const obj of objects) {
    const box = extent(geometry, obj, graphs.get(obj))
    if (!box) continue
    const half = (Number(obj.strokeWidth) || 0) / 2
    x0 = Math.min(x0, box.x - half)
    y0 = Math.min(y0, box.y - half)
    x1 = Math.max(x1, box.x + box.w + half)
    y1 = Math.max(y1, box.y + box.h + half)
  }
  if (!isFinite(x0) || !(x1 > x0) || !(y1 > y0)) return null
  const pad = Math.max(0, Number(padding) || 0)
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad }
}
