/* 그림 편집기 구독과 도형별 수치 편집기 연결.
 * 속성 칸의 구조·선택 상태·공통 명령은 src/image/inspector가 담당한다. */
import { mountImageInspector } from "./generated/editors.js?v=1.7.0-four-session-integration";
import { jsonClone } from "./json-clone.js?v=1.7.0-four-session-integration";
import { formatKey } from "./shortcut-catalog.js?v=1.7.0-four-session-integration";
import { IS_MAC } from "./platform.js?v=1.7.0-four-session-integration";
import { pushArtboardHistoryBarrier } from "./artboard-history-barrier.js?v=1.7.0-four-session-integration";
import { startImageCompare } from "./image-compare.js?v=1.7.0-four-session-integration";
import { startSmartCutoutForImage } from "./image-cutout.js?v=1.7.0-four-session-integration";
import { groupGeometry } from "./transform.js?v=1.7.0-four-session-integration";
import { openLabelerTextEditor, startEditingTextObject } from "./tools.js?v=1.7.0-four-session-integration";
import {
  DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, mmToPt, ptToMm, MIN_TEXT_PT,
  TEXT_FONTS, normalizeTextRunStyle, LETTER_SPACING_MIN, LETTER_SPACING_MAX,
  WIDTH_SCALE_MIN, WIDTH_SCALE_MAX,
} from "./state.js?v=1.7.0-four-session-integration";
import { resolveObjectStyle } from "./style-mode.js?v=1.7.0-four-session-integration";
import {
  SHAPE_TYPES, LINE_TYPES, CIRCUIT_HEIGHT_ELEMENTS, supportsDash, isColorDragging, installInspectorWidgets,
  GRAY_LEVELS, levelToHex, DASH_PRESETS,
} from "./inspector/widgets.js?v=1.7.0-four-session-integration";
import { nodeDiameterFromBox } from "./tools/node-placement.js?v=1.7.0-four-session-integration";
import { setLeftWidthCap } from "./shell-left-width.js?v=1.7.0-four-session-integration";
import { createInspectorContext } from "./inspector/context.js?v=1.7.0-four-session-integration";
import { buildLineSection } from "./inspector/section-line.js?v=1.7.0-four-session-integration";
import { buildGeometrySection } from "./inspector/section-geometry.js?v=1.7.0-four-session-integration";
import { buildPendulumSection } from "./inspector/section-pendulum.js?v=1.7.0-four-session-integration";
import { buildSpringSection } from "./inspector/section-spring.js?v=1.7.0-four-session-integration";
import { buildApparatusSection } from "./inspector/section-apparatus.js?v=1.7.0-four-session-integration";
import { buildLabApparatusSection } from "./inspector/section-lab-apparatus.js?v=1.7.0-four-session-integration";
import { isLabApparatus } from "./lab-apparatus.js?v=1.7.0-four-session-integration";
import { buildOpticalBenchSection } from "./inspector/section-optical-bench.js?v=1.7.0-four-session-integration";
import { buildChargeFieldSection, buildFieldLinesSection, buildStandingWaveSection } from "./inspector/section-field.js?v=1.7.0-four-session-integration";
import { buildCoordplaneSection } from "./inspector/section-coordplane.js?v=1.7.0-four-session-integration";
import { buildFuncgraphSection } from "./inspector/section-funcgraph.js?v=1.7.0-four-session-integration";
import { createArrangeController, selectionSummary, selectionUnitCount } from "./inspector/section-arrange.js?v=1.7.0-four-session-integration";
import { initInspectorMode, headTitle } from "./inspector/inspector-mode.js?v=1.7.0-four-session-integration";
import { multiApplies, sameValue, MIXED, MIXED_MARK } from "./inspector/section-multi.js?v=1.7.0-four-session-integration";

// 속성 패널(오른쪽 칸) 폭 한계(시안 29): 가장 좁게 212(머리줄 오른쪽 조작 묶음의 실제 폭), 가장 넓게 480.
// 위 막대 가운데 칸은 단추를 다 접어도 380px은 있어야 겹치지 않는다(1024 창 + 왼쪽 320 → 오른쪽은 324까지).
const RIGHT_PANEL_MIN = 212, RIGHT_PANEL_MAX = 480, CENTER_MIN_WIDTH = 380;

/* ===== PUBLIC ===== */
export function initInspector(state) {
  const host = document.getElementById("inspector");
  if (!host) return;
  const inspector = mountImageInspector(host, {
    state,
    cloneObjects: jsonClone,
    style: {
      fonts: TEXT_FONTS,
      defaultFont: DEFAULT_TEXT_FONT,
      defaultSize: DEFAULT_TEXT_SIZE_MM,
      minSize: MIN_TEXT_PT,
      letterSpacing: [LETTER_SPACING_MIN, LETTER_SPACING_MAX],
      widthScale: [Math.round(WIDTH_SCALE_MIN * 100), Math.round(WIDTH_SCALE_MAX * 100)],
      colors: [...GRAY_LEVELS].reverse().map(level => ({ level, hex: levelToHex(level) })),
      mmToPt, ptToMm, resolve: resolveObjectStyle, applies: multiApplies, runStyle: normalizeTextRunStyle,
      editLabel: (id, leader) => (leader ? openLabelerTextEditor : startEditingTextObject)(id, null, { detailed: true }),
    },
    newGroupId: () => Date.now().toString(),
    pushBoardHistory: pushArtboardHistoryBarrier,
    compare: image => startImageCompare(state, image),
    cutout: startSmartCutoutForImage,
    keys: { group: formatKey("Mod+G"), ungroup: formatKey("Mod+Shift+G"), undo: IS_MAC ? "⌘Z" : "Ctrl+Z" },
    describe: objects => ({ ...selectionSummary(objects), units: selectionUnitCount(objects) }),
    arrange: createArrangeController(state),
  }, DASH_PRESETS);
  installInspectorWidgets(inspector);
  const ctx = createInspectorContext(state, inspector.rows);
  const { setButtonDisabled } = ctx;

  // Wire left-edge resize handle
  const resizeHandle = document.getElementById("inspector-resize");
  const panelRight = document.querySelector(".panel-right");
  const panelLeft = document.querySelector(".panel-left");
  const appRoot = panelRight?.closest(".app");
  const centerRoom = () => (appRoot?.clientWidth || window.innerWidth) - (panelLeft?.offsetWidth || 0) - CENTER_MIN_WIDTH;
  const rightWidthMax = () => Math.max(RIGHT_PANEL_MIN, Math.min(RIGHT_PANEL_MAX, centerRoom()));
  if (panelRight) {
    // 왼쪽 칸을 넓힐 때도 오른쪽 칸을 빼고 가운데 칸이 380px 밑으로 줄지 않게(shell-left-width가 이 값으로 상한을 둔다).
    setLeftWidthCap(() => (appRoot?.clientWidth || window.innerWidth) - panelRight.offsetWidth - CENTER_MIN_WIDTH);
    // 창을 줄였을 때 이미 넓혀 둔 오른쪽 칸이 가운데 칸을 짓누르면 줄인다.
    window.addEventListener("resize", () => { const max = rightWidthMax(); if (panelRight.offsetWidth > max + 1 && appRoot?.style.getPropertyValue("--panel-right-w")) appRoot.style.setProperty("--panel-right-w", max + "px"); });
  }
  if (resizeHandle && panelRight) {
    resizeHandle.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = panelRight.offsetWidth;
      const displayScale = panelRight.getBoundingClientRect().width / startW;
      function onMove(e2) {
        // F101·F102(시안 29): 가장 좁게 212, 가장 넓게 480 — 다만 위 막대 가운데 칸이 380px 밑으로 줄지 않게 창·왼쪽 칸에 맞춰 묶는다.
        const newW = Math.min(rightWidthMax(), Math.max(RIGHT_PANEL_MIN, startW + (startX - e2.clientX) / displayScale));
        panelRight.closest(".app").style.setProperty("--panel-right-w", newW + "px");
      }
      function onUp() {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      }
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });
  }

  // 각 수치 편집기의 입력·선택 유지와 캔버스 반영을 연결한다.
  const {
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
  } = buildLineSection({ ...ctx, linePreviews: inspector.linePreviews, lineLayout: inspector.lineLayout });
  const {
    xF, yF, wF, hF, rotF, xyPair, whPair, lockAspectRow, lockAspectCb, trimRow,
    radF, saF, swF, arcPair,
    labelRow, labelInp, objectLabelTypeRow, arcLabelEditRow, arcLabelEditBtn,
    showLabelRow, showLabelCb, labelPosRow, labelPosSel, nodeSizeRow, nodeSizeInp,
    labelerLenRow, labelerLenInp, labelerAngleRow, labelerAngleInp,
    labelBgRow, labelHaloRow, syncLabelHalo,
    labelerLine2Row, syncLabelerLine2,
    boxLabel, boxLabelSizeRow,
    gapRow, gapInp, circuitHeightF, bodyScaleRow, bodyScaleInp,
    axisVarRow, axisVarBtns, axisLabelXRow, axisLabelYRow, axisLabelTypeRow, tickRow, tickInp,
    centerLineRow, centerLineSel, term1, term2, terminalLabelTypeRow,
    raSizeF, raAngleF, raDirRow, raDirSel,
    appLengthF, appAngleF, appThicknessF, appNeedleF,
    pulleyVariantRow, pulleyVariantSel, clampFlipRow, clampFlipCb, scaleTextRow, scaleTextInp,
  } = buildGeometrySection({ ...ctx, geometry: inspector.geometry });
  const { pendCenterCb, pendSymCb, pendLenCb, pendLabelRow, pendLabelInp,
          pendBobRow, pendBobInp } = buildPendulumSection(ctx);
  const { syncSpring } = buildSpringSection(ctx);
  const { syncApparatus } = buildApparatusSection({ ...ctx, bindFields: inspector.bindFields });
  const { syncLabApparatus } = buildLabApparatusSection(ctx);
  const { syncOpticalBench } = buildOpticalBenchSection(ctx);
  const { syncChargeField } = buildChargeFieldSection(ctx);
  const { syncFieldLines } = buildFieldLinesSection(ctx);
  const { syncStandingWave } = buildStandingWaveSection(ctx);
  const { syncCoordplane } = buildCoordplaneSection(ctx);
  const { syncFuncgraph } = buildFuncgraphSection(ctx);
  const inspectorMode = initInspectorMode(inspector.mountMode);

  function setStyleControlsDisabled(disabled, locked = false) {
    strokeCP.setDisabled(disabled);
    widthRange.disabled = disabled;
    widthNum.disabled = disabled;
    [
      arrowBtn,
      partialDashBtn,
      flipBtn,
      ...Object.values(lineModeBtnEls),
      ..._dashBtnEls,
    ].forEach((btn) => setButtonDisabled(btn, disabled));
    dashLenSlider.range.disabled = disabled;
    dashLenSlider.num.disabled = disabled;
    dashGapSlider.range.disabled = disabled;
    dashGapSlider.num.disabled = disabled;
    ratioRange.disabled = disabled;
    ratioNum.disabled = disabled;
    centerLineSel.disabled = disabled || locked;
  }

  /* 1.7.3 대조 검수(12-03): 여러 개·묶음을 골랐을 때 선 칸은 선 색·진하기·굵기만.
   * 하나를 골랐을 때만 정하는 줄(화살표 종류·라벨·파장·진폭·직선부·전선 기호…)이 앞 상태 그대로 따라 나오던 것.
   * 여기서 숨긴 줄은 다음 populate 첫머리에 되돌려, 하나 고른 갈래가 늘 하던 대로 정하게 둔다. */
  const sec1Body = sec1.querySelector(".insp-body");
  const sec1Keep = new Set([strokeCP.el, widthRange.closest(".insp-row")]);
  function restoreSec1Extras() {
    for (const el of sec1Body?.querySelectorAll(":scope > [data-multi-hidden]") || []) {
      el.style.display = el.dataset.multiHidden === "-" ? "" : el.dataset.multiHidden;
      delete el.dataset.multiHidden;
    }
  }
  function hideSec1Extras() {
    for (const el of sec1Body?.children || []) {
      if (sec1Keep.has(el) || "multiHidden" in el.dataset) continue;
      el.dataset.multiHidden = el.style.display || "-";
      el.style.display = "none";
    }
  }

  /* ---- Subscribe: populate controls on every state change ---- */
  function populate(s, change) {
    if (change === "native-text-input" && s.draftText?.nativeEditor) return;
    restoreSec1Extras();
    const { selected: selectedObjects, grouped, allInGroup } = inspector.draw(s);
    const ids = s.selectedIds || [];
    const firstObj = selectedObjects[0];
    syncLabelerTargetControls(ids.length === 1 ? firstObj : null);
    const liteObject = selectedObjects.length === 1 ? selectedObjects[0] : null;
    document.documentElement.dataset.liteInspector = liteObject
      ? (["line", "polyline", "labeler"].includes(liteObject.type) ? "line"
        : liteObject.type === "text" ? "text"
        : liteObject.type === "apparatus" && liteObject.kind === "optical_bench" ? "optical-bench" : isLabApparatus(liteObject) ? "lab-apparatus" : "none")
      : "empty";
    inspectorMode.setTitle(s.imageEditSession ? "이미지 편집" : headTitle(selectedObjects, { grouped }));

    // 임시 이미지는 캔버스에서만 편집한다. 삽입된 이미지는 상단 이미지 관리 칸을 쓴다.
    if (s.imageEditSession || ids.length === 0) return;

    // Group-3 upright-label rows: shown only for a single rect/ellipse (box) or
    // line (set in the single-selection branch); hidden in every other case.
    boxLabel.setVisible(false);
    boxLabelSizeRow.row.style.display = "none";
    lineLabelRow.style.display = "none";
    lineLabelTypeRow.row.style.display = "none";
    lineLabelShowRow.style.display = "none";
    lineLabelFlipRow.style.display = "none";
    lineLabelSizeRow.row.style.display = "none";
    dimensionLabelTypeRow.row.style.display = "none";
    dimensionLabelSizeRow.row.style.display = "none";
    objectLabelTypeRow.row.style.display = "none";
    axisLabelTypeRow.row.style.display = "none";
    terminalLabelTypeRow.row.style.display = "none";
    lockAspectRow.style.display = "none";
    trimRow.style.display = "none";

    // Targeted state: only show ungroup button, hide everything else
    if (s.targetedId) {
      arrowRow.style.display = "none";
      dashRow.style.display = "none";
      dashSliders.style.display = "none";
      partialControls.style.display = "none";
      closeRow.style.display = "none";
      roundRow.style.display = "none";
      radiusRow.style.display = "none";
      angleRow.style.display = "none";
      return;
    }

    // 묶음은 선택을 둘러싼 하나의 상자로 좌표·크기·회전을 계산한다.
    if (allInGroup) {
      arrowRow.style.display = "none";
      dashRow.style.display = "none";
      dashSliders.style.display = "none";
      partialControls.style.display = "none";
      closeRow.style.display = "none";
      roundRow.style.display = "none";
      radiusRow.style.display = "none";
      angleRow.style.display = "none";
      hideSec1Extras();
      // A group always uses the box rows (W/H + rotation); never the arc rows,
      // even if the prior single selection was an anglearc.
      whPair.style.display  = "grid";
      rotF.el.style.display = "";
      radF.el.style.display = "none";
      arcPair.style.display = "none";
      // Per-object symbol rows never apply to a group; keep them hidden.
      labelRow.style.display = "none";
      showLabelRow.style.display = "none";
      gapRow.style.display = "none";
      term1.el.style.display = "none";
      term2.el.style.display = "none";
      axisVarRow.style.display = "none";
      axisLabelXRow.row.style.display = "none";
      axisLabelYRow.row.style.display = "none";
      tickRow.style.display = "none";
      raSizeF.el.style.display = "none";
      raAngleF.el.style.display = "none";
      raDirRow.style.display = "none";
      appLengthF.el.style.display = "none";
      appAngleF.el.style.display = "none";
      appThicknessF.el.style.display = "none";
      appNeedleF.el.style.display = "none";
      pulleyVariantRow.style.display = "none";
      clampFlipRow.style.display = "none";
      scaleTextRow.style.display = "none";

      const groupHasLocked = ids.some((id) => s.objects.find((o) => o.id === id)?.locked);
      const groupHasPositionLocked = ids.some((id) => s.objects.find((o) => o.id === id)?.positionLocked);
      const groupStyleDisabled = false; // style mode removed — never disabled by mode
      xF.inp.disabled = groupHasLocked || groupHasPositionLocked;
      yF.inp.disabled = groupHasLocked || groupHasPositionLocked;
      wF.inp.disabled = groupHasLocked;
      hF.inp.disabled = groupHasLocked;
      rotF.inp.disabled = groupHasLocked;

      if (isColorDragging()) return;

      const firstStyleObj = resolveObjectStyle(firstObj);
      strokeCP.setValue(firstStyleObj.strokeLevel ?? 0);
      const _sw = firstStyleObj.strokeWidth ?? 0.2;
      widthRange.value = _sw;
      widthNum.value =_sw.toFixed(1);

      setStyleControlsDisabled(groupStyleDisabled, groupHasLocked);

      // Section 3 — combined bbox center (X/Y), combined size (W/H), shared rotation.
      const geometry = groupGeometry(selectedObjects, document.getElementById('canvas'));
      if (geometry) {
        xF.inp.value = (geometry.x + geometry.w / 2).toFixed(2);
        yF.inp.value = (-(geometry.y + geometry.h / 2)).toFixed(2);
        wF.inp.value = geometry.w.toFixed(2);
        hF.inp.value = geometry.h.toFixed(2);
        rotF.inp.value = geometry.rotation.toFixed(1);
      }
      return;
    }

    if (ids.length > 1) {
      arrowRow.style.display = "none";
      dashRow.style.display = "none";
      dashSliders.style.display = "none";
      partialControls.style.display = "none";
      closeRow.style.display = "none";
      roundRow.style.display = "none";
      radiusRow.style.display = "none";
      angleRow.style.display = "none";
      hideSec1Extras();

      if (isColorDragging()) return;

      if (!firstObj) return;

      // 값이 서로 다르면 「–」(첫 번째 것의 값을 보여 모두 같다고 오해하지 않게).
      // 비교 대상은 그 값을 실제로 받는 종류만 — 선은 선이 있는 것, 면은 면이 있는 것.
      const multiStyleDisabled = false; // style mode removed — never disabled by mode
      const styled = selectedObjects.map((o) => resolveObjectStyle(o));
      const strokeObjs = styled.filter((o) => multiApplies({ ...o, locked: false }, "stroke", ids));
      const strokeLv = sameValue(strokeObjs, (o) => o.strokeLevel ?? 0);
      if (strokeLv === MIXED) strokeCP.setMixed(); else strokeCP.setValue(strokeLv);
      const sw = sameValue(strokeObjs, (o) => o.strokeWidth ?? 0.2);
      widthNum.placeholder = MIXED_MARK;
      if (sw === MIXED) {
        widthRange.value = strokeObjs[0]?.strokeWidth ?? 0.2;
        if (document.activeElement !== widthNum) widthNum.value = "";
      } else {
        widthRange.value = sw;
        widthNum.value = sw.toFixed(1);
      }

      setStyleControlsDisabled(multiStyleDisabled);
      return;
    }

    // Single selection: full controls
    const obj = firstObj;
    if (!obj) return;

    if (isColorDragging()) return; // skip during color picker drag to avoid handle jump

    const styleObj = resolveObjectStyle(obj);
    const styleDisabled = false; // style mode removed — never disabled by mode
    const isImage = obj.type === "image";
    const isLineFamily = LINE_TYPES.includes(obj.type);

    const isClosedPoly = obj.type === "polyline" && obj.closed === true;

    // 닫기 토글: polyline 또는 curve 선택 시 노출(열림/닫힘 모두).
    const isPolyline = obj.type === "polyline";
    const isCurve    = obj.type === "curve";
    const showClose  = isPolyline || isCurve;
    closeRow.style.display = showClose ? "" : "none";
    if (showClose) closeCb.checked = obj.closed === true;

    /* 곡선 전용 옵션(전선 기호·등치선 값 라벨) — 곡선일 때만 보인다.
     * 두 기능 모두 렌더가 곡선 경로를 따라 계산하므로, 꼭짓점을 끌어 모양을
     * 바꾸면 기호와 값 라벨이 그대로 따라온다. */
    frontRow.style.display = isCurve ? "" : "none";
    frontGapRow.style.display = isCurve && obj.frontKind ? "" : "none";
    inlineRow.style.display = isCurve ? "" : "none";
    inlinePosRow.style.display = isCurve && obj.inlineLabel ? "" : "none";
    if (isCurve) {
      frontSel.value = obj.frontKind || "";
      if (document.activeElement !== frontGapInp) frontGapInp.value = obj.frontGap ?? 7;
      if (document.activeElement !== inlineInp) inlineInp.value = obj.inlineLabel ?? "";
      inlinePosRange.value = Number.isFinite(obj.inlineLabelT) ? obj.inlineLabelT : 0.5;
    }

    // 산점(점만 표시): 폴리라인일 때만.
    scatterRow.style.display = isPolyline ? "" : "none";
    if (isPolyline) scatterCb.checked = obj.markerOnly === true;

    // 경사면처리 + 곡률 반경: single polyline only (open or closed).
    roundRow.style.display = isPolyline ? "" : "none";
    radiusRow.style.display = isPolyline ? "" : "none";
    if (isPolyline) {
      const isRounded = obj.rounded === true;
      roundCb.checked = isRounded;
      radiusInp.disabled = !isRounded;
      radiusRow.style.opacity = isRounded ? "" : "0.5";
      if (document.activeElement !== radiusInp) radiusInp.value = obj.cornerRadius ?? 10;
    }

    // 각도: straight line only. Skip while the field is focused so typing isn't clobbered.
    const isStraightLine = obj.type === "line";
    angleRow.style.display = isStraightLine ? "" : "none";
    if (isStraightLine && document.activeElement !== angleInp) {
      const ang = Math.atan2(obj.p2.y - obj.p1.y, obj.p2.x - obj.p1.x) * 180 / Math.PI;
      angleInp.value = ang.toFixed(1);
    }

    lineModeRow.style.display = isStraightLine ? "" : "none";
    let lineMode = obj.lineMode ?? obj.lineStyle
      ?? (obj.arrowHead === "center" ? "middleArrow" : (obj.arrowHead ?? "none") === "none" ? "solid" : "arrow");
    if (lineMode === "dimensionArrow") lineMode = "lengthArrow";
    if (!lineModeBtnEls[lineMode]) lineMode = "solid";
    Object.entries(lineModeBtnEls).forEach(([value, btn]) => {
      const active = value === lineMode;
      btn.style.background = active ? "#4a9eff" : "#1e1f22";
      btn.style.borderColor = active ? "#4a9eff" : "#3a3c41";
    });
    // 물결 화살표 전용 칸(파장·진폭)
    const showWavy = isStraightLine && lineMode === "wavyArrow";
    waveLengthRow.row.style.display = showWavy ? "" : "none";
    waveAmpRow.row.style.display = showWavy ? "" : "none";
    waveTailRow.row.style.display = showWavy ? "" : "none";
    if (showWavy) {
      if (document.activeElement !== waveLengthRow.inp) waveLengthRow.inp.value = obj.waveLength ?? waveLengthRow.fallback;
      if (document.activeElement !== waveAmpRow.inp) waveAmpRow.inp.value = obj.waveAmp ?? waveAmpRow.fallback;
      if (document.activeElement !== waveTailRow.inp) waveTailRow.inp.value = obj.tailRatio ?? waveTailRow.fallback;
    }

    // 축척 막대도 같은 dimensionLabel 필드를 쓴다(라벨 내용·글꼴·크기 행을 공유).
    const showDimLabel = isStraightLine && (lineMode === "lengthArrow" || lineMode === "scaleBar");
    dimensionLabelRow.style.display = showDimLabel ? "" : "none";
    dimensionLabelTypeRow.row.style.display = showDimLabel ? "" : "none";
    dimensionLabelSizeRow.row.style.display = showDimLabel ? "" : "none";
    if (document.activeElement !== dimensionLabelInp) dimensionLabelInp.value = obj.dimensionLabel ?? "d";
    if (showDimLabel) {
      dimensionLabelTypeRow.sync(obj);
      if (document.activeElement !== dimensionLabelSizeRow.num) {
        // 미설정 시 render/shapes.js와 동일한 선-두께 기반 자동 크기를 표시.
        const autoMm = Math.max(2.5, (obj.strokeWidth ?? 0.2) * 8);
        dimensionLabelSizeRow.num.value = Math.round(mmToPt(obj.dimensionLabelSize || autoMm));
      }
    }

    // Group-3 straight-line upright label: text + on/off toggle + 반전 + 크기.
    // Hidden entirely in length-display (lengthArrow) mode — the dimension label
    // along the line is shown instead, so the external label is redundant (task 3).
    const showLineLabel = isStraightLine && lineMode !== "lengthArrow";
    lineLabelRow.style.display = showLineLabel ? "" : "none";
    lineLabelTypeRow.row.style.display = showLineLabel ? "" : "none";
    lineLabelShowRow.style.display = showLineLabel ? "" : "none";
    lineLabelFlipRow.style.display = showLineLabel ? "" : "none";
    lineLabelSizeRow.row.style.display = showLineLabel ? "" : "none";
    if (showLineLabel) {
      if (document.activeElement !== lineLabelInp) lineLabelInp.value = obj.label ?? "";
      lineLabelTypeRow.sync(obj);
      lineLabelShowCb.checked = obj.labelShow === true;
      if (document.activeElement !== lineLabelSizeRow.num) {
        lineLabelSizeRow.num.value = Math.round(mmToPt(obj.labelSize || DEFAULT_TEXT_SIZE_MM));
      }
    }

    // Arrow head: open line + open polyline (closed polyline = filled shape, no arrow).
    const showArrow = (obj.type === "polyline" && !isClosedPoly)
      || (document.documentElement.dataset.mode === "lite" && obj.type === "line");
    arrowRow.style.display = showArrow ? "" : "none";

    // Dash presets + sliders: lines and size-based shape outlines.
    const canDash = supportsDash(obj) || obj.type === "labeler";
    dashRow.style.display = canDash ? "" : "none";
    if (canDash) {
      syncDashControls(styleObj);
    } else {
      dashSliders.style.display = "none";
      partialControls.style.display = "none";
    }

    // Section 1
    strokeCP.setValue(styleObj.strokeLevel ?? 0);
    const sw = styleObj.strokeWidth ?? 0.2;
    widthRange.value = sw;
    // 입력 중인 필드를 populate()가 덮어쓰면 타이핑 값이 꼬인다 → 다른 숫자 입력과
    // 동일하게 활성 요소일 때는 값 재작성을 건너뛴다.
    if (document.activeElement !== widthNum) widthNum.value = sw.toFixed(1);

    // Section 3 — shape types + axes (size-based: X/Y/W/H/rotation), plus the
    // anglearc (X/Y + radius/startAngle/sweepAngle in math convention, CCW +).
    // Optics is a branch-A box (X/Y/W/H/rotation), like rect + axes.
    const isOptics = obj.type === "optics";
    const isApparatus = obj.type === "apparatus";
    const appKind = isApparatus ? (obj.kind || "wire") : null;
    const isSvgAsset = obj.type === "svgAsset";
    const isGauge = obj.type === "gauge"; // 자·각도기: X/Y/W/H/회전(크기박스) 사용
    const isSolid3d = obj.type === "solid3d"; // 입체: X/Y/W/H/회전(크기박스) 사용
    const isShape = SHAPE_TYPES.includes(obj.type) || obj.type === "axes" || isOptics || isApparatus || isSvgAsset || isGauge || isSolid3d;
    const isArc = obj.type === "anglearc";
    const isRightAngle = obj.type === "rightangle";
    const isCircuit = obj.type === "circuit";
    const isLabeler = obj.type === "labeler";
    // Circuit element variants: capacitor adds 간격; diode swaps the single 라벨 for
    // two terminal labels. Everything else uses the single 라벨 row.
    const circElem = isCircuit ? obj.element : null;
    const isCap = circElem === "capacitor";
    const isDiode = circElem === "diode";
    const hasCircuitHeight = isCircuit && CIRCUIT_HEIGHT_ELEMENTS.has(circElem);
    const isAxes = obj.type === "axes";
    const axisVariant = isAxes ? (obj.axisVariant || "cross") : null;

    // Toggle which rows belong to this selection: arc swaps W/H + rotation for
    // radius + start/sweep angle; circuit (two terminals) hides the box rows.
    xyPair.style.display  = (isCircuit || isLabeler) ? "none" : "grid";
    whPair.style.display  = (isArc || isRightAngle || isCircuit || isLabeler) ? "none" : "grid";
    lockAspectRow.style.display = isSvgAsset ? "flex" : "none";
    // 여백 정리는 상자 + 그림을 함께 갖는 타입(이미지·SVG 자산)에만 뜻이 있다.
    trimRow.style.display = (isSvgAsset || isImage) ? "flex" : "none";
    rotF.el.style.display = (isArc || isRightAngle || isCircuit || isLabeler) ? "none" : "";
    radF.el.style.display = isArc ? "" : "none";
    arcPair.style.display = isArc ? "grid" : "none";
    raSizeF.el.style.display = isRightAngle ? "" : "none";
    raAngleF.el.style.display = isRightAngle ? "" : "none";
    raDirRow.style.display = isRightAngle ? "" : "none";
    appLengthF.el.style.display = isApparatus && appKind === "wire" ? "" : "none";
    appAngleF.el.style.display = isApparatus && appKind === "wire" ? "" : "none";
    appThicknessF.el.style.display = isApparatus && appKind === "wire" ? "" : "none";
    appNeedleF.el.style.display = isApparatus && appKind === "compass" ? "" : "none";
    pulleyVariantRow.style.display = isApparatus && appKind === "pulley" ? "" : "none";
    clampFlipRow.style.display = isApparatus && appKind === "clamp" ? "" : "none";
    scaleTextRow.style.display = isApparatus && appKind === "scale" ? "" : "none";
    // Single 라벨 row: arc, optics, and all circuits EXCEPT diode (which uses 단자1/2).
    const isNode = isOptics && obj.kind === "node";
    const showObjectLabel = isArc || isOptics || (isCircuit && !isDiode);
    labelRow.style.display = showObjectLabel ? "" : "none";
    objectLabelTypeRow.row.style.display = showObjectLabel ? "" : "none";
    // node uses a label-position dropdown instead of the show/hide toggle.
    showLabelRow.style.display = (isOptics && !isNode) ? "" : "none";
    labelPosRow.style.display = isNode ? "" : "none";
    // 표시점 지름 — 점일 때만. 입력 중에는 값을 덮어쓰지 않는다(커서가 튄다).
    nodeSizeRow.style.display = isNode ? "" : "none";
    if (isNode && document.activeElement !== nodeSizeInp) {
      const box = Math.min(obj.w ?? 0, obj.h ?? 0);
      nodeSizeInp.value = (Math.round(nodeDiameterFromBox(box) * 100) / 100).toString();
    }
    // 라벨 가림 옵션: 라벨을 가질 수 있는 타입에서만 보인다.
    const LABELLED = ["rect", "ellipse", "triangle", "line", "labeler", "pendulum", "spring",
      "optics", "circuit", "polyline", "curve"];
    const hasLabel = LABELLED.includes(obj.type);
    labelBgRow.style.display = hasLabel ? "" : "none";
    labelHaloRow.style.display = hasLabel ? "" : "none";
    if (hasLabel) syncLabelHalo(obj);

    labelerLenRow.style.display = isLabeler ? "" : "none";
    labelerLine2Row.style.display = isLabeler ? "" : "none";
    if (isLabeler) syncLabelerLine2();
    labelerAngleRow.style.display = isLabeler ? "" : "none";
    if (isLabeler) {
      if (document.activeElement !== labelerLenInp) {
        const len = Math.hypot(obj.p2.x - obj.p1.x, obj.p2.y - obj.p1.y);
        labelerLenInp.value = len.toFixed(2);
      }
      if (document.activeElement !== labelerAngleInp) {
        const ang = Math.atan2(obj.p2.y - obj.p1.y, obj.p2.x - obj.p1.x) * 180 / Math.PI;
        labelerAngleInp.value = ang.toFixed(1);
      }
    }
    arcLabelEditRow.style.display = isArc ? "" : "none";

    if (isApparatus) syncApparatus(obj);
    syncOpticalBench(obj);
    syncLabApparatus(obj);
    if (obj.type === "spring") syncSpring(obj);
    if (obj.type === "chargefield") syncChargeField(obj);
    if (obj.type === "fieldlines") syncFieldLines(obj);
    if (obj.type === "standingwave") syncStandingWave(obj);

    if (obj.type === "pendulum") {
      pendCenterCb.cb.checked = obj.showCenterGhost !== false;
      pendSymCb.cb.checked = obj.showSymmetricGhost !== false;
      pendLenCb.cb.checked = obj.showLengthLabel !== false;
      const lenOn = obj.showLengthLabel !== false;
      pendLabelRow.style.display = lenOn ? "" : "none";
      if (document.activeElement !== pendLabelInp) pendLabelInp.value = obj.lengthLabel ?? "";
      // 추 반지름: 저장값이 있을 때만 채운다(빈 칸 = 자동 크기).
      if (document.activeElement !== pendBobInp) {
        pendBobInp.value = Number.isFinite(obj.bobRadius) ? String(obj.bobRadius) : "";
      }
      pendCenterCb.cb.disabled = !!obj.locked;
      pendSymCb.cb.disabled = !!obj.locked;
      pendLenCb.cb.disabled = !!obj.locked;
      pendLabelInp.disabled = !!obj.locked;
      pendBobInp.disabled = !!obj.locked;
    }

    if (obj.type === "coordplane") syncCoordplane(obj);
    if (obj.type === "funcgraph") syncFuncgraph(obj);

    // 상자 라벨: rect/ellipse만. 안쪽(가운데)·바깥(위/아래/왼/오른) 두 슬롯을 동시에 쓴다
    // (docs/BOX_LABEL_DUAL_SPEC.md).
    const isBoxLabelType = obj.type === "rect" || obj.type === "ellipse";
    boxLabel.setVisible(isBoxLabelType);
    boxLabelSizeRow.row.style.display = isBoxLabelType ? "" : "none";
    if (isBoxLabelType) {
      boxLabel.sync(obj);
      if (document.activeElement !== boxLabelSizeRow.num) {
        boxLabelSizeRow.num.value = Math.round(mmToPt(obj.labelSize || DEFAULT_TEXT_SIZE_MM));
      }
    }
    gapRow.style.display = isCap ? "" : "none";
    circuitHeightF.el.style.display = hasCircuitHeight ? "" : "none";
    bodyScaleRow.style.display = isCircuit ? "" : "none";
    if (isCircuit && document.activeElement !== bodyScaleInp) {
      bodyScaleInp.value = String(obj.bodyScale ?? 1);
    }
    term1.el.style.display = isDiode ? "" : "none";
    term2.el.style.display = isDiode ? "" : "none";
    terminalLabelTypeRow.row.style.display = isDiode ? "" : "none";
    // axes-only rows. single variant ignores labelY → hide that one row.
    axisVarRow.style.display = isAxes ? "" : "none";
    axisLabelXRow.row.style.display = isAxes ? "" : "none";
    axisLabelYRow.row.style.display = (isAxes && axisVariant !== "single") ? "" : "none";
    axisLabelTypeRow.row.style.display = isAxes ? "" : "none";
    tickRow.style.display = isAxes ? "" : "none";
    // lens-only center dashed-line row.
    const isLens = isOptics && (obj.kind === "convex_lens" || obj.kind === "concave_lens");
    centerLineRow.style.display = isLens ? "" : "none";
    if (isShape || isImage) {
      xF.inp.value   = (obj.x        ?? 0).toFixed(2);
      yF.inp.value   = (-(obj.y      ?? 0)).toFixed(2); // SVG Y down → math Y up
      wF.inp.value   = (obj.w        ?? 0).toFixed(2);
      hF.inp.value   = (obj.h        ?? 0).toFixed(2);
      rotF.inp.value = (obj.rotation ?? 0).toFixed(1);
    }
    if (isSvgAsset) lockAspectCb.checked = obj.lockAspect !== false;
    if (isArc) {
      xF.inp.value    = (obj.x          ?? 0).toFixed(2);
      yF.inp.value    = (-(obj.y        ?? 0)).toFixed(2); // SVG Y down → math Y up
      radF.inp.value  = (obj.radius     ?? 0).toFixed(2);
      saF.inp.value   = (obj.startAngle ?? 0).toFixed(1);
      swF.inp.value   = (obj.sweepAngle ?? 0).toFixed(1);
      labelInp.value  = obj.label ?? "";
    }
    if (isRightAngle) {
      xF.inp.value = (obj.x ?? 0).toFixed(2);
      yF.inp.value = (-(obj.y ?? 0)).toFixed(2);
      raSizeF.inp.value = (obj.size ?? 0).toFixed(2);
      raAngleF.inp.value = (obj.angle ?? 0).toFixed(1);
      raDirSel.value = String((obj.orientation ?? 1) >= 0 ? 1 : -1);
    }
    if (isApparatus) {
      if (appKind === "wire") {
        if (document.activeElement !== appLengthF.inp) appLengthF.inp.value = (obj.length ?? obj.w ?? 0).toFixed(2);
        if (document.activeElement !== appAngleF.inp) appAngleF.inp.value = (obj.angle ?? 0).toFixed(1);
        if (document.activeElement !== appThicknessF.inp) appThicknessF.inp.value = (obj.thickness ?? obj.gap ?? 1.8).toFixed(2);
      }
      if (appKind === "compass" && document.activeElement !== appNeedleF.inp) appNeedleF.inp.value = (obj.needleAngle ?? -90).toFixed(1);
      if (appKind === "pulley") pulleyVariantSel.value = obj.variant || "basic";
      if (appKind === "clamp") clampFlipCb.checked = !!obj.flipped;
      if (appKind === "scale" && document.activeElement !== scaleTextInp) scaleTextInp.value = obj.displayText ?? "0.99 N";
    }
    if ((isCircuit && !isDiode || isOptics) && document.activeElement !== labelInp) {
      labelInp.value  = obj.label ?? "";
    }
    if (showObjectLabel) objectLabelTypeRow.sync(obj);
    if (isOptics) showLabelCb.checked = !!obj.showLabel;
    if (isNode) labelPosSel.value = (obj.labelPos === "below") ? "below" : "above";
    if (isLens) centerLineSel.value = styleObj.centerLine || "none";
    if (isCap && document.activeElement !== gapInp) {
      gapInp.value = (obj.gap ?? 2).toFixed(1);
    }
    if (hasCircuitHeight && document.activeElement !== circuitHeightF.inp) {
      const defaultHeight = (circElem === "voltmeter" || circElem === "ammeter") ? 5.12 : 3.2;
      circuitHeightF.inp.value = String(obj.height ?? defaultHeight);
    }
    if (isDiode) {
      const tl = Array.isArray(obj.terminalLabels) ? obj.terminalLabels : ["", ""];
      if (document.activeElement !== term1.inp) term1.inp.value = tl[0] ?? "";
      if (document.activeElement !== term2.inp) term2.inp.value = tl[1] ?? "";
      terminalLabelTypeRow.sync(obj);
    }
    if (isAxes) {
      Object.entries(axisVarBtns).forEach(([id, btn]) => {
        const active = id === axisVariant;
        btn.style.background = active ? "#4a9eff" : "#1e1f22";
        btn.style.borderColor = active ? "#4a9eff" : "#3a3c41";
      });
      if (document.activeElement !== axisLabelXRow.inp) axisLabelXRow.inp.value = obj.labelX ?? "";
      if (document.activeElement !== axisLabelYRow.inp) axisLabelYRow.inp.value = obj.labelY ?? "";
      axisLabelTypeRow.sync(obj);
      if (document.activeElement !== tickInp) tickInp.value = (obj.tickSpacing ?? 5).toString();
    }

    xF.inp.disabled = !!(obj.locked || obj.positionLocked);
    yF.inp.disabled = !!(obj.locked || obj.positionLocked);
    wF.inp.disabled = !!obj.locked;
    hF.inp.disabled = !!obj.locked;
    lockAspectCb.disabled = !!obj.locked;
    rotF.inp.disabled = !!obj.locked;
    radF.inp.disabled = !!obj.locked;
    saF.inp.disabled = !!obj.locked;
    swF.inp.disabled = !!obj.locked;
    labelInp.disabled = !!obj.locked;
    arcLabelEditBtn.disabled = !!obj.locked;
    labelerLenInp.disabled = !!obj.locked;
    labelerAngleInp.disabled = !!obj.locked;
    showLabelCb.disabled = !!obj.locked;
    labelPosSel.disabled = !!obj.locked;
    // 상자 라벨 두 슬롯의 잠금은 boxLabel.sync가 함께 처리한다(꺼진 슬롯 비활성과 겹치므로).
    lineLabelInp.disabled = !!obj.locked;
    lineLabelTypeRow.sel.disabled = !!obj.locked;
    lineLabelShowCb.disabled = !!obj.locked;
    dimensionLabelInp.disabled = !!obj.locked;
    dimensionLabelTypeRow.sel.disabled = !!obj.locked;
    objectLabelTypeRow.sel.disabled = !!obj.locked;
    terminalLabelTypeRow.sel.disabled = !!obj.locked;
    axisLabelTypeRow.sel.disabled = !!obj.locked;
    gapInp.disabled = !!obj.locked;
    circuitHeightF.inp.disabled = !!obj.locked;
    bodyScaleInp.disabled = !!obj.locked;
    term1.inp.disabled = !!obj.locked;
    term2.inp.disabled = !!obj.locked;
    axisLabelXRow.inp.disabled = !!obj.locked;
    axisLabelYRow.inp.disabled = !!obj.locked;
    tickInp.disabled = !!obj.locked;
    centerLineSel.disabled = !!obj.locked;
    raSizeF.inp.disabled = !!obj.locked;
    raAngleF.inp.disabled = !!obj.locked;
    raDirSel.disabled = !!obj.locked;
    appLengthF.inp.disabled = !!obj.locked;
    appAngleF.inp.disabled = !!obj.locked;
    appThicknessF.inp.disabled = !!obj.locked;
    appNeedleF.inp.disabled = !!obj.locked;
    pulleyVariantSel.disabled = !!obj.locked;
    clampFlipCb.disabled = !!obj.locked;
    scaleTextInp.disabled = !!obj.locked;
    Object.values(axisVarBtns).forEach((btn) => { btn.disabled = !!obj.locked; });
    setStyleControlsDisabled(styleDisabled, !!obj.locked);
  }

  state.subscribe(populate);
  window.addEventListener("5e:view-mode-change", () => populate(state.get()));
  populate(state.get());
}
