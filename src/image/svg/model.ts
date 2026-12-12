import type { Box, Point, BoxShape, Line, Picture, Curve, Polyline } from './shapes/model'
import type { DrawingObject, Id } from '../inspector/model'
import type { ImageState } from '../application/editor'

export type { Box, Point, Id }
export type Endpoints = {
  type:
    | 'circuit'
    | 'pendulum'
    | 'spring'
    | 'chargefield'
    | 'fieldlines'
    | 'standingwave'
    | 'parabola'
    | 'groundarc'
    | 'brace'
    | 'chromosome'
    | 'bilayer'
    | 'neuron'
  p1: Point
  p2: Point
}
type Leader = {
  type: 'labeler'
  p1: Point
  p2: Point
  p3?: Point
  elbow?: Point
  extraAnchors?: Point[]
  leaderRoutes?: readonly unknown[]
  labelSize?: number
}
type Plot = {
  type: 'funcgraph'
  points: Point[]
  planeId?: Id
  curveStyle?: string
  sourceKind?: string
}
type SymbolBox = Box & {
  type:
    | 'axes'
    | 'coordplane'
    | 'optics'
    | 'apparatus'
    | 'gauge'
    | 'solid3d'
    | 'legend'
    | 'pedigree'
    | 'vessel'
    | 'chemmodel'
    | 'particlebox'
    | 'orbital'
    | 'bondgroup'
    | 'chemchart'
    | 'axisbreak'
    | 'bubble'
    | 'chemgraph'
    | 'electrode'
    | 'periodic'
}
type Label = Point & { type: 'text' | 'formula'; w?: number; h?: number }
type Angle = Point &
  (
    | { type: 'anglearc'; radius?: number; startAngle?: number; sweepAngle?: number }
    | { type: 'rightangle'; size?: number; angle?: number; orientation?: number }
  )
type Metadata = Omit<DrawingObject, 'type'> & {
  rotation?: number
  strokeWidth?: number
  layerId?: Id
  exportable?: boolean
  delayedCut?: boolean
  aiLabelEditingBackground?: boolean
}
export type Sized = Metadata & (SymbolBox | BoxShape | Picture)
export type Segment = Metadata & (Endpoints | Line | Leader)
export type Path = Metadata & (Plot | Polyline | Curve)
export type Item = Sized | Segment | Path | (Metadata & (Label | Angle))
export type Kind = Item['type']
export type Sheet = {
  artboard: Pick<Box, 'w' | 'h'>
  layers?: { id: Id; visible?: boolean }[]
  objects: Item[]
}
export type Guide = { id: Id; axis: 'x' | 'y'; position: number }
export type SceneState = Sheet &
  Pick<ImageState, 'grid' | 'viewBox' | 'activeTool'> & {
    activePageId?: Id
    pages?: { id: Id; objects?: Item[] }[]
    activeLayerId: Id
    imageEditSession?: Metadata & Picture
    draftText?: Metadata & Label & { editingId?: Id; nativeEditor?: boolean }
    draft?: Item
    editingFormulaId?: Id
    targetedId?: Id
    selectedIds?: Id[]
    guides?: Guide[]
    selectedGuideId?: Id
    artboardDisplay?: string
  }
export type Paint = (obj: Item, objects?: Item[]) => SVGGraphicsElement | null
type LeaderRoute = { attachment: string; start: Point; target: Point; controls: Point[] }
export interface ScenePorts {
  paint: Record<Kind, (obj: Item, plane?: Item) => SVGGraphicsElement | null>
  geometry: Partial<Record<Kind, (obj: Item) => Box | null>>
  zOrderObjects(objects: Item[]): Item[]
  resolveObjectStyle(obj: Item): Item
  isSized(o: Item): o is Sized
  hasEndpoints(o: Item): o is Segment
  hasPoints(o: Item): o is Path
  isText(o: Item): o is Metadata & Label
  isLabApparatus(o: Item): boolean
  isOpticalBench(o: Item): boolean
  labBBox(o: Item): Box
  labWorldPoint(o: Item, p: Point): Point
  rotPt(x: number, y: number, cx: number, cy: number, angle: number): Point
  catmullRomPath(points: readonly Point[]): string
  labelerTargetDots(o: Item): (Point & { r: number })[]
  deriveLabelLeaderGeometry(o: Item): { label: { polygon: Point[] }; bounds: Box; routes: LeaderRoute[] }
  leaderRoutePoints(routes: Leader['leaderRoutes']): Point[]
  scaleBBoxForWidth(o: Item, b: DOMRect): DOMRect
  measureLabelTypography(o: Item, size?: number): { rotatedW: number; rotatedH: number }
  hasLabelTypography(o: Item): boolean
  nativeLabelBounds(o: Item): Box | null
  renderNativeLabelTypography(o: Item): SVGGraphicsElement
  renderLabeler(o: Item, opts: { leadersOnly: true }): SVGGraphicsElement
  renderLabApparatusHandles(o: Item, scene: SVGGElement, scale: number, tool: string): void
  renderOpticalBenchHandles(o: Item, scene: SVGGElement, scale: number): void
  renderText(o: Item): SVGGraphicsElement
  renderImage(o: Item): SVGGraphicsElement | null
  isBlockedImage(o: Item): boolean
  blockedImageMark(o: Item, zoom: number): SVGElement
  setImageHrefResolver(resolver: ((src: string) => string) | null): void
  suspendSceneMirrors(): () => void
  getZoom(): number
  getRenderScale(): number
  selectionScaleForSvg(svg: SVGSVGElement | null, box: Box): number
  selectionVisualMetrics(zoom: number): { handleWorld: number; hitWorld: number }
  makeFillPattern(o: Item): SVGElement | null
  IMAGE_EDIT_SESSION_ID: string
  DEFAULT_TEXT_SIZE_MM: number
  SELECTION_COLOR: string
  GROUP_SELECTION_COLOR: string
  SELECTION_STROKE_PX: number
  SELECTION_DASH_PX: readonly number[]
  SELECTION_HANDLE_COUNT: number
}

export { svg } from './core/elements'
export function layerHidden(state: Sheet, obj: Item) {
  return state.layers?.find((l) => l.id === (obj.layerId ?? 1))?.visible === false
}
export const tracingImage = (o: Item) =>
  o.type === 'image' && (o.imageSelectionLocked === true || (o.mode === 'background' && o.locked === true))
