export interface TextStyle {
  text?: string
  textRuns?: unknown[]
  fontFamily?: string
  fontSize?: number
  fontWeight?: string
  fontStyle?: string
  italic?: boolean
  halo?: boolean
  textOrient?: string
  letterSpacing?: number
  widthScale?: number
}

export interface FillStyle {
  fillLevel?: number
  fillStyle?: string
  fillNone?: boolean
}

/** 편집기가 매번 같은 객체를 고치므로 React에는 화면에 필요한 값만 복사해 넘긴다.
 * 특히 이미지 원본, 좌표 배열, 편집 이력은 렌더링과 변경 비교에서 제외한다. */
export type Id = string | number
export interface DrawingObject extends TextStyle, FillStyle {
  id: Id
  type: string
  kind?: string
  closed?: boolean
  groupId?: Id
  locked?: boolean
  positionLocked?: boolean
  aiReviewDraft?: boolean
  aiParentImageId?: Id
  name?: string
  label?: string
  mode?: string
  opacity?: number
  aspectLocked?: boolean
  imageSelectionLocked?: boolean
}
export interface Arrangement { units: number, total: number, text: string }
export interface Layer { id: Id, name: string, visible?: boolean }
export interface Board { w: number, h: number }
export interface Drawing {
  objects: DrawingObject[]
  selectedIds: Id[]
  targetedId?: Id | null
  groups: { id: Id, memberIds: Id[] }[]
  undoStack: unknown[]
  redoStack: unknown[]
  layers: Layer[]
  activeLayerId: Id
  imageEditSession?: unknown
  activeTool?: string
  artboard: Board
  artboardResizeMode?: boolean
  artboardDisplay?: string
  constrainImagesToArtboard?: boolean
}

export const scienceSections = [
  ['gauge', '자·각도기'], ['solid3d', '입체'], ['parabola', '포물선 궤적'],
  ['groundarc', '평면 위 원호'], ['brace', '중괄호'], ['chromosome', '염색체'],
  ['bilayer', '인지질 이중층'], ['neuron', '뉴런'], ['legend', '범례'],
  ['pedigree', '가계도'], ['vessel', '용기'], ['chemmodel', '원자·모형'],
  ['particlebox', '입자 상자'], ['orbital', '오비탈'], ['bondgroup', '구조식'],
  ['chemchart', '막대·원그래프'], ['axisbreak', '축 생략'], ['bubble', '말풍선'],
  ['chemgraph', '화학 그래프'], ['electrode', '전극·전지'], ['periodic', '주기율표'],
] as const

const shapes = ['rect', 'ellipse', 'triangle']
const geometry = new Set([
  ...shapes, 'axes', 'optics', 'apparatus', 'svgAsset', 'gauge', 'solid3d',
  'image', 'anglearc', 'rightangle', 'circuit', 'labeler',
])
export const selectionLocked = (image: DrawingObject) =>
  image.imageSelectionLocked === true || (image.mode === 'background' && image.locked === true)

export function inspectDrawing(s: Drawing) {
  const ids = s.selectedIds || []
  const objects = s.objects
  const byId = ids.length > 1 ? new Map(objects.map(o => [o.id, o])) : null
  const selected = ids.flatMap(id => {
    const object = byId ? byId.get(id) : objects.find(o => o.id === id)
    return object ? [object] : []
  })
  const groupId = selected[0]?.groupId
  const allInGroup = !!groupId && ids.length === selected.length && selected.every(o => o.groupId === groupId)
  const grouped = selected.length > 1 && allInGroup
  const editing = !!s.imageEditSession
  const active = !editing && !s.targetedId && selected.length > 0
  const multi = active && !allInGroup && ids.length > 1
  const group = active && allInGroup
  const single = active && !allInGroup && ids.length === 1 ? selected[0] : undefined
  const type = single?.type || ''
  const text = type === 'text' || type === 'formula'
  const fill = shapes.includes(type) || (['polyline', 'curve'].includes(type) && single?.closed === true)
  const allLines = selected.every(o => ['line', 'polyline', 'curve'].includes(o.type))
  const positions = selected.filter(o => o.positionLocked).length
  const images = objects.filter(o => o.type === 'image').map((o, i) => ({
    id: o.id, label: o.name || o.label || '이미지 ' + (i + 1), opacity: o.opacity ?? 1,
    selectionLocked: selectionLocked(o), positionLocked: !!o.positionLocked, aspectLocked: o.aspectLocked !== false,
  }))
  const panel = {
    empty: !editing && !selected.length,
    board: !editing && !ids.length,
    arrange: active, grouped, multi, type, text, editing,
    multiText: multi && selected.some(o => o.type === 'text' || o.type === 'formula'),
    review: selected.some(o => o.aiReviewDraft === true || (o.aiParentImageId != null &&
      objects.some(parent => parent.id === o.aiParentImageId && parent.aiReviewDraft === true))),
    ungroup: !editing && (group || !!s.targetedId),
    line: group || multi || (!!single && !text && type !== 'image'),
    fill: group || multi ? !allLines : fill,
    geometry: group || geometry.has(type),
    protect: !!single || multi,
    locked: selected.length > 0 && selected.every(o => o.locked),
    positionLocked: positions > 0 && positions === selected.length,
    mixedPosition: positions > 0 && positions < selected.length,
    layers: (s.layers || []).map(({ id, name, visible }) => ({ id, name, visible })),
    activeLayerId: s.activeLayerId,
    artboard: { ...s.artboard, resize: s.artboardResizeMode === true,
      display: s.artboardDisplay || 'white', constrain: s.constrainImagesToArtboard === true },
    images, selectedImage: images.find(image => ids.includes(image.id))?.id,
  }
  return { panel, selected, grouped, allInGroup }
}

export type Panel = ReturnType<typeof inspectDrawing>['panel']
export const clampBoard = (value: number) => Math.max(10, Math.min(200, Math.round(value)))
