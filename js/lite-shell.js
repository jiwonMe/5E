import { initLiteAiControls } from './lite-ai-controls.js?v=1.7.0-four-session-integration';
// Lite shares the real editor with Pro; AI remains a separate workbench.
export function initLiteShell(state) {
  const root = document.documentElement;
  const header = document.querySelector('.app-shell-header .canvas-toolbar');
  const toolGrid = document.querySelector('#tool-list .tool-section-body');
  const brandSlot = header?.querySelector('.lite-brand-slot');
  const quickActions = document.querySelector('.lite-quick-actions');
  const hintContent = header?.querySelector('.lite-hint-content');
  if (!header || !toolGrid || !brandSlot || !quickActions || !hintContent) return;

  // 모드를 바꿔도 이미 연결된 문서 명령과 키보드 초점은 그대로 보존한다.
  const origins = [];
  const historyButtons = [
    { element: document.getElementById('undo-btn'), label: '실행 취소' },
    { element: document.getElementById('redo-btn'), label: '다시 실행' },
  ];
  const move = (element, target) => {
    if (!element) return;
    const marker = document.createComment('lite-header-origin');
    element.before(marker);
    origins.push({ element, marker });
    target.append(element);
  };
  let saved = null;
  function syncMode() {
    const lite = root.dataset.mode === 'lite';
    if (lite && !saved) {
      saved = { theme: root.getAttribute('data-theme'), grid: { ...state.get().grid } };
      move(header.querySelector('.app-brand'), brandSlot);
      move(document.getElementById('mode-toggle-btn'), brandSlot);
      for (const { element, label } of historyButtons) {
        if (!element) continue;
        element.classList.add('tool-btn', 'lite-history-tool');
        element.dataset.liteLabel = label;
        move(element, toolGrid);
      }
      move(document.getElementById('exam-library-open'), quickActions);
      move(document.getElementById('ai-image-install-open'), quickActions);
      move(document.getElementById('tool-hint'), hintContent);
      root.setAttribute('data-theme', 'light');
      state.update(s => { s.grid.visible = false; });
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        void exit?.call(document);
      }
    } else if (!lite && saved) {
      const previous = saved;
      saved = null;
      origins.splice(0).reverse().forEach(({ element, marker }) => marker.replaceWith(element));
      for (const { element } of historyButtons) {
        if (!element) continue;
        element.classList.remove('tool-btn', 'lite-history-tool');
        delete element.dataset.liteLabel;
      }
      if (previous.theme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previous.theme);
      state.update(s => { s.grid = previous.grid; });
    }
    window.dispatchEvent(new Event('resize'));
  }
  state.subscribe(s => {
    if (saved && root.dataset.mode === 'lite' && s.grid.visible) state.update(next => { next.grid.visible = false; });
  });
  window.addEventListener('5e:view-mode-change', syncMode);
  syncMode();
  initLiteAiControls();
}
