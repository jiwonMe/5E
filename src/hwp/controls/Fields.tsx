import { createContext, memo, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

export type Pane = 'text' | 'table' | 'pic' | 'page'
type List = 'font' | 'first' | 'paper'
export type Fields = {
  values: Record<string, string>
  active: Record<string, boolean>
  colors: Record<string, string>
  fonts: readonly (readonly [string, string])[]
}
export type InspectorEvents = {
  papers: Record<string, readonly [number, number]>
  onTab: (pane: Pane) => void
  onAction: (key: string, button: HTMLButtonElement) => void
  onStep: (key: string, direction: number) => void
  onSelect: (field: List, value: string) => void
  onSize: (value: string) => void
  onMarks: () => void
  onFx: (kind: 'symbols', anchor: HTMLButtonElement) => void
  onMore: (anchor: HTMLButtonElement) => void
}

export const PropertyContext = createContext<(Fields & InspectorEvents) | null>(null)

export function useProperties() {
  const state = useContext(PropertyContext)
  if (!state) throw new Error('인스펙터 값이 없습니다.')
  return state
}

export function Row({ label, shortcut, children }: { label: string; shortcut?: string; children: ReactNode }) {
  return <div className={shortcut ? 'ei-row ei-srow' : 'ei-row'}>
    <label>{label}</label>{children}{shortcut && <kbd className="ei-kbd">{shortcut}</kbd>}
  </div>
}

export function Pair({ children }: { children: ReactNode }) {
  return <div className="ei-pair">{children}</div>
}

type FieldProps = { field: string; label: string; title?: string }

export function NumberField({ field, label, title }: FieldProps) {
  const { values, onStep, onSize } = useProperties()
  const value = values[field] ?? label
  return <div className="ei-num" data-ei-num={field} title={title}>
    <button type="button" data-ei-step={field + ':-1'} aria-label="줄이기" onClick={() => onStep(field, -1)}>−</button>
    <span data-ei-val={field} onDoubleClick={field === 'size' ? () => onSize(value) : undefined}>{value}</span>
    <button type="button" data-ei-step={field + ':1'} aria-label="늘리기" onClick={() => onStep(field, 1)}>+</button>
  </div>
}

export function Action({ field, label, title = '' }: { field: string; label: ReactNode; title?: string }) {
  const { active, onAction } = useProperties()
  return <button type="button" className={active[field] ? 'ei-b on' : 'ei-b'} data-ei-act={field}
    title={title} onClick={e => onAction(field, e.currentTarget)}>{label}</button>
}

type Button = readonly [key: string, label: ReactNode, title?: string]
export function Buttons({ items }: { items: readonly Button[] }) {
  return <div className={'ei-btns c' + items.length}>
    {items.map(([key, label, title]) => <Action key={key} field={key} label={label} title={title} />)}
  </div>
}

export function Picker({ field, label, title, chip }: FieldProps & { chip?: boolean }) {
  const { active, colors, values, onAction } = useProperties()
  return <button type="button" className={active[field] ? 'ei-ctl sel on' : 'ei-ctl sel'}
    data-ei-act={field} title={title} onClick={e => onAction(field, e.currentTarget)}>
    <span data-ei-val={field}>
      {chip && <><span className="ei-chip" data-ei-chip={field} style={{ background: colors[field] }} />{' '}</>}
      {field === 'fill' ? <span data-ei-val="filltext">{values.filltext ?? label}</span> : values[field] ?? label}
    </span>
  </button>
}

export function Toggle({ field, label, title }: FieldProps) {
  const { active, onAction } = useProperties()
  return <button type="button" className="ei-sw" data-ei-act={field} title={title}
    aria-pressed={!!active[field]} onClick={e => onAction(field, e.currentTarget)}><span>{label}</span><i /></button>
}

const FontOptions = memo(function FontOptions({ fonts }: Pick<Fields, 'fonts'>) {
  return fonts.map(([name, text], i) => <option key={i} value={name}>{text}</option>)
})

export function Select({ field, label }: { field: List; label: string }) {
  const { fonts, papers, values, onSelect } = useProperties()
  const ref = useRef<HTMLSelectElement>(null)
  const value = values[field]
  // 엔진 커서가 이동해도 사용자가 고르는 중인 항목은 그대로 둔다.
  useLayoutEffect(() => {
    const select = ref.current
    if (select && document.activeElement !== select && value && select.value !== value) select.value = value
  })
  return <select ref={ref} className="ei-ctl" aria-label={label} onChange={e => onSelect(field, e.currentTarget.value)}
    data-ei-font={field === 'font' ? '' : undefined}
    data-ei-first={field === 'first' ? '' : undefined}
    data-ei-paper={field === 'paper' ? '' : undefined}>
    {field === 'font' && <FontOptions fonts={fonts} />}
    {field === 'first' && <><option value="none">보통</option><option value="indent">들여쓰기</option><option value="hang">내어쓰기</option></>}
    {field === 'paper' && Object.entries(papers).map(([name, [w, h]]) =>
      <option key={name} value={name}>{name} ({w} × {h})</option>)}
  </select>
}

const highlights = [['#fff176', '노랑'], ['#b9f6ca', '연두'], ['#b3e5fc', '하늘'], ['#f8bbd0', '분홍']]

export function Highlighter() {
  const { colors, onAction } = useProperties()
  return <div className="ei-hl">
    {highlights.map(([color, name]) => <button key={color} type="button"
      className={colors.shade?.toLowerCase() === color ? 'ei-hl-dot on' : 'ei-hl-dot'}
      data-ei-act="hl" data-color={color} style={{ '--hl': color } as CSSProperties}
      title={'형광펜 ' + name} aria-label={'형광펜 ' + name} onClick={e => onAction('hl', e.currentTarget)} />)}
    <button type="button" className="ei-hl-clear" data-ei-act="hlclear" title="형광펜 지우기"
      onClick={e => onAction('hlclear', e.currentTarget)}>지우기</button>
  </div>
}
