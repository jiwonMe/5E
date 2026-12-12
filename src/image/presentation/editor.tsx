import { PanelHeading, Rails } from './panels'
import { LiteTitle } from './lite'
import { ImageHeader } from './header'
import { ToolPanel } from './tools'
import { PageBar } from './pages'
import { useScene } from './scene'
function DrawingSurface() {
  const surface = useScene()
  return (
    <div className="canvas-wrap">
      <div className="ruler-container" id="ruler-container">
        <div className="ruler-corner" />
        <canvas id="ruler-h" className="ruler ruler-h" />
        <canvas id="ruler-v" className="ruler ruler-v" />
        <svg
          id="canvas"
          tabIndex={0}
          aria-label="편집 캔버스"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid meet"
          ref={surface}
        >
          <g id="scene" />
        </svg>
      </div>
    </div>
  )
}

function WorkflowBar() {
  return (
    <div className="canvas-bottom-bar">
      <div className="image-workflow-hub" role="group" aria-label="이미지 작업">
        <button
          className="object-search-trigger"
          type="button"
          id="object-window-open"
          title="오브젝트 — 도구 · 그림 · 내 오브젝트"
          aria-label="오브젝트"
          aria-haspopup="dialog"
          aria-expanded="false"
        >
          <svg
            className="search-trigger-ico ds-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="8.5" cy="9" r="4.5" />
            <path d="M14 4.5 19.5 14h-11z" />
            <rect x="11" y="13" width="8.5" height="7" rx="1" />
          </svg>
          <span className="search-trigger-label">오브젝트</span>
        </button>
        <button
          className="object-search-trigger"
          type="button"
          id="exam-library-open"
          title="라이브러리"
          aria-label="라이브러리"
        >
          <svg
            className="search-trigger-ico ds-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 20h16" />
            <rect x="5" y="5" width="3.2" height="15" rx=".6" />
            <rect x="9.6" y="7.5" width="3.2" height="12.5" rx=".6" />
            <path d="m14.6 8.6 3-.8 3 11.4-3 .8z" />
          </svg>
          <span className="search-trigger-label">라이브러리</span>
        </button>
        <button
          id="graph-tool-open"
          className="object-search-trigger"
          type="button"
          title="AI 그래프 — 사진에서 복원 (대화로 만들기·직접은 AI 창 위 줄에서)"
          aria-label="AI 그래프"
        >
          <svg
            className="search-trigger-ico ds-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3.5 4v16h16" />
            <path d="M6 16c2.3-6.2 4.5-8 6.4-5.3s3.1 .9 4.4-3.2" />
            <path d="M19.5 2.5v4M17.5 4.5h4" />
          </svg>
          <span className="search-trigger-label">AI 그래프</span>
        </button>
        <button
          className="object-search-trigger image-workflow-ai"
          type="button"
          id="ai-image-install-open"
          title="AI 이미지"
          aria-label="AI 이미지"
        >
          <svg
            className="search-trigger-ico ds-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3.5" y="6.5" width="13" height="13" rx="1.5" />
            <path d="m4.5 17.5 3.5-3.5 3 3 1.5-1.5 3 3" />
            <path d="M18.5 2.5c.3 2 1 2.7 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.3 2.7-1 3-3z" />
          </svg>
          <span className="search-trigger-label">AI 이미지</span>
        </button>
        <button
          id="exam-pool-open"
          type="button"
          className="object-search-trigger"
          disabled
          title="5E_exam · 준비 중"
        >
          5E_ExamPool
        </button>
      </div>
    </div>
  )
}

function CanvasPanel() {
  return (
    <main className="panel panel-center">
      <DrawingSurface />
      <PageBar />
      <WorkflowBar />
    </main>
  )
}

function InspectorPanel() {
  return (
    <aside className="panel panel-right" id="panel-right">
      <LiteTitle />
      <PanelHeading side="right" />
      <div id="inspector-resize" />
      <div id="inspector" />
    </aside>
  )
}

export function ImageEditor() {
  return (
    <>
      <ImageHeader />
      <ToolPanel />
      <CanvasPanel />
      <InspectorPanel />
      <div className="drawer-backdrop" id="drawer-backdrop" hidden />
      <Rails />
    </>
  )
}
