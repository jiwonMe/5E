// 글자, 상자, 선 라벨은 같은 서체와 수식 측정 규칙을 공유한다.
import { createSvgLabels } from "../generated/editors.js?v=1.7.0-four-session-integration";
import {
  LABEL_INK, grayHex, rotPt, applySvgTextFont, fillTextWithRomanRuns, applyObjectLabelFont,
  LABEL_OPTICAL_CENTER_EM, labelInkOffsets, makeLabelKnockout, applyGlyphHalo,
} from "./core.js?v=1.7.0-four-session-integration";
import { measureFormula, renderFormula } from "../formula.js?v=1.7.0-four-session-integration";
import {
  DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, OBJECT_LABEL_QUANTITY_FONT_FAMILY, EQUATION_FONT_STYLE,
  resolveTextFontStyle, resolveTextLetterSpacing, resolveTextWidthScale, normalizeTextRuns, hasStyledTextRuns,
} from "../state.js?v=1.7.0-four-session-integration";

export const {
  makeLabelEl, makeUprightLabel, boxLabelSlots, withBoxLabel, withLineLabel, estimateLabelBlock, renderText,
} = createSvgLabels({
  LABEL_INK, grayHex, rotPt, applySvgTextFont, fillTextWithRomanRuns, applyObjectLabelFont,
  LABEL_OPTICAL_CENTER_EM, labelInkOffsets, makeLabelKnockout, applyGlyphHalo, measureFormula, renderFormula,
  DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, OBJECT_LABEL_QUANTITY_FONT_FAMILY, EQUATION_FONT_STYLE,
  resolveTextFontStyle, resolveTextLetterSpacing, resolveTextWidthScale, normalizeTextRuns, hasStyledTextRuns,
});
