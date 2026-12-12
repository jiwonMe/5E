/* ===== INSPECTOR SECTION — 함수 그래프 (funcgraph) =====
 * 개편(2026-07): 함수·요소의 모든 상세 설정(수식·정의역·끝라벨·선종류·선모양·표시점·
 * 수선·구간 화살표)은 이제 "그래프" 모달에서 미리 세팅한다. 재편집도 모달로 한다
 * (좌표평면 더블클릭, 또는 아래 "그래프 편집…" 버튼). 이 인스펙터에는 진입 버튼과
 * 파괴적 escape hatch("곡선으로 변환")만 남긴다. 선 색·굵기는 공용 "선" 섹션(sec1)이 담당.
 * Mount + show/hide live in js/inspector.js. */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { makeSection } from "./widgets.js?v=1.7.0-four-session-integration";
import { openGraphModal } from "../graph/graph-modal.js?v=1.7.0-four-session-integration";
import { haloField, bindHaloInput } from "./science-controls.js?v=1.7.0-four-session-integration";

export function buildFuncgraphSection(ctx) {
  const { state } = ctx;
  const button = {
    type: "button", row: true, className: "",
    style: {
      fontSize: 11, border: "1px solid var(--border)", borderRadius: 6, padding: "4px 8px",
      background: "var(--bg-input)", color: "var(--text-primary)", cursor: "pointer", width: "100%",
    },
  };
  const { section: secFunc, inputs } = makeSection("함수 그래프", { plain: true, fields: {
    hint: { type: "note", label: "함수·표시점·수선·화살표 설정은 그래프 편집 창에서 바꿉니다. (좌표평면 더블클릭 또는 아래 버튼)" },
    editBtn: { ...button, label: "그래프 편집…" },
    convBtn: {
      ...button, label: "곡선으로 변환", style: { ...button.style, marginTop: 4 },
      title: "수식 구동을 끊고 점을 직접 편집할 수 있는 일반 곡선으로 바꿉니다 (표시점·수선·화살표는 사라짐, 되돌리기 불가)",
    },
    halo: haloField,
  } });
  const { editBtn, convBtn, halo } = inputs;

  function currentFuncgraph() {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    const o = id ? s.objects.find((it) => it.id === id) : null;
    return o && o.type === "funcgraph" ? o : null;
  }

  editBtn.addEventListener("click", () => {
    const o = currentFuncgraph();
    if (!o) return;
    if (o.planeId) openGraphModal(o.planeId);
    else window.alert("소속 좌표평면을 찾을 수 없습니다 (곡선으로 변환된 계열일 수 있습니다).");
  });

  // 곡선으로 변환 (§3-2): funcgraph → 일반 곡선(수식/요소 구동을 끊음, 되돌리기 불가).
  convBtn.addEventListener("click", () => {
    const o = currentFuncgraph();
    if (!o || o.locked) return;
    const s = state.get();
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o2 = s2.objects.find((it) => it.id === o.id);
      if (!o2 || o2.locked || o2.type !== "funcgraph") return;
      o2.type = "curve";
      delete o2.expr; delete o2.domainMin; delete o2.domainMax; delete o2.planeId;
      // 그래프 요소(표시점/수선/화살표) 베이크·스펙 제거 — 일반 곡선엔 의미 없음.
      delete o2.markers; delete o2.guideSegs; delete o2.arrowPolys; delete o2.arrowMarks;
      delete o2.markerXs; delete o2.guideXs; delete o2.arrowSpecs;
      o2.fillLevel = 255; o2.fillNone = false; o2.fillStyle = "solid"; o2.arrowHead = "none";
      s2.undoStack.push(snap); s2.redoStack = [];
    });
  });

  bindHaloInput(halo, state, "funcgraph");

  function sync(obj) {
    editBtn.disabled = false;      // 편집 창 진입은 잠금과 무관
    convBtn.disabled = !!obj.locked;
    if (document.activeElement !== halo) halo.value = Number.isFinite(obj.haloRatio) ? obj.haloRatio : "";
  }

  return { secFunc, syncFuncgraph: sync };
}
