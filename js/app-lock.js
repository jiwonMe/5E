import { workspaceLocks } from './generated/workspace.js?v=1.7.0-four-session-integration';

// 그림 화면(body>.app) 잠금은 「위를 덮은 칸이 지금 실제로 보이는지」만으로 정한다.
// 예전에는 출제 칸·조판 창·전환 줄이 저마다 잠금을 켜고 끄며 서로의 상태를 짐작해서, 전환 중 ✕(H1)나
// 「연결된 문서 그림 편집」 실패(H2) 뒤 아무 칸도 없는데 그림 화면이 잠긴 채 남았다(새로고침만 가능).
// 칸이 열리고 닫힐 때(hidden 속성)와 조판 창의 모달 상태(data-modal)가 바뀔 때마다 저절로 다시 계산한다.
const EXAM = 'exampool-sheet-workspace';
const LEGACY_EXAM = 'exampool-workspace';
const HWP = 'rhwp-exam-workspace';

function readLocks(doc) {
  const hwp = doc.getElementById(HWP);
  return workspaceLocks({
    exam: doc.getElementById(EXAM)?.hidden === false,
    legacyExam: doc.getElementById(LEGACY_EXAM)?.hidden === false,
    hwp: !!hwp && !hwp.hidden,
    hwpModal: hwp?.dataset.modal !== 'false',
  });
}

export function coveringApp(doc = document) {
  return readLocks(doc).image;
}

export function syncAppLock(doc = document) {
  const app = doc.querySelector('body>.app');
  const footer = doc.querySelector('body>.app-footer');
  const locks = readLocks(doc);
  if (app && app.inert !== locks.image) app.inert = locks.image;
  if (footer && footer.inert !== locks.footer) footer.inert = locks.footer;
  return locks.image;
}

let installed = false;
export function installAppLock(doc = document) {
  if (installed) return;
  installed = true;
  const watched = new Set([EXAM, LEGACY_EXAM, HWP]);
  new MutationObserver(records => {
    if (records.some(record => watched.has(record.target.id))) syncAppLock(doc);
  }).observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'data-modal'] });
  syncAppLock(doc);
}
