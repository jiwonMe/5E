import { useLayoutEffect, useRef, useState } from 'react'
import type { Kind } from './Figures'
import { openOverlay } from './overlay'

type Picture = { id: string; name: string; src: string }
type Choice = { on: boolean; kind: Kind | ''; method: 'redraw' | 'label' | ''; request: string }
type Result = { id: string; conversionKind: Kind; request: string; labelOnly: boolean }

const undecided = (choice: Choice) => choice.on && (!choice.kind || (choice.kind === 'graph' && !choice.method))

// 그래프에서 방법을 비워 두면 추천값인 라벨만 복원이 적용된다. 선택 해제한 그림은 보내지 않는다.
export function conversions(figures: readonly Picture[], choices: readonly Choice[]): Result[] {
  return choices.flatMap(({ on, kind, method, request }, i) => {
    if (!on) return []
    const redraw = kind === 'graph' && method === 'redraw'
    return [{
      id: figures[i].id,
      conversionKind: redraw ? 'graph' : 'image',
      request: request.trim(),
      labelOnly: kind === 'graph' && !redraw,
    }]
  })
}

type CardProps = {
  index: number
  one: boolean
  figure: Picture
  choice: Choice
  update: (patch: Partial<Choice>) => void
}

function ConversionCard({ index, one, figure, choice, update }: CardProps) {
  const { kind, method, on, request } = choice
  const missing = undecided(choice)
  return <div className={'eqc-card' + (!on ? ' off' : missing ? ' need' : '')} data-i={index}>
    <div className="eqc-im" style={{ height: one ? 260 : 170 }}>
      <img src={figure.src || undefined} alt=""/>
      {!one && <input type="checkbox" checked={on} data-on="" aria-label={figure.name + ' 변환'}
        onChange={event => update({ on: event.currentTarget.checked })}/>}
      <span className="eqc-nm">{figure.name}</span>
    </div>
    <div className="eqc-ctl">
      <div className="eqc-row">
        <span className={'eqc-bx' + (on && !kind ? ' need' : '')} data-kind="">
          <button type="button" data-v="image" aria-pressed={kind === 'image'}
            onClick={() => update({ kind: 'image', method: '' })}>이미지</button>
          <button type="button" data-v="graph" aria-pressed={kind === 'graph'}
            onClick={() => update({ kind: 'graph' })}>그래프</button>
        </span>
        <span className={'eqc-bx' + (kind === 'graph' && missing ? ' need' : '')} data-method="" hidden={kind !== 'graph'}>
          <button type="button" data-v="redraw" aria-pressed={method === 'redraw'} title="편집 가능한 그래프로 다시 그림"
            onClick={() => update({ method: 'redraw' })}>다시 그리기</button>
          <button type="button" data-v="label" aria-pressed={method === 'label'} title="모양은 그대로, 라벨만 다시 살림"
            onClick={() => update({ method: 'label' })}>라벨만</button>
        </span>
      </div>
      <input className="eqc-req" data-req="" placeholder="요청 (선택) — 이 그림에만" maxLength={300}
        value={request} onChange={event => update({ request: event.currentTarget.value })}/>
    </div>
  </div>
}

type ConvertProps = { figures: readonly Picture[]; finish: (result: Result[] | null) => void }
export function QuickConvert({ figures, finish }: ConvertProps) {
  const root = useRef<HTMLDivElement>(null)
  const [choices, setChoices] = useState<Choice[]>(() => figures.map(() => ({ on: true, kind: '', method: '', request: '' })))
  const one = figures.length === 1
  const title = (one ? figures[0].name : '그림 ' + figures.length + '개') + ' 빠른 변환'
  const cols = Math.min(3, figures.length)
  const missing = choices.filter(undecided).length
  function update(index: number, patch: Partial<Choice>) {
    setChoices(current => current.map((choice, i) => i === index ? { ...choice, ...patch } : choice))
  }
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('[data-kind] button')
      ?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [])
  useLayoutEffect(() => {
    const doc = root.current!.ownerDocument
    const onKey = (event: KeyboardEvent) => {
      const cancel = event.key === 'Escape'
      if (!cancel && (event.key !== 'Enter' || event.isComposing || event.shiftKey)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      finish(cancel ? null : conversions(figures, choices))
    }
    doc.addEventListener('keydown', onKey, true)
    return () => doc.removeEventListener('keydown', onKey, true)
  }, [choices, figures, finish])
  const submit = () => finish(conversions(figures, choices))
  return <div ref={root} className="eqc-overlay" role="dialog" aria-modal="true" aria-label={title}
    onClick={event => { if (event.target === event.currentTarget) finish(null) }}>
    <div className="eqc-box" style={{ width: one ? 640 : Math.min(1180, 120 + cols * 340) }}>
      <div className="eqc-hd">{title}</div>
      <div className="eqc-cards" style={{ gridTemplateColumns: 'repeat(' + cols + ',1fr)' }}>
        {figures.map((figure, index) => <ConversionCard key={figure.id} index={index} one={one} figure={figure}
          choice={choices[index]} update={patch => update(index, patch)}/>)}
      </div>
      <div className="eqc-note" data-note="">
        {!one && missing > 0 && '정하지 않은 그림 ' + missing + '개 — 「모두 추천대로」는 비운 칸을 추천(이미지 변환 · 라벨 복원)으로 채웁니다'}
      </div>
      <div className="eqc-ft">
        <button type="button" className="eqc-bt" data-cancel="" onClick={() => finish(null)}>취소 Esc</button>
        <span style={{ flex: 1 }}/>
        {!one && <button type="button" className="eqc-bt" data-go="" onClick={submit}
          disabled={missing > 0 || !choices.some(choice => choice.on)}>이대로 변환</button>}
        <button type="button" className="eqc-bt pri" data-auto="" onClick={submit}>
          {one ? '빠른 변환 ↩' : '모두 추천대로 ↩'}
        </button>
      </div>
    </div>
  </div>
}

export function openQuickConvert(figures: readonly Picture[], { doc = document } = {}) {
  return openOverlay<Result[] | null>(doc, finish => <QuickConvert figures={figures} finish={finish}/>)
}
