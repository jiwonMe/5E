import { useLayoutEffect, useRef, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { runSync } from 'effect/Effect'
import type { Actions } from './actions'
import type { Layer, Panel } from './model'

export const show = (visible: boolean) => ({ display: visible ? '' : 'none' })
type Props = { panel: Panel, actions: Actions }

export function KeyButton({ icon, label, shortcut, ...props }: {
  icon: ReactNode, label: string, shortcut?: string
} & ComponentProps<'button'>) {
  return <button type="button" className="insp-key-btn" title={shortcut ? label + ' · ' + shortcut : label}
    aria-label={label} {...props}>
    <span className="insp-btn-ico" aria-hidden="true">{icon}</span>
    <span className="insp-btn-text">{label}</span>
    {shortcut && <kbd className="insp-key">{shortcut}</kbd>}
  </button>
}

export function Group({ panel, actions, split = false }: Props & { split?: boolean }) {
  return <div className="insp-body insp-group-action" style={show(split ? panel.ungroup : panel.multi)}>
    <KeyButton icon={split ? '⇱' : '⇲'} label={split ? '오브젝트 분리' : '오브젝트 묶기'}
      shortcut={split ? actions.keys.ungroup : actions.keys.group}
      onClick={() => runSync(split ? actions.ungroup : actions.group)} />
  </div>
}

function LockIcon({ open = false }) {
  return <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor"
    strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="7" width="10" height="7" rx="1.2" />
    <path d={open ? 'M5.5 7V5a2.5 2.5 0 0 1 5-.6' : 'M5.5 7V5a2.5 2.5 0 0 1 5 0v2'} />
  </svg>
}

export function Protection({ panel, actions }: Props) {
  const position = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (position.current) position.current.indeterminate = panel.mixedPosition
  }, [panel.mixedPosition])
  return <details open className="insp-section" style={show(panel.protect)}>
    <summary className="insp-summary">오브젝트 보호</summary>
    <div className="insp-body">
      <div className="insp-row" title="오브젝트가 변형은 가능하지만 위치는 고정됩니다.">
        <input className="insp-cb" type="checkbox" checked={panel.positionLocked} ref={position}
          disabled={panel.locked} onChange={e => runSync(actions.protect('positionLocked', e.currentTarget.checked))} />
        <label className="insp-field-label">위치 고정</label>
      </div>
      <div className="insp-row" title="오브젝트의 변형을 금지하고 위치를 고정합니다." style={show(!panel.multi)}>
        <input className="insp-cb" type="checkbox" checked={panel.locked}
          onChange={e => runSync(actions.protect('locked', e.currentTarget.checked))} />
        <label className="insp-field-label">오브젝트 잠금</label>
      </div>
      <div className="insp-row insp-protect-multi" style={show(panel.multi)}>
        <KeyButton icon={<LockIcon />} label="모두 잠그기" shortcut="K" data-protect-all="lock"
          onClick={() => runSync(actions.protect('locked', true))} />
        <KeyButton icon={<LockIcon open />} label="풀기" data-protect-all="unlock"
          onClick={() => runSync(actions.protect('locked', false))} />
      </div>
      <Group panel={panel} actions={actions} />
    </div>
  </details>
}

function LayerRow({ layer, active, actions }: { layer: Layer, active: boolean, actions: Actions }) {
  const [editing, setEditing] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const cancelled = useRef(false)
  const hidden = layer.visible === false
  useLayoutEffect(() => {
    if (!editing) return
    cancelled.current = false
    input.current?.focus()
    input.current?.select()
  }, [editing])
  return <div className={'insp-layer-row' + (active ? ' is-active' : '') + (hidden ? ' is-hidden' : '')}
    data-layer-id={layer.id} onClick={() => runSync(actions.activateLayer(layer.id))}>
    <button type="button" className="insp-layer-eye" title={hidden ? '표시' : '숨기기'}
      aria-label={hidden ? '레이어 표시' : '레이어 숨기기'} aria-pressed={!hidden}
      onClick={e => { e.stopPropagation(); runSync(actions.toggleLayer(layer.id)) }}>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M1.8 10S4.8 4.8 10 4.8 18.2 10 18.2 10 15.2 15.2 10 15.2 1.8 10 1.8 10Z" />
        <circle cx="10" cy="10" r="2.3" />
        {hidden && <line x1="3.4" y1="3.4" x2="16.6" y2="16.6" />}
      </svg>
    </button>
    {editing ? <input className="insp-layer-name-input" ref={input} defaultValue={layer.name}
      onClick={e => e.stopPropagation()}
      onBlur={e => {
        if (!cancelled.current) runSync(actions.renameLayer(layer.id, e.currentTarget.value))
        setEditing(false)
      }} onKeyDown={e => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') cancelled.current = true
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
      }} /> :
      <span className="insp-layer-name" title={layer.name}
        onDoubleClick={e => { e.stopPropagation(); setEditing(true) }}>{layer.name}</span>}
  </div>
}

export function Layers({ panel, actions }: Props) {
  return <details open className="insp-section" style={{ marginTop: 'auto' }}>
    <summary className="insp-summary">레이어</summary>
    <div className="insp-body" style={{ padding: '4px 0' }}>
      <div className="insp-layers">
        {[...panel.layers].reverse().map(layer =>
          <LayerRow key={layer.id} layer={layer} active={layer.id === panel.activeLayerId} actions={actions} />)}
      </div>
    </div>
  </details>
}

const presets = [[60, 40], [95, 50], [80, 35], [160, 80]]
export function Artboard({ panel, actions }: Props) {
  const { w, h, resize, display, constrain } = panel.artboard
  const width = useRef<HTMLInputElement>(null)
  const height = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (document.activeElement === width.current || document.activeElement === height.current) return
    if (width.current) width.current.value = String(w)
    if (height.current) height.current.value = String(h)
  }, [w, h, panel.board])
  function commit() {
    const nextW = width.current!.valueAsNumber, nextH = height.current!.valueAsNumber
    runSync(actions.resize(Number.isFinite(nextW) ? nextW : w, Number.isFinite(nextH) ? nextH : h))
  }
  return <details open className="insp-section" style={show(panel.board)}>
    <summary className="insp-summary">아트보드</summary>
    <div className="insp-body">
      {(['너비(W)', '높이(H)'] as const).map((label, i) => <div key={label} className="insp-row">
        <label className="insp-field-label" style={{ minWidth: 44 }}>{label}</label>
        <input className="insp-input" ref={i ? height : width} type="number" min={10} max={200} step={1}
          onFocus={e => e.currentTarget.select()} onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        <span className="insp-unit">mm</span>
      </div>)}
      <div className="insp-ab-presets">
        {presets.map(([a, b]) => <button type="button" className="insp-ab-preset" key={a}
          onClick={() => runSync(actions.resize(a, b))}>{a}×{b}</button>)}
      </div>
      <button type="button" className={'insp-ab-drag-btn' + (resize ? ' is-active' : '')}
        title="캔버스에서 드래그한 사각형을 새 아트보드로 지정합니다" aria-pressed={resize}
        onClick={() => { if (!resize) runSync(actions.beginResize) }}>드래그로 영역 지정</button>
      <label className="insp-row">배경 표시<select className="insp-input" aria-label="아트보드 배경 표시"
        value={display} onChange={e => runSync(actions.display(e.currentTarget.value))}
        title="화면 표시만 바뀌며 이미지와 내보내기는 그대로 유지됩니다.">
        <option value="white">흰색</option><option value="checkerboard">체크무늬</option>
      </select></label>
      <label className="insp-row" title="이후 이미지 이동·크기 조절 시 적용합니다. 기존 배치는 유지합니다.">
        <input type="checkbox" className="insp-cb" checked={constrain}
          onChange={e => runSync(actions.constrain(e.currentTarget.checked))} />이미지를 캔버스 안으로 제한
      </label>
    </div>
  </details>
}
