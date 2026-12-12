import { useLayoutEffect, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react'
import { mountView } from './shared'

const margins = [['top', '위'], ['bottom', '아래'], ['left', '왼쪽'], ['right', '오른쪽']] as const
const wraps = [
  ['TopAndBottom', '자리 차지'], ['Square', '어울림'], ['Tight', '빈 공간 채움'],
  ['BehindText', '글 뒤로'], ['InFrontOfText', '글 앞으로'],
] as const
type Margin = typeof margins[number][0]
type Layout = Record<Margin, number> & {
  treatAsChar: boolean
  alignment: 'Left' | 'Center' | 'Right'
  textWrap: typeof wraps[number][0]
}
type Draft = Omit<Layout, Margin> & Record<Margin, number | string>
type Change = (layout: Layout) => void

function toLayout(draft: Draft): Layout {
  return {
    ...draft, top: Number(draft.top), bottom: Number(draft.bottom),
    left: Number(draft.left), right: Number(draft.right),
  }
}

type SettingsState = {
  value: Layout
  session: number
  inlineAlignment: boolean
  busy: boolean
}

type SettingsEvents = { onApply: Change; onClose: () => void }

export function PictureFields({ host, events, state }: { host: HTMLFormElement; events: SettingsEvents; state: SettingsState }) {
  // 숫자를 지우고 다시 입력하는 동안은 빈 문자열을 허용한다. 제출 시에만 pt 값으로 바꾼다.
  const [draft, setDraft] = useState<Draft>(state.value)
  const { busy, inlineAlignment } = state
  const { treatAsChar, alignment, textWrap } = draft
  const supported = !treatAsChar || inlineAlignment
  const wrap = textWrap === 'Square' || textWrap === 'Tight'
  const change = (values: Partial<Draft>) => setDraft(current => ({ ...current, ...values }))
  useLayoutEffect(() => {
    const submit = (event: SubmitEvent) => {
      event.preventDefault()
      if (!busy && host.reportValidity()) events.onApply(toLayout(draft))
    }
    host.addEventListener('submit', submit)
    return () => host.removeEventListener('submit', submit)
  }, [host, events, busy, draft])

  return <>
    <div className="exam-settings-heading">
      <strong>그림 설정</strong>
      <button type="button" data-settings-close="" aria-label="그림 설정 닫기" disabled={busy} onClick={events.onClose}>닫기</button>
    </div>
    <label className="exam-setting-check">
      <input type="checkbox" data-layout="treatAsChar" checked={treatAsChar} disabled={busy}
        onChange={e => change({ treatAsChar: e.currentTarget.checked })} />글자처럼 취급
    </label>
    <label>정렬<select data-layout="alignment" value={alignment} disabled={busy || !supported}
      onChange={e => change({ alignment: e.currentTarget.value as Layout['alignment'] })}>
      <option value="Left">왼쪽</option><option value="Center">가운데</option><option value="Right">오른쪽</option>
    </select></label>
    <fieldset>
      <legend>본문과의 간격</legend>
      <div className="exam-setting-grid">
        {margins.map(([key, label]) =>
          <label key={key} data-margin={key} hidden={alignment === 'Center' && (key === 'left' || key === 'right')}>
            {label}<input data-layout={key} type="number" min="0" max="720" step="0.5" required
              disabled={busy} value={draft[key]} onChange={e => change({ [key]: e.currentTarget.value })} />pt
          </label>)}
      </div>
    </fieldset>
    <fieldset data-wrap-group="" hidden={treatAsChar}>
      <legend>어울림</legend>
      <div className="exam-wrap-options" role="group" aria-label="어울림 사용 여부">
        <button type="button" data-wrap="Square" aria-pressed={wrap} disabled={busy}
          onClick={() => change({ textWrap: 'Square' })}>사용</button>
        <button type="button" data-wrap="TopAndBottom" aria-pressed={textWrap === 'TopAndBottom'} disabled={busy}
          onClick={() => change({ textWrap: 'TopAndBottom' })}>사용 안 함</button>
      </div>
      <p data-wrap-hint="">{wrap ? '본문이 그림의 좌우로 흐릅니다.' : textWrap === 'TopAndBottom'
        ? '본문은 그림의 위아래로만 배치됩니다.' : '고급 배치 설정을 사용 중입니다.'}</p>
      <details><summary>고급 배치</summary><label>본문 배치
        <select data-layout="textWrap" value={textWrap} disabled={busy}
          onChange={e => change({ textWrap: e.currentTarget.value as Layout['textWrap'] })}>
          {wraps.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label></details>
    </fieldset>
    <p data-alignment-hint="">{!supported ? '중첩 표·머리말의 문단 정렬은 RHWP 개체 속성에서 변경해주세요.'
      : treatAsChar ? '정렬은 그림이 들어 있는 문단에 적용됩니다.' : '선택한 정렬을 기준으로 그림을 배치합니다.'}</p>
    <div className="exam-settings-footer">
      <button type="button" data-settings-close="" disabled={busy} onClick={events.onClose}>취소</button>
      <button type="submit" className="exam-primary" disabled={busy}>적용</button>
    </div>
  </>
}

export function mountHwpPictureSettings(host: HTMLFormElement, events: SettingsEvents) {
  return mountView<SettingsState>(host, state => <PictureFields key={state.session} host={host} state={state} events={events} />)
}

const fitTitles = {
  width: '맞춤: 좌우 맞춤 (누르면 상하 맞춤)', height: '맞춤: 상하 맞춤 (누르면 자유)', free: '맞춤: 자유 (누르면 좌우 맞춤)',
}
const fitIcons = {
  width: <path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" />,
  height: <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />,
  free: <><path d="M4 4h16v16H4z" strokeDasharray="2 2.5" /><path d="M9 15l6-6M11 9h4v4" /></>,
}
const directions = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'] as const
type Pointer = ReactPointerEvent<HTMLButtonElement>
type RegionState = { fit: keyof typeof fitTitles; name?: string; adjustable: boolean; busy: boolean }
type RegionEvents = {
  source: boolean
  externalToolbar: boolean
  onModify: () => void
  onSettings: (button: HTMLButtonElement) => void
  onFit: () => void
  onStart: (direction: typeof directions[number], e: Pointer) => void
  onMove: (e: Pointer) => void
  onEnd: () => void
  onCancel: () => void
}

function PictureIcon({ children }: { children: ReactNode }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
}

function PictureToolbar({ fit, busy, events }: { busy: boolean; fit: RegionState['fit']; events: RegionEvents }) {
  return <span className="exam-picture-tools" role="toolbar" aria-label="그림 도구">
    <button type="button" disabled={busy} data-picture-modify="" data-exam-action="labels"
      title="고치기 — 생성·변환과 같은 「직접 편집」 화면에서 고칩니다 (두 번 누르기와 같음)" aria-label="고치기" onClick={events.onModify}>
      <PictureIcon><path d="M15.5 4.5l4 4L9 19H5v-4z M13.5 6.5l4 4" /></PictureIcon>
      <span className="exam-picture-tool-label is-main">고치기</span>
    </button>
    <button type="button" disabled={busy} data-picture-fit="" data-fit-mode={fit} title={fitTitles[fit]} aria-label={fitTitles[fit]} onClick={events.onFit}>
      <PictureIcon>{fitIcons[fit]}</PictureIcon><span className="exam-picture-tool-label">맞춤</span>
    </button>
    <button type="button" disabled={busy} data-picture-settings="" title="그림 설정" aria-label="설정" onClick={e => events.onSettings(e.currentTarget)}>
      <PictureIcon><path d="M3 6h10M17 6h4M3 18h4M11 18h10" /><circle cx="15" cy="6" r="2.2" /><circle cx="9" cy="18" r="2.2" /></PictureIcon>
      <span className="exam-picture-tool-label">설정</span>
    </button>
  </span>
}

export function PictureRegion({ state, events }: { state: RegionState; events: RegionEvents }) {
  const { source, externalToolbar } = events
  return <>
    <div className="exam-region-clip">
      <div className="exam-region-frame" aria-label="보내는 영역">
        {source && directions.map(dir =>
          <button key={dir} type="button" className="exam-region-handle" data-region-handle={dir} hidden={!state.adjustable} disabled={state.busy}
            aria-label={'보내는 영역 ' + dir + ' 조정'} title="보내는 영역 조정"
            onPointerDown={e => events.onStart(dir, e)} onPointerMove={events.onMove}
            onPointerUp={events.onEnd} onPointerCancel={events.onCancel} />)}
      </div>
    </div>
    <div id={externalToolbar ? 'exam-edit-bar' : undefined} className={source ? 'exam-region-heading' : 'exam-region-heading exam-picture-tools-row'}>
      <span id={externalToolbar ? 'exam-edit-name' : undefined} className="exam-edit-badge" hidden={!source}>{state.name ? state.name + ' · 편집 중' : ''}</span>
      {!externalToolbar && <div className="exam-region-actions">{!source && <PictureToolbar fit={state.fit} busy={state.busy} events={events} />}</div>}
    </div>
  </>
}

export function mountHwpPictureRegion(host: HTMLElement, events: RegionEvents) {
  return mountView<RegionState>(host, state => <PictureRegion state={state} events={events} />)
}
