/* ===== INSPECTOR SECTION — 중괄호(brace) =====
 *
 * 묶는 구간(p1→p2)은 캔버스에서 두 끝점 핸들로 정한다. 여기서는 꼭짓점의 깊이와
 * 방향, 그리고 꼭짓점 바깥에 붙는 라벨을 다룬다(docs/BIO_PARTS_SPEC.md §1).
 *
 * section-groundarc.js 의 selected() / commit() / sync() 3함수 패턴을 그대로 따른다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";

export function initBraceSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("brace", {
    depthInp: {
      type: "number", label: "깊이", step: 0.5, min: 0.5, unit: "mm",
      title: "꼭짓점이 묶는 선에서 얼마나 튀어나올지 정합니다.",
    },
    flipCb: { type: "checkbox", label: "반대쪽", className: "insp-cb", title: "꼭짓점이 반대편을 향하게 뒤집습니다." },
    showCb: { type: "checkbox", label: "라벨 표시", className: "insp-cb" },
    labelInp: { type: "text", label: "라벨 글자", title: "꼭짓점 바깥에 붙습니다.\n'물리량'으로 두면 t_1 처럼 아래첨자(_)·위첨자(^)가 변환됩니다." },
    typeSel: { type: "select", label: "라벨 종류", options: [["label", "라벨"], ["quantity", "물리량"]] },
  });
  const { depthInp, flipCb, showCb, labelInp, typeSel } = form.inputs;

  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "brace" ? o : null;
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

  depthInp.addEventListener("change", () => {
    const v = Number(depthInp.value);
    if (!isFinite(v) || v <= 0) return;
    commit((t) => { t.depth = v; });
  });
  flipCb.addEventListener("change", () => {
    commit((t) => { t.flipSide = flipCb.checked; });
  });
  showCb.addEventListener("change", () => {
    commit((t) => { t.showLabel = showCb.checked; });
  });
  labelInp.addEventListener("change", () => {
    commit((t) => { t.label = labelInp.value; });
  });
  typeSel.addEventListener("change", () => {
    const v = typeSel.value === "quantity" ? "quantity" : "label";
    commit((t) => { t.labelType = v; });
  });

  function sync() {
    const o = selected();
    if (!o) return;
    if (document.activeElement !== depthInp) depthInp.value = Number.isFinite(o.depth) ? o.depth : 5;
    flipCb.checked = !!o.flipSide;
    showCb.checked = !!o.showLabel;
    if (document.activeElement !== labelInp) labelInp.value = o.label ?? "";
    typeSel.value = o.labelType === "quantity" ? "quantity" : "label";
  }

  state.subscribe(sync);
  sync();
}
