/* ===== INSPECTOR SECTION — 말풍선(bubble) =====
 *
 * 몸통 크기와 위치는 캔버스에서 상자를 끌어 정한다. 여기서는 꼬리(방향·위치·길이·휨)와
 * 모서리 둥글기만 다룬다. 구조는 section-axisbreak.js 의 selected() / commit() / sync().
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";

const SIDES = [["bottom", "아래"], ["top", "위"], ["left", "왼쪽"], ["right", "오른쪽"]];

export function initBubbleSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("bubble", {
    sideSel: { type: "select", label: "꼬리 방향", options: SIDES },
    posInp: {
      type: "number", label: "꼬리 위치", step: 0.05, min: 0, max: 1,
      title: "꼬리가 붙는 변에서의 위치입니다. 0은 왼쪽(위) 끝, 1은 오른쪽(아래) 끝입니다.",
    },
    lenInp: { type: "number", label: "꼬리 길이", step: 0.2, min: 0, unit: "mm" },
    widInp: { type: "number", label: "꼬리 폭", step: 0.2, min: 0.2, unit: "mm" },
    skewInp: {
      type: "number", label: "꼬리 휨", step: 0.1, min: -3, max: 3,
      title: "꼬리 끝이 옆으로 기우는 정도입니다. 음수면 반대쪽으로 기웁니다.",
    },
    radInp: { type: "number", label: "모서리", step: 0.2, min: 0, unit: "mm", title: "몸통 모서리의 둥근 정도입니다." },
  });
  const { sideSel, posInp, lenInp, widInp, skewInp, radInp } = form.inputs;

  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "bubble" ? o : null;
  }

  function commit(mut) {
    const s = state.get();
    const o = selected();
    if (!o || o.locked) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const t = s2.objects.find((x) => x.id === o.id);
      if (!t || t.locked) return;
      mut(t);
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  }

  const bindNumber = (inp, key, min, max) => inp.addEventListener("change", () => {
    // 빈 칸은 Number('') = 0으로 저장됐다 — 지운 채 나가면 원래 값으로 되돌린다(코드 점검 10-21 하).
    if (!String(inp.value).trim()) { sync(); return; }
    const v = Number(inp.value);
    if (!Number.isFinite(v) || v < min || (max != null && v > max)) return;
    commit((t) => { t[key] = v; });
  });
  sideSel.addEventListener("change", () => commit((t) => { t.tailSide = sideSel.value; }));
  bindNumber(posInp, "tailPos", 0, 1);
  bindNumber(lenInp, "tailLength", 0, null);
  bindNumber(widInp, "tailWidth", 0.2, null);
  bindNumber(skewInp, "tailSkew", -3, 3);
  bindNumber(radInp, "radius", 0, null);

  function sync() {
    const o = selected();
    if (!o) return;
    const set = (el, v) => { if (document.activeElement !== el) el.value = v; };
    set(sideSel, o.tailSide || "bottom");
    set(posInp, Number.isFinite(o.tailPos) ? o.tailPos : 0.3);
    set(lenInp, Number.isFinite(o.tailLength) ? o.tailLength : 3.2);
    set(widInp, Number.isFinite(o.tailWidth) ? o.tailWidth : 3);
    set(skewInp, Number.isFinite(o.tailSkew) ? o.tailSkew : -0.6);
    set(radInp, Number.isFinite(o.radius) ? o.radius : 2.2);
  }

  state.subscribe(sync);
  sync();
}

