import { useState } from 'react'
import { Icon } from './Icon'
import { mountView, Section, SimpleSwitch } from './shared'
import { AUTOMATE, INSERT, MODES, MODE_TOOLS, type ToolMode } from './toolItems'

type SideTab = 'figs' | 'outline'
type Events = {
  onMode: (mode: ToolMode) => void
  onSideTab: (tab: SideTab) => void
  onMore: (anchor: HTMLButtonElement, mode: ToolMode) => void
  onAction: (action: string) => void
  onTool: (index: number, anchor: HTMLButtonElement) => void
  onFx: (kind: 'check' | 'capture', anchor: HTMLButtonElement) => void
}

type State = {
  simple: boolean
  mode: ToolMode
  revision: number
  items: readonly (readonly [label: string, title: string, ...unknown[]])[]
}

function Tiles({ items, onAction }: { items: typeof AUTOMATE | typeof INSERT; onAction: Events['onAction'] }) {
  return <div className="ei-tiles">
    {items.map(([key, label, title, icon]) => <button type="button" className="ei-cb" key={key} data-el-act={key}
      title={title} onClick={() => onAction(key)}><Icon name={icon} /><span>{label}</span></button>)}
  </div>
}

export function Tools({ state, events }: { state: State; events: Events }) {
  const [side, setSide] = useState<SideTab>('figs')
  const { simple, mode, items } = state
  function changeSide(next: SideTab) {
    setSide(next)
    events.onSideTab(next)
  }
  return <>
    <div className="ei-top el-top">
      <div className="el-simple-head"><b>문서의 그림</b><SimpleSwitch simple={simple} /></div>
      <button type="button" className="el-new" data-el-act="new" onClick={() => events.onAction('new')}><Icon name="plus" />새 시험지</button>
      <div className="ei-seg el-seg" role="tablist">
        {MODES.map(([key, label]) =>
          <button key={key} type="button" role="tab" data-exam-ltab={key} aria-pressed={mode === key} aria-selected={mode === key}
            onClick={() => events.onMode(key)}>{label}</button>)}
      </div>
      <p className="el-note" data-el-note="">{MODES.find(([id]) => id === mode)?.[2]}</p>
    </div>
    <div className="ei-body el-body">
      <Section title="내용 넣기" hint="밖에서 가져오기">
        <Tiles items={INSERT} onAction={events.onAction} />
        <button type="button" className="el-more" data-el-act="palette" onClick={() => events.onAction('palette')}>조판 팔레트로 가기 ↓</button>
      </Section>
      <Section title="자동 다듬기" hint="고른 곳에 적용"><Tiles items={AUTOMATE} onAction={events.onAction} /></Section>
      <div className="exam-side-tabs" role="tablist">
        <button type="button" role="tab" data-side-tab="figs" aria-selected={side === 'figs'} onClick={() => changeSide('figs')}>그림</button>
        <button type="button" role="tab" data-side-tab="outline" aria-selected={side === 'outline'} onClick={() => changeSide('outline')}>문항</button>
      </div>
      {/* 그림 목록과 팔레트의 호스트는 탭을 바꿔도 그대로 둔다. */}
      <div className="ei-sec el-figs-slot" hidden={side !== 'figs'} />
      <div className="ei-sec el-mode">
        <h4 data-el-modetitle="">{MODE_TOOLS[mode]}<em>지금 모드</em></h4>
        <div key={state.revision} className="ei-tiles" data-el-modetools="">
          {items.map(([label, title], i) =>
            <button type="button" key={title} className="ei-cb plain" data-el-i={i} title={title}
              onClick={e => events.onTool(i, e.currentTarget)}><span>{label}</span></button>)}
        </div>
        <button type="button" className="el-more" data-el-more="" onClick={e => events.onMore(e.currentTarget, mode)}
          title="이 모드의 나머지 기능(문항을 그림으로·고른 문항만 새 파일로·글상자·각주 등)">⋯ 더 보기</button>
      </div>
      <div className="ei-sec el-outline-slot" hidden={side !== 'outline'} />
      <div className="ei-sec el-palette-slot" />
    </div>
    <div className="ei-foot">
      <button type="button" className="ei-ghost" data-exam-fx="check" onClick={e => events.onFx('check', e.currentTarget)} title="조판 점검: 넓은 그림·표, 흐린 그림, 빈칸, 번호 빠짐을 찾아 목록으로"><Icon name="check" /> 점검</button>
      <button type="button" className="ei-ghost" data-exam-fx="capture" onClick={e => events.onFx('capture', e.currentTarget)} title="고른 부분을 양식(조각)으로 저장 → 팔레트 「템플릿」에 담김"><Icon name="save" /> 양식 저장</button>
    </div>
  </>
}

export function mountHwpTools(host: HTMLElement, events: Events) {
  const render = mountView<State>(host, state => <Tools state={state} events={events} />)
  return (state: State) => {
    host.dataset.simple = state.simple ? '1' : '0'
    render(state)
  }
}
