// 저장된 좌표에서 축·각도·라벨과 지시선을 같은 SVG 규칙으로 그린다.
import { createSvgAnnotations } from "../generated/editors.js?v=1.7.0-four-session-integration";
import { renderLeaderRoutes } from "../ai-label-leaders.js?v=1.7.0-four-session-integration";
import { deriveLabelLeaderGeometry } from "../label-leader-geometry.js?v=1.7.0-four-session-integration";
import {
  LABEL_INK, applyDash, grayHex, makeArrowHead, fillTextWithRomanRuns, applyObjectLabelFont,
} from "./core.js?v=1.7.0-four-session-integration";
import { makeUprightLabel } from "./labels.js?v=1.7.0-four-session-integration";
import { renderLabelTypography } from "../ai-label-typography.js?v=1.7.0-four-session-integration";
import { labelerTargetDots } from "../labeler-target.js?v=1.7.0-four-session-integration";
import { renderFormula, measureFormula } from "../formula.js?v=1.7.0-four-session-integration";
import {
  DEFAULT_TEXT_FONT, OBJECT_LABEL_QUANTITY_FONT_FAMILY, EQUATION_FONT_STYLE, normalizeTextRuns, hasStyledTextRuns,
} from "../state.js?v=1.7.0-four-session-integration";

export const { renderAxes, renderAngleArc, renderRightAngle, renderLabeler } = createSvgAnnotations({
  renderLeaderRoutes, deriveLabelLeaderGeometry, LABEL_INK, applyDash, grayHex, makeArrowHead,
  fillTextWithRomanRuns, applyObjectLabelFont, makeUprightLabel, renderLabelTypography,
  labelerTargetDots, renderFormula, measureFormula, DEFAULT_TEXT_FONT, OBJECT_LABEL_QUANTITY_FONT_FAMILY,
  EQUATION_FONT_STYLE, normalizeTextRuns, hasStyledTextRuns,
});
