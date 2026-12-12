// 그림의 영역·도형·글꼴·해상도·래스터 처리는 src/image/svg/output에서 함께 관리한다.
// 파일 선택과 클립보드 쓰기는 브라우저의 클릭 이벤트 안에서 시작해야 한다.
import { createSvgExporter } from "./generated/editors.js?v=1.7.0-four-session-integration";
import { renderObject, makeFillPattern } from "./render.js?v=1.7.0-four-session-integration";
import { copyToClipboard, clipRasterSize, CLIP_DPI } from "./clip-copy.js?v=1.7.0-four-session-integration";
import { getLineDecorationBounds } from "./render/shapes.js?v=1.7.0-four-session-integration";
import {
  FS_DIR_SUPPORTED, loadSavedDir, ensureDirPermission, writeToDir,
} from "./export-dir.js?v=1.7.0-four-session-integration";
import { getObjectBBox } from "./pick.js?v=1.7.0-four-session-integration";
import { isLabApparatus } from "./lab-apparatus.js?v=1.7.0-four-session-integration";
import { vesselLayout } from "./render/vessel.js?v=1.7.0-four-session-integration";
import { bubbleLayout } from "./render/bubble.js?v=1.7.0-four-session-integration";
import { zOrderObjects } from "./object-types.js?v=1.7.0-four-session-integration";

/* ----- default export filename: local date/time to the minute (YYYYMMDD_HHmm) -----
 * Shared by the export dialog and the save fallbacks so the timestamp format is
 * defined once. Example: new Date(2026,5,30,21,40) → "20260630_2140". */
export function formatExportTimestamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}` +
    `_${p(date.getHours())}${p(date.getMinutes())}`;
}
// Full default filename with extension, e.g. getDefaultExportFilename("png").
export function getDefaultExportFilename(ext) {
  const e = String(ext || "").replace(/^\./, "");
  return e ? `${formatExportTimestamp()}.${e}` : formatExportTimestamp();
}

// 배포 파일과의 상대 주소는 이 모듈을 기준으로 계산한다.
const EMBED_FONTS = [
  { family: "Latin Modern Roman", style: "normal", url: new URL("../fonts/lmroman10-regular.woff2", import.meta.url).href },
  { family: "Latin Modern Roman", style: "italic", url: new URL("../fonts/lmroman10-italic.woff2", import.meta.url).href },
  // 11-10: 아래첨자 숫자(₀-₉)용 수식 글꼴. 파일이 없으면 조용히 건너뛴다.
  { family: "Latin Modern Math", style: "normal", url: new URL("../vendor/rhwp-studio/fonts/LatinModernMath-Regular.woff2", import.meta.url).href },
];
// 장면·선택·저장 모듈의 초기화 순서와 관계없이 실제 출력 시점의 함수를 부른다.
const {
  buildExportSvg, getContentBounds, rasterizeExportCanvas, ensureEmbeddedFonts,
  exportRegion, svgBlob, insertPngPhys, pngBlobWithDpi,
} = createSvgExporter({
  owner: () => document,
  fonts: EMBED_FONTS,
  renderObject: (object, objects) => renderObject(object, objects),
  makeFillPattern: object => makeFillPattern(object),
  zOrderObjects: objects => zOrderObjects(objects),
  getObjectBBox: object => getObjectBBox(object),
  getLineDecorationBounds: object => getLineDecorationBounds(object),
  bubbleLayout: object => bubbleLayout(object),
  vesselLayout: object => vesselLayout(object),
  isLabApparatus: object => isLabApparatus(object),
});

export {
  buildExportSvg, getContentBounds, rasterizeExportCanvas, ensureEmbeddedFonts,
  insertPngPhys, pngBlobWithDpi,
};

/* ----- trigger a browser download for a blob ----- */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ----- 내보내기 실패 알림 -----
 * 캔버스 한도(한 변 약 32767화소·넓이 한도)를 넘으면 canvas.toBlob이 null을 준다 —
 * 예전에는 그대로 끝나 파일도 알림도 없었다(F137). 5E 알림(토스트)으로 알리고, 없으면 창으로. */
export const PNG_TOO_BIG_MESSAGE = "그림이 너무 커서 PNG로 만들지 못했습니다. 해상도나 영역을 줄여 주세요.";
export function notifyExportFailure(message) {
  const say = globalThis.fiveEClipboard?.say;
  if (typeof say === "function") { try { say(message, 5000, { err: true }); return; } catch (_) { } }
  alert(message);
}

/* ----- choose where to save (File System Access API, with safe fallback) -----
 * In Chromium/Edge, showSaveFilePicker lets the user pick the folder + filename.
 * Return values are a small protocol the callers act on:
 *   handle  → user picked a location; write the blob there (writeHandle).
 *   null    → user cancelled the picker; the caller aborts the export silently.
 *   undefined → API unsupported (or non-abort error); the caller falls back to a
 *               normal browser download with the suggested filename.
 * Must be called synchronously at the start of the export (before any other
 * await) so it runs inside the click's transient user activation. */
async function pickSaveHandle(filename, { mime, ext, description }) {
  /* 내보내기 폴더가 연결돼 있으면 저장 위치를 묻지 않는다 —
   * 매번 어디에 둘지 고르는 것이 실제 작업에서 가장 성가신 단계였다(사용자 요구).
   * 연결이 없거나 권한이 끊겼으면 아래 기존 경로(저장 위치 묻기)로 그대로 간다. */
  if (await hasExportDir()) return "dir";
  if (!window.showSaveFilePicker) return undefined;
  try {
    return await window.showSaveFilePicker({
      suggestedName: filename,
      types: [{ description, accept: { [mime]: [ext] } }],
    });
  } catch (e) {
    if (e && e.name === "AbortError") return null; // user cancelled
    return undefined;                               // permission/other → fall back
  }
}

async function writeHandle(handle, blob) {
  const writable = await handle.createWritable();
  await writable.write(blob);
  await writable.close();
}

/* 연결된 내보내기 폴더가 실제로 쓸 수 있는 상태인가. 권한이 끊겼으면 false. */
async function hasExportDir() {
  if (!FS_DIR_SUPPORTED) return false;
  const h = await loadSavedDir();
  if (!h) return false;
  return ensureDirPermission(h);
}

/* 폴더가 연결돼 있으면 거기에 쓰고, 아니면 평소대로 내려받는다. */
async function saveBlob(handle, blob, name) {
  if (handle === "dir") {
    if (await writeToDir(name, blob)) return;
    downloadBlob(blob, name);          // 폴더 쓰기가 실패하면 잃어버리지 않게 내려받는다
    return;
  }
  if (handle) {
    try { await writeHandle(handle, blob); }
    catch (_) { downloadBlob(blob, name); }
    return;
  }
  downloadBlob(blob, name);
}

/* ----- exportSvg: serialize the export SVG and trigger a download ----- */
// `bounds` (optional): world {x,y,w,h} rectangle for selected-area capture.
export async function exportSvg(state, filename, bounds = null, options = {}) {
  const name = filename || getDefaultExportFilename("svg");
  // Ask for the save location first, while still inside the user gesture.
  const handle = await pickSaveHandle(name, { mime: "image/svg+xml", ext: ".svg", description: "SVG 이미지" });
  if (handle === null) return; // user cancelled the save dialog
  await ensureEmbeddedFonts(); // 편집 화면과 같은 웹폰트로 내보내지도록 임베딩 준비
  const svg = buildExportSvg(state.get(), bounds, options);
  await saveBlob(handle, svgBlob(svg), name);
}

/* 현재 아트보드(또는 bounds 영역)를 PNG로 클립보드에 복사한다 — 1.7.3부터 5E 복사 하나로(clip-copy.js copyToClipboard):
 * 600 dpi(이상 요청이면 그 dpi, 약 24MP까지) 흰 바탕 + 실제 크기(pHYs), 5E 클립보드에도 넣고 머리줄 단추로 날아간다.
 * 한글(HWP)·PPT 등에서 바로 ⌘V. 사용자 동작(클릭) 안에서 바로 부른다(Safari). 성공 시 true.
 * options.sourceRect(화면 좌표)를 주면 거기서 날아간다. options.from·name은 클립보드 항목 출처·이름. */
export async function copyPngToClipboard(state, dpi = 300, bounds = null, options = {}) {
  if (!window.fiveEDesktop?.writeClipboardImage && (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")) return false;
  // 그림 그리기에 쓰지 않는 되돌리기 기록은 복사하지 않는다. 함께 깊은 복사하면 3MB 그림·60단계에서 한 번에 약 186MB를 잡았다(M45).
  const { undoStack, redoStack, ...drawable } = state.get();
  const snapshot = structuredClone(drawable);
  const { w, h } = exportRegion(snapshot, bounds);
  const size = clipRasterSize({ widthMm: w, heightMm: h, dpi: Math.max(CLIP_DPI, Number(dpi) || 0) });
  const { sourceRect = null, from = "5E_image", name = "내보내기", ...renderOptions } = options || {};
  const canvas = (async () => { await ensureEmbeddedFonts(); return (await rasterizeExportCanvas(snapshot, { dpi: size.dpi, bounds, options: renderOptions })).canvas; })();
  const result = await copyToClipboard({ canvas, widthMm: w, heightMm: h, sourceRect, from, name, canvasSize: true });
  return result.ok;
}
export async function exportPng(state, filename, dpi, bounds = null, options = {}) {
  const name = filename || getDefaultExportFilename("png");
  // Ask for the save location first, while still inside the user gesture (before
  // the async rasterization below, which would otherwise lose the activation).
  const handle = await pickSaveHandle(name, { mime: "image/png", ext: ".png", description: "PNG 이미지" });
  if (handle === null) return; // user cancelled the save dialog

  await ensureEmbeddedFonts();
  let result;
  try {
    result = await rasterizeExportCanvas(state.get(), { dpi, bounds, options });
  } catch (_) {
    alert("PNG로 내보내는 중 오류가 발생했습니다.");
    return;
  }
  result.canvas.toBlob(async (rawBlob) => {
    if (!rawBlob) { notifyExportFailure(PNG_TOO_BIG_MESSAGE); return; }
    const blob = await pngBlobWithDpi(rawBlob, dpi); // 실제 DPI(pHYs) 기록 → HWP/워드 삽입 크기 정상
    saveBlob(handle, blob, name);
  }, "image/png");
}
