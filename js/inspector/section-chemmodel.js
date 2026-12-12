/* ===== INSPECTOR SECTION — 원자·모형(chemmodel) =====
 *
 * 한 타입 안에 갈래(kind)가 5개(atom · shell · lattice · molecule · lewis) 있으므로
 * **kind 선택을 맨 위에 두고, 고른 갈래의 행만 보인다.** 나머지 행은 display:none 이라
 * 패널이 길어지지 않는다. 행마다 `kinds` 를 달아 두고 sync() 에서 한 번에 켜고 끈다.
 *
 * 구조는 section-legend.js 의 selected() / commit() / sync() 3함수 패턴 그대로.
 * 필드 이름·기본값은 docs/CHEM_PARTS_SPEC.md §2 에서만 가져온다.
 */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { mountScienceFields } from "./widgets.js?v=1.7.0-four-session-integration";
import { MOLECULES, VALENCE, CHEMMODEL_KINDS } from "../render/chemmodel.js?v=1.7.0-four-session-integration";

const KIND_LABELS = [
  ["atom", "원자 구슬"],
  ["shell", "전자 껍질"],
  ["lattice", "결정 격자"],
  ["molecule", "분자 모형"],
  ["lewis", "루이스 전자점식"],
];

const CELLS = [
  ["sc", "단순입방 (sc)"],
  ["bcc", "체심입방 (bcc)"],
  ["fcc", "면심입방 (fcc)"],
  ["graphite", "흑연 층상 구조"],
];

/* ----- 행 만들기 -----
 * kinds: 이 행이 보이는 갈래 목록. 비우면 항상 보인다.
 */
export function initChemModelSection(state) {
  const content = document.getElementById("inspector-content");
  if (!content) return;

  const form = mountScienceFields("chemmodel", {
    kindSel: {
      type: "select", label: "갈래", options: KIND_LABELS, kinds: "",
      title: "원자·껍질·격자·분자·전자점식 중 무엇을 그릴지 고릅니다.",
    },
    symInp: {
      type: "text", label: "원소 기호", placeholder: "O", kinds: "atom,shell,lewis",
      title: `전자점식에서는 원자가 전자 수가 자동으로 정해집니다(${Object.keys(VALENCE).join(" ")}).\n표에 없는 기호는 4개로 봅니다.`,
    },
    shadeCb: {
      type: "checkbox", label: "입체 음영", kinds: "atom",
      title: "기출의 원자는 평면 원이 아니라 하이라이트가 있는 구입니다. 끄면 평면 회색 원이 됩니다.",
    },
    shellsInp: {
      type: "text", label: "껍질 배치", placeholder: "2,8,2", kinds: "shell",
      title: "“2,8,2”처럼 넣으면 껍질 수와 전자 각도가 자동 배분됩니다.",
    },
    dashedCb: { type: "checkbox", label: "껍질 점선", kinds: "shell", title: "껍질 원을 점선으로 그립니다." },
    cellSel: { type: "select", label: "구조", options: CELLS, kinds: "lattice" },
    ballInp: {
      type: "number", label: "구슬 크기", step: 0.1, min: 0.5, max: 3.4, kinds: "lattice",
      title: "공-막대 보기의 구슬 반지름입니다(잘린 보기에서는 구조별 접촉 반지름을 씁니다).",
    },
    edgeCb: {
      type: "checkbox", label: "모서리", kinds: "lattice",
      title: "단위 격자의 모서리를 그립니다. 뒤로 가려지는 모서리는 점선입니다.",
    },
    cutCb: {
      type: "checkbox", label: "잘린 보기", kinds: "lattice",
      title: "공간채움 절단면입니다 — 보이는 면 3개에 잘린 단면(사분원·원)이 평평하게 보입니다.",
    },
    molSel: {
      type: "select", label: "분자", options: Object.keys(MOLECULES).map(key => [key, key + "  " + MOLECULES[key].ko]), kinds: "molecule",
      title: "분자를 바꾸면 결합각도 그 분자의 기본값으로 되돌아갑니다.",
    },
    angInp: {
      type: "number", label: "결합각", step: 0.5, min: 60, max: 180, kinds: "molecule",
      title: "굽은형·삼각뿔형처럼 각이 있는 분자에서만 모양이 바뀝니다.",
    },
    bondInp: {
      type: "number", label: "결합 길이", step: 0.5, min: 3, max: 14, kinds: "molecule",
      title: "중심 원자와 리간드 사이 거리입니다(부품 좌표 기준).",
    },
    geoCb: { type: "checkbox", label: "구조 이름", kinds: "molecule", title: "화학식 아래에 한글 이름과 구조 이름을 넣습니다." },
    bracketCb: { type: "checkbox", label: "대괄호 [ ]", kinds: "lewis", title: "이온을 나타낼 때 씁니다." },
    chargeInp: {
      type: "text", label: "전하", placeholder: "2-", kinds: "lewis",
      title: "대괄호를 켰을 때 오른쪽 위에 붙습니다. 예) 2-",
    },
  });
  const {
    kindSel, symInp, shadeCb, shellsInp, dashedCb, cellSel, ballInp,
    edgeCb, cutCb, molSel, angInp, bondInp, geoCb, bracketCb, chargeInp,
  } = form.inputs;
  const rows = Object.values(form.rows);

  function selected() {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1 || s.targetedId) return null;
    const o = s.objects.find((x) => x.id === ids[0]);
    return o && o.type === "chemmodel" ? o : null;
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

  kindSel.addEventListener("change", () => {
    const v = CHEMMODEL_KINDS.includes(kindSel.value) ? kindSel.value : "atom";
    commit((t) => { t.kind = v; });
  });
  symInp.addEventListener("change", () => {
    const v = symInp.value.trim();
    commit((t) => { t.symbol = v; });
  });
  shadeCb.addEventListener("change", () => commit((t) => { t.shade = shadeCb.checked; }));

  shellsInp.addEventListener("change", () => {
    const v = shellsInp.value.trim();
    commit((t) => { t.shells = v; });
  });
  dashedCb.addEventListener("change", () => commit((t) => { t.dashedShell = dashedCb.checked; }));

  cellSel.addEventListener("change", () => commit((t) => { t.cell = cellSel.value; }));
  ballInp.addEventListener("change", () => {
    const v = Number(ballInp.value);
    if (!isFinite(v) || v <= 0) return;
    commit((t) => { t.ballRadius = v; });
  });
  edgeCb.addEventListener("change", () => commit((t) => { t.showEdge = edgeCb.checked; }));
  cutCb.addEventListener("change", () => commit((t) => { t.cut = cutCb.checked; }));

  molSel.addEventListener("change", () => {
    const key = MOLECULES[molSel.value] ? molSel.value : "H2O";
    // 시안과 같게 — 분자를 고르면 결합각도 그 분자의 기본값으로 따라간다.
    const ang = MOLECULES[key].ang || 180;
    commit((t) => { t.molecule = key; t.bondAngle = ang; });
  });
  angInp.addEventListener("change", () => {
    const v = Number(angInp.value);
    if (!isFinite(v) || v < 30 || v > 180) return;
    commit((t) => { t.bondAngle = v; });
  });
  bondInp.addEventListener("change", () => {
    const v = Number(bondInp.value);
    if (!isFinite(v) || v <= 0) return;
    commit((t) => { t.bondLength = v; });
  });
  geoCb.addEventListener("change", () => commit((t) => { t.showGeoLabel = geoCb.checked; }));

  bracketCb.addEventListener("change", () => commit((t) => { t.bracket = bracketCb.checked; }));
  chargeInp.addEventListener("change", () => {
    const v = chargeInp.value.trim();
    commit((t) => { t.charge = v; });
  });

  function sync() {
    const o = selected();
    if (!o) return;

    const kind = CHEMMODEL_KINDS.includes(o.kind) ? o.kind : "atom";
    // 고른 갈래의 행만 보인다(kinds 가 비면 항상 보임).
    rows.forEach((r) => {
      const list = r.dataset.kinds ? r.dataset.kinds.split(",") : [];
      r.style.display = !list.length || list.includes(kind) ? "" : "none";
    });

    // 편집 중인 칸은 건드리지 않는다(입력 중 커서가 튀는 것 방지).
    if (document.activeElement !== kindSel) kindSel.value = kind;
    if (document.activeElement !== symInp) {
      symInp.value = o.symbol ?? (kind === "shell" ? "Mg" : "O");
    }
    shadeCb.checked = o.shade !== false;

    if (document.activeElement !== shellsInp) shellsInp.value = o.shells ?? "2,8,2";
    dashedCb.checked = o.dashedShell !== false;

    if (document.activeElement !== cellSel) cellSel.value = o.cell || "fcc";
    if (document.activeElement !== ballInp) ballInp.value = Number.isFinite(o.ballRadius) ? o.ballRadius : 2.0;
    edgeCb.checked = o.showEdge !== false;
    cutCb.checked = !!o.cut;

    const molKey = MOLECULES[o.molecule] ? o.molecule : "H2O";
    if (document.activeElement !== molSel) molSel.value = molKey;
    if (document.activeElement !== angInp) {
      angInp.value = Number.isFinite(o.bondAngle) ? o.bondAngle : (MOLECULES[molKey].ang || 180);
    }
    if (document.activeElement !== bondInp) bondInp.value = Number.isFinite(o.bondLength) ? o.bondLength : 9;
    geoCb.checked = o.showGeoLabel !== false;

    bracketCb.checked = !!o.bracket;
    if (document.activeElement !== chargeInp) chargeInp.value = o.charge ?? "";
  }

  state.subscribe(sync);
  sync();
}
