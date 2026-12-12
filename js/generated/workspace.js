// 자동 생성 파일입니다. src/를 수정하고 npm run build:editor를 실행하세요.

// src/workspace/domain/workspace.ts
function currentWorkspace({ exam, hwp }) {
  return exam ? "exam" : hwp ? "hwp" : "image";
}
function workspaceLocks({ exam, legacyExam, hwp, hwpModal }) {
  const footer = hwp && hwpModal;
  return { image: exam || legacyExam || footer, footer };
}
var switchTiming = {
  poll: 50,
  open: 5e3,
  requestHwp: 150,
  loadExam: 3e3,
  enableHwpClose: 3e4,
  close: 2e3,
  enter: 190,
  leave: 170,
  doubleClick: 350
};
function canSwitch(target, lite, last, now) {
  if (target !== "image" && (lite || target !== "exam" && target !== "hwp")) return false;
  return !last || target !== last.from || now - last.at >= switchTiming.doubleClick;
}

// src/workspace/application/switch.ts
function createAppSwitch(ports) {
  async function until(ready, timeout) {
    for (let elapsed = 0; !ready() && elapsed < timeout; elapsed += switchTiming.poll) {
      await ports.sleep(switchTiming.poll);
    }
  }
  async function open(target) {
    if (target === "exam") {
      const entry = ports.examEntry();
      await until(entry.ready, switchTiming.open);
      entry.run();
      return ports.shown("exam");
    }
    const appeared = ports.waitForHwp(switchTiming.open);
    for (let elapsed = 0; elapsed < switchTiming.open; elapsed += switchTiming.requestHwp) {
      if (ports.requestHwp()) break;
      await ports.sleep(switchTiming.requestHwp);
    }
    return appeared;
  }
  async function close(from) {
    const exit = ports.exit(from);
    try {
      if (from === "exam" && !ports.reducedMotion()) {
        exit.leaving(true);
        await ports.sleep(switchTiming.leave);
      }
      if (from === "hwp") await until(exit.ready, switchTiming.enableHwpClose);
      exit.run();
      await until(() => !ports.shown(from), switchTiming.close);
    } finally {
      exit.leaving(false);
    }
  }
  let switching = false;
  let queued;
  let last;
  async function go(target) {
    const now = ports.now();
    if (!canSwitch(target, ports.lite(), last, now)) return;
    if (switching) {
      queued = target;
      return;
    }
    const from = currentWorkspace({ exam: ports.shown("exam"), hwp: ports.shown("hwp") });
    if (from === target) return;
    last = { from, at: now };
    switching = true;
    try {
      if (target === "image") {
        if (from !== "image") await close(from);
        return;
      }
      if (!await open(target) || from === "image") return;
      if (target === "exam") await until(ports.examReady, switchTiming.loadExam);
      if (!ports.reducedMotion()) await ports.sleep(switchTiming.enter);
      await close(from);
      if (target === "exam") {
        ports.syncLock();
        if (ports.shown("exam")) ports.focusExam();
      }
    } finally {
      switching = false;
      const next = queued;
      queued = void 0;
      if (next) void go(next);
    }
  }
  return go;
}

// src/workspace/application/handoff.ts
function isHandoffAction(action) {
  return action === "handoff" || action === "exam-handoff";
}
async function deliverHandoff(request, ports) {
  const { requestId } = request;
  if (request.action === "handoff") {
    const { warnings } = await ports.editor.receiveStructuredQuestion(request.packet);
    ports.send({ action: "handoff-ready", requestId, warnings });
    ports.closeSheet();
    return;
  }
  try {
    await ports.editor.receiveExamDocument(request.bytes, request.title, { wholeCode: request.wholeCode || "" });
    ports.send({ action: "exam-handoff-ready", requestId });
    ports.closeSheet();
  } finally {
    ports.hideProgress();
  }
}
export {
  createAppSwitch,
  deliverHandoff,
  isHandoffAction,
  workspaceLocks
};
