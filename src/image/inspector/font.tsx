import { useLayoutEffect, useRef } from 'react'
import type { ComponentProps } from 'react'
import { runSync } from 'effect/Effect'
import type { Actions } from './actions'
import type { Panel } from './model'
import { show } from './sections'
import type { SelectedStyles } from './style'

export function TextDetail({ actions, panel, leader = false }: { actions: Actions, panel: Panel, leader?: boolean }) {
  return <span className="insp-summary-action" data-lite-control={leader ? 'leader-label' : 'text-label'}
    style={show(leader ? panel.type === 'labeler' : panel.text)}>
    <button type="button" className="insp-text-detail-btn" data-text-detail-edit="" disabled={panel.locked}
      title="텍스트 상세 편집 · 글꼴, 기호, 수식" aria-label="텍스트 상세 편집" aria-haspopup="dialog"
      onKeyDown={event => { if (event.key === 'Enter' || event.code === 'Space') event.stopPropagation() }}
      onClick={event => {
        event.preventDefault()
        event.stopPropagation()
        runSync(actions.editLabel(leader))
      }}>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 15.5 6 4.5l3.5 11M3.7 12h4.6M11 16l.7-3.3 5-5a1.4 1.4 0 0 1 2 2l-5 5L11 16Zm4.5-7.1 2 2" />
      </svg>
    </button>
  </span>
}

// 입력 도중 숫자가 정규화되거나 되돌리기가 글자 단위로 쌓이지 않도록 확정 시점에만 반영한다.
function NumberField({ value, commit, ...props }: Omit<ComponentProps<'input'>, 'value'> & {
  value: number | '', commit(value: number): number
}) {
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    const field = input.current!
    if (document.activeElement !== field) field.value = String(value)
    function change() {
      if (Number.isFinite(field.valueAsNumber)) field.value = String(commit(field.valueAsNumber))
    }
    field.addEventListener('change', change)
    return () => field.removeEventListener('change', change)
  }, [value, commit])
  return <input {...props} type="number" ref={input}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
}

interface Props {
  actions: Actions
  panel: Panel
  font: SelectedStyles['font']
  multi?: boolean
}

export function Font({ actions, panel, font, multi = false }: Props) {
  const { style } = actions
  const checkboxes = [
    ['굵게', font.bold, (on: boolean) => actions.applyText({ fontWeight: on ? 'bold' : 'normal' })],
    ['기울임', font.italic, (on: boolean) => actions.applyText({ italic: on })],
    ['흰 테두리', font.halo, (on: boolean) => actions.applyText({ halo: on })],
    ['세로쓰기', font.vertical, (on: boolean) => actions.applyText({ textOrient: on })],
  ] as const
  const scales = [
    ['자간', font.spacing, ...style.letterSpacing, 0.005, 'em'],
    ['장평', font.width, ...style.widthScale, 1, '%'],
  ] as const
  return <details open className="insp-section" style={show(multi ? panel.multiText : panel.text)}
    data-insp-multi-font={multi ? '' : undefined} data-lite-section={multi ? undefined : 'text'}>
    <summary className="insp-summary">글꼴{multi ? <i className="insp-multi-note">글자 {font.count}개에만</i>
      : <TextDetail actions={actions} panel={panel} />}</summary>
    <div className="insp-body">
      <div className="insp-row">
        <label className="insp-field-label">글꼴</label>
        <select className="insp-font-family" value={font.family} disabled={font.locked} onChange={e => {
          if (e.currentTarget.value) runSync(actions.applyText({ fontFamily: e.currentTarget.value }))
        }}>
          {multi && <option value="" disabled>–</option>}
          {style.fonts.map(({ css, label }) => <option key={css} value={css}>{label}</option>)}
        </select>
      </div>
      <div className="insp-row" data-lite-control={multi ? undefined : 'font-size'}>
        <label className="insp-field-label">크기</label>
        <NumberField className="insp-font-size" min={style.minSize} max={400} step={1}
          value={font.size} placeholder={multi ? '–' : undefined} disabled={font.locked}
          commit={raw => {
            const size = Math.max(style.minSize, multi ? Math.min(400, raw) : raw)
            runSync(actions.applyText({ fontSize: style.ptToMm(size) }))
            return size
          }} />
        <span className="insp-unit">pt</span>
      </div>
      {!multi && checkboxes.map(([label, checked, change]) =>
        <div className="insp-row" key={label} data-lite-control={label === '굵게' ? 'font-weight' : undefined}>
          <input className="insp-cb" type="checkbox" checked={checked}
            onChange={e => runSync(change(e.currentTarget.checked))} />
          <label className="insp-field-label">{label}</label>
        </div>)}
      {!multi && scales.map(([label, value, min, max, step, unit]) => {
        const commit = (v: number) => {
          const next = Math.max(min, Math.min(max, unit === '%' ? Math.round(v) : v))
          runSync(actions.applyText(unit === '%' ? { widthScale: next / 100 } : { letterSpacing: next }))
          return next
        }
        return <div className="insp-row" key={label}>
          <label className="insp-field-label">{label}</label>
          <input type="range" className="insp-range" value={value} min={min} max={max} step={step}
            onChange={e => commit(e.currentTarget.valueAsNumber)} />
          <NumberField className="insp-input" value={value} min={min} max={max} step={step} commit={commit} />
          <span className="insp-unit">{unit}</span>
        </div>
      })}
    </div>
  </details>
}
