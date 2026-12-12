import { elementFactory, SVG_NS } from './elements'
import {
  rotPt,
  quadPt,
  polylineMidpoint,
  roundedPolylinePath,
  catmullRomPath,
  catmullRomClosedPath,
  curveSamplePoints,
} from './geometry'
import { EXAM_HEAD_LEN_MUL, grayHex, normalizeDashPattern, applyDash, strokeRenderers } from './strokes'
import {
  DIM_HALO_RATIO,
  HALO_RATIO,
  LABEL_INK,
  LABEL_OPTICAL_CENTER_EM,
  applyGlyphHalo,
  typography,
  type FontPorts,
} from './typography'

export function createSvgCore(fonts: FontPorts, owner: () => Document = () => document) {
  const svg = elementFactory(owner)
  return {
    SVG_NS,
    LABEL_INK,
    LABEL_OPTICAL_CENTER_EM,
    HALO_RATIO,
    DIM_HALO_RATIO,
    EXAM_HEAD_LEN_MUL,
    grayHex,
    normalizeDashPattern,
    applyDash,
    applyGlyphHalo,
    rotPt,
    quadPt,
    polylineMidpoint,
    roundedPolylinePath,
    catmullRomPath,
    catmullRomClosedPath,
    curveSamplePoints,
    ...strokeRenderers(svg),
    ...typography(svg, owner, fonts),
  }
}
export { createSvgFills } from './fill'
