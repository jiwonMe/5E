/* 선 속성의 선택·편집·실행 취소를 React 입력과 연결한다. */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { makeColorPicker, makeSection, supportsDash, DASH_PRESETS } from "./widgets.js?v=1.7.0-four-session-integration";
// 패턴 유효성 판정은 렌더러(applyDash)와 같은 함수를 써야 인스펙터 표시와 실제 그림이 안 어긋난다.
import { normalizeDashPattern } from "../render/core.js?v=1.7.0-four-session-integration";
import { labelerDotDiameter } from "../labeler-target.js?v=1.7.0-four-session-integration";
import { multiApplies } from "./section-multi.js?v=1.7.0-four-session-integration";

const supportsLineStyle = (obj) => supportsDash(obj) || obj?.type === "labeler";

export function buildLineSection(ctx) {
  const { state, snapBefore, pushSnap, makeLabelSizeRow, makeLabelTypeRow } = ctx;

  let _strokeSnap = null;
  const strokeCP = makeColorPicker(
    (lv) => {
      const s = state.get();
      const ids = s.selectedIds || [];
      if (!ids.length) return;
      state.update((s2) => {
        (s2.selectedIds || []).forEach(id => {
          const o = s2.objects.find((o) => o.id === id);
          if (multiApplies(o, "stroke", s2.selectedIds)) o.strokeLevel = lv;
        });
      });
    },
    () => { _strokeSnap = snapBefore(); },
    () => { pushSnap(_strokeSnap); _strokeSnap = null; },
    { swatch: "선 색", bar: "진하기" }
  );
  const {
    sec1, lineLabelFlipRow, lineLabelFlipBtn, dashSliders, partialControls, flipBtn,
    frontRow, frontSel, frontGapRow, frontGapInp, frontFlipBtn, scatterRow, scatterCb, scatterOpenBtn,
  } = ctx.lineLayout.connect(ctx.rows, ctx.linePreviews, strokeCP.el, makeSection);

  const { range: widthRange, input: widthNum } = ctx.rows.width;

  // 미리보기와 방향 표시는 React가 맡고, 선택 변경 및 이력은 도형 편집기가 처리한다.
  const { arrowRow, arrowBtn, lineModeRow, lineModeBtnEls, dashRow, _dashBtnEls, partialDashBtn } = ctx.linePreviews;
  const ARROW_CYCLE = ["end", "start", "both", "none"];
  arrowBtn.addEventListener("click", () => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (o && o.locked) return; // 잠긴 객체는 화살표 변경 금지
      if (o && (o.type === "line" || o.type === "polyline")) {
        const current = ARROW_CYCLE.includes(o.arrowHead) ? o.arrowHead : "none";
        o.arrowHead = ARROW_CYCLE[(ARROW_CYCLE.indexOf(current) + 1) % ARROW_CYCLE.length];
        if (o.type === "line") {
          o.arrowVariant = ({ end: "right", start: "left", both: "both" })[o.arrowHead];
          o.lineMode = o.arrowHead === "none" ? "solid" : "arrow";
          o.lineStyle = o.lineMode;
        }
        s2.undoStack.push(snap);
        s2.redoStack = [];
      }
    });
  });

  // Straight-line mode dials. Re-clicking the active mode advances its variant.
  Object.entries(lineModeBtnEls).forEach(([value, btn]) => {
    btn.addEventListener("click", () => {
      const s = state.get();
      const ids = s.selectedIds || [];
      if (ids.length !== 1) return;
      const snap = jsonClone(s.objects);
      state.update((s2) => {
        const o = s2.objects.find((item) => item.id === ids[0]);
        if (!o || o.type !== "line" || o.locked) return; // 잠긴 객체는 선 모드 변경 금지
        const oldMode = o.lineMode
          ?? (o.lineStyle === "dimensionArrow" ? "lengthArrow" : o.lineStyle)
          ?? (o.arrowHead === "center" ? "middleArrow" : (o.arrowHead ?? "none") === "none" ? "solid" : "arrow");
        if (value === "arrow") {
          const cycle = ["right", "left", "both"];
          const current = cycle.includes(o.arrowVariant)
            ? o.arrowVariant
            : ({ end: "right", start: "left", both: "both" }[o.arrowHead] || "right");
          o.arrowVariant = oldMode === value ? cycle[(cycle.indexOf(current) + 1) % cycle.length] : "right";
          o.arrowHead = { right: "end", left: "start", both: "both" }[o.arrowVariant];
        } else if (value === "middleArrow") {
          const current = o.arrowVariant === "left" ? "left" : "right";
          o.arrowVariant = oldMode === value && current === "right" ? "left" : "right";
          o.arrowHead = "none";
        } else if (value === "lengthArrow") {
          const cycle = ["basic", "rightBar", "leftBar", "bothBars"];
          const current = cycle.includes(o.dimensionVariant) ? o.dimensionVariant : "basic";
          o.dimensionVariant = oldMode === value ? cycle[(cycle.indexOf(current) + 1) % cycle.length] : "basic";
          o.dimensionLabel ??= "d";
          o.arrowHead = "none";
        } else if (value === "scaleBar") {
          const cycle = ["bars", "alt", "simple"];
          const current = cycle.includes(o.scaleBarVariant) ? o.scaleBarVariant : "bars";
          o.scaleBarVariant = oldMode === value ? cycle[(cycle.indexOf(current) + 1) % cycle.length] : "bars";
          // 라벨 필드는 치수선과 공유한다. 축척은 단위가 붙는 게 관례라 기본값을 다르게 준다.
          o.dimensionLabel ??= "0 - 200 km";
          o.arrowHead = "none";
        } else {
          o.arrowHead = "none";
        }
        o.lineMode = value;
        o.lineStyle = value === "lengthArrow" ? "dimensionArrow" : value;
        s2.undoStack.push(snap);
        s2.redoStack = [];
      });
    });
  });

  const { row: dimensionLabelRow, input: dimensionLabelInp } = ctx.rows.dimensionLabel;
  dimensionLabelInp.addEventListener("change", () => {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((item) => item.id === id);
      if (!o || o.type !== "line") return;
      o.dimensionLabel = dimensionLabelInp.value || "d";
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  });
  const dimensionLabelTypeRow = makeLabelTypeRow((o) => o.type === "line", "dimensionType");
  // 치수 라벨(길이 표시 모드)의 글자 크기: obj.dimensionLabelSize (mm)에 저장.
  // 미설정 시 render/shapes.js가 선 두께 기반 자동 크기로 폴백한다.
  const dimensionLabelSizeRow = makeLabelSizeRow((o) => o.type === "line", "dimensionSize", "dimensionLabelSize");

  /* ---- 물결 화살표 전용: 파장·진폭 (lineMode "wavyArrow"일 때만 보인다) ----
   * 파장은 mm다 — 선을 길게 뽑아도 물결의 촘촘함이 유지된다. 렌더러는 이 값으로
   * 파장 수를 정수로 반올림하므로 화살촉은 항상 축 위에서 만난다. */
  function wavyNumberRow(prop, fallback) {
    const { row, input: inp } = ctx.rows[prop];
    const min = Number(inp.min), max = Number(inp.max);
    const fire = () => {
      const v = Number(inp.value);
      if (!Number.isFinite(v)) return;
      const s = state.get();
      const id = (s.selectedIds || [])[0];
      const snap = jsonClone(s.objects);
      state.update((s2) => {
        const o = s2.objects.find((item) => item.id === id);
        if (!o || o.type !== "line" || o.locked) return;
        const nv = Math.min(max, Math.max(min, v));
        if (o[prop] === nv) return;
        s2.undoStack.push(snap); s2.redoStack = [];
        o[prop] = nv;
      });
    };
    inp.addEventListener("input", fire);
    inp.addEventListener("change", fire);
    return { row, inp, fallback };
  }
  const waveLengthRow = wavyNumberRow("waveLength", 5);
  const waveAmpRow = wavyNumberRow("waveAmp", 1.1);
  // 직선부는 파장에 비례한다(화살촉 길이 비례는 기본 굵기에서 안 보였다).
  const waveTailRow = wavyNumberRow("tailRatio", 0.35);

  /* ---- straight-line upright label (Group 3): text input + on/off toggle ----
   * Writes obj.label / obj.labelShow. When on, render.js (withLineLabel) draws
   * the text screen-upright, centered above the line midpoint, default font. */
  const { row: lineLabelRow, input: lineLabelInp } = ctx.rows.lineLabel;
  lineLabelInp.addEventListener("change", () => {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((item) => item.id === id);
      if (!o || o.type !== "line" || o.locked) return;
      if ((o.label ?? "") === lineLabelInp.value) return; // no-op → no undo entry
      o.label = lineLabelInp.value;
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  });

  const lineLabelTypeRow = makeLabelTypeRow((o) => o.type === "line", "lineType");

  const { row: lineLabelShowRow, input: lineLabelShowCb } = ctx.rows.lineLabelShow;
  lineLabelShowCb.addEventListener("change", () => {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    if (!id) return;
    const snap = jsonClone(s.objects);
    const val = lineLabelShowCb.checked;
    state.update((s2) => {
      const o = s2.objects.find((item) => item.id === id);
      if (!o || o.type !== "line" || o.locked) return;
      o.labelShow = val;
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  });

  // ---- 라벨 반전 (Group 6 task 2): mirror the label to the opposite side of the
  // line at the same perpendicular distance. Toggles obj.labelFlip; render.js
  // (withLineLabel) flips the normal-offset sign. Only the position changes. ----
  lineLabelFlipBtn.addEventListener("click", () => {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    if (!id) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((item) => item.id === id);
      if (!o || o.type !== "line" || o.locked) return;
      o.labelFlip = !o.labelFlip;
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  });

  // ---- 라벨 크기 (Group 6 task 6): per-line label font size in points → mm. ----
  const lineLabelSizeRow = makeLabelSizeRow((o) => o.type === "line", "lineSize");

  // ---- Dash presets + length/gap sliders (line/polyline/curve) ----
  DASH_PRESETS.forEach((preset, index) => {
    const btn = _dashBtnEls[index];
    btn.addEventListener("click", () => {
      const s = state.get();
      const ids = s.selectedIds || [];
      if (ids.length !== 1) return;
      const snap = jsonClone(s.objects);
      state.update((s2) => {
        const o = s2.objects.find((o) => o.id === ids[0]);
        if (supportsLineStyle(o)) {
          if (Array.isArray(preset.dashPattern)) {
            // 패턴 프리셋: dashPattern 이 켜지면 2값은 solid(0,0)로 내려 상호배타를 지킨다.
            o.dashPattern = preset.dashPattern.slice();
            o.dashLength = 0;
            o.dashGap = 0;
          } else {
            // 2값 프리셋: 패턴을 지워야 applyDash 가 기존 경로를 탄다.
            delete o.dashPattern;
            o.dashLength = preset.dashLength;
            o.dashGap = preset.dashGap;
          }
          o.partialDash = false; // selecting a normal dash preset exits 부분 점선 mode
          s2.undoStack.push(snap);
          s2.redoStack = [];
        }
      });
    });
  });

  // "부분 점선" (partial dash): half solid + half dashed. Straight line only — sets
  // obj.partialDash and seeds dashRatio/dashFlip; the dashed half reuses 길이/간격.
  partialDashBtn.addEventListener("click", () => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (o && o.type === "line") {
        o.partialDash = true;
        delete o.dashPattern; // 부분 점선은 2값 경로 전용 — 패턴과 상호배타
        if ((o.dashLength ?? 0) <= 0) { o.dashLength = 0.2; o.dashGap = 0.2; } // ensure dashes show
        o.dashRatio ??= 0.5;
        o.dashFlip ??= false;
        s2.undoStack.push(snap);
        s2.redoStack = [];
      }
    });
  });

  const { row: targetMarkerRow, input: targetMarkerSel } = ctx.rows.targetMarker;

  const { row: targetDotSizeRow, input: targetDotSizeInp } = ctx.rows.targetDotSize;

  targetMarkerSel.addEventListener("change", () => {
    if ((state.get().selectedIds || []).length !== 1) return;
    const marker = targetMarkerSel.value === "dot" ? "dot" : "none";
    ctx.commitSelectedObject(o => {
      if (o.type !== "labeler" || (o.targetMarker === "dot" ? "dot" : "none") === marker) return false;
      o.targetMarker = marker;
      if (marker === "dot") o.targetDotDiameter = labelerDotDiameter(o);
      return true;
    });
  });
  let dotEditedId = null, dotUndoRecorded = false;
  targetDotSizeInp.addEventListener("focus", () => {
    dotEditedId = (state.get().selectedIds || [])[0];
    dotUndoRecorded = false;
  });
  targetDotSizeInp.addEventListener("input", () => {
    const diameter = Number(targetDotSizeInp.value);
    if (!Number.isFinite(diameter) || diameter < 0.1) return;
    state.update(s => {
      if ((s.selectedIds || []).length !== 1 || s.selectedIds[0] !== dotEditedId) return;
      const o = s.objects.find(it => it.id === dotEditedId);
      if (!o || o.type !== "labeler" || o.locked || o.targetMarker !== "dot" || o.targetDotDiameter === diameter) return;
      if (!dotUndoRecorded) {
        s.undoStack.push(jsonClone(s.objects));
        s.redoStack = [];
        dotUndoRecorded = true;
      }
      o.targetDotDiameter = diameter;
    });
  });
  targetDotSizeInp.addEventListener("blur", () => {
    dotEditedId = null;
    dotUndoRecorded = false;
    syncLabelerTargetControls(state.get().objects.find(o => o.id === state.get().selectedIds?.[0]));
  });
  targetDotSizeInp.addEventListener("keydown", e => { if (e.key === "Enter") targetDotSizeInp.blur(); });
  function syncLabelerTargetControls(o) {
    const visible = o?.type === "labeler";
    const hasDot = visible && o.targetMarker === "dot";
    targetMarkerRow.style.display = visible ? "" : "none";
    targetDotSizeRow.style.display = hasDot ? "" : "none";
    targetMarkerSel.disabled = !visible || !!o?.locked;
    targetDotSizeInp.disabled = !hasDot || !!o?.locked;
    targetMarkerSel.value = hasDot ? "dot" : "none";
    if (document.activeElement !== targetDotSizeInp) targetDotSizeInp.value = String(labelerDotDiameter(o));
  }
  syncLabelerTargetControls(null);

  // Length/gap sliders — visible only when a dashed preset is active (dashLength > 0).
  function makeDashSliderRow(prop) {
    const { row, range, input: num } = ctx.rows[prop];

    function apply(val) {
      const s = state.get();
      const ids = s.selectedIds || [];
      if (ids.length !== 1) return;
      state.update((s2) => {
        const o = s2.objects.find((o) => o.id === ids[0]);
        if (supportsLineStyle(o)) o[prop] = val;
      });
    }

    let _snap = null;
    range.addEventListener("mousedown", () => { _snap = snapBefore(); });
    range.addEventListener("input", () => {
      const val = parseFloat(range.value);
      num.value = val.toFixed(1);
      apply(val);
    });
    range.addEventListener("change", () => { pushSnap(_snap); _snap = null; });

    let _numSnap = null;
    num.addEventListener("focus", () => { _numSnap = snapBefore(); });
    num.addEventListener("input", () => {
      const raw = parseFloat(num.value);
      if (!isFinite(raw)) return;
      const val = Math.min(1.5, Math.max(0.2, Math.round(raw * 10) / 10));
      range.value = val;
      apply(val);
    });
    num.addEventListener("change", () => { pushSnap(_numSnap); _numSnap = null; });

    return { el: row, range, num };
  }

  const dashLenSlider = makeDashSliderRow("dashLength");
  const dashGapSlider = makeDashSliderRow("dashGap");

  // ---- 부분 점선 전용 컨트롤: 실선 비율(0..1) + 방향 반전. 직선 한 개가 선택되고
  // partialDash가 켜졌을 때만 노출(axisVariant 전용 섹션 패턴과 동일). ----
  // 실선 비율 slider (dashRatio: 시작점 p1 기준 실선 비율)
  const { range: ratioRange, input: ratioNum } = ctx.rows.ratio;

  function applyRatio(val) {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (o && o.type === "line" && !o.locked) o.dashRatio = val; // 잠긴 객체는 실선 비율 변경 금지
    });
  }
  let _ratioSnap = null;
  ratioRange.addEventListener("mousedown", () => { _ratioSnap = snapBefore(); });
  ratioRange.addEventListener("input", () => {
    const val = Math.max(0, Math.min(1, parseFloat(ratioRange.value)));
    ratioNum.value = val.toFixed(2);
    applyRatio(val);
  });
  ratioRange.addEventListener("change", () => { pushSnap(_ratioSnap); _ratioSnap = null; });
  let _ratioNumSnap = null;
  ratioNum.addEventListener("focus", () => { _ratioNumSnap = snapBefore(); });
  ratioNum.addEventListener("input", () => {
    const raw = parseFloat(ratioNum.value);
    if (!isFinite(raw)) return;
    const val = Math.max(0, Math.min(1, raw));
    ratioRange.value = val;
    applyRatio(val);
  });
  ratioNum.addEventListener("change", () => { pushSnap(_ratioNumSnap); _ratioNumSnap = null; });

  // 방향 반전 button (dashFlip toggle): 실선/점선 절반을 좌우 교환.
  flipBtn.addEventListener("click", () => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (o && o.type === "line" && !o.locked) {
        o.dashFlip = !o.dashFlip;
        s2.undoStack.push(snap);
        s2.redoStack = [];
      }
    });
  });

  // ---- 닫기 toggle (single polyline only): off = open <polyline>, on = filled <polygon>.
  // Turning it on flips obj.closed; populate() then reveals the 채우기 section.
  const { row: closeRow, input: closeCb } = ctx.rows.close;

  closeCb.addEventListener("change", () => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = snapBefore();
    const val = closeCb.checked;
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (o && o.locked) return; // 잠긴 객체는 닫기 토글 금지
      if (o && (o.type === "polyline" || o.type === "curve")) {
        s2.undoStack.push(snap);
        s2.redoStack = [];
        o.closed = val;
      }
    });
  });

  /* ---- 곡선 전용: 전선 기호 · 등치선 값 라벨 (지구과학, 2026-07-31) ----
   * 새 객체 타입을 만들지 않고 곡선의 옵션으로 둔다 — 전선도 등치선도 본질이
   * 곡선이라, 옵션으로 두면 꼭짓점을 끌어 구부리는 동작이 그대로 따라온다.
   * 렌더는 js/render/shapes.js renderCurve 가 맡는다. */
  const { row: inlineRow, input: inlineInp } = ctx.rows.inline;

  const { row: inlinePosRow, range: inlinePosRange } = ctx.rows.inlinePos;

  /* ---- 폴리라인 전용: 산점(점만 표시) — 지구과학 H-R도·은하 분포 ---- */
  const applyPolyProp = (mutate) => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = snapBefore();
    state.update((s2) => {
      const o = s2.objects.find((x) => x.id === ids[0]);
      if (!o || o.type !== "polyline" || o.locked) return;
      s2.undoStack.push(snap);
      s2.redoStack = [];
      mutate(o);
    });
  };
  scatterCb.addEventListener("change", () => applyPolyProp((o) => {
    if (scatterCb.checked) o.markerOnly = true; else delete o.markerOnly;
  }));
  scatterOpenBtn.addEventListener("click", () => applyPolyProp((o) => {
    if (o.markerOpen) delete o.markerOpen; else o.markerOpen = true;
  }));

  /* 곡선 필드 공통 반영기 — 선택이 단일 곡선일 때만 동작한다. */
  const applyCurveProp = (mutate) => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = snapBefore();
    state.update((s2) => {
      const o = s2.objects.find((x) => x.id === ids[0]);
      if (!o || o.type !== "curve" || o.locked) return;
      s2.undoStack.push(snap);
      s2.redoStack = [];
      mutate(o);
    });
  };
  frontSel.addEventListener("change", () => applyCurveProp((o) => {
    // 부재 = 기호 없음. 끌 때 필드를 지워 저장 파일을 깨끗하게 둔다.
    if (frontSel.value) o.frontKind = frontSel.value; else delete o.frontKind;
  }));
  frontGapInp.addEventListener("change", () => applyCurveProp((o) => {
    const v = parseFloat(frontGapInp.value);
    if (Number.isFinite(v) && v > 1) o.frontGap = v;
  }));
  frontFlipBtn.addEventListener("click", () => applyCurveProp((o) => {
    if (o.flipSide) delete o.flipSide; else o.flipSide = true;
  }));
  inlineInp.addEventListener("change", () => applyCurveProp((o) => {
    const v = inlineInp.value.trim();
    if (v) o.inlineLabel = v; else delete o.inlineLabel;
  }));
  inlinePosRange.addEventListener("input", () => applyCurveProp((o) => {
    o.inlineLabelT = parseFloat(inlinePosRange.value);
  }));

  // ---- 경사면처리 toggle (single polyline only): rounds interior joints at render. ----
  const { row: roundRow, input: roundCb } = ctx.rows.round;

  roundCb.addEventListener("change", () => {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = snapBefore();
    const val = roundCb.checked;
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (o && o.locked) return; // 잠긴 객체는 경사면처리 토글 금지
      if (o && o.type === "polyline") {
        s2.undoStack.push(snap);
        s2.redoStack = [];
        o.rounded = val;
      }
    });
  });

  // ---- 곡률 반경 (corner radius, world-unit mm): active only when 경사면처리 is on. ----
  const { row: radiusRow, input: radiusInp } = ctx.rows.curveRadius;

  function commitRadius() {
    const val = parseFloat(radiusInp.value);
    if (!isFinite(val)) return;
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (!o || o.type !== "polyline" || o.locked) return;
      o.cornerRadius = Math.max(0, val);
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  }
  radiusInp.addEventListener("keydown", (e) => { if (e.key === "Enter") radiusInp.blur(); });
  radiusInp.addEventListener("blur", commitRadius);

  // Highlight the active preset button (or none, for a custom slider value).
  function syncDashControls(obj) {
    const dl = obj.dashLength ?? 0;
    const dg = obj.dashGap ?? 0;
    // 패턴(일점쇄선 등)이 살아 있으면 그쪽이 활성 프리셋 — 렌더러(applyDash)의 우선순위와 같다.
    const pat = normalizeDashPattern(obj.dashPattern);
    const isPartial = obj.type === "line" && !!obj.partialDash;
    _dashBtnEls.forEach((btn, i) => {
      const p = DASH_PRESETS[i];
      // In partial mode no plain preset is the active "선 종류" (the partial button is).
      const active = !isPartial && (Array.isArray(p.dashPattern)
        ? (!!pat && p.dashPattern.length === pat.length && p.dashPattern.every((v, k) => v === pat[k]))
        : (!pat && p.dashLength === dl && p.dashGap === dg));
      btn.style.background = active ? "var(--control-selected-bg)" : "var(--bg-input)";
      btn.style.color      = active ? "var(--control-selected-text)" : "var(--text-primary)";
      btn.style.border     = active ? "1px solid var(--accent)" : "1px solid var(--border)";
    });
    // 부분 점선 button: shown for straight lines only; highlighted when active.
    partialDashBtn.style.display = obj.type === "line" ? "" : "none";
    partialDashBtn.style.background = isPartial ? "var(--control-selected-bg)" : "var(--bg-input)";
    partialDashBtn.style.color      = isPartial ? "var(--control-selected-text)" : "var(--text-primary)";
    partialDashBtn.style.border     = isPartial ? "1px solid var(--accent)" : "1px solid var(--border)";

    // 길이/간격 슬라이더는 2값 점선 전용 — 패턴이 켜져 있으면 감춘다.
    const dashed = !pat && dl > 0;
    dashSliders.style.display = dashed ? "" : "none";
    if (dashed) {
      dashLenSlider.range.value = dl; dashLenSlider.num.value = dl.toFixed(1);
      dashGapSlider.range.value = dg; dashGapSlider.num.value = dg.toFixed(1);
    }

    // 실선 비율 / 방향 반전: only for a single straight line in partial mode.
    partialControls.style.display = isPartial ? "" : "none";
    if (isPartial) {
      const r = Math.max(0, Math.min(1, obj.dashRatio ?? 0.5));
      if (document.activeElement !== ratioNum) {
        ratioRange.value = r;
        ratioNum.value = r.toFixed(2);
      }
    }
  }

  let _widthSnap = null;
  widthRange.addEventListener("mousedown", () => { _widthSnap = snapBefore(); });
  widthRange.addEventListener("input", () => {
    const val = parseFloat(widthRange.value);
    widthNum.value = val.toFixed(1);
    const s = state.get();
    const ids = s.selectedIds || [];
    if (!ids.length) return;
    state.update((s2) => {
      (s2.selectedIds || []).forEach(id => {
        const o = s2.objects.find((o) => o.id === id);
        if (multiApplies(o, "stroke", s2.selectedIds)) o.strokeWidth = val;
      });
    });
  });
  widthRange.addEventListener("change", () => { pushSnap(_widthSnap); _widthSnap = null; });

  let _widthNumSnap = null;
  widthNum.addEventListener("focus", () => { _widthNumSnap = snapBefore(); });
  widthNum.addEventListener("input", () => {
    const raw = parseFloat(widthNum.value);
    if (!isFinite(raw)) return;
    const val = Math.min(0.5, Math.max(0.1, Math.round(raw * 10) / 10));
    widthRange.value = val;
    const s = state.get();
    const ids = s.selectedIds || [];
    if (!ids.length) return;
    state.update((s2) => {
      (s2.selectedIds || []).forEach(id => {
        const o = s2.objects.find((o) => o.id === id);
        if (multiApplies(o, "stroke", s2.selectedIds)) o.strokeWidth = val;
      });
    });
  });
  widthNum.addEventListener("change", () => { pushSnap(_widthNumSnap); _widthNumSnap = null; });

  // ---- 각도 (straight line only): set the line's angle in degrees ----
  // angle = atan2(p2.y - p1.y, p2.x - p1.x). Editing rotates the line about its
  // midpoint, preserving length. Axis-aligned angles snap to an exact horizontal
  // / vertical so 0° / 90° land precisely. One undo entry per edit.
  const { row: angleRow, input: angleInp } = ctx.rows.lineAngle;

  function commitAngle() {
    const val = parseFloat(angleInp.value);
    if (!isFinite(val)) return;
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === ids[0]);
      if (!o || o.type !== "line" || o.locked) return;
      const mx = (o.p1.x + o.p2.x) / 2, my = (o.p1.y + o.p2.y) / 2;
      const len = Math.hypot(o.p2.x - o.p1.x, o.p2.y - o.p1.y);
      const rad = (val * Math.PI) / 180;
      let nx = Math.cos(rad), ny = Math.sin(rad);
      const n = ((val % 360) + 360) % 360;
      if (n === 0 || n === 180) ny = 0;   // exact horizontal
      if (n === 90 || n === 270) nx = 0;  // exact vertical
      const hx = (nx * len) / 2, hy = (ny * len) / 2;
      o.p1 = { x: mx - hx, y: my - hy };
      o.p2 = { x: mx + hx, y: my + hy };
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  }
  angleInp.addEventListener("keydown", (e) => { if (e.key === "Enter") angleInp.blur(); });
  angleInp.addEventListener("blur", commitAngle);

  return {
    sec1, strokeCP, widthRange, widthNum,
    arrowRow, arrowBtn,
    lineModeRow, lineModeBtnEls,
    dimensionLabelRow, dimensionLabelInp, dimensionLabelTypeRow, dimensionLabelSizeRow,
    waveLengthRow, waveAmpRow, waveTailRow,
    lineLabelRow, lineLabelInp, lineLabelTypeRow, lineLabelShowRow, lineLabelShowCb,
    syncLabelerTargetControls,
    lineLabelFlipRow, lineLabelSizeRow,
    dashRow, _dashBtnEls, partialDashBtn, dashSliders, dashLenSlider, dashGapSlider,
    partialControls, ratioRange, ratioNum, flipBtn,
    closeRow, closeCb, roundRow, roundCb, radiusRow, radiusInp,
    frontRow, frontSel, frontGapRow, frontGapInp, inlineRow, inlineInp, inlinePosRow, inlinePosRange,
    scatterRow, scatterCb,
    angleRow, angleInp, syncDashControls,
  };
}
