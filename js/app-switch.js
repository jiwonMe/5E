import { createAppSwitch } from './generated/workspace.js?v=1.7.0-four-session-integration';
import { syncAppLock } from './app-lock.js?v=1.7.0-four-session-integration';
import { attachAppMenu, appSwitchKey } from './app-switch-menu.js?v=1.7.0-four-session-integration';
// 5E 세 프로그램 전환(시안 41, 10-20 승인): 맨 위 줄 로고 「5E_단어」 옆에 나머지 두 프로그램 이름(exam · image · hwp)을 두고,
// 누르면 그 프로그램을 연 뒤 지금 프로그램을 닫는다(사이에 그림 화면이 비치지 않게). 지금은 세 프로그램이 한 페이지 안에서 열리므로(그림 화면 위 덧창)
// 각 프로그램의 원래 열기·닫기 단추를 그대로 눌러 전환한다 — 저장·확인 창 같은 원래 동작을 거치게.
export const APPS = [
  ['exam', '출제 — 문항 만들기'],
  ['image', '그림 — 과학 그림·그래프'],
  ['hwp', '조판 — 시험지 인쇄 전 마무리'],
];

export function appSwitchHtml(current) {
  return APPS.filter(([key]) => key !== current)
    .map(([key, title]) => `<button type="button" class="app-switch-btn" data-app-switch="${key}" title="${title}">${key}</button>`).join('');
}

const SURFACE = { exam: 'exampool-sheet-workspace', hwp: 'rhwp-exam-workspace' };

// 그림 화면(맨 바깥 문서)에서 한 번만 연결한다. 출제(ExamPool) 칸은 iframe이라 postMessage로 부탁한다.
export function initAppSwitch(doc = document) {
  if (doc.documentElement.dataset.appSwitchReady) return;
  doc.documentElement.dataset.appSwitchReady = 'on';
  const win = doc.defaultView;
  const surface = app => doc.getElementById(SURFACE[app]);
  const go = createAppSwitch({
    now: () => performance.now(),
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
    lite: () => doc.documentElement.dataset.mode === 'lite',
    reducedMotion: () => !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    shown: app => surface(app)?.hidden === false,
    examEntry() {
      const entry = doc.getElementById('exam-pool-open');
      return { ready: () => !entry?.disabled, run: () => entry?.click() };
    },
    examReady: () => !!surface('exam')?.querySelector('iframe')?.contentDocument?.querySelector('.side [data-pool]'),
    waitForHwp: ms => new Promise(resolve => {
      const el = surface('hwp');
      if (!el || !el.hidden) { resolve(!!el); return; }
      const done = value => { observer.disconnect(); clearTimeout(timer); resolve(value); };
      const observer = new MutationObserver(() => { if (!el.hidden) done(true); });
      observer.observe(el, { attributes: true, attributeFilter: ['hidden'] });
      const timer = setTimeout(() => done(!el.hidden), ms);
    }),
    requestHwp() {
      const detail = { accepted: false };
      win.dispatchEvent(new CustomEvent('5e:hwp-open', { detail }));
      return detail.accepted;
    },
    exit(app) {
      const el = surface(app);
      const closer = () => el.querySelector('[data-exam-action="close"]');
      return {
        ready: () => !closer()?.disabled,
        leaving: active => el.classList.toggle('app-leaving', active),
        run: () => {
          if (app === 'hwp') closer()?.click();
          else win.dispatchEvent(new CustomEvent('5e:exampool-close'));
        },
      };
    },
    syncLock: () => syncAppLock(doc),
    focusExam: () => surface('exam').querySelector('iframe')?.contentWindow?.focus?.(),
  });
  doc.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-app-switch]');
    if (!button) return;
    event.preventDefault();
    if (event.detail > 1) return;
    void go(button.dataset.appSwitch);
  });
  // 출제·조판 안쪽 화면이 부르는 전환. 설치형은 file://로 열려 주소(origin)가 비교되지 않으므로
  // 함수를 바로 부르게 열어 두고, 신호(postMessage)는 주소가 같거나 보낸 쪽이 우리 화면일 때만 받는다(11-04).
  win.fiveEAppSwitch = target => { if (['image', 'exam', 'hwp'].includes(target)) void go(target); };
  const ownSource = source => source === win || [...doc.querySelectorAll('iframe')].some(frame => frame.contentWindow === source);
  win.addEventListener('message', event => {
    if (event.data?.channel !== '5e-app-switch') return;
    const trusted = event.origin === win.location.origin || (win.location.protocol === 'file:' && ownSource(event.source));
    if (!trusted) return;
    void go(event.data.app);
  });
  // 로고에 마우스를 올리면 프로그램 목록(11-04) · 단축키 ⌥⌘1~3(윈도우 Ctrl+Alt+1~3)
  { const brand = doc.querySelector('.app-shell-header .app-brand'); attachAppMenu(brand, 'image', { guide: brand?.getAttribute('href') || '' }); }
  // 11-17 B3: Lite에서 ⌥⌘2·⌥⌘3은 조용히 끝나던 것 — 다른 막힌 길처럼 「정식판에서 됩니다」 안내(view-mode.js requirePro), Pro로 바꾸면 이어서 간다.
  const LITE_WHAT = { exam: '5E_exam 문항 만들기', hwp: '한글 시험지(5E_hwp)' };
  doc.addEventListener('keydown', event => { const target = appSwitchKey(event); if (!target) return; event.preventDefault();
    if (target !== 'image' && doc.documentElement.dataset.mode === 'lite') {
      if (event.repeat) return;
      void Promise.resolve(win.fiveERequirePro?.(LITE_WHAT[target]) ?? false).then(ok => { if (ok && doc.documentElement.dataset.mode !== 'lite') void go(target); });
      return;
    }
    void go(target); });
}
