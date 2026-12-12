/* ===== INSPECTOR SECTION — 좌표평면 (coordplane) =====
 * 좌표평면의 각종 설정(형태·범위·격자·눈금·라벨…)은 인스펙터에 펼치지 않는다 —
 * 전부 그래프 모달(graph-modal.js) 한 화면에서 다룬다(사용자 지시: "설정이 밖으로
 * 튀어나올 필요가 없다. 좌표 세팅 → 함수 세팅 → 출력"). 여기는 진입 버튼과
 * 내보내기 토글만 남긴 슬림 패널.
 *   - 그래프 편집… : richLabels(그래프 도구) 평면 → 통합 그래프 모달(편집 모드),
 *                    구형 평면(함수입력이 만든 것) → 기존 상세 편집 모달.
 *   - 내보내기 포함 : exportable 토글(요구 6 잔존 기능).
 * 더블클릭 재편집도 같은 분기를 탄다(tools.js). */

import { makeSection } from "./widgets.js?v=1.7.0-four-session-integration";
import { openPlaneModal } from "../function-graph/plane-modal.js?v=1.7.0-four-session-integration";
import { openGraphModal } from "../graph/graph-modal.js?v=1.7.0-four-session-integration";
import { state } from "../state.js?v=1.7.0-four-session-integration";
import { haloField, bindHaloInput } from "./science-controls.js?v=1.7.0-four-session-integration";

export function buildCoordplaneSection(ctx) {
  const { commitSelectedObject } = ctx;
  const { section: secCoord, inputs } = makeSection("좌표평면", { plain: true, fields: {
    editBtn: {
      type: "button", label: "그래프 편집…", className: "",
      title: "좌표 틀과 그 위의 함수·직선/꺾은선을 한 화면에서 편집합니다 (더블클릭과 동일)",
      style: {
        width: "100%", marginBottom: 8, fontSize: 12, padding: 6, border: "1px solid var(--accent)",
        borderRadius: 6, background: "var(--control-selected-bg)", color: "var(--text-primary)", cursor: "pointer",
      },
    },
    hint: { type: "note", label: "형태·칸 수·라벨·계열은 편집 화면에서 바꿉니다." },
    exportCb: { type: "checkbox", label: "내보내기 포함", labelAfter: true, className: "insp-cb" },
    halo: haloField,
  } });
  const { editBtn, exportCb, halo } = inputs;
  const applies = (o) => o && o.type === "coordplane";
  editBtn.addEventListener("click", () => {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    const o = id ? s.objects.find((it) => it.id === id) : null;
    if (!o || o.type !== "coordplane") return;
    if (o.richLabels) openGraphModal(o.id);
    else openPlaneModal(o.id);
  });
  exportCb.addEventListener("change", () => {
    const val = exportCb.checked;
    commitSelectedObject((o) => {
      if (!applies(o) || o.exportable === val) return false;
      o.exportable = val;
      return true;
    });
  });

  bindHaloInput(halo, state, "coordplane");

  function sync(obj) {
    editBtn.disabled = !!obj.locked;
    exportCb.checked = obj.exportable !== false;
    exportCb.disabled = !!obj.locked;
    if (document.activeElement !== halo) halo.value = Number.isFinite(obj.haloRatio) ? obj.haloRatio : "";
  }


  return { secCoord, syncCoordplane: sync };
}
