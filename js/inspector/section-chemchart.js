/* ===== INSPECTOR SECTION — 막대·원그래프(chemchart) =====
 *
 * 구조는 section-legend.js 의 selected() / commit() / sync() 3함수 패턴 그대로다.
 * 명세: docs/CHEM_PARTS_SPEC.md §6 — 필드 이름·기본값은 거기서만 가져온다.
 *
 * 종류(kind) 를 맨 위에 두고, **고른 종류의 행만 보인다**.
 *   bar — 값 · 범주 이름 · 가로축 · 세로축 · 눈금값 점선
 *   pie — 값(비율) · 조각 이름 · 조각 색 · 하단 비율 · 둘레 눈금
 *
 * 조각 색은 값 개수만큼 `<input type="color">` 를 동적으로 만든다. 다만 sync() 마다
 * 새로 만들면 색을 고르는 도중에 상자가 새로 생겨 선택이 튄다 — 그래서 **개수가 달라졌을
 * 때만** 다시 만든다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";
import { CHEMCHART_PIE_COLORS } from "../render/chemchart.js?v=1.7.0-four-session-integration";

const KINDS = [["bar", "막대그래프"], ["pie", "원그래프"]];

/* "3,5,2,4" → 개수 세기용(렌더러의 파서와 같은 규칙) */
function countValues(src) {
  return String(src ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n)).length;
}

export function initChemChartSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("chemchart", {
    kindSel: { type: "select", label: "종류", options: KINDS },
    valuesF: {
      type: "text", label: "값", placeholder: "3,5,2,4",
      title: "쉼표로 끊어 씁니다.\n막대 개수·너비·간격이 값 개수에 맞춰 자동으로 잡힙니다.",
    },
    namesF: { type: "text", label: "이름", placeholder: "A,B,C,D", title: "값과 같은 순서로, 쉼표로 끊어 씁니다." },
    xTitleF: { type: "text", label: "가로축", placeholder: "물질" },
    yTitleF: { type: "text", label: "세로축", placeholder: "양(mol)" },
    guideF: { type: "checkbox", label: "눈금값 점선", className: "insp-cb", title: "막대 높이에서 세로축까지 점선을 긋고 값을 적습니다." },
    colorsWrap: { type: "colors", label: "조각 색", title: "값 개수만큼 상자가 생깁니다.\n값이 색보다 많으면 색을 순서대로 다시 씁니다." },
    ratioF: { type: "checkbox", label: "하단 비율", className: "insp-cb", title: "조각 아래에 \"1 : 3\" 처럼 비율을 적습니다." },
    tickF: { type: "checkbox", label: "둘레 눈금", className: "insp-cb", title: "원 둘레에 눈금 12개를 찍습니다." },
  });
  const {
    kindSel, valuesF, namesF, xTitleF, yTitleF, guideF, colorsWrap,
    ratioF, tickF,
  } = form.inputs;

  /* ---------- 3함수 패턴 ---------- */
  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "chemchart" ? o : null;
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

  /* 색 상자 — 개수가 달라졌을 때만 다시 만든다(고르는 중 튀지 않게). */
  colorsWrap.addEventListener("change", () => {
    const colors = Array.from(colorsWrap.children, input => input.value);
    commit(t => { t.colors = colors; });
  });

  /* ---------- 입력 → 상태 ---------- */
  kindSel.addEventListener("change", () => {
    commit((t) => { t.kind = kindSel.value === "pie" ? "pie" : "bar"; });
  });
  valuesF.addEventListener("change", () => {
    commit((t) => { t.values = valuesF.value; });
  });
  namesF.addEventListener("change", () => {
    commit((t) => { t.names = namesF.value; });
  });
  xTitleF.addEventListener("change", () => {
    commit((t) => { t.xTitle = xTitleF.value; });
  });
  yTitleF.addEventListener("change", () => {
    commit((t) => { t.yTitle = yTitleF.value; });
  });
  guideF.addEventListener("change", () => {
    commit((t) => { t.showGuide = guideF.checked; });
  });
  ratioF.addEventListener("change", () => {
    commit((t) => { t.showRatio = ratioF.checked; });
  });
  tickF.addEventListener("change", () => {
    commit((t) => { t.showTick = tickF.checked; });
  });

  /* ---------- 상태 → 입력 ---------- */
  function sync() {
    const o = selected();
    if (!o) return;

    const kind = o.kind === "pie" ? "pie" : "bar";
    if (document.activeElement !== kindSel) kindSel.value = kind;
    if (document.activeElement !== valuesF) valuesF.value = o.values ?? "";
    if (document.activeElement !== namesF) namesF.value = o.names ?? "";
    if (document.activeElement !== xTitleF) xTitleF.value = o.xTitle ?? "";
    if (document.activeElement !== yTitleF) yTitleF.value = o.yTitle ?? "";
    guideF.checked = o.showGuide !== false;
    ratioF.checked = o.showRatio !== false;
    tickF.checked = !!o.showTick;

    // 종류별 행 보이기
    const bar = kind === "bar";
    form.rows.xTitleF.style.display = bar ? "" : "none";
    form.rows.yTitleF.style.display = bar ? "" : "none";
    form.rows.guideF.style.display = bar ? "" : "none";
    form.rows.colorsWrap.style.display = bar ? "none" : "";
    form.rows.ratioF.style.display = bar ? "none" : "";
    form.rows.tickF.style.display = bar ? "none" : "";
    form.rows.valuesF.title = bar
      ? "쉼표로 끊어 씁니다.\n막대 개수·너비·간격이 값 개수에 맞춰 자동으로 잡힙니다."
      : "조각 비율입니다. 쉼표로 끊어 쓰면 색 상자 개수도 따라 늘어납니다.";

    if (!bar) {
      const n = countValues(o.values);
      const saved = Array.isArray(o.colors) ? o.colors : [];
      if (colorsWrap.children.length !== n) form.resizeColors.colorsWrap(n);
      // 값 상자는 편집 중일 수 있어 건드리지 않지만, 색 상자는 포커스된 것만 남긴다.
      Array.from(colorsWrap.children).forEach((inp, i) => {
        if (document.activeElement === inp) return;
        inp.value = saved[i] || CHEMCHART_PIE_COLORS[i % CHEMCHART_PIE_COLORS.length];
      });
    }
  }

  state.subscribe(sync);
  sync();
}
