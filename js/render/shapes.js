// 도형의 기하·SVG 조립은 src/image/svg/shapes에 있다. 장면과 내보내기는 같은 인스턴스를 쓴다.
import { createShapeRenderer } from "../generated/editors.js?v=1.7.0-four-session-integration";
import {
  grayHex, applyDash, makeArrowHead, polylineMidpoint, roundedPolylinePath, catmullRomPath,
  catmullRomClosedPath, fillTextWithRomanRuns, applyObjectLabelFont, LABEL_OPTICAL_CENTER_EM,
  makeLabelKnockout, applyGlyphHalo, DIM_HALO_RATIO, LABEL_INK,
} from "./core.js?v=1.7.0-four-session-integration";
import { estimateLabelBlock, withBoxLabel, withLineLabel } from "./labels.js?v=1.7.0-four-session-integration";
import { resolveFill } from "./fill.js?v=1.7.0-four-session-integration";
import { getSvgAsset } from "../svg-assets.js?v=1.7.0-four-session-integration";
import { normalizeSrcRect } from "../cut-geometry.js?v=1.7.0-four-session-integration";
import { DEFAULT_TEXT_SIZE_MM } from "../state.js?v=1.7.0-four-session-integration";
import { loadableImageSrc } from "../image-src-policy.js?v=1.7.0-four-session-integration";

export const {
  WAVY_DEFAULTS, getLineDecorationBounds, renderRect, renderEllipse, renderTriangle, renderLine,
  renderPolyline, renderCurve, renderImage, renderSvgAsset, setImageHrefResolver,
} = createShapeRenderer({
  grayHex, applyDash, makeArrowHead, polylineMidpoint, roundedPolylinePath, catmullRomPath,
  catmullRomClosedPath, fillTextWithRomanRuns, applyObjectLabelFont, LABEL_OPTICAL_CENTER_EM,
  makeLabelKnockout, applyGlyphHalo, DIM_HALO_RATIO, LABEL_INK, estimateLabelBlock, withBoxLabel,
  withLineLabel, resolveFill, getSvgAsset, normalizeSrcRect, DEFAULT_TEXT_SIZE_MM, loadableImageSrc,
});
