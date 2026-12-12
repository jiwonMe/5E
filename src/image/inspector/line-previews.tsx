import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'

const directions = { end: '정방향', start: '역방향', both: '양끝', none: '없음' }
type Direction = keyof typeof directions
type Glyph = Direction | 'center' | 'centerLeft' | 'midInward' | 'wavy' | 'scaleBar' | 'length'
const presets = [
  ['solid', 'Solid'],
  ['arrow', 'Arrow'],
  ['middleArrow', 'Middle arrow'],
  ['midInward', 'Inward double arrow'],
  ['lengthArrow', 'Length arrow'],
  ['wavyArrow', '물결 화살표 (광자·전자기파)'],
  ['scaleBar', '축척 막대 (지도·현미경) — 다시 누르면 모양 순환'],
] as const
const dashPatterns: Record<string, string> = {
  점선1: '4 3', 점선2: '8 3', 점선3: '2 2', 일점쇄선: '9.6 2.4 1.2 2.4', 이점쇄선: '9.6 2.4 1.2 2.4 1.2 2.4',
}
const button: CSSProperties = {
  width: 40, height: 24, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', border: '1px solid var(--border)', borderRadius: 6,
  background: 'var(--bg-input)', color: 'var(--text-primary)',
}

function Preview({ children }: { children: ReactNode }) {
  return <svg width="40" height="24" viewBox="0 0 40 24">{children}</svg>
}

export function ArrowPreview({ glyph, dimension }: { glyph: Glyph, dimension?: string }) {
  if (glyph === 'scaleBar') return <Preview>
    <line x1="6" y1="14" x2="34" y2="14" stroke="#888" strokeWidth="1.5" />
    <line x1="6" y1="10" x2="6" y2="18" stroke="#888" strokeWidth="1.5" />
    <line x1="34" y1="10" x2="34" y2="18" stroke="#888" strokeWidth="1.5" />
    <line x1="12" y1="6" x2="28" y2="6" stroke="#bbb" strokeWidth="1.5" />
  </Preview>
  const both = glyph === 'both' || glyph === 'length'
  return <Preview>
    {glyph === 'wavy'
      ? <path d="M4 12 q2.7 -4.5 5.3 0 q2.7 4.5 5.3 0 q2.7 -4.5 5.3 0 q2.7 4.5 5.3 0 L30 12"
          fill="none" stroke="#888" strokeWidth="1.5" strokeLinecap="round" />
      : <line x1={glyph === 'start' ? 10 : 4} y1="12" x2={glyph === 'end' ? 30 : 36} y2="12"
          stroke="#888" strokeWidth="1.5" />}
    {(both || glyph === 'start') && <polygon points="10,8 4,12 10,16" fill="#888" />}
    {(both || glyph === 'end' || glyph === 'wavy') && <polygon points="30,8 36,12 30,16" fill="#888" />}
    {glyph === 'center' && <polygon points="14,8 20,12 14,16" fill="#888" />}
    {glyph === 'centerLeft' && <polygon points="26,8 20,12 26,16" fill="#888" />}
    {glyph === 'midInward' && <>
      <polygon points="11,8 17,12 11,16" fill="#888" />
      <polygon points="29,8 23,12 29,16" fill="#888" />
    </>}
    {glyph === 'length' && (dimension === 'leftBar' || dimension === 'bothBars') &&
      <line x1="4" y1="6" x2="4" y2="18" stroke="#888" strokeWidth="1.5" />}
    {glyph === 'length' && (dimension === 'rightBar' || dimension === 'bothBars') &&
      <line x1="36" y1="6" x2="36" y2="18" stroke="#888" strokeWidth="1.5" />}
  </Preview>
}

function Buttons({ label, children }: { label: string, children: ReactNode }) {
  return <>
    <label className="insp-field-label">{label}</label>
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{children}</div>
  </>
}

export function linePreviewState(object?: {
  type: string, arrowHead?: string, arrowVariant?: string, dimensionVariant?: string
}) {
  const head = object?.arrowHead
  const direction: Direction = head === 'start' || head === 'end' || head === 'both' ? head : 'none'
  const variant = object?.arrowVariant
  const arrow: Direction = variant === 'right' ? 'end' : variant === 'left' ? 'start' : variant === 'both' ? 'both'
    : direction === 'none' ? 'end' : direction
  return { direction, arrow, left: variant === 'left', dimension: object?.dimensionVariant }
}

function row(lite?: string) {
  const element = document.createElement('div')
  element.className = 'insp-row'
  if (lite) element.dataset.liteControl = lite
  return element
}

export function linePreviews(dashes: readonly { label: string }[]) {
  const arrowRow = row('arrow-direction'), lineModeRow = row(), dashRow = row('line-style')
  const lineModeBtnEls: Record<string, HTMLButtonElement> = {}
  const _dashBtnEls: HTMLButtonElement[] = []
  const controls = {
    arrowRow, lineModeRow, dashRow, lineModeBtnEls, _dashBtnEls,
    arrowBtn: null as HTMLButtonElement | null, partialDashBtn: null as HTMLButtonElement | null,
  }
  function render({ direction, arrow, left, dimension }: ReturnType<typeof linePreviewState>) {
    const icons: Record<typeof presets[number][0], Glyph> = {
      solid: 'none', arrow, middleArrow: left ? 'centerLeft' : 'center', midInward: 'midInward',
      lengthArrow: 'length', wavyArrow: 'wavy', scaleBar: 'scaleBar',
    }
    return <>
      {createPortal(<Buttons label="화살표">
        <button ref={el => { controls.arrowBtn = el }} style={button} title={directions[direction]}
          aria-label={'화살표 방향: ' + directions[direction]}><ArrowPreview glyph={direction} /></button>
      </Buttons>, arrowRow)}
      {createPortal(<Buttons label="화살표 종류">
        {presets.map(([value, label]) => <button key={value} title={label} aria-label={label}
          ref={el => { if (el) lineModeBtnEls[value] = el }} style={button}>
          <ArrowPreview glyph={icons[value]} dimension={dimension} />
        </button>)}
      </Buttons>, lineModeRow)}
      {createPortal(<Buttons label="선 종류">
        {dashes.map(({ label }, i) => <button key={label} title={label} style={button}
          ref={el => { if (el) _dashBtnEls[i] = el }}>
          <Preview><line x1="2" y1="12" x2="38" y2="12" stroke="#888" strokeWidth="2"
            strokeDasharray={dashPatterns[label]} /></Preview>
        </button>)}
        <button title="부분 점선" style={button} ref={el => { controls.partialDashBtn = el }}>
          <Preview>
            <line x1="2" y1="12" x2="20" y2="12" stroke="#888" strokeWidth="2" />
            <line x1="20" y1="12" x2="38" y2="12" stroke="#888" strokeWidth="2" strokeDasharray="3 3" />
          </Preview>
        </button>
      </Buttons>, dashRow)}
    </>
  }
  return { controls, render }
}
