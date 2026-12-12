/* ===== INSPECTOR — shared widgets & constants =====
 * Extracted verbatim from js/inspector.js (v0.44.0 split): reusable color
 * picker / collapsible section builders + module-level constants shared by
 * the section builders (js/inspector/section-*.js) and populate(). */

export const GRAY_LEVELS = [0, 43, 85, 128, 170, 213, 255];
export const SHAPE_TYPES = ["rect", "ellipse", "triangle"];
export const CIRCUIT_HEIGHT_ELEMENTS = new Set(["resistor", "inductor", "capacitor", "voltmeter", "ammeter", "galvanometer", "motor"]);
// Branch-B "line family": share arrow + dash controls; fill section is hidden for them.
export const LINE_TYPES = ["line", "polyline", "curve"];
export const DASH_TYPES = [...SHAPE_TYPES, ...LINE_TYPES];
export function supportsDash(obj) {
  return !!obj && (DASH_TYPES.includes(obj.type) || obj.type === "funcgraph" || (obj.type === "optics" && obj.kind === "object_arrow"));
}
// Dash presets (world units / mm). 실선 = (0,0) = solid (no dasharray).
// 두 가지 구조가 섞여 있다:
//   ① 스칼라 2값(dashLength/dashGap) — 기존 프리셋
//   ② dashPattern 배열 — 2값으로 표현 못 하는 제도 선(일점쇄선·이점쇄선)
// 프리셋을 쓰는 쪽은 항상 preset.dashPattern 유무로 분기한다(section-line.js).
export const DASH_PRESETS = [
  { label: "실선",  dashLength: 0, dashGap: 0 },
  { label: "점선1", dashLength: 0.2, dashGap: 0.2 },
  { label: "점선2", dashLength: 0.5, dashGap: 0.3 },
  { label: "점선3", dashLength: 1.0, dashGap: 0.3 },
  { label: "일점쇄선", dashPattern: [2.4, 0.6, 0.3, 0.6] },
  { label: "이점쇄선", dashPattern: [2.4, 0.6, 0.3, 0.6, 0.3, 0.6] },
];

// True while user is dragging a color picker bar — suppresses populate() re-entry.
let _dragging = false;

// Read-only accessor: populate() (js/inspector.js) checks the drag state of
// the single module-level flag without importing the mutable binding itself.
export function isColorDragging() { return _dragging; }

export function levelToHex(v) {
  const h = Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
  return `#${h}${h}${h}`;
}

// 독립 편집기는 문서 없이도 생성되므로 앱의 React 뷰는 시작 시점에 연결한다.
let inspectorWidgets;
export function installInspectorWidgets(views) { inspectorWidgets = views; }

export function mountScienceFields(title, schema) {
  return inspectorWidgets.bindFields(title, schema);
}

export function makeColorPicker(onInput, onStart, onCommit, labels) {
  return inspectorWidgets.makeColorPicker({
    colors: [...GRAY_LEVELS].reverse().map(level => ({ level, hex: levelToHex(level) })),
    labels, start: onStart, change: onInput, commit: onCommit,
    dragging: active => { _dragging = active; },
  });
}

// 단일 과학 도구를 독립 문서에서 실행할 때도 같은 필드 정의와 확정 규칙을 쓴다.
function standaloneForm(title, { fields, plain }) {
  const body = document.createElement("div");
  if (!plain) body.className = "insp-body";
  const rows = {}, labels = {}, inputs = {};
  for (const [key, field] of Object.entries(fields)) {
    if (field.type === "hint") {
      const hint = inputs[key] = document.createElement("p");
      hint.className = "insp-hint";
      hint.dataset.liteControl = field.liteControl;
      hint.textContent = field.label;
      body.appendChild(hint);
      continue;
    }
    const row = rows[key] = document.createElement("div");
    row.className = "insp-row";
    if (field.liteControl) row.dataset.liteControl = field.liteControl;
    if (field.title) row.title = field.title;
    const label = labels[key] = document.createElement("label");
    label.className = "insp-field-label";
    label.textContent = field.label;
    if (field.type !== "button" && !field.labelAfter) row.appendChild(label);
    for (const part of field.parts ?? [field]) {
      const tag = ["select", "button", "textarea"].includes(part.type) ? part.type : "input";
      const input = inputs[part.name ?? key] = document.createElement(tag);
      if (tag === "input" || tag === "button") input.type = part.type;
      input.className = field.className ?? (["checkbox", "range"].includes(part.type) ? "" : "insp-input");
      if (tag === "button") input.textContent = field.label;
      for (const k of ["min", "max", "step", "rows", "placeholder", "maxLength"]) {
        if (field[k] != null) input[k] = field[k];
      }
      for (const k of ["labControl", "labAction", "benchControl"]) {
        if (field[k]) input.dataset[k] = field[k];
      }
      if (field.labControl || field.benchControl) input.setAttribute("aria-label", field.label);
      for (const [value, text] of field.options || []) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        input.appendChild(option);
      }
      row.appendChild(input);
    }
    if (field.labelAfter) row.appendChild(label);
    if (field.unit) {
      const unit = document.createElement("span");
      unit.className = "insp-unit";
      unit.textContent = field.unit;
      row.appendChild(unit);
    }
    body.appendChild(row);
  }
  return { rows, inputs, labels, section: makeSection(title, body) };
}

export function makeSection(title, bodyEl) {
  if (bodyEl.fields) {
    return inspectorWidgets
      ? inspectorWidgets.bindFields(bodyEl.id ?? title, bodyEl.fields, bodyEl.plain)
      : standaloneForm(title, bodyEl);
  }
  if (inspectorWidgets) return inspectorWidgets.bindSection(title, bodyEl);
  // 개별 편집기만 쓰는 환경에서는 상위 React 패널이 없다.
  const details = document.createElement("details");
  details.open = true;
  details.className = "insp-section";
  const summary = document.createElement("summary");
  summary.className = "insp-summary";
  summary.textContent = title;
  details.appendChild(summary);
  details.appendChild(bodyEl);
  return details;
}
