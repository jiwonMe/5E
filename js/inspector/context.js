/* 도형별 편집기의 라벨 입력과 실행 취소 이력. */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { ptToMm, MIN_TEXT_PT, OBJECT_LABEL_TYPES } from "../state.js?v=1.7.0-four-session-integration";

export function createInspectorContext(state, rows) {
  function makeLabelSizeRow(applies, key, prop = "labelSize") {
    const { row, input: num } = rows[key];
    // 숫자만 입력해도 즉시 반영: input마다 적용하되 Undo 스냅샷은 편집 세션당 1회
    let editSnap = null;
    const applySize = (pushUndo) => {
      const s = state.get();
      const id = (s.selectedIds || [])[0];
      if (!id) return;
      let pt = Number(num.value);
      if (!isFinite(pt) || pt < MIN_TEXT_PT) return; // 입력 중 미완성 값은 무시
      const mm = ptToMm(Math.min(400, pt));
      state.update((s2) => {
        const o = s2.objects.find((it) => it.id === id);
        if (!o || !applies(o) || o.locked) return;
        if (o[prop] === mm) return;
        if (pushUndo && editSnap) { s2.undoStack.push(editSnap); s2.redoStack = []; editSnap = null; }
        o[prop] = mm;
      });
    };
    num.addEventListener("focus", () => { editSnap = jsonClone(state.get().objects); });
    num.addEventListener("input", () => applySize(true));
    num.addEventListener("change", () => { applySize(true); editSnap = null; });
    return { row, num };
  }

  function normalizeLabelType(value, fallback = "quantity") {
    return OBJECT_LABEL_TYPES.includes(value) ? value : fallback;
  }

  function makeLabelTypeRow(applies, key, fallback = "quantity") {
    const { row, input: sel } = rows[key];
    sel.addEventListener("change", () => {
      const s = state.get();
      const id = (s.selectedIds || [])[0];
      if (!id) return;
      const nextType = normalizeLabelType(sel.value, fallback);
      const snap = jsonClone(s.objects);
      state.update((s2) => {
        const o = s2.objects.find((it) => it.id === id);
        if (!o || !applies(o) || o.locked) return;
        if (normalizeLabelType(o.labelType, fallback) === nextType && o.labelType === nextType) return;
        o.labelType = nextType;
        s2.undoStack.push(snap);
        s2.redoStack = [];
      });
    });
    return {
      row,
      sel,
      sync(obj) {
        sel.value = normalizeLabelType(obj?.labelType, fallback);
      },
    };
  }

  // Capture a full objects snapshot from current state (for undo)
  function snapBefore() {
    const s = state.get();
    const ids = s.selectedIds || [];
    return ids.length ? jsonClone(s.objects) : null;
  }

  function pushSnap(snap) {
    if (!snap) return;
    state.update((s) => { s.undoStack.push(snap); s.redoStack = []; });
  }

  // (평가원/자유 설정 object-style mode removed in v0.22.0 — objects are always free.)

  function setButtonDisabled(btn, disabled) {
    btn.disabled = !!disabled;
    btn.style.opacity = disabled ? "0.45" : "";
    btn.style.cursor = disabled ? "default" : "pointer";
  }

  function commitSelectedObject(apply) {
    const s = state.get();
    if (!(s.selectedIds || []).length) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((item) => item.id === (s2.selectedIds || [])[0]);
      if (!o || o.locked) return;
      if (!apply(o)) return;
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  }

  return {
    state, rows,
    snapBefore,
    pushSnap,
    setButtonDisabled,
    makeLabelSizeRow,
    makeLabelTypeRow,
    commitSelectedObject,
  };
}
