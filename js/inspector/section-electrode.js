/* ===== INSPECTOR SECTION — 전극·전지(electrode) =====
 *
 * `section-legend.js` 의 selected() / commit() / sync() 3함수 패턴을 그대로 따른다.
 * 컨트롤은 시안(`docs/chem-parts-proposal.html` cellSVG 패널)과 같은 순서다:
 *   전해질 · 용액 색 · 액면 높이 · 왼쪽 라벨 · 오른쪽 라벨 · [전구 켜짐/염다리/e⁻ 화살표]
 *
 * 필드 이름과 기본값은 docs/CHEM_PARTS_SPEC.md §9 를 따른다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";
import { ELECTRODE_DEFAULTS } from "../render/electrode.js?v=1.7.0-four-session-integration";

export function initElectrodeSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("electrode", {
    solInp: {
      type: "text", label: "전해질", placeholder: "KOH(aq)",
      title: "용액 가운데에 들어갈 화학식입니다.\n아래첨자는 H_2O, 위첨자는 Cu^{2+} 처럼 씁니다.",
    },
    liqInp: { type: "color", label: "용액 색", title: "기출은 연한 회색(#c9cdd1)입니다." },
    depInp: { type: "number", label: "액면 높이", step: 0.02, min: 0, max: 1, title: "비커 안쪽 높이에 대한 비율입니다(0~1)." },
    leftInp: { type: "text", label: "왼쪽 라벨", placeholder: "산화 전극", title: "상자 아래 왼쪽에 들어갑니다." },
    rightInp: { type: "text", label: "오른쪽 라벨", placeholder: "환원 전극", title: "상자 아래 오른쪽에 들어갑니다." },
    lampCb: { type: "checkbox", label: "전구 켜짐", title: "전구 둘레에 빛살 6개를 그립니다." },
    bridgeCb: { type: "checkbox", label: "염다리", title: "용액 위를 잇는 ㄷ자 관과 “염다리” 글자를 넣습니다." },
    eArrowCb: { type: "checkbox", label: "e⁻ 화살표", title: "왼쪽 전극에서 도선 쪽으로 전자 이동을 표시합니다." },
  });
  const { solInp, liqInp, depInp, leftInp, rightInp, lampCb, bridgeCb, eArrowCb } = form.inputs;

  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "electrode" ? o : null;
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

  solInp.addEventListener("change", () => {
    commit((t) => { t.solution = solInp.value; });
  });
  liqInp.addEventListener("change", () => {
    commit((t) => { t.liquidColor = liqInp.value; });
  });
  depInp.addEventListener("change", () => {
    const v = Number(depInp.value);
    if (!isFinite(v)) return;
    commit((t) => { t.depth = Math.min(1, Math.max(0, v)); });
  });
  leftInp.addEventListener("change", () => {
    commit((t) => { t.leftLabel = leftInp.value; });
  });
  rightInp.addEventListener("change", () => {
    commit((t) => { t.rightLabel = rightInp.value; });
  });
  lampCb.addEventListener("change", () => {
    commit((t) => { t.lampOn = lampCb.checked; });
  });
  bridgeCb.addEventListener("change", () => {
    commit((t) => { t.saltBridge = bridgeCb.checked; });
  });
  eArrowCb.addEventListener("change", () => {
    commit((t) => { t.showElectronArrow = eArrowCb.checked; });
  });

  function sync() {
    const o = selected();
    if (!o) return;
    // 편집 중인 칸은 건드리지 않는다(입력 중 커서가 튀는 것 방지).
    if (document.activeElement !== solInp) solInp.value = o.solution ?? ELECTRODE_DEFAULTS.solution;
    if (document.activeElement !== liqInp) liqInp.value = o.liquidColor || ELECTRODE_DEFAULTS.liquidColor;
    if (document.activeElement !== depInp) {
      depInp.value = Number.isFinite(o.depth) ? o.depth : ELECTRODE_DEFAULTS.depth;
    }
    if (document.activeElement !== leftInp) leftInp.value = o.leftLabel ?? ELECTRODE_DEFAULTS.leftLabel;
    if (document.activeElement !== rightInp) rightInp.value = o.rightLabel ?? ELECTRODE_DEFAULTS.rightLabel;
    lampCb.checked = o.lampOn !== false;
    bridgeCb.checked = !!o.saltBridge;
    eArrowCb.checked = !!o.showElectronArrow;
  }

  state.subscribe(sync);
  sync();
}
