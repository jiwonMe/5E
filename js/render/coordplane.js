// 평면·곡선·주석을 렌더링하는 원본은 src/image/svg/graph에 있다.
// 미리보기와 캔버스는 같은 좌표 변환과 베지어 표본을 쓴다.
import { createGraphRenderer } from "../generated/editors.js?v=1.7.0-four-session-integration";
import {
  grayHex,
  fillTextWithRomanRuns,
  applyObjectLabelFont,
  applyDash,
  makeArrowHead,
} from "./core.js?v=1.7.0-four-session-integration";
import { coordinateTicks, worldXFromMathX, worldYFromMathY, worldYFromMathY2, y2RangeOf, planeAsY2 } from "../function-graph/coords.js?v=1.7.0-four-session-integration";
import { renderGraphLabel as renderBaseGraphLabel, measureGraphLabel, verticalAxisLines } from "./graph-label.js?v=1.7.0-four-session-integration";
import { renderPolyline } from "./shapes.js?v=1.7.0-four-session-integration";
import { resolveFill, makeFillPattern } from "./fill.js?v=1.7.0-four-session-integration";
import { EXAM_STYLE, isExamStyle, examPlaneStyle, examSeriesStyle } from '../graph/exam-style.js?v=1.7.0-four-session-integration';
import { descriptionTitleLayout, descriptionTickLabelLanes } from '../graph/description-layout.js?v=1.7.0-four-session-integration';
import { axisTitleOrientation, axisTitleBox } from '../graph/axis-title-orientation.js?v=1.7.0-four-session-integration';

export const {
  renderCoordplane, renderFuncgraph, smoothSamplePts, catmullRomHandles, bezierSamplePts, markerRadius,
} = createGraphRenderer({
  grayHex, fillTextWithRomanRuns, applyObjectLabelFont, applyDash, makeArrowHead,
  coordinateTicks, worldXFromMathX, worldYFromMathY, worldYFromMathY2, y2RangeOf, planeAsY2,
  renderBaseGraphLabel, measureGraphLabel, verticalAxisLines, renderPolyline, resolveFill, makeFillPattern,
  EXAM_STYLE, isExamStyle, examPlaneStyle, examSeriesStyle, descriptionTitleLayout,
  descriptionTickLabelLanes, axisTitleOrientation, axisTitleBox,
});
