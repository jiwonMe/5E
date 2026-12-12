// 수식 편집·SVG 화면·내보내기가 같은 구문 트리와 글자 측정·배치 규칙을 쓴다.
import { createFormulaEngine } from "./generated/editors.js?v=1.7.0-four-session-integration";
import {
  DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, resolveTextFontStyle, resolveTextLetterSpacing, isEquationFontFamily,
} from "./state.js?v=1.7.0-four-session-integration";
import { needsGrammar, toFormulaSource, SLOT } from "./eq/label-grammar.js?v=1.7.0-four-session-integration";

export const {
  MARK_COLORS, parseFormula, getFormulaScriptSpans, normalizeFormulaScriptStyles,
  fontOf, measureFormula, renderFormula,
} = createFormulaEngine({
  DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, resolveTextFontStyle, resolveTextLetterSpacing,
  isEquationFontFamily, needsGrammar, toFormulaSource, SLOT,
});
