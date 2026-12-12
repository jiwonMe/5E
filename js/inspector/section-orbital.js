/* ===== INSPECTOR SECTION — 오비탈(orbital) =====
 *
 * 한 타입에 갈래가 둘이라 **종류(kind) 셀렉트를 맨 위**에 두고, 고른 갈래의 행만 보인다.
 * 안 쓰는 행을 회색으로 비활성화하는 대신 아예 숨긴다 — 패널이 짧아야 화면이 안 밀린다.
 *
 *   box    전자 수 · 오비탈 이름 표시
 *   shape  모양(s·pz·px·py) · 3축 · 마디면 · 기호
 *
 * 구조는 section-legend.js 의 selected() / commit() / sync() 3함수 패턴 그대로다.
 * 명세: docs/CHEM_PARTS_SPEC.md §4 — 필드 이름·기본값은 거기서만 가져온다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";
import { ORBITAL_CAPACITY } from "../render/orbital.js?v=1.7.0-four-session-integration";

const KINDS = [["box", "오비탈 상자"], ["shape", "오비탈 모양"]];
const SHAPES = [
  ["s", "s 오비탈 (구형)"],
  ["pz", "p 오비탈 (z축)"],
  ["px", "p 오비탈 (x축)"],
  ["py", "p 오비탈 (y축·깊이)"],
];

export function initOrbitalSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("orbital", {
    kindSel: { type: "select", label: "종류", options: KINDS, title: "오비탈 상자(전자 배치)와 오비탈 모양(공간 그림) 중 고릅니다." },
    elecInp: {
      type: "number", label: "전자 수", step: 1, min: 1, max: ORBITAL_CAPACITY,
      title: `전자 수만 넣으면 아우프바우·훈트 규칙대로 스핀 화살표가 채워집니다.\n1s · 2s · 2p · 3s · 3p 순서, 최대 ${ORBITAL_CAPACITY}개.`,
    },
    labCb: {
      type: "checkbox", label: "오비탈 이름", className: "insp-cb",
      title: "칸 아래에 1s · 2s · 2p … 이름을 붙입니다.",
    },
    shapeSel: { type: "select", label: "모양", options: SHAPES, title: "p 오비탈은 두 로브가 핵에서 만나는 물방울꼴입니다." },
    axisCb: { type: "checkbox", label: "3축", className: "insp-cb", title: "x · z · y 세 축을 함께 그립니다." },
    nodeCb: { type: "checkbox", label: "마디면", className: "insp-cb", title: "전자 밀도가 0인 마디면을 점선으로 표시합니다." },
    symCb: { type: "checkbox", label: "기호", className: "insp-cb", title: "s · p_z 같은 오비탈 기호(와 축 이름)를 표시합니다." },
  });
  const { kindSel, elecInp, labCb, shapeSel, axisCb, nodeCb, symCb } = form.inputs;
  const BOX_ROWS = [form.rows.elecInp, form.rows.labCb];
  const SHAPE_ROWS = [form.rows.shapeSel, form.rows.axisCb, form.rows.nodeCb, form.rows.symCb];

  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "orbital" ? o : null;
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

  kindSel.addEventListener("change", () => {
    commit((t) => { t.kind = kindSel.value === "box" ? "box" : "shape"; });
  });
  elecInp.addEventListener("change", () => {
    const v = Math.round(Number(elecInp.value));
    if (!isFinite(v) || v < 1) return;
    commit((t) => { t.electrons = Math.min(ORBITAL_CAPACITY, v); });
  });
  labCb.addEventListener("change", () => {
    commit((t) => { t.showOrbitalLabels = labCb.checked; });
  });
  shapeSel.addEventListener("change", () => {
    commit((t) => { t.orbital = shapeSel.value; });
  });
  axisCb.addEventListener("change", () => {
    commit((t) => { t.showAxis = axisCb.checked; });
  });
  nodeCb.addEventListener("change", () => {
    commit((t) => { t.showNode = nodeCb.checked; });
  });
  symCb.addEventListener("change", () => {
    commit((t) => { t.showSymbol = symCb.checked; });
  });

  function sync() {
    const o = selected();
    if (!o) return;

    const isBox = o.kind === "box";
    if (document.activeElement !== kindSel) kindSel.value = isBox ? "box" : "shape";
    BOX_ROWS.forEach((r) => { r.style.display = isBox ? "" : "none"; });
    SHAPE_ROWS.forEach((r) => { r.style.display = isBox ? "none" : ""; });

    if (isBox) {
      // 편집 중인 칸은 건드리지 않는다(입력 중 커서가 튀는 것 방지).
      if (document.activeElement !== elecInp) {
        elecInp.value = Number.isFinite(o.electrons) ? o.electrons : 8;
      }
      labCb.checked = o.showOrbitalLabels !== false;
    } else {
      if (document.activeElement !== shapeSel) {
        shapeSel.value = SHAPES.some(([v]) => v === o.orbital) ? o.orbital : "pz";
      }
      axisCb.checked = o.showAxis !== false;
      nodeCb.checked = o.showNode !== false;
      symCb.checked = o.showSymbol !== false;
    }
  }

  state.subscribe(sync);
  sync();
}
