import { useContext, useLayoutEffect, useState } from 'react'
import { useEditor, Ready } from './session'

export function LiteSlots() {
  const ready = useContext(Ready)
  if (!ready) return null
  return (
    <>
      <div className="lite-brand-slot" />
      <div className="lite-save-slot">
        <button id="lite-save" type="button" onClick={() => document.getElementById('image-export')?.click()}>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 3.5h10.5l1.5 1.6v11.4H4zM7 3.5v4h6v-4M7 13h6" />
          </svg>
          <span>이미지로 저장</span>
        </button>
      </div>
    </>
  )
}

export function LiteActions() {
  const editor = useEditor()
  const ready = useContext(Ready)
  if (!ready || !editor) return null
  const key = editor.clipboardKey() ?? (editor.isMac ? '⌥V' : 'Alt+V')
  return (
    <div className="lite-quick-actions lite-main-only" role="group" aria-label="추가 기능">
      <button
        type="button"
        id="lite-graph-open"
        className="lite-quick-action"
        aria-label="좌표·함수"
        onClick={() => document.getElementById('graph-tool-open')?.click()}
      >
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 16V4M4 16h12M6 14c2-5 5-7 10-9" />
        </svg>
        <span>좌표·함수</span>
      </button>
      <button
        type="button"
        id="lite-clip-open"
        className="lite-quick-action"
        aria-label="클립보드"
        title={'클립보드 — 넣어 둔 그림을 꺼내 쓰기' + (key ? ' (' + key + ')' : '')}
        onClick={editor.toggleClipboard}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M8.6 4.6H6.6a2.1 2.1 0 0 0-2.1 2.1v12.2a2.1 2.1 0 0 0 2.1 2.1h10.8a2.1 2.1 0 0 0 2.1-2.1V6.7a2.1 2.1 0 0 0-2.1-2.1h-2" />
          <rect x="8.6" y="2.8" width="6.8" height="3.6" rx="1.2" />
          <path d="M10.4 10.4v-.3c0-.5.4-.9.9-.9h4.4c.5 0 .9.4.9.9v3.6c0 .5-.4.9-.9.9h-.4" />
          <rect x="7.8" y="11.4" width="6.8" height="5.6" rx=".9" />
        </svg>
        <span>클립보드</span>
      </button>
    </div>
  )
}

export function LiteHelp() {
  const ready = useContext(Ready)
  const editor = useEditor()
  const [visible, setVisible] = useState(true)
  useLayoutEffect(() => {
    if (ready && editor) setVisible(editor.helpVisible())
  }, [ready, editor])
  if (!ready || !editor) return null
  return (
    <div className={'lite-hint-shell lite-main-only' + (visible ? '' : ' is-hidden')}>
      <span className="lite-hint-icon" aria-hidden="true">
        ⓘ
      </span>
      <div className="lite-hint-content" />
      <button
        type="button"
        className="lite-hint-toggle"
        aria-pressed={visible}
        aria-label={visible ? '기능 안내 숨기기' : '기능 안내 보기'}
        onClick={() => {
          setVisible(!visible)
          editor.saveHelp(!visible)
        }}
      >
        {visible ? '안내 숨기기' : 'ⓘ 안내 보기'}
      </button>
    </div>
  )
}

export function LiteTitle() {
  return useContext(Ready) ? <div className="lite-inspector-title lite-main-only">속성</div> : null
}
