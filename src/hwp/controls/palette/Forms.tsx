import { useState } from 'react'
import { Button, Field, type Format, type Item, type Profile } from './common'
import { display, labels } from './labels'

export type Catalog = {
  functions: { key: string; kind: string; unit?: string }[]
  defaults: Record<string, number | string>
  spin: Record<string, [number, number, number]>
  fonts: string[]
}

export function FormatFields({ catalog, initial, capture }: { catalog: Catalog; initial: Format[]; capture?: () => Format[] }) {
  const [{ actions, revision }, setFormat] = useState({ actions: initial, revision: 0 })
  return <>
    {capture && <Button action="capture-format" onClick={() => setFormat({ actions: capture(), revision: revision + 1 })}>현재 문서의 서식 가져오기</Button>}
    <div className="palette-format-actions" key={revision}>
      {catalog.functions.map(({ key, kind, unit }) => {
        const current = actions.find(a => a.func === key)
        const value = current?.value ?? catalog.defaults[key] ?? (kind === 'font' ? '함초롬바탕' : kind === 'color' ? '#000000' : '')
        const [min, max, step] = kind === 'number' ? catalog.spin[key] : []
        return <label className="palette-format-row" key={key}>
          <span><input type="checkbox" data-function={key} defaultChecked={!!current} />{key}</span>
          {kind === 'toggle' || kind === 'para' ? <span>선택 영역에 적용</span> :
            <input data-function-value={key} type={kind === 'number' || kind === 'color' ? kind : undefined}
              min={min} max={max} step={step} list={kind === 'number' || kind === 'color' ? undefined : 'palette-fonts'}
              defaultValue={value} aria-label={key + ' 값'} />}
          <small>{unit || ''}</small>
        </label>
      })}
    </div>
    <datalist id="palette-fonts">{catalog.fonts.map(name => <option key={name} value={name} />)}</datalist>
  </>
}

export type ProfileForm = { kind: 'profile'; name: string; spec: Profile; imageStyles: Record<string, string> }
export function ProfileFields({ name, spec, imageStyles }: ProfileForm) {
  return <>
    <Field label="프리셋 이름" name="name" value={name} />
    {Object.entries(spec).map(([group, values]) => <fieldset key={group}>
      <legend>{labels[group] || group}</legend>
      {typeof values === 'object' ? Object.entries(values).map(([key, value]) => {
        const field = group + '.' + key
        const label = labels[key] || key
        if (typeof value === 'boolean') return <label key={key} className="palette-check">
          <input type="checkbox" data-profile-key={field} defaultChecked={value} />{label}
        </label>
        return <Field key={key} label={label} name={field} value={String(display(key, value))} type={typeof value === 'number' ? 'number' : 'text'} />
      }) : group === 'exam_image_style' ? <label className="palette-field"><span>삽입 그림 스타일</span>
        <select name="exam_image_style" defaultValue={values}>
          {Object.entries(imageStyles).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label> : <Field label={labels[group] || group} name={group} value={values} />}
    </fieldset>)}
  </>
}

export type Mix = { kind: 'mix'; name: string; label: string; items: Item[]; refs: string[]; onChange: (items: string[]) => void }
export function MixFields({ name, label, items, refs, onChange }: Mix) {
  const [ids, setIds] = useState(refs)
  const update = (next: string[]) => { setIds(next); onChange(next) }
  const shift = (from: number, to: number) => {
    const next = ids.slice()
    next[from] = ids[to]
    next[to] = ids[from]
    update(next)
  }
  return <>
    <Field label="꾸러미 이름" name="name" value={name} /><Field label="마크다운 라벨" name="label" value={label} />
    <p>조각을 고른 순서대로 이어 붙입니다. 위·아래 버튼으로 순서를 바꿀 수 있습니다.</p>
    <div data-mix-members="">
      {ids.map((id, i) => <div key={id}>
        {i + 1}. {items.find(item => item.id === id)?.name}{' '}
        <button type="button" data-mix-up={i} disabled={!i} onClick={() => shift(i, i - 1)}>위로</button>
        <button type="button" data-mix-down={i} disabled={i === ids.length - 1} onClick={() => shift(i, i + 1)}>아래로</button>
      </div>)}
    </div>
    <div className="palette-mix-list">{items.map(item => <label key={item.id}>
      <input type="checkbox" data-mix-ref={item.id} checked={ids.includes(item.id)}
        onChange={e => update(e.currentTarget.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
      {item.name} · {item.slot_count || 0}칸
    </label>)}</div>
  </>
}

type Slot = [label: string, text: string]
type Pack = [label: string, slots: Slot[]]
type Result = { markdown: string; report: string[] }

export type Excel = {
  kind: 'excel'
  styles: Record<string, string[]>
  templates: { label: string; name: string; slots: string[] }[]
  template: (styles: Record<string, string>) => void
  macro: () => void
  load: (done: (result: Result) => void) => void
  toMarkdown: (blocks: Pack[]) => Result
  save: (blocks: Pack[]) => void
  copy: (markdown: string) => void
  answers: () => void
}

export function ExcelFields(props: Excel) {
  const { styles, templates, template, macro, load, toMarkdown, save, copy, answers } = props
  const [selected, choose] = useState(() => Object.fromEntries(Object.entries(styles).map(([key, items]) => [key, items[0] ?? ''])))
  const [pack, choosePack] = useState(templates[0]?.label || '')
  const [blocks, setBlocks] = useState<Pack[]>([])
  const [result, setResult] = useState<Result>({ markdown: '', report: [] })
  const update = (next: Pack[]) => {
    setBlocks(next)
    setResult(toMarkdown(next))
  }
  const add = () => {
    const item = templates.find(t => t.label === pack)
    if (item) update([...blocks, [pack, item.slots.map(name => [name, ''])]])
  }

  return <>
    <p className="palette-description">가로 문항 표와 기존 덩어리 XLSM을 읽습니다. 정답표를 확인한 뒤 시험지로 변환하세요.</p>
    {Object.entries(styles).map(([key, names]) => <label key={key} className="palette-field">
      <span>{key} 출력 스타일</span><select data-excel-style={key} value={selected[key]}
        onChange={e => choose({ ...selected, [key]: e.currentTarget.value })}>
        {names.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>)}
    <div className="palette-choice-list">
      <Button action="excel-template" onClick={() => template(selected)}>가로 문항 XLSX 내려받기</Button>
      <Button action="excel-macro" onClick={macro}>기존 덩어리 XLSM 내려받기</Button>
      <Button action="excel-import" onClick={() => load(setResult)}>작성한 엑셀 불러오기</Button>
    </div>
    <label className="palette-field"><span>덩어리 템플릿</span><select data-excel-pack="" value={pack} onChange={e => choosePack(e.currentTarget.value)}>
      {templates.map(({ label, name }) => <option key={label} value={label}>{name}</option>)}
    </select></label>
    <Button action="excel-block-add" onClick={add}>덩어리 추가</Button>
    <div data-excel-blocks="">
      {blocks.map(([label, slots], i) => <fieldset key={i}><legend>{label}</legend>
        {slots.map(([name, value], j) => <label key={j} className="palette-field"><span>{name || '빈칸 ' + (j + 1)}</span>
          <textarea name={'block-' + i + '-' + j} rows={4} value={value} onChange={e => {
            const next = blocks.slice()
            const changed = slots.slice()
            changed[j] = [name, e.currentTarget.value]
            next[i] = [label, changed]
            update(next)
          }} />
        </label>)}
      </fieldset>)}
    </div>
    <div className="palette-choice-list">
      <Button action="excel-block-save" onClick={() => save(blocks)}>덩어리 XLSX 저장</Button>
      <Button action="excel-copy" onClick={() => copy(result.markdown)}>마크다운 복사</Button>
      <Button action="excel-answers" onClick={answers}>정답표 내려받기</Button>
    </div>
    <pre data-excel-report="">{result.report.join('\n')}</pre>
    <label className="palette-field"><span>시험지 마크다운</span><textarea rows={4} name="markdown" value={result.markdown}
      onChange={e => setResult({ ...result, markdown: e.currentTarget.value })} /></label>
  </>
}
