// 그래프에 섞인 한글·수식·단위는 측정과 출력에서 같은 줄 조판을 쓴다.
import { createSvgGraphLabels } from "../generated/editors.js?v=1.7.0-four-session-integration";
import { HALO_RATIO, applyGlyphHalo } from "./core.js?v=1.7.0-four-session-integration";
import { TEXT_FONT_FAMILY, EQUATION_FONT_FAMILY } from "../state.js?v=1.7.0-four-session-integration";
import { renderFormula, measureFormula } from "../formula.js?v=1.7.0-four-session-integration";
import { graphLabelUnitSource, graphLabelRuns } from "../graph/label-roles.js?v=1.7.0-four-session-integration";

export { HALO_RATIO };
export const {
  GRAPH_LABEL_RENDER_VERSION, graphMathNodes, verticalAxisLines, renderGraphLabel, measureGraphLabel,
} = createSvgGraphLabels({
  HALO_RATIO, applyGlyphHalo, TEXT_FONT_FAMILY, EQUATION_FONT_FAMILY, renderFormula, measureFormula,
  graphLabelUnitSource, graphLabelRuns,
});
