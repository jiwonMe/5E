import type { CSSProperties, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Button, CommandContext, type Block, type Command } from './common'
import { mountView } from '../shared'

const icons = {
  settings: <><path d="M4 5h12M4 10h12M4 15h12" /><circle cx="7" cy="5" r="2" fill="var(--bg-panel)" /><circle cx="13" cy="10" r="2" fill="var(--bg-panel)" /><circle cx="8" cy="15" r="2" fill="var(--bg-panel)" /></>,
  search: <><circle cx="8" cy="8" r="5" /><path d="m12 12 5 5" /></>,
  help: <><circle cx="10" cy="10" r="8" /><path d="M8 7a2 2 0 1 1 3 2l-1 1m0 3v.2" /></>,
  undo: <path d="m6 4-4 4 4 4M2 8h10a5 5 0 0 1 0 10" />,
  redo: <path d="m14 4 4 4-4 4M18 8h-10a5 5 0 0 0 0 10" />,
}

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}

function blockStyle({ row, col, rows, span, color }: Block): CSSProperties {
  const style = { gridColumn: col + 1 + '/span ' + span, gridRow: row + 1 + '/span ' + rows }
  if (!color || !/^#[\da-f]{6}$/i.test(color)) return style
  const [r, g, b] = color.slice(1).match(/../g)!.map(value => {
    const c = parseInt(value, 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const ink = r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000000' : '#ffffff'
  return { ...style, '--block-color': color, '--block-ink': ink } as CSSProperties
}

type Tab = { name: string; cols: number; blocks: Block[] }
type State = { tab: Tab; main: Tab; tabs: Tab[]; next: number; editing: boolean }
type Events = {
  dispatch: Command
  label: (block: Block) => string
  select: (name: string) => void
  execute: (block: Block) => void
  edit: (block: Block) => void
  add: () => void
}

export function PaletteDock({ state, events }: { state: State; events: Events }) {
  const { tab, tabs, main, next, editing } = state
  return <CommandContext.Provider value={events.dispatch}>
    <div className="palette-toolbar">
      <h2>조판 팔레트</h2>
      <Button action="search" title="통합 찾기" aria-label="물감 통합 찾기"><Icon name="search" /></Button>
      <Button action="manager" title="팔레트·물감 설정" aria-label="팔레트와 물감 설정"><Icon name="settings" /></Button>
      <Button action="help" title="사용법" aria-label="팔레트 사용법"><Icon name="help" /></Button>
    </div>
    <div className="palette-common" aria-label="공통 도구">
      {main.blocks.map(b => <Button key={b.id} action="common" data-common={b.id}>{events.label(b)}</Button>)}
    </div>
    <label className="palette-tab-select"><span className="palette-visually-hidden">사용할 팔레트</span>
      <select data-palette-tab="" value={tab.name} onChange={e => events.select(e.currentTarget.value)}>
        {tabs.map(t => <option key={t.name}>{t.name}</option>)}
      </select>
    </label>
    <div className="palette-grid" data-grid="" style={{ '--palette-cols': tab.cols } as CSSProperties}
      aria-label={tab.name + ' 물감'} onContextMenu={e => {
        if (e.defaultPrevented) return
        e.preventDefault()
        events.add()
      }}>
      {tab.blocks.map(b => {
        const label = events.label(b)
        return <button key={b.id} type="button" data-block={b.id} draggable={editing || undefined}
          className={b.type === 'builtin' ? 'palette-block palette-tool' : 'palette-block'}
          style={blockStyle(b)} title={label} aria-label={label}
          onContextMenu={e => { e.preventDefault(); events.edit(b) }}
          onClick={e => { if (!(e.target as Element).closest('.palette-resize')) events.execute(b) }}>
          <span>{label}</span>{b.type === 'stack' && <small>겹치기</small>}
          {editing && <i className="palette-resize" aria-label="크기 조절" />}
        </button>
      })}
    </div>
    <div className="palette-shortcuts">
      <Button action="document-undo" aria-label="문서 실행 취소" title="문서 실행 취소"><Icon name="undo" /></Button>
      <Button action="document-redo" aria-label="문서 다시 실행" title="문서 다시 실행"><Icon name="redo" /></Button>
      <Button action="markdown">마크다운 입력</Button>
      <Button action="number" title={'다음 문항 번호 ' + next}>문항 번호</Button>
    </div>
  </CommandContext.Provider>
}

export function mountHwpPalette(host: HTMLElement, events: Events) {
  return mountView<State | { error: string }>(host, state => 'error' in state
    ? <p role="alert">팔레트 설정을 열지 못했습니다. {state.error}</p>
    : <PaletteDock state={state} events={events} />)
}

// 설정 창과 조각 편집 줄은 닫을 때 해당 React 루트도 함께 정리한다.
export function mountTemporary<T>(host: HTMLElement, view: (value: T) => ReactNode) {
  const root = createRoot(host)
  return {
    render: (value: T) => flushSync(() => root.render(view(value))),
    dispose() { root.unmount(); host.remove() },
  }
}

export function mountPaletteEditBar(host: HTMLElement, name: string, onSave: () => void, onCancel: () => void) {
  const view = mountTemporary<void>(host, () => <>
    <strong>{name} · 조각 편집</strong>
    <Button action="content-save" onClick={onSave}>수정 저장하고 돌아가기</Button>
    <Button action="content-cancel" onClick={onCancel}>돌아가기</Button>
  </>)
  view.render()
  return view.dispose
}
