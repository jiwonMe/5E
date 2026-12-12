import { jsonClone } from "../json-clone.js?v=1.7.0-four-session-integration";
import { endpointSettings, setEndpointSettings } from "../science-geometry.js?v=1.7.0-four-session-integration";

// Endpoints remain the only saved geometry. Numeric edits and handle drags
// therefore agree after moving, rotating, resizing and reopening a project.
export function addEndpointControls(mount, state, type, fields) {
  const vertical = type === "pendulum";
  const title = vertical
    ? "매단 점은 고정하고 추를 옮깁니다. 0°는 수직 아래, 양수는 오른쪽입니다."
    : "첫 끝점을 고정하고 둘째 끝점을 옮깁니다. 0°는 오른쪽입니다.";
  const form = mount(vertical ? "진자" : "용수철", { plain: true, fields: {
    length: { type: "number", label: "길이(mm)", min: 0.1, max: 1000, step: 0.1, title },
    angle: {
      type: "number", label: vertical ? "각도(수직 기준 °)" : "방향(수평 기준 °)",
      min: -180, max: 180, step: 1, title,
    },
    ...fields,
  } });
  const inputs = { length: form.inputs.length, angle: form.inputs.angle };
  for (const [key, input] of Object.entries(inputs)) {
    input.addEventListener("change", () => {
      if (!input.value.trim()) return;
      const value = Number(input.value); if (!Number.isFinite(value)) return;
      const s = state.get(), ids = s.selectedIds || [];
      if (ids.length !== 1 || s.targetedId) return;
      const o = s.objects.find(x => x.id === ids[0]); if (!o || o.type !== type || o.locked) return;
      const snap = jsonClone(s.objects);
      state.update(s2 => {
        const t = s2.objects.find(x => x.id === o.id); if (!t || t.locked) return;
        setEndpointSettings(t, { [key]: value }, vertical);
        if (JSON.stringify(s2.objects) !== JSON.stringify(snap)) { s2.undoStack.push(snap); s2.redoStack = []; }
      });
    });
  }
  function sync() {
    const s = state.get(), ids = s.selectedIds || [];
    const o = ids.length === 1 ? s.objects.find(x => x.id === ids[0] && x.type === type) : null;
    if (!o) return;
    const values = endpointSettings(o, vertical);
    for (const key of Object.keys(inputs)) {
      inputs[key].disabled = !!o.locked;
      if (document.activeElement !== inputs[key]) inputs[key].value = Number(values[key].toFixed(3));
    }
  }
  state.subscribe(sync); sync();
  return form;
}

// 좌표평면과 함수 그래프가 동일한 가림 굵기와 빈칸 복원 규칙을 쓴다.
export const haloField = {
  type: "number", label: "라벨 가림", min: 0, max: 0.6, step: 0.01, placeholder: "0.13",
  inputTitle: "글자 크기 대비 흰 테두리 굵기. 비우면 기본값 0.13",
};
export function bindHaloInput(inp, state, typeOf) {
  const fire = () => {
    const raw = inp.value.trim();
    const v = raw === "" ? null : Math.min(0.6, Math.max(0, Number(raw)));
    if (raw !== "" && !Number.isFinite(v)) return;
    const s = state.get();
    const ids = s.selectedIds || [];
    if (ids.length !== 1) return;
    const snap = jsonClone(s.objects);
    state.update((s2) => {
      const o = s2.objects.find((it) => it.id === ids[0]);
      if (!o || o.type !== typeOf || o.locked) return;
      if ((o.haloRatio ?? null) === v) return;
      s2.undoStack.push(snap); s2.redoStack = [];
      if (v === null) delete o.haloRatio; else o.haloRatio = v;
    });
  };
  inp.addEventListener("input", fire);
  inp.addEventListener("change", fire);
}
