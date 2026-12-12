/* 크기·위치의 좌표 변환, 선택별 허용 값과 실행 취소 처리.
 * 입력의 배치와 표시는 React GeometryPanel이 담당한다. */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { openAngleArcLabelEditor } from "../tools.js?v=1.7.0-four-session-integration";
import { boxLabelSlots } from "../render.js?v=1.7.0-four-session-integration";
import { makeSection } from "./widgets.js?v=1.7.0-four-session-integration";
import { nodeBoxFromDiameter, nodeDiameterFromBox } from "../tools/node-placement.js?v=1.7.0-four-session-integration";
import { beginLabelerBranches, labelerAnchorCount, labelerBranchStatus } from "../tools/labeler-branches.js?v=1.7.0-four-session-integration";
import { commitGroupGeometry } from "../transform.js?v=1.7.0-four-session-integration";

export function buildGeometrySection(ctx) {
  const { state, makeLabelSizeRow, makeLabelTypeRow, commitSelectedObject } = ctx;
  const POSITIVE_SIZE_PROPS = new Set(["w", "h", "radius", "height", "size", "length", "thickness"]);

  if (ctx.geometry) Object.assign(ctx.rows, ctx.geometry.rows);

  // 수학 좌표계의 Y축은 화면과 반대여서 읽고 쓸 때 부호를 뒤집는다.
  function makePosRow(label, prop, step, negate = false, view = null) {
    // 패널 없이 좌표 검증만 쓰는 독립 편집기는 화면에 붙이지 않은 입력 하나로 확정한다.
    const inp = view?.input ?? document.createElement("input");
    if (!view) {
      inp.type = "number";
      inp.step = step;
      inp.title = label;
    }

    function commit() {
      const val = parseFloat(inp.value);
      const s = state.get();
      const ids = s.selectedIds || [];
      if (!ids.length) return;
      const current = s.objects.find((o) => o.id === ids[0]);
      const invalidSize = POSITIVE_SIZE_PROPS.has(prop) && (!isFinite(val) || !(val > 0));
      if (invalidSize) {
        inp.value = String(current?.[prop] ?? "");
        inp.setCustomValidity?.("0보다 큰 값을 입력하세요.");
        inp.reportValidity?.();
        return;
      }
      if (!isFinite(val)) return;
      inp.setCustomValidity?.("");
      if (commitGroupGeometry(state, prop, negate ? -val : val, document.getElementById('canvas'))) return;
      const snap = jsonClone(s.objects);
      state.update((s2) => {
        const id = (s2.selectedIds || [])[0];
        const o = s2.objects.find((o) => o.id === id);
        if (!o) return;
        if (o.locked || (o.positionLocked && (prop === "x" || prop === "y"))) return;
        const next = negate ? -val : val;
        if (o[prop] === next) return;
        const imageAspect = o.type === "image" && o.aspectLocked !== false;
        const assetAspect = o.type === "svgAsset" && o.lockAspect !== false;
        const otherProp = prop === "w" ? "h" : prop === "h" ? "w" : null;
        let otherNext = null;
        if (otherProp && (imageAspect || assetAspect) && o.w > 0 && o.h > 0) {
          otherNext = o[otherProp] * next / o[prop];
          if (!Number.isFinite(otherNext) || !(otherNext > 0)) return;
        }
        if (o.positionLocked && prop === "w") o.x -= (next - o.w) / 2;
        if (o.positionLocked && prop === "h") o.y -= (next - o.h) / 2;
        if (otherNext != null) {
          if (o.positionLocked) o[otherProp === "w" ? "x" : "y"] -= (otherNext - o[otherProp]) / 2;
          o[otherProp] = otherNext;
        }
        s2.undoStack.push(snap);
        s2.redoStack = [];
        o[prop] = next;
        if (o.type === "apparatus" && o.kind === "wire") {
          if (prop === "length") o.w = Math.max(next, 1);
          if (prop === "thickness") {
            o.gap = next;
            o.h = Math.max(next * 3, 3);
          }
        }
      });
    }

    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
    inp.addEventListener("blur", commit);
    return { el: view?.row, inp };
  }

  const xF = makePosRow("X", "x", "0.1", false, ctx.rows?.x);
  const yF = makePosRow("Y", "y", "0.1", true, ctx.rows?.y); // math Y (up = positive)
  const wF = makePosRow("W", "w", "0.1", false, ctx.rows?.w);
  const hF = makePosRow("H", "h", "0.1", false, ctx.rows?.h);
  const rotF = makePosRow("회전", "rotation", "1", false, ctx.rows?.rotation);
  if (!ctx.geometry) return { xF, yF, wF, hF, rotF };

  const { body, nodes, axisVarBtns } = ctx.geometry;
  const {
    xyPair, whPair, lockAspectRow, lockAspectCb, trimRow, trimBtn, arcPair,
    labelRow, labelInp, arcLabelEditRow, arcLabelEditBtn,
    showLabelRow, showLabelCb, labelPosRow, labelPosSel, nodeSizeRow, nodeSizeInp,
    labelerLenRow, labelerLenInp, labelerAngleRow, labelerAngleInp,
    labelBgRow, labelBgCb, labelHaloRow, labelHaloInp, labelGridB,
    labelerLine2Row, labelerLine2Btn, removeBranchBtn, branchHint, gapInput,
    gapRow, gapInp, bodyScaleRow, bodyScaleInp,
    axisVarRow, tickRow, tickInp, centerLineRow, centerLineSel, raDirRow, raDirSel,
    pulleyVariantRow, pulleyVariantSel, clampFlipRow, clampFlipCb, scaleTextRow, scaleTextInp,
  } = nodes;

  lockAspectCb.addEventListener("change", () => {
    const s = state.get();
    const id = (s.selectedIds || [])[0];
    if (!id) return;
    const snap = jsonClone(s.objects);
    const val = lockAspectCb.checked;
    state.update((s2) => {
      const o = s2.objects.find((item) => item.id === id);
      if (!o || o.type !== "svgAsset" || o.locked) return;
      o.lockAspect = val;
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  });

  // ---- 여백 정리 (image·svgAsset): 상자를 실제로 보이는 그림에 맞춰 좁힌다.
  // 가위·지우개는 이미 자동으로 좁히지만, 옛 파일이나 여러 번 손댄 객체를 위한 손 경로다.
  // 실제 계산은 erase-tool.js의 trimSelectedBoxMargins → cut-geometry.js의 tightenBoxObject.
  trimBtn.addEventListener("click", async () => {
    const mod = await import("../erase-tool.js?v=1.7.0-four-session-integration");
    const n = mod.trimSelectedBoxMargins();
    const orig = trimBtn.textContent;
    trimBtn.textContent = n > 0 ? "정리했습니다" : "좁힐 여백 없음";
    setTimeout(() => { trimBtn.textContent = orig; }, 1200);
  });

  // anglearc-only rows: radius + start/sweep angle (math convention, CCW +). The
  // arc has no W/H/rotation — these replace those rows for an anglearc selection.
  const radF = makePosRow("반지름", "radius", "0.1", false, ctx.rows?.radius);
  const saF = makePosRow("시작각", "startAngle", "1", false, ctx.rows?.startAngle);
  const swF = makePosRow("사잇각", "sweepAngle", "1", false, ctx.rows?.sweepAngle);

  // anglearc-only: free-text label (default "θ"). User types verbatim — no
  // auto degree sign. Empty string is kept on the object; render.js draws no
  // label text when it's empty, but the arc itself stays.
  function commitArcLabel() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (!ids.length) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const id = (s2.selectedIds || [])[0];
      const o = s2.objects.find((o) => o.id === id);
      if (!o || o.locked) return;
      if ((o.label ?? "") === labelInp.value) return; // no-op → no undo entry
      s2.undoStack.push(snap);
      s2.redoStack = [];
      o.label = labelInp.value;
    });
  }
  labelInp.addEventListener("keydown", (e) => { if (e.key === "Enter") labelInp.blur(); });
  labelInp.addEventListener("blur", commitArcLabel);
  const objectLabelTypeRow = makeLabelTypeRow((o) => o.type === "anglearc" || o.type === "optics" || o.type === "circuit", "objectType");
  arcLabelEditBtn.addEventListener("click", () => {
    const id = (state.get().selectedIds || [])[0];
    if (id) openAngleArcLabelEditor(id);
  });
  showLabelCb.addEventListener("change", () => {
    const s = state.get();
    if (!(s.selectedIds || []).length) return;
    const snap = jsonClone(s.objects);
    const val = showLabelCb.checked;
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
      if (!o || o.locked) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      o.showLabel = val;
    });
  });

  /* node-only: 점 지름(mm) — 표시점 크기를 숫자로 정한다(사용자 요구 2026-07-28).
   * 표시점은 bbox(w,h)로 저장되고 실제 점은 그 안에 비율로 그려지므로,
   * 입력값(지름) ↔ bbox 변환은 node-placement.js 의 식을 그대로 쓴다(두 곳이 어긋나면
   * 새로 놓은 점과 숫자로 고친 점의 크기가 달라진다). */
  // 입력할 때마다 반영하되 Undo 스냅샷은 편집 세션당 한 번(라벨 크기 행과 같은 방식).
  let nodeSizeSnap = null;
  const applyNodeSize = () => {
    const d = Number(nodeSizeInp.value);
    if (!isFinite(d) || d < 0.2) return;          // 입력 중 미완성 값은 무시
    const box = nodeBoxFromDiameter(Math.min(20, d));
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === (s2.selectedIds || [])[0]);
      if (!o || o.type !== "optics" || o.kind !== "node" || o.locked) return;
      if (Math.abs((o.w ?? 0) - box) < 1e-6 && Math.abs((o.h ?? 0) - box) < 1e-6) return;
      if (nodeSizeSnap) { s2.undoStack.push(nodeSizeSnap); s2.redoStack = []; nodeSizeSnap = null; }
      // 중심을 유지한 채 크기만 바꾼다 — 안 그러면 숫자를 고칠 때 점이 옆으로 밀린다.
      const cx = (o.x ?? 0) + (o.w ?? 0) / 2;
      const cy = (o.y ?? 0) + (o.h ?? 0) / 2;
      o.w = box; o.h = box;
      o.x = cx - box / 2; o.y = cy - box / 2;
    });
  };
  nodeSizeInp.addEventListener("focus", () => {
    nodeSizeSnap = jsonClone(state.get().objects);
  });
  nodeSizeInp.addEventListener("input", applyNodeSize);
  nodeSizeInp.addEventListener("change", () => { applyNodeSize(); nodeSizeSnap = null; });
  labelPosSel.addEventListener("change", () => {
    const s = state.get();
    if (!(s.selectedIds || []).length) return;
    const snap = jsonClone(s.objects);
    const val = labelPosSel.value === "below" ? "below" : "above";
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
      if (!o || o.locked) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      o.labelPos = val;
    });
  });

  /* ---- 라벨 가림(할로) — 라벨이 있는 모든 도형 공통 ----
   * 기본은 '글자 모양대로만' 가린다(옆 글자를 건드리지 않는다).
   * 배경 가림을 켜면 라벨 뒤를 흰 사각형으로 통째로 지운다 — 회색 면·격자 위처럼
   * 글자 사이 틈으로 배경이 비치는 게 거슬리는 그림에서만 쓴다(2026-07-26 교사 결정). */
  function commitLabelProp(prop, value) {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.locked) return;
      if ((o[prop] ?? null) === value) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      if (value === null || value === false) delete o[prop]; else o[prop] = value;
    });
  }
  labelBgCb.addEventListener("change", () => commitLabelProp("labelBg", labelBgCb.checked || null));

  const fireHalo = () => {
    const raw = labelHaloInp.value.trim();
    if (raw === "") { commitLabelProp("haloRatio", null); return; }
    const v = Number(raw);
    if (!Number.isFinite(v)) return;
    commitLabelProp("haloRatio", Math.min(0.6, Math.max(0, v)));
  };
  labelHaloInp.addEventListener("input", fireHalo);
  labelHaloInp.addEventListener("change", fireHalo);

  function syncLabelHalo(o) {
    labelBgCb.checked = !!o.labelBg;
    if (document.activeElement !== labelHaloInp) {
      labelHaloInp.value = Number.isFinite(o.haloRatio) ? o.haloRatio : "";
    }
  }

  removeBranchBtn.addEventListener("click", () => {
    commitSelectedObject((o) => {
      if (o.type !== "labeler" || o.locked || labelerAnchorCount(o) <= 1) return;
      if (o.extraAnchors?.length) o.extraAnchors.pop();
      else delete o.p3;
      return true;
    });
  });
  let gapUndoRecorded = false;
  let gapEditedId = null;
  gapInput.addEventListener("focus", () => {
    gapUndoRecorded = false;
    gapEditedId = (state.get().selectedIds || [])[0];
  });
  gapInput.addEventListener("input", () => {
    const value = Number.parseFloat(gapInput.value);
    if (!Number.isFinite(value) || value < 0) return;
    state.update((s) => {
      const o = s.objects.find((item) => item.id === gapEditedId);
      if (!o || o.id !== (s.selectedIds || [])[0] || o.type !== "labeler" || o.locked || o.labelGap === value) return;
      if (!gapUndoRecorded) {
        s.undoStack.push(jsonClone(s.objects));
        s.redoStack = [];
        gapUndoRecorded = true;
      }
      o.labelGap = value;
    });
  });
  gapInput.addEventListener("blur", () => { gapUndoRecorded = false; gapEditedId = null; syncLabelerLine2(); });
  gapInput.addEventListener("keydown", (event) => { if (event.key === "Enter") gapInput.blur(); });
  labelerLine2Btn.addEventListener("click", () => {
    const ids = state.get().selectedIds || [];
    if (ids.length !== 1) return;
    beginLabelerBranches(ids[0]);
    syncLabelerLine2();
  });
  function syncLabelerLine2() {
    const s = state.get();
    const o = (s.objects || []).find((it) => it.id === (s.selectedIds || [])[0]);
    const pending = labelerBranchStatus();
    const count = o ? labelerAnchorCount(o) : 0;
    labelerLine2Btn.textContent = pending ? "확정" : "추가";
    labelerLine2Btn.disabled = !o || o.locked || (!pending && count >= 5);
    removeBranchBtn.disabled = !o || o.locked || !!pending || count <= 1;
    branchHint.textContent = pending
      ? (pending.needsElbow ? "먼저 합류점을 클릭하세요 · Esc 취소" : `${pending.count}/5개 · 시작점 클릭 · Enter 확정 · Esc 취소`)
      : `${count}/5개 시작점`;
    gapInput.disabled = !o || o.locked || !!pending;
    if (o && document.activeElement !== gapInput) gapInput.value = String(Number((o.labelGap ?? 0).toFixed(2)));
  }

  function commitLabelerLength() {
    const val = parseFloat(labelerLenInp.value);
    if (!isFinite(val) || val < 0) return;
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== "labeler" || o.locked) return;
      const dx = o.p2.x - o.p1.x, dy = o.p2.y - o.p1.y;
      const cur = Math.hypot(dx, dy);
      const ux = cur > 1e-9 ? dx / cur : 1; // degenerate leader → default horizontal
      const uy = cur > 1e-9 ? dy / cur : 0;
      o.p2 = { x: o.p1.x + ux * val, y: o.p1.y + uy * val };
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  }
  labelerLenInp.addEventListener("keydown", (e) => { if (e.key === "Enter") labelerLenInp.blur(); });
  labelerLenInp.addEventListener("blur", commitLabelerLength);

  function commitLabelerAngle() {
    const val = parseFloat(labelerAngleInp.value);
    if (!isFinite(val)) return;
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== "labeler" || o.locked) return;
      const len = Math.hypot(o.p2.x - o.p1.x, o.p2.y - o.p1.y);
      const rad = (val * Math.PI) / 180;
      let nx = Math.cos(rad), ny = Math.sin(rad);
      const n = ((val % 360) + 360) % 360;
      if (n === 0 || n === 180) ny = 0;   // exact horizontal
      if (n === 90 || n === 270) nx = 0;  // exact vertical
      o.p2 = { x: o.p1.x + nx * len, y: o.p1.y + ny * len };
      s2.undoStack.push(snap);
      s2.redoStack = [];
    });
  }
  labelerAngleInp.addEventListener("keydown", (e) => { if (e.key === "Enter") labelerAngleInp.blur(); });
  labelerAngleInp.addEventListener("blur", commitLabelerAngle);

  /* ---- rect/ellipse 상자 라벨: 안쪽·바깥 두 슬롯 (docs/BOX_LABEL_DUAL_SPEC.md) ----
   * 기출 도판은 상자 하나에 글자를 둘 붙인다 — 안쪽에 물리량(m_B), 바깥에 이름표(B).
   *   안쪽: 항상 상자 중앙. 서체를 물리량(이탤릭·아래첨자)/이름표(정체) 중 고른다.
   *   바깥: 언제나 이름표(정체). 위·아래·왼쪽·오른쪽 중 고른다.
   * 슬롯을 끄면 그 슬롯의 글자를 비운다 — 렌더러가 "빈 문자열 = 꺼짐"으로 읽는다
   * (labels.js boxLabelSlots). 그래서 표시 여부용 필드를 따로 두지 않는다.
   * 필드: labelInner / labelInnerType / labelOuter / labelOuterPos, labelSize는 공유. */
  const BOX_LABEL_APPLIES = (o) => o.type === "rect" || o.type === "ellipse";

  /* 새 필드가 아직 없는 상자(구파일·구버전에서 만든 것)는 렌더러와 **같은 규칙**으로 읽는다
   * (render/labels.js boxLabelSlots) — 그래야 화면에 보이는 라벨이 패널에도 그대로 뜬다. */
  function readSlot(obj, prop) {
    if (obj.labelInner != null || obj.labelOuter != null) return obj[prop];
    const s = boxLabelSlots(obj);
    if (prop === "labelInner") return s.inner.text;
    if (prop === "labelInnerType") return s.inner.type || "quantity";
    if (prop === "labelOuter") return s.outer.text;
    if (prop === "labelOuterPos") return s.outer.pos;
    if (prop === "labelOuterType") return s.outer.type || "label";
    return obj[prop];
  }
  /* 첫 편집에서 옛 단일 슬롯을 새 두 슬롯으로 굳힌다 — 파일 열기 마이그레이션과 같은 규칙.
   * 이걸 안 하면 안쪽만 쓴 순간 렌더러가 새 필드 쪽으로 넘어가 바깥 라벨이 사라진다. */
  function ensureSlots(o) {
    if (o.labelInner != null || o.labelOuter != null) return;
    const s = boxLabelSlots(o);
    o.labelInner = s.inner.text;
    o.labelInnerType = s.inner.type || "quantity";
    o.labelOuter = s.outer.text;
    o.labelOuterPos = s.outer.pos;
    o.labelOuterType = s.outer.type || "label";
  }

  /* 체크박스를 머리글에 얹은 글자 입력 칸. 체크를 끄면 글자를 비우되 이번 세션 동안은
   * 기억해 둔다(stash) — 껐다 켰다 하며 비교할 때 다시 타이핑하지 않게. */
  function bindSlotText(prop, onToggle) {
    const row = nodes[prop + "Row"], cb = nodes[prop + "Cb"], inp = nodes[prop + "Inp"];

    const stash = new Map(); // objId → 껐을 때의 글자
    let pendingId = null;    // 켰지만 아직 글자를 안 넣은 객체 — 체크가 되돌아가지 않게

    function commit() {
      commitSelectedObject((o) => {
        if (!BOX_LABEL_APPLIES(o)) return false;
        if ((readSlot(o, prop) ?? "") === inp.value) return false; // no-op → undo 항목 안 만든다
        ensureSlots(o);
        o[prop] = inp.value;
        return true;
      });
    }
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
    inp.addEventListener("blur", commit);

    cb.addEventListener("change", () => {
      const s = state.get();
      const id = (s.selectedIds || [])[0];
      if (!id) return;
      if (cb.checked) {
        pendingId = id;
        const back = stash.get(id) || "";
        inp.value = back;
        inp.disabled = false;
        if (back) commit(); else inp.focus();
      } else {
        pendingId = null;
        const cur = inp.value;
        if (cur) stash.set(id, cur);
        inp.value = "";
        commitSelectedObject((o) => {
          if (!BOX_LABEL_APPLIES(o) || !(readSlot(o, prop) ?? "")) return false;
          ensureSlots(o);
          o[prop] = "";
          return true;
        });
      }
      if (onToggle) onToggle(cb.checked);
    });

    return {
      row, cb, inp,
      on() { return cb.checked; },
      sync(obj) {
        const text = readSlot(obj, prop) ?? "";
        const on = !!text || pendingId === obj.id;
        if (pendingId && pendingId !== obj.id) pendingId = null;
        cb.checked = on;
        if (document.activeElement !== inp) inp.value = text;
        inp.disabled = !on || !!obj.locked;
      },
      setLocked(locked) { cb.disabled = !!locked; if (locked) inp.disabled = true; },
    };
  }

  /* 드롭다운 한 줄 — 값이 정해진 목록 안에 있을 때만 쓴다. */
  function bindSlotSelect(prop, fallback) {
    const row = nodes[prop + "Row"], sel = nodes[prop + "Sel"];
    const allowed = Array.from(sel.options, option => option.value);
    sel.addEventListener("change", () => {
      const val = allowed.includes(sel.value) ? sel.value : fallback;
      commitSelectedObject((o) => {
        if (!BOX_LABEL_APPLIES(o) || readSlot(o, prop) === val) return false;
        ensureSlots(o);
        o[prop] = val;
        return true;
      });
    });
    return {
      row, sel,
      sync(obj) {
        const cur = readSlot(obj, prop);
        sel.value = allowed.includes(cur) ? cur : fallback;
      },
    };
  }

  const boxInnerRow = bindSlotText("labelInner", () => syncBoxLabelEnabled());
  const boxInnerTypeRow = bindSlotSelect("labelInnerType", "quantity");
  const boxOuterRow = bindSlotText("labelOuter", () => syncBoxLabelEnabled());
  const boxOuterTypeRow = bindSlotSelect("labelOuterType", "label");
  const boxOuterPosRow = bindSlotSelect("labelOuterPos", "right");

  /* 꺼진 슬롯의 서체·위치는 쓸 데가 없다 → 비활성(조건을 채우면 쓸 수 있다는 뜻, DESIGN 13-3). */
  function syncBoxLabelEnabled(locked = false) {
    boxInnerTypeRow.sel.disabled = locked || !boxInnerRow.on();
    boxOuterTypeRow.sel.disabled = locked || !boxOuterRow.on();
    boxOuterPosRow.sel.disabled = locked || !boxOuterRow.on();
  }

  const boxLabel = {
    rows: [boxInnerRow.row, boxInnerTypeRow.row, boxOuterRow.row,
           boxOuterTypeRow.row, boxOuterPosRow.row],
    grid: labelGridB,
    sync(obj) {
      boxInnerRow.sync(obj);
      boxOuterRow.sync(obj);
      boxInnerTypeRow.sync(obj);
      boxOuterTypeRow.sync(obj);
      boxOuterPosRow.sync(obj);
      boxInnerRow.setLocked(obj.locked);
      boxOuterRow.setLocked(obj.locked);
      syncBoxLabelEnabled(!!obj.locked);
    },
    setVisible(on) {
      labelGridB.style.display = on ? "" : "none";
    },
  };

  // ---- rect/ellipse 라벨 크기 (Group 6 task 6): per-box label font size. ----
  const boxLabelSizeRow = makeLabelSizeRow((o) => o.type === "rect" || o.type === "ellipse", "boxSize");

  // capacitor-only: plate separation 간격 (world mm).
  function commitGap() {
    const val = parseFloat(gapInp.value);
    if (!isFinite(val) || val <= 0) return;
    const s = state.get();
    if (!(s.selectedIds || []).length) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
      if (!o || o.locked) return;
      if (o.gap === val) return; // no-op → no undo entry
      s2.undoStack.push(snap); s2.redoStack = [];
      o.gap = val;
    });
  }
  gapInp.addEventListener("keydown", (e) => { if (e.key === "Enter") gapInp.blur(); });
  gapInp.addEventListener("blur", commitGap);

  const circuitHeightF = makePosRow("높이", "height", "0.1", false, ctx.rows?.height);

  // 회로 소자 크기 배율(2026-07-31): 몸통·원·기호가 함께 커진다. 단자 위치는 그대로.
  function commitBodyScale() {
    const val = parseFloat(bodyScaleInp.value);
    if (!isFinite(val) || val <= 0) return;
    commitSelectedObject((o) => {
      if (o.type !== "circuit" || o.bodyScale === val) return false;
      o.bodyScale = val;
      return true;
    });
  }
  bodyScaleInp.addEventListener("keydown", (e) => { if (e.key === "Enter") bodyScaleInp.blur(); });
  bodyScaleInp.addEventListener("blur", commitBodyScale);

  // axes-only: 형태(축 모양) 3종 전환 + X/Y 라벨 + 눈금 간격. Shown only when a single
  // 좌표축 is selected. Reuses existing fields (axisVariant/labelX/labelY/tickSpacing);
  // each control commits on click or Enter/blur with one undo snapshot, like the rows above.
  // Mutate the single selected axes object under one undo snapshot. `apply` returns
  // false when nothing changed → no undo entry is pushed (mirrors commitGap/commitArcLabel).
  function commitAxes(apply) {
    const s = state.get();
    if (!(s.selectedIds || []).length) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
      if (!o || o.locked || o.type !== "axes") return;
      if (!apply(o)) return;
      s2.undoStack.push(snap); s2.redoStack = [];
    });
  }

  for (const [id, btn] of Object.entries(axisVarBtns)) {
    btn.addEventListener("click", () =>
      commitAxes((o) => {
        if ((o.axisVariant || "cross") === id) return false;
        o.axisVariant = id;
        return true;
      })
    );
  }

  function bindAxisLabel(field) {
    const row = nodes[field + "Row"], inp = nodes[field + "Inp"];
    function commit() {
      commitAxes((o) => {
        if ((o[field] ?? "") === inp.value) return false;
        o[field] = inp.value;
        return true;
      });
    }
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
    inp.addEventListener("blur", commit);
    return { row, inp };
  }
  const axisLabelXRow = bindAxisLabel("labelX");
  const axisLabelYRow = bindAxisLabel("labelY");
  const axisLabelTypeRow = makeLabelTypeRow((o) => o.type === "axes", "axisType");
  function commitTick() {
    const val = parseFloat(tickInp.value);
    if (!isFinite(val)) return;
    const clamped = Math.max(val, 0.5); // sane minimum (matches render clamp)
    commitAxes((o) => {
      if (o.tickSpacing === clamped) return false;
      o.tickSpacing = clamped;
      return true;
    });
  }
  tickInp.addEventListener("keydown", (e) => { if (e.key === "Enter") tickInp.blur(); });
  tickInp.addEventListener("blur", commitTick);
  // lens-only: 중앙 세로 점선 옵션 (none/top/bottom/full). Shown only when a single
  // convex_lens or concave_lens is selected (mirrors the axes-only block above).
  // Mutate the single selected lens object under one undo snapshot, like commitAxes.
  function commitLens(apply) {
    const s = state.get();
    if (!(s.selectedIds || []).length) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
      if (!o || o.locked || o.type !== "optics") return;
      if (o.kind !== "convex_lens" && o.kind !== "concave_lens") return;
      if (!apply(o)) return;
      s2.undoStack.push(snap); s2.redoStack = [];
    });
  }
  centerLineSel.addEventListener("change", () => {
    commitLens((o) => {
      if ((o.centerLine || "none") === centerLineSel.value) return false;
      o.centerLine = centerLineSel.value;
      return true;
    });
  });

  // diode-only: two terminal labels (단자1 / 단자2) replacing the single 라벨 row.
  function bindTerminal(idx) {
    const key = "term" + (idx + 1);
    const row = nodes[key + "Row"], inp = nodes[key + "Inp"];
    function commit() {
      const s = state.get();
      if (!(s.selectedIds || []).length) return;
      const snap = jsonClone(s.objects);
      state.update((s2) => {
        const o = s2.objects.find((o) => o.id === (s2.selectedIds || [])[0]);
        if (!o || o.locked) return;
        const cur = Array.isArray(o.terminalLabels) ? o.terminalLabels.slice() : ["", ""];
        if ((cur[idx] ?? "") === inp.value) return; // no-op → no undo entry
        cur[idx] = inp.value;
        s2.undoStack.push(snap); s2.redoStack = [];
        o.terminalLabels = cur;
      });
    }
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
    inp.addEventListener("blur", commit);
    return { el: row, inp };
  }
  const term1 = bindTerminal(0);
  const term2 = bindTerminal(1);
  const terminalLabelTypeRow = makeLabelTypeRow((o) => o.type === "circuit" && o.element === "diode", "terminalType");

  const raSizeF = makePosRow("크기", "size", "0.1", false, ctx.rows?.size);
  const raAngleF = makePosRow("각도", "angle", "1", false, ctx.rows?.angle);

  raDirSel.addEventListener("change", () => {
    const next = parseInt(raDirSel.value, 10) || 1;
    commitSelectedObject((o) => {
      if (o.type !== "rightangle" || (o.orientation ?? 1) === next) return false;
      o.orientation = next;
      return true;
    });
  });

  const appLengthF = makePosRow("길이", "length", "0.1", false, ctx.rows?.length);
  const appAngleF = makePosRow("각도", "angle", "1", false, ctx.rows?.appAngle);
  const appThicknessF = makePosRow("굵기", "thickness", "0.1", false, ctx.rows?.thickness);
  const appNeedleF = makePosRow("방향각", "needleAngle", "1", false, ctx.rows?.needleAngle);
  pulleyVariantSel.addEventListener("change", () => {
    commitSelectedObject((o) => {
      if (o.type !== "apparatus" || o.kind !== "pulley" || (o.variant || "basic") === pulleyVariantSel.value) return false;
      o.variant = pulleyVariantSel.value;
      return true;
    });
  });

  clampFlipCb.addEventListener("change", () => {
    const next = clampFlipCb.checked;
    commitSelectedObject((o) => {
      if (o.type !== "apparatus" || o.kind !== "clamp" || !!o.flipped === next) return false;
      o.flipped = next;
      return true;
    });
  });

  scaleTextInp.addEventListener("keydown", (e) => { if (e.key === "Enter") scaleTextInp.blur(); });
  scaleTextInp.addEventListener("blur", () => {
    commitSelectedObject((o) => {
      if (o.type !== "apparatus" || o.kind !== "scale" || (o.displayText ?? "") === scaleTextInp.value) return false;
      o.displayText = scaleTextInp.value;
      return true;
    });
  });

  const sec3 = makeSection("크기·위치", body);

  return {
    sec3, xF, yF, wF, hF, rotF, xyPair, whPair, lockAspectRow, lockAspectCb, trimRow,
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
  };
}
