/* ===== INSPECTOR SECTION — 화학 그래프(chemgraph) =====
 *
 * 종류(kind)를 맨 위에서 고르고, 고른 종류의 행만 보여 준다.
 * 세 갈래가 쓰는 값이 완전히 달라서 한꺼번에 늘어놓으면 패널이 길어지기 때문이다.
 *   energy     반응물·생성물·봉우리 높이(0~1) + 촉매 곡선 · Ea·ΔH 화살표
 *   titration  적정 종류 · 당량점 부피(0~1) · 당량점 pH · 당량점 표시
 *   phase      물 여부 · 삼중점(x,y) · 임계점(x,y) · 영역 이름
 *
 * 삼중점·임계점은 **중첩 객체**({x, y})라서 입력 칸은 2개지만 commit 때는
 * `t.triplePt = { x, y }` 로 통째로 넣는다(부분 대입은 마이그레이션·복사에서 깨진다).
 *
 * 필드 이름·기본값의 뜻은 docs/CHEM_PARTS_SPEC.md §8 을 따른다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";
import { CHEMGRAPH_KINDS, CHEMGRAPH_ACID_TYPES } from "../render/chemgraph.js?v=1.7.0-four-session-integration";

const KIND_LABELS = [
  ["energy", "반응 에너지 도표"],
  ["titration", "중화 적정 곡선"],
  ["phase", "상평형 그림"],
];

const ACID_LABELS = [
  ["sw", "강산 – 강염기"],
  ["ww", "약산 – 강염기"],
];

const DEF_TP = { x: 0.34, y: 0.3 };
const DEF_CP = { x: 0.82, y: 0.82 };

export function initChemGraphSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("chemgraph", {
    kind: { type: "select", label: "종류", options: KIND_LABELS, title: "고른 종류의 값만 아래에 나타납니다." },
    rea: { type: "number", label: "반응물 높이", min: 0, max: 1, step: 0.01, title: "0~1. 그래프 왼쪽 평탄부의 높이입니다." },
    pro: {
      type: "number", label: "생성물 높이", min: 0, max: 1, step: 0.01,
      title: "생성물이 반응물보다 낮으면 발열, 높으면 흡열입니다.",
    },
    peak: { type: "number", label: "활성화 봉우리", min: 0, max: 1, step: 0.01, title: "가운데 봉우리의 높이입니다." },
    cat: { type: "checkbox", label: "촉매 곡선", title: "봉우리가 낮아진 점선 곡선을 함께 그립니다." },
    marks: { type: "checkbox", label: "Ea·ΔH 화살표", title: "준위 점선과 양방향 화살표를 그립니다." },
    acid: { type: "select", label: "적정 종류", options: ACID_LABELS, title: "약산–강염기로 바꾸면 당량점 전에 완충 구간이 생깁니다." },
    eqV: { type: "number", label: "당량점 부피", min: 0, max: 1, step: 0.01, title: "0~1. 가로축에서 당량점의 위치입니다." },
    eqPH: { type: "number", label: "당량점 pH", min: 0, max: 14, step: 0.1 },
    eqShow: { type: "checkbox", label: "당량점 표시", title: "당량점 점 + 가로·세로 점선 + 이름표를 그립니다." },
    water: { type: "checkbox", label: "물", title: "물이면 융해 곡선이 왼쪽으로 기웁니다." },
    tp: {
      type: "group", label: "삼중점",
      step: 0.01, min: 0, max: 1, title: "0~1 비율. 왼쪽이 x(온도), 오른쪽이 y(압력)입니다.",
      parts: ["x", "y"].map(placeholder => ({
        type: "number", name: "tp" + placeholder, placeholder, style: { minWidth: 0, flex: 1 },
      })),
    },
    cp: {
      type: "group", label: "임계점",
      step: 0.01, min: 0, max: 1, title: "0~1 비율. 왼쪽이 x(온도), 오른쪽이 y(압력)입니다.",
      parts: ["x", "y"].map(placeholder => ({
        type: "number", name: "cp" + placeholder, placeholder, style: { minWidth: 0, flex: 1 },
      })),
    },
    names: { type: "checkbox", label: "영역 이름", title: "고체·액체·기체·삼중점·임계점 이름을 넣습니다." },
  });
  const {
    kind, rea, pro, peak, cat, marks, acid,
    eqV, eqPH, eqShow, water, names,
  } = form.inputs;
  const tp = { x: form.inputs.tpx, y: form.inputs.tpy };
  const cp = { x: form.inputs.cpx, y: form.inputs.cpy };
  const BY_KIND = {
    energy: [form.rows.rea, form.rows.pro, form.rows.peak, form.rows.cat, form.rows.marks],
    titration: [form.rows.acid, form.rows.eqV, form.rows.eqPH, form.rows.eqShow],
    phase: [form.rows.water, form.rows.tp, form.rows.cp, form.rows.names],
  };


  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "chemgraph" ? o : null;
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

  /* 0~1(또는 0~14) 범위 숫자 칸 한 개 배선 */
  function bindNum(inp, key, min, max) {
    inp.addEventListener("change", () => {
      const v = Number(inp.value);
      if (!isFinite(v) || v < min || v > max) return;
      commit((t) => { t[key] = v; });
    });
  }

  /* 중첩 객체 {x, y} — 두 칸을 함께 읽어 통째로 대입한다. */
  function bindPt(pair, key) {
    const apply = () => {
      const vx = Number(pair.x.value), vy = Number(pair.y.value);
      if (!isFinite(vx) || vx < 0 || vx > 1) return;
      if (!isFinite(vy) || vy < 0 || vy > 1) return;
      commit((t) => { t[key] = { x: vx, y: vy }; });
    };
    pair.x.addEventListener("change", apply);
    pair.y.addEventListener("change", apply);
  }

  kind.addEventListener("change", () => {
    const v = CHEMGRAPH_KINDS.includes(kind.value) ? kind.value : "energy";
    commit((t) => { t.kind = v; });
  });
  acid.addEventListener("change", () => {
    const v = CHEMGRAPH_ACID_TYPES.includes(acid.value) ? acid.value : "sw";
    commit((t) => { t.acidType = v; });
  });

  bindNum(rea, "reactant", 0, 1);
  bindNum(pro, "product", 0, 1);
  bindNum(peak, "peak", 0, 1);
  bindNum(eqV, "eqVolume", 0, 1);
  bindNum(eqPH, "eqPH", 0, 14);
  bindPt(tp, "triplePt");
  bindPt(cp, "criticalPt");

  cat.addEventListener("change", () => commit((t) => { t.showCatalyst = cat.checked; }));
  marks.addEventListener("change", () => commit((t) => { t.showMarks = marks.checked; }));
  eqShow.addEventListener("change", () => commit((t) => { t.showEqPoint = eqShow.checked; }));
  water.addEventListener("change", () => commit((t) => { t.isWater = water.checked; }));
  names.addEventListener("change", () => commit((t) => { t.showRegionNames = names.checked; }));

  function setNum(inp, v, dflt) {
    if (document.activeElement === inp) return;   // 입력 중인 칸은 건드리지 않는다
    inp.value = Number.isFinite(v) ? v : dflt;
  }

  function sync() {
    const o = selected();
    if (!o) return;

    const k = CHEMGRAPH_KINDS.includes(o.kind) ? o.kind : "energy";
    if (document.activeElement !== kind) kind.value = k;
    Object.keys(BY_KIND).forEach((key) => {
      BY_KIND[key].forEach((r) => { r.style.display = key === k ? "" : "none"; });
    });

    setNum(rea, o.reactant, 0.42);
    setNum(pro, o.product, 0.2);
    setNum(peak, o.peak, 0.85);
    cat.checked = o.showCatalyst === true;
    marks.checked = o.showMarks !== false;

    if (document.activeElement !== acid) {
      acid.value = CHEMGRAPH_ACID_TYPES.includes(o.acidType) ? o.acidType : "sw";
    }
    setNum(eqV, o.eqVolume, 0.5);
    setNum(eqPH, o.eqPH, 7);
    eqShow.checked = o.showEqPoint !== false;

    water.checked = o.isWater !== false;
    const t = o.triplePt && typeof o.triplePt === "object" ? o.triplePt : DEF_TP;
    const c = o.criticalPt && typeof o.criticalPt === "object" ? o.criticalPt : DEF_CP;
    setNum(tp.x, t.x, DEF_TP.x);
    setNum(tp.y, t.y, DEF_TP.y);
    setNum(cp.x, c.x, DEF_CP.x);
    setNum(cp.y, c.y, DEF_CP.y);
    names.checked = o.showRegionNames !== false;
  }

  state.subscribe(sync);
  sync();
}
