// 공통 SVG 기하와 조판 함수는 src/image/svg/core에서 정의하고 앱의 서체 설정을 한 번 연결한다.
import { createSvgCore } from "../generated/editors.js?v=1.7.0-four-session-integration";
import {
  DEFAULT_TEXT_FONT, TOOL_LABEL_FONT_FAMILY, EQUATION_LETTER_SPACING, VARIABLE_LABEL_FONT_STYLE,
  OBJECT_LABEL_TYPES, OBJECT_LABEL_QUANTITY_FONT_FAMILY, OBJECT_LABEL_TEXT_FONT_FAMILY, resolveTextLetterSpacing,
} from "../state.js?v=1.7.0-four-session-integration";
import { fillSvgTextWithRomanRuns } from "../text-rendering.js?v=1.7.0-four-session-integration";

export const {
  SVG_NS, LABEL_INK, grayHex, applyDash, normalizeDashPattern, makeArrowHead, polylineMidpoint,
  roundedPolylinePath, catmullRomPath, catmullRomClosedPath, quadPt, cLine, cText, oLine, oQuad,
  oDot, hatchVLine, oDashV, applySvgTextFont, fillTextWithRomanRuns,
  applyObjectLabelFont, EXAM_HEAD_LEN_MUL, rotPt, curveSamplePoints, LABEL_OPTICAL_CENTER_EM,
  labelInkOffsets, HALO_RATIO, DIM_HALO_RATIO, applyGlyphHalo, makeLabelKnockout,
} = createSvgCore({
  DEFAULT_TEXT_FONT, TOOL_LABEL_FONT_FAMILY, EQUATION_LETTER_SPACING, VARIABLE_LABEL_FONT_STYLE,
  OBJECT_LABEL_TYPES, OBJECT_LABEL_QUANTITY_FONT_FAMILY, OBJECT_LABEL_TEXT_FONT_FAMILY,
  resolveTextLetterSpacing, fillSvgTextWithRomanRuns,
});
