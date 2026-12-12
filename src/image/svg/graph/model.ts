import type { createSvgCore } from '../core'
import type { createSvgFills, resolveFill } from '../core/fill'
import type { createSvgGraphLabels } from '../labels/graph'
import type { Box, Point, Stroke, Polyline } from '../shapes/model'

export type { Point }
export type Axis = 'x' | 'y'
export type Offset = { dx: number; dy: number }
type RelativePosition = { fx: number; fy: number; manual?: boolean }
type AxisStyle = { unit?: string; orientation?: string }
type Placement = { mode: string; value: number }
type Tick = { value: number; label: string }
type Range = { xMin: number; xMax: number; yMin: number; yMax: number }
type Marker = { markerShape?: string; markerSize?: number; markerStrokeWidth?: number }
type Source = {
  schema?: string
  preserveAxes?: boolean
  labelSizeMode?: string
  axes?: Partial<Record<Axis | 'y2', AxisStyle>>
  source?: { width: number; height: number; plotBox?: Box }
}
type Common = Stroke &
  Marker & {
    reconstruction?: Source
    graphStyle?: { descriptionLayout?: boolean }
    guideStyle?: Stroke
    haloRatio?: number
    labelWeight?: number
  }
export type Legend = Point & {
  rows: (Stroke & Marker & { dash?: number[]; lineVisible?: boolean; text?: string })[]
  size?: number
  swatch?: number
  pad?: number
  frame?: boolean
}
type Annotation = Point &
  Stroke &
  Marker & {
    kind: string
    axis?: string
    text?: string
    displayText?: string
    fontSize?: number
    size?: number
    fontWeight?: number
    endStyle?: string
    fillLevel?: number
    orientation?: string
    to?: Point
    labelSizeMode?: string
    labelRole?: string
  }
type Secondary = {
  enabled?: boolean
  scale?: string
  gridStepY2?: number
  tickStepY2?: number
  tickTextY2?: string[]
  showTickY2?: boolean
  explicitTicks?: Tick[]
  labelY2?: string
}
export type Plane = Common &
  Box &
  Range & {
    type: 'coordplane'
    rotation?: number
    xScale?: string
    yScale?: string
    y2?: Secondary
    axisVariant?: string
    axisPlacement?: Partial<Record<Axis, Placement>>
    axisArrowX?: boolean
    axisArrowY?: boolean
    axisArrowY2?: boolean
    axisArrowLength?: number
    axisArrowWidth?: number
    axisArrowWidthScale?: number
    axisArrowShape?: string
    gridToData?: boolean
    gridBounds?: Range
    gridStepX?: number
    gridStepY?: number
    gridStyle?: Stroke
    gridCountXPos?: number
    gridCountYPos?: number
    gridCountXNeg?: number
    gridCountYNeg?: number
    gridCountX?: number
    gridCountY?: number
    gridOver?: number
    gridOverXPos?: number
    gridOverXNeg?: number
    gridOverYPos?: number
    gridOverYNeg?: number
    showGrid?: boolean
    showGridX?: boolean
    showGridY?: boolean
    showAxisLines?: boolean
    showTicks?: boolean
    showTickLabels?: boolean
    showTickX?: boolean
    showTickY?: boolean
    tickLength?: number
    tickStrokeWidth?: number
    explicitTicksX?: Tick[]
    explicitTicksY?: Tick[]
    tickLabelMode?: string
    tickOffX?: Offset[]
    tickOffY?: Offset[]
    tickTextX?: string[]
    tickTextY?: string[]
    tickLabelSize?: number
    boxTickTop?: boolean
    boxTickRight?: boolean
    richLabels?: boolean
    axisLabelSize?: number
    labelType?: string
    labelX?: string
    labelY?: string
    labelXAnchor?: string
    labelYAnchor?: string
    labelXOffset?: Offset
    labelYOffset?: Offset
    labelXPos?: RelativePosition
    labelYPos?: RelativePosition
    showAxisLabels?: boolean
    showAxisLabelX?: boolean
    showAxisLabelY?: boolean
    showOrigin?: boolean
    labelOrigin?: string
    originLabelSize?: number
    annGuides?: (Point & Stroke)[]
    guideLines?: (Stroke & { x1: number; y1: number; x2: number; y2: number })[]
    annArrows?: (Point & Partial<Offset> & { tx?: number; ty?: number })[]
    annMarkers?: Point[]
    annLabelPoints?: (Point & { text?: string; dist?: number; angle?: number; size?: number })[]
    graphAnnotations?: Annotation[]
    legends?: Legend[]
  }

export type Handle = { inX: number; inY: number; outX: number; outY: number }
type Area = {
  baseY: number
  from?: number
  to?: number
  worldFrom?: number
  worldTo?: number
  frame?: [number, number, number, number, number, number]
  level?: number
  edges?: boolean
  label?: string
  labelSize?: number
  haloRatio?: number
}
type Bars = {
  items: (Box & { fillLevel?: number; label?: string })[]
  fillLevel?: number
  fillStyle?: string
  fillTile?: number
  strokeWidth?: number
  labelSize?: number
}
export type Series = Common & {
  type: 'funcgraph'
  axis?: string
  area?: Area
  bars?: Bars
  sourceKind?: string
  regionFillLevel?: number
  regionOpacity?: number
  regionSpec?: { id?: string; strokeWidth?: number }
  lineVisible?: boolean
  points: Point[]
  mathPoints?: Point[]
  offset?: Offset
  handles?: Handle[]
  domainMin?: number
  domainMax?: number
  breaks?: number[]
  segmentModes?: string[]
  curveStyle?: string
  curvature?: number
  closed?: boolean
  endLabel?: string
  endLabelSize?: number
  guideSegs?: Point[][]
  arrowMarks?: (Point & Offset & { examLength?: number; strokeWidth?: number })[]
  arrowPolys?: Pick<Polyline, 'points' | 'arrowHead' | 'arrowVariant' | 'strokeWidth'>[]
  markers?: Point[]
  endpointMarkers?: { index: number; kind: string; markerSize?: number; fillLevel?: number }[]
}

type Labels = ReturnType<typeof createSvgGraphLabels>
export type LabelOptions = NonNullable<Parameters<Labels['renderGraphLabel']>[1]>
export type TickLabel = Point & { node?: SVGElement; width: number; height: number; pinned: boolean }
type Edge = { left: number; right: number; top: number; bottom: number }
type AxisLayout = {
  which: Axis
  left: number
  right: number
  top: number
  axisX: number
  axisY: number
  viewport: Edge
  width: number
  height: number
  gap: number
  tickClearance: number
}

export type GraphPorts = Pick<
  ReturnType<typeof createSvgCore>,
  'grayHex' | 'applyDash' | 'makeArrowHead' | 'fillTextWithRomanRuns' | 'applyObjectLabelFont'
> &
  Pick<Labels, 'measureGraphLabel' | 'verticalAxisLines'> & {
    renderBaseGraphLabel: Labels['renderGraphLabel']
    coordinateTicks(plane: Plane, axis: Axis, step: number): number[]
    worldXFromMathX(plane: Plane, x: number): number
    worldYFromMathY(plane: Plane, y: number): number
    worldYFromMathY2(plane: Plane, y: number): number
    planeAsY2(plane: Plane): Plane
    y2RangeOf(plane: Plane): { min: number; max: number }
    resolveFill: typeof resolveFill
    makeFillPattern: ReturnType<typeof createSvgFills>['makeFillPattern']
    renderPolyline(item: Polyline): SVGElement | null
    EXAM_STYLE: { label: number }
    isExamStyle(obj: Plane | Series): boolean
    examPlaneStyle(obj: Plane): Plane
    examSeriesStyle(obj: Series, plane: Plane | null): Series
    descriptionTitleLayout(layout: AxisLayout): Point & { anchor: string; sizeScale: number }
    descriptionTickLabelLanes(labels: TickLabel[], gap: number): (TickLabel & { dy: number })[]
    axisTitleOrientation(plane: Plane, which: Axis): string
    axisTitleBox(
      metric: Pick<Box, 'w' | 'h'>,
      orientation: string,
      size: number,
      units: number,
    ): Pick<Box, 'w' | 'h'>
  }
export function finite(value: unknown): value is number {
  return Number.isFinite(value)
}
