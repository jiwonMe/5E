import type { createSvgCore } from '../core'
import type { Fill } from '../core/fill'
import type { Point } from '../core/geometry'
export type { Point } from '../core/geometry'

// 도형의 길이는 viewBox의 mm 단위다. 그림의 srcRect와 지우개만 상자 안의 0~1 좌표를 쓴다.
export type Box = Point & Readonly<{ w: number; h: number }>
type Placed = Box & { id?: string; rotation?: number }
export type Stroke = {
  id?: string
  strokeWidth?: number
  strokeLevel?: number
  dashLength?: number
  dashGap?: number
  dashPattern?: readonly number[]
}
type Caption = {
  label?: string
  labelType?: string
  labelSize?: number
  labelBg?: boolean
  haloRatio?: number
}
export type BoxShape = Placed &
  Stroke &
  Fill &
  Caption & {
    type: 'rect' | 'ellipse' | 'triangle'
    flipX?: boolean
    flipY?: boolean
  }
type Arrows = {
  arrowHead?: 'start' | 'end' | 'both' | 'none' | 'center'
  arrowVariant?: 'left' | 'right' | 'both'
}
export type Line = Stroke &
  Caption &
  Arrows & {
    type: 'line'
    p1: Point
    p2: Point
    lineMode?: string
    lineStyle?: string
    partialDash?: boolean
    dashRatio?: number
    dashFlip?: boolean
    waveLength?: number
    tailRatio?: number
    waveAmp?: number
    dimensionVariant?: string
    dimensionLabel?: string
    dimensionLabelSize?: number
    dimensionGap?: number
    arrowShape?: string
    arrowLenMul?: number
    capHalf?: number
    aiDimensionLine?: boolean
    scaleBarVariant?: string
    labelShow?: boolean
    labelFlip?: boolean
  }
type Path = Fill & Stroke & { points: readonly Point[]; closed?: boolean }
export type Polyline = Path &
  Arrows & {
    type: 'polyline'
    rounded?: boolean
    cornerRadius?: number
    cutEdges?: readonly number[]
    markerOnly?: boolean
    markerSize?: number
    markerOpen?: boolean
  }
export type Curve = Path & {
  type: 'curve'
  frontKind?: string
  frontGap?: number
  frontSize?: number
  flipSide?: boolean
  inlineLabel?: string | number
  inlineLabelSize?: number
  inlineLabelT?: number
  labelType?: string
}
export type Cutout = { background?: string } & (
  | ({ type: 'rect' } & Box)
  | { type: 'poly' | 'outside-poly'; points: readonly Point[] }
  | { type: 'path' | 'lasso'; points: readonly Point[]; brushWidth?: number }
  | { type: 'brush'; points: readonly Point[]; diameterX: number; diameterY: number }
)
export type Picture = Placed & {
  type: 'image' | 'svgAsset'
  src?: string
  srcRect?: Box
  assetId?: string
  opacity?: number
  cutouts?: readonly Cutout[]
}
export type LineMetrics = {
  LABEL_OPTICAL_CENTER_EM: number
  DEFAULT_TEXT_SIZE_MM: number
  estimateLabelBlock(text: string, size: number, pad: number): { hw: number; hh: number }
}

// 도형별로 필요한 함수만 받는다. 그림 주소 교체기는 장면에 따라 수명이 달라 별도로 관리한다.
export type ShapePorts = LineMetrics &
  Pick<
    ReturnType<typeof createSvgCore>,
    | 'grayHex'
    | 'applyDash'
    | 'makeArrowHead'
    | 'polylineMidpoint'
    | 'roundedPolylinePath'
    | 'catmullRomPath'
    | 'catmullRomClosedPath'
    | 'fillTextWithRomanRuns'
    | 'applyObjectLabelFont'
    | 'makeLabelKnockout'
    | 'applyGlyphHalo'
    | 'DIM_HALO_RATIO'
    | 'LABEL_INK'
  > & {
    resolveFill(shape: Fill): string
    withBoxLabel(body: SVGElement, obj: BoxShape): SVGElement
    withLineLabel(body: SVGElement, obj: Line): SVGElement
    getSvgAsset(id?: string): { dataUri: string } | null
    normalizeSrcRect(rect?: Box): Box | null
    loadableImageSrc(src?: string): string
  }
