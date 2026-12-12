import { LiteHelp, LiteSlots } from './lite'
import { useEditor, useImageValue } from './session'
import { useCanvasLock, useZoom, useFullscreen } from './view'
const retainFocus = (event: React.MouseEvent) => event.preventDefault()
function HistoryButtons() {
  const ports = useEditor()
  const canUndo = useImageValue((s) => s.undoStack.length > 0, false)
  const canRedo = useImageValue((s) => s.redoStack.length > 0, false)
  return (
    <>
      <button
        id="undo-btn"
        className="topbar-btn icon-btn"
        type="button"
        title="실행 취소 (Ctrl+Z)"
        aria-label="실행 취소"
        disabled={!canUndo}
        onMouseDown={retainFocus}
        onClick={ports?.undo}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
      </button>
      <button
        id="redo-btn"
        className="topbar-btn icon-btn"
        type="button"
        title="다시 실행 (Ctrl+Shift+Z)"
        aria-label="다시 실행"
        disabled={!canRedo}
        onMouseDown={retainFocus}
        onClick={ports?.redo}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
        </svg>
      </button>
    </>
  )
}

function CanvasLock() {
  const { control, label, mode, open, toggle, apply, x, y } = useCanvasLock()
  return (
    <div className="canvas-lock-control" ref={control}>
      <button
        id="center-view-btn"
        type="button"
        aria-pressed={mode !== 'free'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="canvas-lock-menu"
        aria-label={label}
        data-mode={mode}
        title={label}
        className={mode === 'free' ? undefined : 'is-active'}
        onClick={toggle}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="5" />
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
        </svg>
      </button>
      <div id="canvas-lock-menu" className="canvas-lock-menu" role="menu" hidden={!open}>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={mode === 'free'}
          data-canvas-lock-mode="free"
          onClick={() => apply('free')}
        >
          <strong>자유 이동</strong>
          <span>캔버스를 자유롭게 이동합니다.</span>
        </button>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={mode === 'current'}
          data-canvas-lock-mode="current"
          onClick={() => apply('current')}
        >
          <strong>현재 위치 고정</strong>
          <span>지금 보이는 위치를 그대로 고정합니다.</span>
        </button>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={mode === 'coordinate'}
          data-canvas-lock-mode="coordinate"
          onClick={() => apply('coordinate')}
        >
          <strong>기준 좌표 고정</strong>
          <span>지정 좌표를 화면 중심에 고정합니다.</span>
        </button>
        <div className="canvas-lock-coordinates">
          <label>
            {'X '}
            <input id="canvas-lock-x" type="number" step="1" ref={x} defaultValue="0" />
          </label>
          <label>
            {'Y '}
            <input id="canvas-lock-y" type="number" step="1" ref={y} defaultValue="0" />
          </label>
        </div>
      </div>
    </div>
  )
}

function CanvasView() {
  const ports = useEditor()
  const snap = useImageValue((s) => s.autoSnap !== false, false)
  const visible = useImageValue((s) => s.grid.visible, false)
  return (
    <div className="canvas-view-controls" role="group" aria-label="격자와 화면 기준">
      <button
        id="auto-snap-btn"
        className="auto-snap-btn"
        type="button"
        aria-label={'자동 스냅 · ' + (snap ? '켜짐' : '꺼짐')}
        aria-pressed={snap}
        title={
          ports
            ? '자동 정렬 ' + (snap ? '켜짐' : '꺼짐') + ' · 클릭하여 전환 · Shift를 누르면 수동 스냅'
            : '자동 정렬 켜기/끄기'
        }
        onClick={ports?.toggleSnap}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 3.5h4.5V12a2.5 2.5 0 0 0 5 0V3.5H19V12a7 7 0 0 1-14 0z" />
          <path d="M5 8h4.5M14.5 8H19" />
        </svg>
      </button>
      <button
        id="grid-btn"
        className={visible ? 'grid-toggle-btn is-active' : 'grid-toggle-btn'}
        type="button"
        aria-pressed={visible}
        title="격자 켜기/끄기"
        aria-label="격자 켜기/끄기"
        onClick={ports?.toggleGrid}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4.5" y="4.5" width="15" height="15" rx="1.5" />
          <path d="M4.5 9.5h15M4.5 14.5h15M9.5 4.5v15M14.5 4.5v15" />
        </svg>
      </button>
      <span id="grid-detail" className="grid-detail" hidden={!visible}>
        <label>
          진하기
          <input
            type="range"
            id="grid-opacity"
            min="1"
            max="10"
            data-range-readout="fraction"
            onInput={(event) => ports?.setGrid('opacity', Number(event.currentTarget.value))}
            defaultValue="3"
          />
          <output className="grid-opacity-value" htmlFor="grid-opacity" aria-hidden="true">
            3/10
          </output>
        </label>
        <label>
          간격
          <span className="gm-step">
            <input
              type="number"
              id="grid-interval"
              min="5"
              max="50"
              step="5"
              onInput={(event) => ports?.setGrid('interval', Number(event.currentTarget.value))}
              defaultValue="10"
            />
            <span className="gm-step-btns">
              <button type="button" data-step="1" tabIndex={-1} aria-label="격자 간격 늘리기">
                ▲
              </button>
              <button type="button" data-step="-1" tabIndex={-1} aria-label="격자 간격 줄이기">
                ▼
              </button>
            </span>
          </span>
          <span className="grid-unit">mm</span>
        </label>
      </span>
      <CanvasLock />
    </div>
  )
}

function ZoomMenu() {
  const { box, open, choose, shortcut, percent } = useZoom()
  return (
    <div className="canvas-zoom" role="group" aria-label="화면 배율" data-shortcut-label-fixed="" ref={box}>
      <button
        type="button"
        data-canvas-zoom="out"
        title="축소"
        aria-label="축소"
        hidden
        onClick={() => choose('out')}
      >
        −
      </button>
      <button
        type="button"
        id="zoom-readout"
        className="zoom-readout"
        data-canvas-zoom="menu"
        title="배율 고르기"
        aria-label="현재 화면 배율 · 누르면 배율 목록"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => choose('menu')}
      >
        {percent}%
      </button>
      <button
        type="button"
        data-canvas-zoom="in"
        title="확대"
        aria-label="확대"
        hidden
        onClick={() => choose('in')}
      >
        +
      </button>
      <button
        type="button"
        data-canvas-zoom="default"
        title="기본 크기(82%)로"
        aria-label="기본 크기로"
        hidden
        onClick={() => choose('default')}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 12a8 8 0 1 0 2.4-5.7" />
          <path d="M4 4v4h4" />
        </svg>
      </button>
      <button
        type="button"
        data-canvas-zoom="fit"
        title="도화지 맞춤"
        aria-label="도화지 맞춤"
        hidden
        onClick={() => choose('fit')}
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          <rect x="8" y="8" width="8" height="8" rx="1" />
        </svg>
      </button>
      <div className="canvas-zoom-menu" role="menu" hidden={!open}>
        <button type="button" role="menuitem" data-zoom-set="in" onClick={() => choose('in')}>
          <span>확대</span>
          <kbd data-sc="Mod+=">{shortcut('Mod+=')}</kbd>
        </button>
        <button type="button" role="menuitem" data-zoom-set="out" onClick={() => choose('out')}>
          <span>축소</span>
          <kbd data-sc="Mod+-">{shortcut('Mod+-')}</kbd>
        </button>
        <span className="canvas-zoom-menu-sep" aria-hidden="true" />
        <button type="button" role="menuitem" data-zoom-set="fit" onClick={() => choose('fit')}>
          <span>도화지 맞춤</span>
          <kbd data-sc="Shift+1">{shortcut('Shift+1')}</kbd>
        </button>
        <button type="button" role="menuitem" data-zoom-set="sel" onClick={() => choose('sel')}>
          <span>고른 것에 맞춤</span>
          <kbd data-sc="Shift+2">{shortcut('Shift+2')}</kbd>
        </button>
        <span className="canvas-zoom-menu-sep" aria-hidden="true" />
        <button type="button" role="menuitem" data-zoom-set="82" onClick={() => choose('82')}>
          <span>82% · 기본</span>
          <kbd data-sc="Mod+0">{shortcut('Mod+0')}</kbd>
        </button>
        <button type="button" role="menuitem" data-zoom-set="50" onClick={() => choose('50')}>
          <span>50%</span>
        </button>
        <button type="button" role="menuitem" data-zoom-set="100" onClick={() => choose('100')}>
          <span>100%</span>
        </button>
        <button type="button" role="menuitem" data-zoom-set="150" onClick={() => choose('150')}>
          <span>150%</span>
        </button>
        <button type="button" role="menuitem" data-zoom-set="200" onClick={() => choose('200')}>
          <span>200%</span>
        </button>
      </div>
    </div>
  )
}

function FullScreen() {
  const { active, label, title, toggle } = useFullscreen()
  return (
    <button
      id="fullscreen-toggle"
      className="topbar-btn fullscreen-toggle"
      type="button"
      title={title}
      aria-label={label}
      aria-pressed={active}
      onClick={toggle}
    >
      <svg
        className="ds-ico"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
      </svg>
    </button>
  )
}

function FileMenu() {
  return (
    <div className="file-menu">
      <button
        id="file-menu-btn"
        className="topbar-btn shell-icon-button"
        type="button"
        aria-haspopup="true"
        aria-expanded="false"
        aria-label="파일"
        data-shell-tip="파일"
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      </button>
      <div id="file-menu-list" className="file-menu-list" role="menu" hidden>
        <button
          id="project-save"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="현재 작업을 나중에 다시 편집할 수 있는 프로젝트 파일로 저장합니다."
        >
          {'프로젝트 저장 '}
          <span className="menu-kbd">Ctrl+S</span>
        </button>
        <button
          id="project-open"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="저장해 둔 프로젝트 파일을 열어 이어서 편집합니다."
        >
          프로젝트 불러오기
        </button>
        <button
          id="image-import"
          className="file-menu-item file-menu-parent"
          type="button"
          role="menuitem"
          aria-haspopup="true"
          aria-expanded="false"
          data-desc="여러 이미지를 한 페이지에 모아 넣거나, 페이지별로 하나씩 나눠 불러옵니다."
        >
          {'이미지 불러오기 '}
          <span className="menu-caret" aria-hidden="true">
            ▸
          </span>
        </button>
        <button
          id="image-export"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="현재 그림을 PNG 또는 JPG 이미지 파일로 저장합니다."
        >
          {'이미지로 내보내기 '}
          <span className="menu-kbd">Alt+P</span>
        </button>
        <div id="file-menu-desc" className="file-menu-desc">
          파일 작업을 선택하세요.
        </div>
      </div>
    </div>
  )
}

function SettingsMenu() {
  return (
    <div className="file-menu">
      <button
        id="settings-menu-btn"
        className="topbar-btn shell-icon-button"
        type="button"
        aria-haspopup="true"
        aria-expanded="false"
        aria-label="설정"
        data-shell-tip="설정"
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
          <circle cx="9" cy="7" r="2" fill="var(--ds-bar)" />
          <circle cx="15" cy="12" r="2" fill="var(--ds-bar)" />
          <circle cx="10" cy="17" r="2" fill="var(--ds-bar)" />
        </svg>
      </button>
      <div id="settings-menu-list" className="file-menu-list" role="menu" hidden>
        <button
          id="open-defaults"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="새 도형과 글자의 선·채우기·글꼴 기본값을 정합니다."
        >
          도구 기본값…
        </button>
        <button
          id="open-screen"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="화면 크기와 편집 환경을 설정합니다."
        >
          환경 설정…
        </button>
        <button
          id="settings-export"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="개인 설정·라이브러리·현재 프로젝트를 백업 파일로 저장합니다."
        >
          백업 파일 만들기…
        </button>
        <button
          id="settings-import"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="저장해 둔 백업 파일에서 작업 환경을 복원합니다."
        >
          백업에서 복원…
        </button>
        <button
          id="open-shortcuts"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="현재 키보드 단축키를 기능별로 확인합니다."
        >
          키보드 단축키…
        </button>
        <button
          id="open-font-defaults"
          className="file-menu-item"
          type="button"
          role="menuitem"
          data-desc="라벨·수식·그래프·시험지에 처음 쓸 글꼴을 정합니다(이 컴퓨터에 저장)."
        >
          기본 글꼴…
        </button>
        <button
          id="toggle-shortcut-hints"
          className="file-menu-item"
          type="button"
          role="menuitemcheckbox"
          aria-checked="false"
          data-desc="단추 옆 단축키를 늘 보입니다. 끄면 ⌘(Ctrl)을 누르고 있는 동안만 보입니다."
        >
          단축키 늘 보이기
        </button>
        <div id="settings-menu-desc" className="file-menu-desc">
          설정 작업을 선택하세요.
        </div>
      </div>
    </div>
  )
}

function Brand() {
  return (
    <div
      className="toolbar-history"
      role="group"
      aria-label="2026-12-07 10:37 KST 반영(claude/release-1-7-3-usability-940e0b, d3d38a7de8409154d6fad45757e4ded314e1ae80): AI 작업대 머리줄 정리 — 웹 프로젝트 열기 뺌, 준비됨·변환 중 글 숨김, 문제 신고는 닫기 왼쪽, 클립보드 숫자 9+ / 출처 단추를 원본 칸 머리로(기출·교과서·사진·실사 그대로 1.7.4, 자동 표시, 애매하면 기출) / 라벨을 그림 밖으로 끌면 화면이 따라 줄어들고 판은 그림 폭·높이의 절반까지 / 연결 폴더 PDF 쪽 그리기를 PDFium으로(교과서 쪽 1~2초 → 0.1~0.4초, 글자·자동 상자는 pdf.js 그대로) / 「로컬 폴더」 → 「내 자료」 ·: 작업 기록"
    >
      <a
        className="app-brand"
        href="https://seungyeon980808-pixel.github.io/personal_site/projects/physics-draw.html"
        target="_blank"
        rel="noopener"
        title="2026-12-07 10:37 KST 반영(claude/release-1-7-3-usability-940e0b, d3d38a7de8409154d6fad45757e4ded314e1ae80): AI 작업대 머리줄 정리 — 웹 프로젝트 열기 뺌, 준비됨·변환 중 글 숨김, 문제 신고는 닫기 왼쪽, 클립보드 숫자 9+ / 출처 단추를 원본 칸 머리로(기출·교과서·사진·실사 그대로 1.7.4, 자동 표시, 애매하면 기출) / 라벨을 그림 밖으로 끌면 화면이 따라 줄어들고 판은 그림 폭·높이의 절반까지 / 연결 폴더 PDF 쪽 그리기를 PDFium으로(교과서 쪽 1~2초 → 0.1~0.4초, 글자·자동 상자는 pdf.js 그대로) / 「로컬 폴더」 → 「내 자료」 ·: 5E · sciEnce Educational Evaluation Exam Editor · 과학 평가문항 제작 플랫폼"
      >
        <b className="app-brand-mark">
          <svg
            className="logo5e"
            viewBox="11.8 20.9 163.2 104.7"
            style={{
              display: 'inline-block',
              width: '1.36em',
              height: '.8725em',
              verticalAlign: '-.18em',
              fill: 'currentColor',
              overflow: 'visible',
            }}
            aria-hidden="true"
          >
            <path d="M39.3 125.6Q27.7 125.6 19.7 120.5Q11.8 115.4 11.8 108.4Q11.8 104.2 14.4 101.4Q17.1 98.5 21.6 98.5Q26.2 98.5 29 101.1Q31.9 103.7 31.9 107.9Q31.9 110.8 30.9 114.1Q29.9 117.4 29.2 119.2Q30.2 119.5 32.6 119.8Q34.9 120.2 37.2 120.2Q40.2 120.2 43.7 118.3Q47.2 116.4 50.1 112.8Q53.2 109 55.1 104.2Q56.9 99.4 56.9 92.3Q56.9 85.7 53.6 81.8Q50.3 77.9 44.2 77.9Q41.2 77.9 38.9 78.6Q36.6 79.4 34.4 80.6Q32.2 81.9 30.6 83.1Q29 84.4 27.2 86.2L22.9 84.6L37.9 40.9H87.4L83.7 57H39L32.6 76.8Q38 73.5 42.5 72.2Q47 70.8 52.4 70.8Q57.1 70.8 61.5 71.7Q65.9 72.7 70 75.4Q74 78 76.4 82.1Q78.8 86.2 78.8 92Q78.8 106.2 67.2 115.9Q55.5 125.6 39.3 125.6Z M175 20.9 170.1 42.1H165.6Q164.8 36.5 161.7 31.8Q158.6 27.2 155.1 26.4Q153.5 26 150.3 25.9Q147.2 25.8 145.2 25.8H133.7L126.2 58.4H134.2Q138.6 58.4 141.1 57.4Q143.6 56.4 145.7 54.7Q147.4 53.3 149.6 49.8Q151.8 46.3 152.7 43.9H157.1L149.1 78.6H144.7V76.4Q144.7 73.8 144.1 71Q143.6 68.2 142.8 67.1Q141.3 64.9 138.7 64.1Q136.2 63.4 133 63.4H125L119.7 86.5Q119.3 88.3 118.9 90.3Q118.6 92.4 118.6 93.3Q118.6 97 121.1 98Q123.5 99 130.1 99Q138.6 99 142.4 98.2Q146.3 97.5 148.2 96Q151.8 93 156.7 87Q161.6 81 163.4 78.1H167.6L160.1 104H82.7L83.7 99.7Q85.1 99.7 88 99.3Q90.9 99 92.3 98.6Q94.6 97.8 95.8 96.2Q97 94.6 97.5 92.6L110.9 34.4Q111.2 33.2 111.3 32.4Q111.4 31.6 111.4 31.2Q111.4 28.7 109 27.3Q106.5 26 100.8 25.1L101.8 20.9Z" />
          </svg>
        </b>
        <span className="app-brand-name">_image</span>
      </a>
      <LiteHelp />
    </div>
  )
}

function DocumentToolbar() {
  return (
    <div className="toolbar-document">
      <nav className="app-switch app-switch-image" aria-label="5E 프로그램">
        <button type="button" className="app-switch-btn" data-app-switch="exam" title="출제 — 문항 만들기">
          exam
        </button>
        <button
          type="button"
          className="app-switch-btn"
          data-app-switch="hwp"
          title="조판 — 시험지 인쇄 전 마무리"
        >
          hwp
        </button>
      </nav>
      <HistoryButtons />
      <span className="tb-sep" aria-hidden="true" />
      <SettingsMenu />
      <FileMenu />
      <button
        id="sharing-btn"
        className="topbar-btn shell-icon-button"
        type="button"
        aria-label="AI 작업 링크 공유"
        data-shell-tip="AI 작업 링크 공유"
        aria-haspopup="dialog"
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="17" cy="6" r="2.5" />
          <circle cx="7" cy="12" r="2.5" />
          <circle cx="17" cy="18" r="2.5" />
          <path d="m9.2 10.8 5.6-3.6M9.2 13.2l5.6 3.6" />
        </svg>
      </button>
      <span className="tb-sep" aria-hidden="true" />
      <CanvasView />
      <button
        id="quick-capture-btn"
        className="topbar-btn shell-icon-button"
        type="button"
        aria-label="빠른 캡처"
        aria-pressed="false"
        aria-keyshortcuts="Alt+C"
        data-shell-tip="빠른 캡처 · Alt+C"
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
          <path d="m10.5 10.5 7 2.5-3 1.2-1.2 3z" />
        </svg>
      </button>
      <button
        id="function-search-btn"
        className="topbar-btn shell-icon-button"
        type="button"
        aria-label="기능 검색"
        aria-keyshortcuts="Meta+K Control+K"
        data-shell-tip="기능 검색 · ⌘K"
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 5 5" />
        </svg>
      </button>
      <button
        id="shortcut-hints-btn"
        className="topbar-btn shell-icon-button"
        type="button"
        aria-label="단축키 늘 보이기"
        aria-pressed="false"
        data-shell-tip="단축키 늘 보이기 · 켜면 키가 늘 보입니다(끄면 ⌘를 누를 때만)"
      >
        <svg
          className="ds-ico"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2.5" y="6" width="19" height="12" rx="2" />
          <path d="M6 9.5h.01M9.5 9.5h.01M13 9.5h.01M16.5 9.5h.01M6 12.5h.01M18 12.5h.01M9 12.5h6M8 15.5h8" />
        </svg>
      </button>
    </div>
  )
}

export function ImageHeader() {
  return (
    <header className="app-shell-header">
      <div className="canvas-toolbar">
        <Brand />
        <div className="toolbar-canvas">
          <DocumentToolbar />
          <ZoomMenu />
        </div>
        <div className="toolbar-inspector-controls" role="group" aria-label="계정 및 화면 조작">
          <div className="canvas-global-controls" role="group" aria-label="계정 및 화면 조작">
            <button
              id="theme-toggle"
              className="topbar-btn icon-btn theme-toggle"
              type="button"
              title="라이트 모드 켜기"
              aria-label="라이트 모드 켜기"
              aria-pressed="false"
            >
              <svg
                className="ds-ico"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="8" />
                <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
              </svg>
            </button>
            <FullScreen />
          </div>
        </div>
        <div className="panel-shell-toggles" role="group" aria-label="편집기 패널">
          <button
            id="drawer-left-toggle"
            className="panel-visibility-toggle"
            data-panel-toggle="left"
            type="button"
            aria-controls="panel-left"
            aria-expanded="true"
            title="도구 패널 접기"
          >
            <svg
              className="ds-ico"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path className="ds-fillcol" d="M3.8 4.8h5.2v14.4H3.8z" />
              <path d="M9 4v16" />
            </svg>
            <span className="panel-toggle-label">도구</span>
          </button>
          <button
            id="drawer-right-toggle"
            className="panel-visibility-toggle"
            data-panel-toggle="right"
            type="button"
            aria-controls="panel-right"
            aria-expanded="true"
            title="속성 패널 접기"
          >
            <svg
              className="ds-ico"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path className="ds-fillcol" d="M15 4.8h5.2v14.4H15z" />
              <path d="M15 4v16" />
            </svg>
            <span className="panel-toggle-label">속성</span>
          </button>
        </div>
        <LiteSlots />
      </div>
    </header>
  )
}
