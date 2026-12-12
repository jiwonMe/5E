/* ===== INSPECTOR — 여러 개 골랐을 때 (1.7.3, 없앤 「전체 통일/수정」 창의 몫) =====
 *   · multiApplies(): 여러 개를 골랐을 때 값을 넣을 대상인지 — 잠긴 것은 건너뛰고,
 *     그 종류에만 넣는다(선 굵기·색은 선이 있는 것에만, 면은 면이 있는 것에만).
 *     하나만 골랐을 때는 지금까지처럼 늘 true(단일 선택 동작은 바꾸지 않는다).
 *   · sameValue(): 값이 모두 같으면 그 값, 다르면 MIXED. */

import { LINE_TYPES } from "./widgets.js?v=1.7.0-four-session-integration";

export const MIXED = Symbol("mixed");
export const MIXED_MARK = "–";

const NO_STROKE = new Set(["text", "formula", "image"]);
const isText = (o) => o?.type === "text" || o?.type === "formula";

export function multiApplies(o, kind, selectedIds) {
  if (!o) return false;
  if ((selectedIds || []).length <= 1) return true;
  if (o.locked) return false;
  if (kind === "stroke") return !NO_STROKE.has(o.type);
  if (kind === "fill") return !NO_STROKE.has(o.type) && !(LINE_TYPES.includes(o.type) && o.closed !== true);
  if (kind === "text") return isText(o);
  return true;
}

export function sameValue(list, read) {
  if (!list.length) return MIXED;
  const first = read(list[0]);
  return list.every((o) => read(o) === first) ? first : MIXED;
}
