import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { runSync } from 'effect/Effect'
import type { Actions } from './actions'
import type { DrawingObject } from './model'
import type { SelectedStyles } from './style'
import { ColorPicker } from './widgets'
import { show } from './sections'

// 암상 무늬는 그림 엔진의 채움 타일과 같은 모양이다.
const patterns: { key: string, label: string, icon: ReactNode }[] = [
  { key: 'solid', label: '색', icon: <>
      <rect width="18" height="18" fill="#888" rx="1"/>
    </> },
  { key: 'dots', label: '도트', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <circle cx="5" cy="5" r="1.5" fill="#888"/>
      <circle cx="13" cy="5" r="1.5" fill="#888"/>
      <circle cx="5" cy="13" r="1.5" fill="#888"/>
      <circle cx="13" cy="13" r="1.5" fill="#888"/>
    </> },
  { key: 'cross', label: '엑스', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <line x1="4" y1="4" x2="14" y2="14" stroke="#888" strokeWidth="1.5"/>
      <line x1="14" y1="4" x2="4" y2="14" stroke="#888" strokeWidth="1.5"/>
    </> },
  { key: 'hatch', label: '헤칭', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <line x1="0" y1="9" x2="9" y2="0" stroke="#888" strokeWidth="1"/>
      <line x1="4" y1="14" x2="14" y2="4" stroke="#888" strokeWidth="1"/>
      <line x1="9" y1="18" x2="18" y2="9" stroke="#888" strokeWidth="1"/>
    </> },
  { key: 'brick', label: '벽돌(석회암)', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <line x1="0" y1="6" x2="18" y2="6" stroke="#888" strokeWidth="1"/>
      <line x1="0" y1="12" x2="18" y2="12" stroke="#888" strokeWidth="1"/>
      <line x1="9" y1="0" x2="9" y2="6" stroke="#888" strokeWidth="1"/>
      <line x1="4" y1="6" x2="4" y2="12" stroke="#888" strokeWidth="1"/>
      <line x1="14" y1="6" x2="14" y2="12" stroke="#888" strokeWidth="1"/>
      <line x1="9" y1="12" x2="9" y2="18" stroke="#888" strokeWidth="1"/>
    </> },
  { key: 'vees', label: 'v (화산암)', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <path d="M2 7 L5 11 L8 7" fill="none" stroke="#888" strokeWidth="1"/>
      <path d="M10 13 L13 17 L16 13" fill="none" stroke="#888" strokeWidth="1"/>
      <path d="M10 2 L13 6 L16 2" fill="none" stroke="#888" strokeWidth="1"/>
    </> },
  { key: 'plus', label: '+ (심성암)', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <line x1="2" y1="5" x2="8" y2="5" stroke="#888" strokeWidth="1"/>
      <line x1="5" y1="2" x2="5" y2="8" stroke="#888" strokeWidth="1"/>
      <line x1="10" y1="13" x2="16" y2="13" stroke="#888" strokeWidth="1"/>
      <line x1="13" y1="10" x2="13" y2="16" stroke="#888" strokeWidth="1"/>
    </> },
  { key: 'hlines', label: '가로줄(셰일)', icon: <>
      <rect width="18" height="18" fill="white" stroke="#ccc" rx="1"/>
      <line x1="0" y1="5" x2="18" y2="5" stroke="#888" strokeWidth="1"/>
      <line x1="0" y1="9" x2="18" y2="9" stroke="#888" strokeWidth="1"/>
      <line x1="0" y1="13" x2="18" y2="13" stroke="#888" strokeWidth="1"/>
    </> },
]

function Pattern({ icon }: { icon: ReactNode }) {
  return <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">{icon}</svg>
}

function PatternPicker({ actions, pattern }: { actions: Actions, pattern: string }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const current = patterns.find(entry => entry.key === pattern) || patterns[0]
  useLayoutEffect(() => {
    if (open) menu.current?.querySelector('button')?.focus()
  }, [open])
  function close() {
    setOpen(false)
    trigger.current?.focus()
  }
  return <div className="insp-row">
    <label className="insp-field-label">채우기 종류</label>
    <div className="fill-style-picker" onKeyDown={e => {
      if (e.key === 'Escape') { e.preventDefault(); close() }
    }}>
      <button type="button" ref={trigger} className="fill-style-trigger" aria-haspopup="menu"
        aria-expanded={open} title={current.label} aria-label={'채우기 종류: ' + current.label}
        onClick={() => setOpen(!open)} onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) }
        }}>
        <Pattern icon={current.icon} />
      </button>
      <div ref={menu} className="fill-style-menu" role="menu" hidden={!open}>
        {patterns.map(({ key, label, icon }) => <button type="button" key={key} title={label}
          role="menuitemradio" aria-label={label} data-fill-style={key} aria-checked={key === pattern}
          className={'fill-style-option' + (key === pattern ? ' is-active' : '')}
          style={{ cursor: 'pointer' }} onClick={() => { runSync(actions.paint({ fillStyle: key })); close() }}>
          <Pattern icon={icon} />
        </button>)}
      </div>
    </div>
  </div>
}

export function Fill({ actions, fill, visible }: { actions: Actions, fill: SelectedStyles['fill'], visible: boolean }) {
  const checkbox = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (checkbox.current) checkbox.current.indeterminate = fill.none === null
  }, [fill.none])
  const picker = useMemo(() => {
    let snapshot: DrawingObject[] | undefined
    return {
      colors: actions.style.colors,
      labels: { swatch: '면 색', bar: '진하기' },
      start() { snapshot = runSync(actions.snapshot) },
      change(value: number) { runSync(actions.shade(value)) },
      commit() {
        if (snapshot) runSync(actions.commitSnapshot(snapshot))
        snapshot = undefined
      },
    }
  }, [actions])
  return <details open className="insp-section" style={show(visible)}>
    <summary className="insp-summary">면<div className="insp-row" style={{ marginLeft: 'auto' }}
      onClick={e => e.stopPropagation()}>
      <input ref={checkbox} className="insp-cb" type="checkbox" checked={!!fill.none}
        onChange={e => runSync(actions.paint({ fillNone: e.currentTarget.checked }))} />
      <label className="insp-field-label">채우기 없음</label>
    </div></summary>
    <div className="insp-body">
      <div className="cp-root" style={fill.none ? { opacity: 0.4, pointerEvents: 'none' } : undefined}>
        <ColorPicker picker={picker} level={fill.level ?? 255} mixed={fill.level === null} disabled={!!fill.none} />
      </div>
      <PatternPicker actions={actions} pattern={fill.pattern} />
    </div>
  </details>
}
