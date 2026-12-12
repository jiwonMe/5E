/* ===== INSPECTOR SECTION — 염색체(chromosome) =====
 *
 * 길이·기울기는 캔버스의 두 끝점 핸들(p1 = 위 끝, p2 = 아래 끝)로 정한다.
 * 여기서는 캡슐의 굵기·간격, 동원체 높이, 채우기, 상동쌍, 라벨을 다룬다.
 *
 * 구조는 section-groundarc.js 의 selected() / commit() / sync() 3함수 패턴 그대로다.
 * 명세: docs/BIO_PARTS_SPEC.md §2 — 필드 이름·기본값은 거기서만 가져온다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { makeSection } from "./widgets.js?v=1.7.0-four-session-integration";

export function initChromosomeSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = makeSection("염색체", { id: "chromosome", fields: {
    styleSel: {
      type: "select", label: "염색체 형태",
      options: [["capsule", "나란한 캡슐 도식"], ["segmented", "동원체가 분절된 막대"], ["spread", "분열기 벌림 형태"]],
    },
    spreadF: { type: "number", label: "염색분체 벌림(°)", min: 0, max: 50, step: 1 },
    widthF: {
      type: "number", label: "캡슐 굵기", min: 0.4, max: 20, step: 0.2, unit: "mm",
      title: "염색분체 한 가닥(둥근 막대)의 굵기입니다.",
    },
    gapF: {
      type: "number", label: "캡슐 간격", min: 0, max: 20, step: 0.2, unit: "mm",
      title: "나란히 붙은 두 염색분체 사이의 틈입니다.",
    },
    centromere: {
      type: "group", label: "동원체 위치", step: 0.01, min: 0, max: 1,
      title: "0 = 위 끝(p1), 1 = 아래 끝(p2).\n두 캡슐의 같은 높이에 검은 점으로 찍힙니다.",
      parts: [
        { type: "range", name: "centroRange", style: { flex: 1 } },
        { type: "number", name: "centroNum", style: { maxWidth: 56 } },
      ],
    },
    fillSel: {
      type: "select", label: "채우기",
      options: [["solid", "흰색"], ["gray", "회색"], ["black", "검정"], ["hatch", "빗금"], ["cross", "교차"]],
    },
    replicatedF: { type: "checkbox", label: "복제된 염색체", className: "insp-cb", title: "켜면 염색분체 두 개, 끄면 염색분체 하나를 그립니다." },
    pairF: { type: "checkbox", label: "상동쌍", className: "insp-cb", title: "같은 모양 한 벌을 옆에 더 그립니다(2n 표현)." },
    pairGapF: {
      type: "number", label: "쌍 간격", min: 0, max: 200, step: 1, unit: "mm",
      title: "상동염색체 두 벌 사이의 거리입니다.",
    },
    lLeft: { type: "text", label: "왼쪽 라벨", title: "대립유전자 기호(A, a …). 기울기와 무관하게 가로로, 이탤릭으로 쓰입니다." },
    lRight: { type: "text", label: "오른쪽 라벨" },
    lLeft2: { type: "text", label: "왼쪽 라벨 2", title: "상동쌍의 둘째 벌에 붙는 라벨입니다." },
    lRight2: { type: "text", label: "오른쪽 라벨 2" },
    showF: { type: "checkbox", label: "라벨 표시", className: "insp-cb" },
  } });
  const { section } = form;
  const {
    styleSel, spreadF, widthF, gapF, centroRange, centroNum, fillSel,
    replicatedF, pairF, pairGapF, lLeft, lRight, lLeft2, lRight2,
    showF,
  } = form.inputs;
  styleSel.addEventListener("change", () => commit(t => { t.chromosomeForm = styleSel.value; }));
  spreadF.addEventListener("change", () => {
    if (!spreadF.value.trim()) return;
    const v = Number(spreadF.value); if (Number.isFinite(v)) commit(t => { t.spreadAngle = Math.max(0, Math.min(50, v)); });
  });

  const standalone = !section.parentElement;
  if (standalone) content.appendChild(section);

  /* ---------- 3함수 패턴 ---------- */
  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "chromosome" ? o : null;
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

  function commitNumber(inp, prop, { min, max, allowZero = true }) {
    const v = Number(inp.value);
    if (!isFinite(v)) return;
    if (!allowZero && v === 0) return;
    const c = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, v));
    commit((t) => { t[prop] = c; });
  }

  widthF.addEventListener("change", () => commitNumber(widthF, "chromatidWidth", { min: 0.4, max: 20, allowZero: false }));
  gapF.addEventListener("change", () => commitNumber(gapF, "chromatidGap", { min: 0, max: 20 }));
  pairGapF.addEventListener("change", () => commitNumber(pairGapF, "pairGap", { min: 0, max: 200 }));

  function setCentromere(raw) {
    const v = Number(raw);
    if (!isFinite(v)) return;
    const c = Math.max(0, Math.min(1, v));
    commit((t) => { t.centromere = c; });
  }
  centroRange.addEventListener("input", () => { centroNum.value = centroRange.value; });
  centroRange.addEventListener("change", () => setCentromere(centroRange.value));
  centroNum.addEventListener("change", () => setCentromere(centroNum.value));

  fillSel.addEventListener("change", () => {
    commit((t) => { t.fillStyle = fillSel.value; });
  });

  replicatedF.addEventListener("change", () => { commit(t => { t.replicated = replicatedF.checked; }); });

  pairF.addEventListener("change", () => {
    commit((t) => { t.homologPair = pairF.checked; });
  });
  showF.addEventListener("change", () => {
    commit((t) => { t.showLabels = showF.checked; });
  });

  function bindText(inp, prop) {
    const apply = () => {
      const o = selected();
      if (!o) return;
      const val = inp.value;
      if ((o[prop] ?? "") === val) return;
      commit((t) => { t[prop] = val; });
    };
    inp.addEventListener("change", apply);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
  }
  bindText(lLeft, "labelLeft");
  bindText(lRight, "labelRight");
  bindText(lLeft2, "labelLeft2");
  bindText(lRight2, "labelRight2");

  function sync() {
    const o = selected();
    if (standalone) section.style.display = o ? "" : "none";
    if (!o) return;
    if (document.activeElement !== styleSel) styleSel.value = o.chromosomeForm || "capsule";
    section.querySelectorAll("input, select").forEach(inp => { inp.disabled = !!o.locked; });
    if (document.activeElement !== spreadF) spreadF.value = o.spreadAngle ?? 22;
    form.rows.spreadF.style.display = o.chromosomeForm === "spread" && o.replicated !== false ? "" : "none";

    const set = (inp, v) => { if (document.activeElement !== inp) inp.value = v; };
    set(widthF, Number.isFinite(o.chromatidWidth) ? o.chromatidWidth : 3);
    set(gapF, Number.isFinite(o.chromatidGap) ? o.chromatidGap : 1.6);

    const c = Number.isFinite(o.centromere) ? o.centromere : 0.32;
    set(centroRange, c);
    set(centroNum, c);

    if (document.activeElement !== fillSel) fillSel.value = o.fillStyle ?? "solid";

    replicatedF.checked = o.replicated !== false;
    form.rows.gapF.style.display = o.replicated === false || o.chromosomeForm === "spread" ? "none" : "";
    const pair = o.homologPair === true;
    pairF.checked = pair;
    set(pairGapF, Number.isFinite(o.pairGap) ? o.pairGap : 20);

    set(lLeft, o.labelLeft ?? "");
    set(lRight, o.labelRight ?? "");
    set(lLeft2, o.labelLeft2 ?? "");
    set(lRight2, o.labelRight2 ?? "");
    showF.checked = o.showLabels !== false;

    // 상동쌍이 꺼져 있으면 둘째 벌 라벨칸과 쌍 간격은 쓸모가 없다 — 숨긴다.
    form.rows.pairGapF.style.display = pair ? "" : "none";
    form.rows.lLeft2.style.display = pair ? "" : "none";
    form.rows.lRight2.style.display = pair ? "" : "none";
  }

  state.subscribe(sync);
  sync();
}
