import { useLayoutEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'

type Mode = 'detail' | 'icons'
const modes = [
  ['detail', '☰', '자세히', '자세히 — 글자와 단축키', '자세히'],
  ['icons', '▦', '아이콘', '아이콘만 — 말풍선에 이름·키', '아이콘만'],
] as const

export function mountInspectorMode(host: HTMLElement, apply: (mode: Mode) => void) {
  const root = createRoot(host)
  return (mode: Mode) => flushSync(() => root.render(modes.map(([value, glyph, label, title, name]) =>
    <button type="button" key={value} className={'insp-mode-btn' + (value === mode ? ' is-on' : '')}
      aria-label={name} aria-pressed={value === mode} data-insp-mode-btn={value} title={title}
      onClick={() => apply(value)}>
      <span aria-hidden="true">{glyph}</span><span className="insp-mode-text">{label}</span>
    </button>)))
}

interface Palette {
  colors: { level: number, hex: string }[]
  labels: { swatch: string, bar: string }
  start(): void
  change(level: number): void
  commit(): void
  dragging?(active: boolean): void
}

const clamp = (v: number) => Math.round(Math.max(0, Math.min(255, v)))
type Swatch = { level: number, mixed: boolean, disabled: boolean }

export function ColorPicker({ picker, level, mixed, disabled }: Swatch & { picker: Palette }) {
  const number = useRef<HTMLInputElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const release = useRef<() => void>(undefined)
  useLayoutEffect(() => {
    const element = number.current!
    if (element !== document.activeElement) element.value = mixed ? '' : String(255 - level)
  }, [level, mixed])
  useLayoutEffect(() => {
    const element = number.current!
    function apply() {
      const value = parseInt(element.value, 10)
      if (Number.isFinite(value)) {
        element.value = String(clamp(value))
        picker.change(255 - clamp(value))
      }
      picker.commit()
    }
    element.addEventListener('change', apply)
    return () => {
      element.removeEventListener('change', apply)
      release.current?.()
    }
  }, [picker])

  function start(event: MouseEvent) {
    event.preventDefault()
    release.current?.()
    picker.start()
    picker.dragging?.(true)
    const move = (e: { clientX: number }) => {
      const { left, width } = bar.current!.getBoundingClientRect()
      if (width > 0) picker.change(clamp((1 - (e.clientX - left) / width) * 255))
    }
    const end = () => {
      release.current = undefined
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', end)
      picker.dragging?.(false)
      picker.commit()
    }
    release.current = end
    move(event)
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', end)
  }
  return <>
    <div className="cp-palette">
      <span className="insp-field-label cp-label">{picker.labels.swatch}</span>
      {picker.colors.map(({ level, hex }) => <div key={level} className="cp-swatch"
        style={{ background: hex }} onMouseDown={e => {
          e.preventDefault()
          picker.start()
          picker.change(level)
          picker.commit()
        }} />)}
    </div>
    <div className="cp-bar-row">
      <span className="insp-field-label cp-label">{picker.labels.bar}</span>
      <div className="cp-bar-wrap">
        <div className="cp-bar" ref={bar} onMouseDown={start} />
        <div className="cp-handle" onMouseDown={start}
          style={{ opacity: mixed ? 0.35 : undefined, left: (1 - level / 255) * 100 + '%' }} />
      </div>
      <input ref={number} type="number" min={0} max={255} step={1} className="cp-num-input"
        placeholder={mixed ? '–' : undefined} disabled={disabled} onFocus={picker.start}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    </div>
  </>
}

export function mountInspectorColor(palette: Palette) {
  const el = document.createElement('div')
  el.className = 'cp-root'
  const root = createRoot(el)
  let current: Swatch | undefined
  const picker = { ...palette, change: (level: number) => {
    draw({ level, mixed: false })
    palette.change(level)
  } }
  function draw(next: Partial<Swatch>) {
    const state = { level: 0, mixed: false, disabled: false, ...current, ...next }
    if (current && current.level === state.level && current.mixed === state.mixed && current.disabled === state.disabled) return
    current = state
    el.style.opacity = state.disabled ? '0.4' : ''
    el.style.pointerEvents = state.disabled ? 'none' : ''
    flushSync(() => root.render(<ColorPicker picker={picker} {...state} />))
  }
  draw({})
  return {
    el,
    setValue(level: number) { draw({ level: clamp(level), mixed: false }) },
    setMixed() { draw({ mixed: true }) },
    setDisabled(disabled: boolean) { draw({ disabled: !!disabled }) },
  }
}
