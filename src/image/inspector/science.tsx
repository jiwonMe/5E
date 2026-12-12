import { memo, useLayoutEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { flushSync } from 'react-dom'

type Options = readonly (readonly [string, string])[]
type Field = {
  label: string
  title?: string
  unit?: string
  placeholder?: string
  kinds?: string
  min?: number
  max?: number
  step?: number
  stretch?: boolean
  className?: string
  inputTitle?: string
  maxLength?: number
  labelAfter?: boolean
  liteControl?: string
  labControl?: string
  benchControl?: string
} & (
  | { type: 'select', options: Options }
  | { type: 'number' | 'text' | 'color' | 'checkbox' | 'output' | 'range' }
  | { type: 'textarea', rows: number, proportional?: boolean }
  | { type: 'hint' | 'note' | 'colors' }
  | { type: 'button', row?: boolean, labAction?: string, style?: CSSProperties }
  | { type: 'group', parts: readonly {
      name: string, type: 'number' | 'text' | 'range', placeholder?: string, style: CSSProperties
    }[] }
)

export type FieldSchema = Readonly<Record<string, Field>>
type NodeMap = Record<string, HTMLElement>
export interface ScienceForm {
  schema: FieldSchema
  plain: boolean
  resizeColors: Record<string, (count: number) => void>
  inputs: NodeMap
  rows: NodeMap
  labels: NodeMap
  units: NodeMap
}

export function createScienceForm(schema: FieldSchema, plain = false): ScienceForm {
  return { schema, plain, resizeColors: {}, inputs: {}, rows: {}, labels: {}, units: {} }
}

const register = (nodes: NodeMap, name: string) => (node: HTMLElement | null) => {
  if (node) nodes[name] = node
  else delete nodes[name]
}

function SliceColors({ form, name }: { form: ScienceForm, name: string }) {
  const [count, setCount] = useState(0)
  useLayoutEffect(() => {
    form.resizeColors[name] = size => flushSync(() => setCount(size))
    return () => { delete form.resizeColors[name] }
  }, [form, name])
  return <div ref={register(form.inputs, name)} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, flex: 1 }}>
    {Array.from({ length: count }, (_, i) =>
      <input key={i} type="color" className="insp-color" title={String(i + 1) + '번째 조각'}
        style={{ width: 26, height: 20, padding: 0 }} />)}
  </div>
}

/** 단위·범위·보기 항목을 한 번 정의한다. 각 과학 도구는 좌표 변환과 입력 확정 규칙만 연결한다. */
export const ScienceFields = memo(function ScienceFields({ form }: { form: ScienceForm }) {
  return <div className={form.plain ? undefined : "insp-body"}>
    {Object.entries(form.schema).map(([name, field]) => {
      const input = register(form.inputs, name)
      if (field.type === 'button') {
        const button = <button type="button" key={name} data-lab-action={field.labAction}
          style={field.style} className={field.className ?? "insp-input insp-science-action"}
          ref={input} title={field.title}>{field.label}</button>
        return field.row ? <div key={name} className="insp-row" ref={register(form.rows, name)}>{button}</div> : button
      }
      if (field.type === 'hint') return <p key={name} ref={input} className="insp-hint"
        data-lite-control={field.liteControl}>{field.label}</p>
      if (field.type === 'note') return <div key={name} ref={input}
        style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 8 }}>{field.label}</div>
      const control = {
        'data-lab-control': field.labControl, 'data-bench-control': field.benchControl,
        'aria-label': field.labControl || field.benchControl ? field.label : undefined,
      }
      const label = <label className="insp-field-label" ref={register(form.labels, name)}>{field.label}</label>
      const alignItems = field.type === 'colors' ? 'center' : field.type === 'textarea' && !field.labControl ? 'flex-start' : undefined
      return <div className="insp-row" key={name} title={field.title} data-kinds={field.kinds}
        data-lite-control={field.liteControl} ref={register(form.rows, name)} style={{ alignItems }}>
        {!field.labelAfter && label}
        {field.type === 'colors' ? <SliceColors form={form} name={name} />
          : field.type === 'group' ? field.parts.map(part =>
            <input key={part.name} type={part.type} className={part.type === 'range' ? undefined : 'insp-input'}
              min={field.min} max={field.max} step={field.step} ref={register(form.inputs, part.name)}
              style={part.style} placeholder={part.placeholder} />)
          : field.type === 'select' ?
          <select className="insp-input" ref={input} {...control}>
            {field.options.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          : field.type === 'output' ?
            <span ref={input} className="insp-unit" style={{ flex: 1, textAlign: 'right' }} />
          : field.type === 'textarea' ?
            <textarea ref={input} {...control} maxLength={field.maxLength} className="insp-input" rows={field.rows} placeholder={field.placeholder}
              style={{ flex: field.labControl ? undefined : 1, resize: 'vertical',
                fontFamily: field.labControl || field.proportional ? undefined : 'IBM Plex Mono, monospace' }} />
          : <input ref={input} {...control} type={field.type} maxLength={field.maxLength} title={field.inputTitle} placeholder={field.placeholder}
              className={field.className ?? (field.type === 'checkbox' ? undefined : 'insp-input')}
              min={field.min} max={field.max} step={field.step} style={field.stretch ? { flex: 1 } : undefined} />}
        {field.labelAfter && label}
        {(field.unit != null || field.type === 'range') &&
          <span className="insp-unit" ref={register(form.units, name)}
            style={field.type === 'range' ? { minWidth: 38, textAlign: 'right' } : undefined}>{field.unit}</span>}
      </div>
    })}
  </div>
})
