/* ===== INSPECTOR SECTION — 진자 (pendulum display options) =====
 * Extracted verbatim from initInspector() in js/inspector.js (v0.44.0
 * split). Builds the section DOM and wires its events; mounting into the
 * inspector panel happens in js/inspector.js (the orchestrator). */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { addEndpointControls } from "./science-controls.js?v=1.7.0-four-session-integration";
import { makeSection } from "./widgets.js?v=1.7.0-four-session-integration";

export function buildPendulumSection(ctx) {
  const { state } = ctx;

  /* ---- Section: 진자 (pendulum-only display options) ----
   * 중앙잔상 / 대칭잔상 / 길이표시 toggles + the 길이라벨 text (rendered as a physics
   * quantity label — see render.js renderPendulum, which reuses makeUprightLabel
   * with labelType "quantity", exactly like line/dimension labels). */
  const toggle = label => ({ type: "checkbox", label, labelAfter: true, className: "insp-cb" });
  const { section: secPend, inputs, rows } = addEndpointControls(makeSection, state, "pendulum", {
    showCenterGhost: toggle("중앙잔상"),
    showSymmetricGhost: toggle("대칭잔상"),
    showLengthLabel: toggle("길이표시"),
    lengthLabel: { type: "text", label: "길이라벨" },
    bobRadius: { type: "number", label: "추 반지름", step: 0.1, min: 0.5, unit: "mm" },
  });
  function bindPendCheckbox(prop) {
    const row = rows[prop], cb = inputs[prop];
    cb.addEventListener("change", () => {
      const s = state.get();
      if (!(s.selectedIds || []).length) return;
      const snap = jsonClone(s.objects);
      const val = cb.checked;
      state.update((s2) => {
        const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
        if (!o || o.type !== "pendulum" || o.locked) return;
        s2.undoStack.push(snap); s2.redoStack = [];
        o[prop] = val;
      });
    });
    return { row, cb };
  }

  const pendCenterCb = bindPendCheckbox("showCenterGhost");
  const pendSymCb = bindPendCheckbox("showSymmetricGhost");
  const pendLenCb = bindPendCheckbox("showLengthLabel");
  const { lengthLabel: pendLabelRow, bobRadius: pendBobRow } = rows;
  const { lengthLabel: pendLabelInp, bobRadius: pendBobInp } = inputs;

  function commitPendLabel() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    const val = pendLabelInp.value;
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== "pendulum" || o.locked) return;
      if ((o.lengthLabel ?? "") === val) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      o.lengthLabel = val;
    });
  }
  pendLabelInp.addEventListener("input", commitPendLabel);
  pendLabelInp.addEventListener("change", commitPendLabel);

  /* 추 반지름(mm) — 렌더러는 원래 bobRadius 를 읽는데(자동값 우선순위: 저장값 > 길이 비례)
   * 조절 UI가 없었다(2026-07-31 교사 요구). 비우면 자동으로 돌아간다. */
  function commitPendBob() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const raw = pendBobInp.value.trim();
    const val = raw === "" ? null : parseFloat(raw);
    if (val !== null && (!isFinite(val) || val <= 0)) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== "pendulum" || o.locked) return;
      if ((o.bobRadius ?? null) === val) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      if (val === null) delete o.bobRadius;   // 비우면 자동(길이 비례)으로 복귀
      else o.bobRadius = val;
    });
  }
  pendBobInp.addEventListener("keydown", (e) => { if (e.key === "Enter") pendBobInp.blur(); });
  pendBobInp.addEventListener("blur", commitPendBob);

  return { secPend, pendCenterCb, pendSymCb, pendLenCb, pendLabelRow, pendLabelInp,
           pendBobRow, pendBobInp };
}
