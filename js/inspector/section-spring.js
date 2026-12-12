/* ===== INSPECTOR SECTION — 용수철 (spring) =====
 * 단진자 섹션과 같은 구조. 감은 수·반지름·끝단 길이·모양을 그 자리에서 고친다.
 * (요구: "도르래의 반지름, 감은수 등을 입력 가능한 객체로 — 단진자와 비슷한 느낌") */

import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { addEndpointControls } from "./science-controls.js?v=1.7.0-four-session-integration";
import { makeSection } from "./widgets.js?v=1.7.0-four-session-integration";
import { SPRING_DEFAULTS } from "../render/spring.js?v=1.7.0-four-session-integration";

export function buildSpringSection(ctx) {
  const { state } = ctx;
  const fields = {
    springStyle: { type: "select", label: "종류", options: [["helix", "나선(용수철)"], ["line", "실선(실·줄)"]] },
    turns: { type: "number", label: "감은 수", min: 3, max: 40, step: 1 },
    radius: { type: "number", label: "반지름(mm)", min: 0.2, max: 20, step: 0.1 },
    leadLength: { type: "number", label: "끝단 길이(mm)", min: 0, max: 20, step: 0.5 },
    dash: { type: "select", label: "선 종류", options: [["solid", "실선"], ["dashed", "점선"]] },
  };
  const { section: secSpring, inputs } = addEndpointControls(makeSection, state, "spring", fields);
  const { springStyle: styleSel, turns: turnsInp, radius: radiusInp, leadLength: leadInp, dash: dashSel } = inputs;

  // 선택된 용수철 하나에 필드 하나를 커밋한다(Undo 1스텝).
  function commit(prop, value) {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== "spring" || o.locked) return;
      if (o[prop] === value) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      o[prop] = value;
    });
  }

  // 여러 필드를 한 번에(Undo 1스텝). 선 종류처럼 두 필드가 한 쌍인 경우에 쓴다.
  function commitMany(props) {
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== "spring" || o.locked) return;
      if (Object.keys(props).every((k) => o[k] === props[k])) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      Object.assign(o, props);
    });
  }

  for (const prop of ["turns", "radius", "leadLength"]) {
    const { min, max } = fields[prop];
    const inp = inputs[prop];
    const fire = () => {
      const v = Number(inp.value);
      if (!Number.isFinite(v)) return;
      commit(prop, Math.min(max, Math.max(min, v)));
    };
    inp.addEventListener("input", fire);
    inp.addEventListener("change", fire);
  }
  styleSel.addEventListener("change", () => {
    commit("springStyle", styleSel.value);
    syncStyleRows(styleSel.value);
  });
  dashSel.addEventListener("change", () => {
    const v = dashSel.value;
    // dashLength·dashGap을 따로 commit하면 Undo가 두 번 걸린다 → 한 번에 넣는다.
    commitMany({ dashLength: v === "dashed" ? 1.2 : 0, dashGap: v === "dashed" ? 0.8 : 0 });
  });

  // 나선 전용 칸(감은 수·반지름)은 종류가 "실선"이면 의미가 없으니 숨긴다.
  function syncStyleRows(style) {
    const hide = style === "line";
    [turnsInp, radiusInp].forEach((inp) => { inp.closest(".insp-row").hidden = hide; });
  }

  // 선택이 바뀔 때 인스펙터가 호출한다 — 현재 값으로 입력칸을 채운다.
  function syncSpring(o) {
    if (!o || o.type !== "spring") return;
    turnsInp.value = o.turns ?? o.coils ?? SPRING_DEFAULTS.turns;
    radiusInp.value = o.radius ?? o.amplitude ?? SPRING_DEFAULTS.radius;
    leadInp.value = o.leadLength ?? SPRING_DEFAULTS.leadLength;
    // 삭제된 옛 모양(coil·zigzag) 파일은 나선으로 읽는다.
    const style = o.springStyle === "line" ? "line" : "helix";
    styleSel.value = style;
    syncStyleRows(style);
    dashSel.value = (o.dashLength > 0) ? "dashed" : "solid";
  }

  return { secSpring, syncSpring };
}
