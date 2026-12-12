/* ===== INSPECTOR SECTION — 입자 상자(particlebox) =====
 *
 * 물질의 상태(고체·액체·기체)를 입자로 보여 주는 상자다.
 * 값의 뜻·기본값은 docs/CHEM_PARTS_SPEC.md §3 을 따른다(필드 이름 동일).
 *
 * 배치는 `obj.seed` 로 재현되는 결정적 난수라서, 같은 파일을 다시 열어도 같은 그림이
 * 나온다. 그래서 "다시 뿌리기"는 난수를 새로 돌리는 게 아니라 **seed 를 바꾸는 것**이다
 * — [위치 섞기] 버튼이 하는 일이 그것이다(선형합동 16807 곱셈기).
 *
 * 구조는 section-legend.js 의 selected() / commit() / sync() 3함수 패턴 그대로다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";
import { PARTICLE_STATES, PARTICLE_MOTIONS, PARTICLE_SHAPES } from "../render/particlebox.js?v=1.7.0-four-session-integration";

const STATES = [["solid", "고체 (격자)"], ["liquid", "액체"], ["gas", "기체"]];
const MOTIONS = [["none", "없음"], ["trail", "속도선(꼬리)"], ["arrow", "화살표"]];
const SHAPES = [["circle", "원"], ["square", "사각"]];

export function initParticleBoxSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("particlebox", {
    stateSel: {
      type: "select", label: "상태", options: STATES,
      title: "고체는 격자로 줄 세우고, 액체는 아래쪽에 모이며 액면선이 하나 생깁니다. 기체는 상자 전체에 흩어집니다.",
    },
    cntInp: { type: "number", label: "입자 수", step: 1, min: 1, unit: "개", title: "너무 많으면 겹치지 않게 놓을 자리가 없어집니다." },
    radInp: {
      type: "number", label: "입자 크기", step: 0.05, min: 0.1,
      title: "상자 한 변을 24로 봤을 때의 반지름입니다. 상자를 키우면 입자도 같이 커집니다.",
    },
    motSel: { type: "select", label: "움직임 표시", options: MOTIONS, title: "액체·기체에서만 나타납니다. 고체에서는 무시됩니다." },
    shpSel: { type: "select", label: "입자 모양", options: SHAPES },
    mixCb: { type: "checkbox", label: "2종 혼합", title: "홀수 번째 입자를 진한 색 사각으로 그려 두 종류가 섞인 것처럼 보이게 합니다." },
    shuffleBtn: { type: "button", label: "⟳ 위치 섞기", title: "누를 때마다 겹치지 않게 다시 뿌립니다. 배치는 저장되므로 파일을 다시 열어도 그대로입니다." },
  });
  const { stateSel, cntInp, radInp, motSel, shpSel, mixCb, shuffleBtn } = form.inputs;

  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "particlebox" ? o : null;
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

  stateSel.addEventListener("change", () => {
    const v = PARTICLE_STATES.includes(stateSel.value) ? stateSel.value : "gas";
    commit((t) => { t.state = v; });
  });
  motSel.addEventListener("change", () => {
    const v = PARTICLE_MOTIONS.includes(motSel.value) ? motSel.value : "none";
    commit((t) => { t.motion = v; });
  });
  shpSel.addEventListener("change", () => {
    const v = PARTICLE_SHAPES.includes(shpSel.value) ? shpSel.value : "circle";
    commit((t) => { t.particleShape = v; });
  });
  mixCb.addEventListener("change", () => {
    commit((t) => { t.mix = mixCb.checked; });
  });
  cntInp.addEventListener("change", () => {
    const v = Math.round(Number(cntInp.value));
    if (!isFinite(v) || v < 1) return;
    commit((t) => { t.count = v; });
  });
  radInp.addEventListener("change", () => {
    const v = Number(radInp.value);
    if (!isFinite(v) || v <= 0) return;
    commit((t) => { t.particleRadius = v; });
  });
  shuffleBtn.addEventListener("click", () => {
    // seed 를 새 값으로 굴린다 — 렌더러가 이 값으로 배치를 다시 계산한다.
    commit((t) => { t.seed = ((t.seed || 7) * 16807 + 11) % 2147483647; });
  });

  function sync() {
    const o = selected();
    if (!o) return;
    // 편집 중인 칸은 건드리지 않는다(입력 중 커서가 튀는 것 방지).
    if (document.activeElement !== stateSel) stateSel.value = PARTICLE_STATES.includes(o.state) ? o.state : "gas";
    if (document.activeElement !== motSel) motSel.value = PARTICLE_MOTIONS.includes(o.motion) ? o.motion : "none";
    if (document.activeElement !== shpSel) shpSel.value = PARTICLE_SHAPES.includes(o.particleShape) ? o.particleShape : "circle";
    mixCb.checked = o.mix === true;
    if (document.activeElement !== cntInp) cntInp.value = Number.isFinite(o.count) ? o.count : 14;
    if (document.activeElement !== radInp) radInp.value = Number.isFinite(o.particleRadius) ? o.particleRadius : 1.15;
    // 고체에서는 움직임 표시가 무시되므로 컨트롤도 흐리게 해서 오해를 막는다.
    const solid = (o.state || "gas") === "solid";
    motSel.disabled = solid;
    motSel.parentElement.style.opacity = solid ? "0.45" : "";
    // 격자 배치는 난수를 쓰지 않으므로 섞을 것이 없다.
    shuffleBtn.disabled = solid;
    shuffleBtn.style.opacity = solid ? "0.45" : "";
  }

  state.subscribe(sync);
  sync();
}
