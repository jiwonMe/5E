// 화면과 내보내기에서 같은 무늬와 색을 사용한다.
import { createSvgFills } from "../generated/editors.js?v=1.7.0-four-session-integration";
import { resolveObjectStyle } from "../style-mode.js?v=1.7.0-four-session-integration";

export const { resolveFill, makeFillPattern } = createSvgFills(resolveObjectStyle);
