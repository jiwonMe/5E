import { createPortal } from 'react-dom'
import type { CSSProperties } from 'react'

export type Row<Container = HTMLDivElement> = {
  row: Container
  input: HTMLInputElement | HTMLSelectElement | null
  range: HTMLInputElement | null
}
type NumberField = {
  kind: 'number' | 'slider' | 'range' | 'size'
  min?: number
  max?: number
  step: number
  unit?: string
  width?: number
}
export type Field = { label: string, lite?: string, accessible?: string } & (
  | NumberField
  | { kind: 'toggle' }
  | { kind: 'text', maxLength?: number, placeholder?: string, width?: number }
  | { kind: 'select', options: [string, string][] }
)

export const metric = (label: string): Field => ({ label, kind: 'number', step: 0.1, unit: 'mm' })
export const degrees = (label: string): Field => ({ label, kind: 'number', step: 1, unit: '°' })
export const labelType: Field = { label: '라벨 종류', kind: 'select', options: [['quantity', '물리량'], ['label', '라벨']] }
export const labelSize = (label: string, min: number): Field => ({ kind: 'size', label, min, max: 400, step: 1 })
const slider = (label: string): Field => ({ kind: 'slider', label, min: 0.2, max: 1.5, step: 0.1, unit: 'mm' })
const inputStyle = (width: number, compact = false): CSSProperties => ({
  width, fontSize: 11, border: '1px solid var(--border)', borderRadius: 6,
  padding: compact ? '2px 4px' : '3px 5px', textAlign: compact ? 'center' : undefined,
  background: 'var(--bg-input)', color: 'var(--text-primary)',
})

export function DrawingField({ field, view }: { field: Field, view: Row<HTMLDivElement | null> }) {
  const input = (node: HTMLInputElement | HTMLSelectElement | null) => { view.input = node }
  const range = (node: HTMLInputElement | null) => { view.range = node }
  const label = <label className="insp-field-label">{field.label}</label>
  if (field.kind === 'toggle') return <><input ref={input} type="checkbox" className="insp-cb" />{label}</>
  if (field.kind === 'select') return <>{label}
    <select ref={input} className="insp-input" aria-label={field.accessible}>
      {field.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  </>
  if (field.kind === 'text') return <>{label}
    <input ref={input} type="text" maxLength={field.maxLength} placeholder={field.placeholder}
      className={field.width ? undefined : 'insp-input'} style={field.width ? inputStyle(field.width) : { flex: 1 }} />
  </>
  const limits = { min: field.min, max: field.max, step: field.step }
  if (field.kind === 'size') return <>{label}
    <span style={{ position: 'relative', display: 'block', minWidth: 0 }}>
      <input type="number" ref={input} onFocus={e => e.currentTarget.select()} className="insp-input" {...limits}
        style={{ width: '100%', boxSizing: 'border-box', paddingRight: 24 }} />
      <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
        fontSize: 10, color: 'var(--text-secondary)', pointerEvents: 'none' }}>pt</span>
    </span>
  </>
  const dual = field.kind === 'slider'
  return <>{label}
    {(dual || field.kind === 'range') && <input ref={range} type="range" className="insp-range" {...limits} />}
    {field.kind !== 'range' && <input ref={input} type="number" onFocus={e => e.currentTarget.select()} {...limits} aria-label={field.accessible}
      className={dual || field.width ? undefined : 'insp-input'}
      style={dual ? inputStyle(40, true) : field.width ? inputStyle(field.width) : undefined} />}
    {field.unit && <span className="insp-unit">{field.unit}</span>}
  </>
}

/** 도형별 편집기가 행을 격자와 접는 칸에 배치한다. 각 행의 입력은 같은 React 트리에서
 * 한 번에 렌더링한다. 입력 노드가 교체되지 않아 조합 중인 글자와 슬라이더 드래그가 유지된다. */
export function drawingFields(minSize: number) {
  const fields: Record<string, Field> = {
    dimensionType: labelType, lineType: labelType,
    dimensionSize: labelSize('라벨 크기', minSize), lineSize: labelSize('라벨 크기', minSize),
    width: { kind: 'slider', label: '선 굵기', min: 0.1, max: 0.5, step: 0.1, unit: 'mm', lite: 'stroke-width' },
    dashLength: slider('길이'), dashGap: slider('간격'),
    ratio: { kind: 'slider', label: '실선 비율', min: 0, max: 1, step: 0.05 },
    dimensionLabel: { kind: 'text', label: '라벨', maxLength: 40, width: 90 },
    lineLabel: { kind: 'text', label: '라벨', maxLength: 60, width: 90 },
    waveLength: { kind: 'number', label: '파장(mm)', min: 1, max: 40, step: 0.5, width: 70 },
    waveAmp: { kind: 'number', label: '진폭(mm)', min: 0.2, max: 12, step: 0.1, width: 70 },
    tailRatio: { kind: 'number', label: '직선부(파장 대비)', min: 0, max: 2, step: 0.05, width: 70 },
    lineLabelShow: { kind: 'toggle', label: '라벨 표시' },
    close: { kind: 'toggle', label: '닫기' },
    round: { kind: 'toggle', label: '경사면처리' },
    inline: { kind: 'text', label: '선 위 값', placeholder: '예: 1000' },
    inlinePos: { kind: 'range', label: '값 위치', min: 0, max: 1, step: 0.01 },
    curveRadius: { kind: 'number', label: '곡률 반경', min: 0, step: 1, unit: 'mm' },
    lineAngle: degrees('각도'),
    targetMarker: { kind: 'select', label: '대상 끝점', lite: 'leader-target-marker',
      accessible: '라벨러 대상 끝점', options: [['none', '없음'], ['dot', '● 점']] },
    targetDotSize: { kind: 'number', label: '점 지름', min: 0.1, step: 0.1, unit: 'mm',
      lite: 'leader-dot-size', accessible: '라벨러 점 지름' },
  }
  const rows: Record<string, Row> = {}
  const portals = Object.entries(fields).map(([name, field]) => {
    const row = document.createElement('div')
    row.className = 'insp-row'
    if (field.lite) row.dataset.liteControl = field.lite
    const view: Row = { row, input: null, range: null }
    rows[name] = view
    return createPortal(<DrawingField view={view} field={field} />, row, name)
  })
  return { rows, portals }
}
