import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

type Font = { label: string; css: string }
type InlineOptions = {
  fonts: readonly Font[]
  applyTitle: string
  onAction: (name: string) => void
}
type InPlace = { x: number; y: number; size: number; finish: (value: string) => void }
type LabelFields = { text: string; font: string; size: number; stroke: number; routed: boolean }
type InlineState = {
  graph?: boolean
  restored?: boolean
  recovery?: boolean
  busy?: boolean
  canUndo?: boolean
  canRedo?: boolean
  mode?: 'label' | 'leader'
  points?: number
  label?: LabelFields
  inPlace?: InPlace
}

function Icon({ children }: { children: ReactNode }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true">{children}</svg>
}

function guidance({ mode, points, label }: InlineState) {
  if (mode === 'label') return '그림에서 글자를 놓을 자리를 누르세요 · Esc 그만두기'
  if (mode === 'leader') {
    if (!points) return '지시선이 가리킬 곳을 누르세요 · Esc 그만두기'
    return points >= 2 ? '글자 자리를 누르거나 Enter로 끝내세요 · Esc 그만두기' : '꺾일 곳이나 글자 자리를 누르세요 · Esc 그만두기'
  }
  return label ? '글자는 아래 칸에서 고치고, 라벨·지시선의 점은 끌어 옮깁니다' : '도구를 고르세요 · 글자를 두 번 누르면 바로 고칩니다'
}

type EditorProps = { state: InlineState; options: InlineOptions }

function Tools({ state, options }: EditorProps) {
  const { graph, mode, busy, label } = state
  function action(name: string, disabled = false) {
    return { 'data-inline-action': name, disabled: !!busy || disabled, onClick: () => options.onAction(name) }
  }
  return <>
    <p className="exam-inline-recovery" hidden={!state.recovery}>
      보관한 초안을 표시합니다. 적용하면 원본의 현재 라벨을 이 내용으로 바꿉니다.
    </p>
    <div className="exam-inline-tools exam-inline-five">
      <button type="button" className="exam-inline-tool" {...action('ai')}
        title="AI로 이 그림을 다시 그립니다 — 5E_image AI 작업대(이미지 변환)가 이 그림을 참고 그림으로 열립니다">
        <Icon><path d="M12 3l1.6 4.6L18 9l-4.4 1.4L12 15l-1.6-4.6L6 9l4.4-1.4zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/></Icon><span>AI 변환</span>
      </button>
      <button type="button" className={'exam-inline-tool' + (graph ? ' is-suggested' : '')} {...action('restore')}
        title={graph ? '그래프 창에서 이 그래프 객체를 고칩니다' : '그림 속 그래프를 고칠 수 있는 그래프 객체로 되살립니다 — 그래프 창에서 원본을 깔고 맞춥니다'}>
        <Icon><path d="M4 4v16h16M7 15c3-1 4-8 6-8s3 5 7 5"/></Icon>
        <span data-inline-restore-label="">{graph ? '그래프 편집' : '복원'}</span>
      </button>
      <button type="button" className="exam-inline-tool" {...action('add-label')} aria-pressed={mode === 'label'}
        title="글자 라벨 넣기 (T) — 그림을 눌러 자리를 고릅니다">
        <Icon><path d="M5 6h14M12 6v13M9 19h6"/></Icon><span>텍스트</span>
      </button>
      <button type="button" className="exam-inline-tool" {...action('add-leader')} aria-pressed={mode === 'leader'}
        title="지시선 라벨 넣기 (⇧T) — 가리킬 곳과 글자 자리를 차례로 누릅니다">
        <Icon><circle cx="7" cy="17" r="2"/><path d="M8.5 15.5 15 9h5"/></Icon><span>라벨러</span>
      </button>
      <button type="button" className="exam-inline-tool" {...action('crop')} title="자르기 (C) — 보이는 영역 다시 고르기">
        <Icon><path d="M6 3v13a2 2 0 0 0 2 2h13M3 6h13a2 2 0 0 1 2 2v13"/></Icon><span>자르기</span>
      </button>
    </div>
    <div className="exam-inline-sub">
      <span className="exam-inline-hint" data-inline-hint="">{guidance(state)}</span>
      <button type="button" {...action('revert')} hidden={!state.restored} title="복원 전의 그림으로 되돌립니다">그림으로 되돌리기</button>
      <button type="button" className="exam-inline-icon" {...action('elbow', !label || label.routed)} aria-label="꺾임점"
        title={label?.routed ? '경로의 제어점을 직접 드래그하세요.' : '꺾임점 추가 또는 제거'}>
        <Icon><path d="M5 19V9h10V5"/></Icon>
      </button>
      <button type="button" className="exam-inline-icon" {...action('delete', !label)} title="고른 라벨 지우기 (Delete)" aria-label="삭제">
        <Icon><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></Icon>
      </button>
      <button type="button" className="exam-inline-icon" {...action('undo', !state.canUndo)}
        title="실행 취소 (⌘Z)" aria-label="라벨 편집 실행 취소">
        <Icon><path d="M9 7 5 11l4 4M5 11h9a5 5 0 0 1 0 10h-2"/></Icon>
      </button>
      <button type="button" className="exam-inline-icon" {...action('redo', !state.canRedo)}
        title="다시 실행 (⇧⌘Z)" aria-label="다시 실행">
        <Icon><path d="m15 7 4 4-4 4M19 11h-9a5 5 0 0 0 0 10h2"/></Icon>
      </button>
      <button type="button" className="exam-inline-more" {...action('original')}
        title="손이 많이 가는 정밀 작업은 5E_image에서 — 고친 뒤 「시험지에 반영」하면 이 자리로 돌아옵니다">5E_image에서 자세히 ↗</button>
    </div>
  </>
}

function Properties({ state: { label, busy }, options: { fonts } }: EditorProps) {
  const text = useRef<HTMLTextAreaElement>(null)
  const font = useRef<HTMLSelectElement>(null)
  const size = useRef<HTMLInputElement>(null)
  const stroke = useRef<HTMLInputElement>(null)
  const disabled = busy || !label
  // 수식 입력기와 한글 조합이 직접 편집하는 값이다. 기존 change 시점에만 실행 취소 기록을 남긴다.
  useLayoutEffect(() => {
    text.current!.value = label?.text ?? ''
    if (!label) return
    font.current!.value = label.font
    size.current!.value = String(label.size)
    stroke.current!.value = String(label.stroke)
  }, [label])
  return <div className="exam-inline-properties">
    <label className="exam-inline-text">내용<textarea ref={text} disabled={disabled} data-inline-field="text"
      rows={1} maxLength={10000} aria-label="라벨 내용"/></label>
    <label>글꼴<select ref={font} disabled={disabled} data-inline-field="font" aria-label="라벨 글꼴">
      {fonts.map(item => <option key={item.css} value={item.css}>{item.label}</option>)}
      {label && !fonts.some(item => item.css === label.font) && <option value={label.font}>현재 글꼴</option>}
    </select></label>
    <label>글자<input ref={size} disabled={disabled} data-inline-field="size" type="number" min="2" max="200"
      step="0.5" aria-label="라벨 글자 크기"/>pt</label>
    <label>선<input ref={stroke} disabled={disabled} data-inline-field="stroke" type="number" min="0.05" max="5"
      step="0.05" aria-label="지시선 굵기"/>mm</label>
  </div>
}

function InPlaceEditor({ x, y, size, finish }: InPlace) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false)
  function fit() {
    const input = ref.current!
    const longest = input.value.split('\n').reduce((length, row) => Math.max(length, row.length), 0)
    input.style.width = Math.max(3, longest + 1.5) + 'em'
    input.style.height = 'auto'
    input.style.height = input.scrollHeight + 'px'
  }
  useLayoutEffect(() => {
    fit()
    ref.current!.focus()
  }, [])
  function commit(save: boolean) {
    if (done.current) return
    done.current = true
    const value = ref.current!.value
    finish(save && value.trim() ? value : '')
  }
  return <textarea ref={ref} className="exam-inline-inplace" rows={1} aria-label="라벨 글자" data-escape-field-scope=""
    style={{ left: x, top: y, fontSize: size }} onInput={fit} onBlur={() => commit(true)}
    onKeyDown={event => {
      event.stopPropagation()
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); commit(true) }
      else if (event.key === 'Escape') { event.preventDefault(); commit(false) }
    }}/>
}

export function InlineEditor({ state, options }: EditorProps) {
  return <>
    <div className="exam-inline-backdrop"/>
    <div className="exam-inline-slot"/>
    <div className="exam-inline-window" role="dialog" aria-modal="true" aria-label="그림 편집">
      <div className="exam-inline-image-heading">
        <span className="exam-edit-badge">{state.graph ? '그래프 그림 편집 중' : '그림 편집 중'}</span>
        <div>
          <button type="button" data-inline-action="apply" className="exam-primary" disabled={state.busy}
            title={options.applyTitle} onClick={() => options.onAction('apply')}>적용</button>
          <button type="button" data-inline-action="close" disabled={state.busy}
            title="닫기 (Esc)" onClick={() => options.onAction('close')}>닫기</button>
        </div>
      </div>
      <div className="exam-inline-clip">
        <div className="exam-inline-picture">
          {/* 조판 좌표·경로 핸들과 확대경을 그리는 공용 SVG 장면의 호스트다. */}
          <svg className="exam-inline-canvas" aria-label="그림 편집 영역" tabIndex={0} data-placing={!!state.mode}/>
        </div>
      </div>
      <div className="exam-inline-toolbar" role="toolbar" aria-label="그림 편집 도구">
        <Tools state={state} options={options}/>
        <Properties state={state} options={options}/>
      </div>
    </div>
    {state.inPlace && createPortal(<InPlaceEditor {...state.inPlace}/>, document.body)}
  </>
}

export function mountHwpInlineEditor(host: HTMLElement, options: InlineOptions) {
  const root = createRoot(host)
  function render(state: InlineState) {
    flushSync(() => root.render(<InlineEditor state={state} options={options}/>))
  }
  render({})
  return render
}
