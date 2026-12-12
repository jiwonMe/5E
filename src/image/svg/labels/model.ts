import type { createSvgCore } from '../core'
import type { Box, Point, Stroke } from '../shapes/model'

export type Core = ReturnType<typeof createSvgCore>
type FormulaMeasure = { w: number; h: number; ascent: number; descent: number }
type FormulaFont = { family: string; weight: string; style: string }
export type FormulaPorts = {
  measureFormula(source: string, size: number, font: FormulaFont): FormulaMeasure
  renderFormula(
    formula: Point & {
      source: string
      fontSize: number
      fontFamily: string
      fontStyle?: string
      fontWeight?: string
      italic?: boolean
      halo?: boolean
    },
  ): SVGGElement
}

export type RunStyle = {
  role?: string
  fontFamily?: string
  fontStyle?: string
  fontWeight?: string
  fontSize?: number
  italic?: boolean
  letterSpacing?: number
  underline?: boolean
  strikeout?: boolean
}
export type TextRun = { text: string; style?: RunStyle }
type TextContent = RunStyle & { text?: string; textRuns?: readonly TextRun[] }
export type TextObject = Point &
  TextContent & {
    type: 'text'
    id?: string
    fontSize: number
    textOrient?: string
    halo?: boolean
    rotation?: number
    widthScale?: number
  }

export type CaptionOptions = RunStyle & {
  labelType?: string
  labelKind?: string
  labelBg?: boolean
  haloRatio?: number
  centerInk?: boolean
  knockout?: boolean
  color?: string
  styled?: boolean
  runs?: readonly TextRun[] | null
}
export type BoxCaption = {
  labelInner?: string
  labelInnerType?: string
  labelOuter?: string
  labelOuterType?: string
  labelOuterPos?: string
  label?: string
  labelPos?: string
  labelType?: string
}

type Common = FormulaPorts & {
  DEFAULT_TEXT_FONT: string
  OBJECT_LABEL_QUANTITY_FONT_FAMILY: string
  EQUATION_FONT_STYLE: string
  normalizeTextRuns(obj: TextContent): TextRun[]
  hasStyledTextRuns(obj: TextContent): boolean
}
export type LabelPorts = Common &
  Pick<
    Core,
    | 'LABEL_INK'
    | 'grayHex'
    | 'rotPt'
    | 'applySvgTextFont'
    | 'fillTextWithRomanRuns'
    | 'applyObjectLabelFont'
    | 'LABEL_OPTICAL_CENTER_EM'
    | 'labelInkOffsets'
    | 'makeLabelKnockout'
    | 'applyGlyphHalo'
  > & {
    DEFAULT_TEXT_SIZE_MM: number
    resolveTextFontStyle(obj: RunStyle): string
    resolveTextLetterSpacing(obj: RunStyle): string | null
    resolveTextWidthScale(obj: TextObject): number
  }

export type Axes = Box &
  Stroke & {
    axisVariant?: string
    showTicks?: boolean
    tickSpacing?: number
    rotation?: number
    labelX?: string
    labelY?: string
    labelType?: string
  }
export type AngleArc = Point &
  Stroke & {
    radius?: number
    startAngle?: number
    sweepAngle?: number
    showLabel?: boolean
    label?: string
    labelType?: string
    fontFamily?: string
    halo?: boolean
  }
export type RightAngle = Point & Stroke & { size?: number; angle?: number; orientation?: number }

type Route = { target: Point; end?: string; endRadius?: number }
export type Labeler = Stroke &
  TextContent & {
    p1?: Point
    p2?: Point
    p3?: Point
    extraAnchors?: readonly Point[]
    elbow?: Point
    leaderRoutes?: readonly Route[]
    labelGap?: number
    leaderArrowHead?: string
    labelBg?: boolean
    haloRatio?: number
    aiAutoLabel?: boolean
    aiTargetReviewRequired?: boolean
  }

type LeaderGeometry = {
  routes: readonly Route[]
  label: { bounds: Box }
  size: number
  semantic: { w: number; h: number } | null
} & (
  | { formula: FormulaMeasure; formulaFont: FormulaFont; formulaSource: string }
  | { formula: null; formulaFont: null | FormulaFont; formulaSource: string }
)
export type AnnotationPorts = Common &
  Pick<
    Core,
    'grayHex' | 'LABEL_INK' | 'applyDash' | 'makeArrowHead' | 'fillTextWithRomanRuns' | 'applyObjectLabelFont'
  > & {
    renderLeaderRoutes(
      group: SVGGElement,
      routes: readonly Route[],
      style: { color: string; sw: number; applyDash: Core['applyDash']; obj: Labeler },
    ): void
    deriveLabelLeaderGeometry(obj: Labeler): LeaderGeometry
    renderLabelTypography(obj: Labeler, center: Point, color: string): SVGElement
    labelerTargetDots(obj: Labeler): readonly (Point & { r: number })[]
    makeUprightLabel(
      text: string | undefined,
      x: number,
      y: number,
      color: string,
      size: number,
      options: CaptionOptions,
    ): SVGElement | null
  }
