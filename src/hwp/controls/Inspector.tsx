import { PropertyContext, type Fields, type InspectorEvents, type Pane } from './Fields'
import { Icon } from './Icon'
import { TextPane, TablePane, PicturePane, PagePane, SimpleTextPane, SimplePicturePane } from './Panes'
import { mountView, SimpleSwitch } from './shared'

const panes = [
  ['text', '글자·문단', TextPane], ['table', '표', TablePane],
  ['pic', '그림', PicturePane], ['page', '쪽', PagePane],
] as const

const description = {
  text: ['글자', '문단 안에 커서가 있음'], table: ['표', '표 칸 안에 커서'],
  pic: ['그림', '그림을 골랐음'], page: ['쪽', '쪽 전체 설정'],
}

type State = {
  pane: Pane
  sub?: string
  simple: boolean
  marks: boolean
  fields: Fields
}

export function Inspector({ state, events }: { state: State; events: InspectorEvents }) {
  const { pane, sub, simple, marks, fields } = state
  const brief = simple && (pane === 'text' || pane === 'pic')
  const [title, subtitle] = description[pane]
  return <>
    <div className="ei-top">
      <div className="ei-what"><b data-ei-title="">{title}</b><span data-ei-sub="">{sub || subtitle}</span><SimpleSwitch simple={simple} /></div>
      <div className="ei-seg" role="tablist">
        {panes.map(([id, label]) =>
          <button type="button" role="tab" key={id} data-ei-pane={id} aria-pressed={pane === id} aria-selected={pane === id}
            onClick={() => events.onTab(id)}>{label}</button>)}
      </div>
    </div>
    <div className="ei-body">
      <PropertyContext.Provider value={{ ...fields, ...events }}>
        <div className="ei-simple" data-ei-simple-panel="text" hidden={!simple || pane !== 'text'}><SimpleTextPane /></div>
        <div className="ei-simple" data-ei-simple-panel="pic" hidden={!simple || pane !== 'pic'}><SimplePicturePane /></div>
        {panes.map(([id, , Content]) =>
          <div key={id} className="ei-pane" data-ei-panel={id} hidden={brief || pane !== id}>
            <Content />
            <div className="ei-sec">
              <button type="button" className="el-more" data-ei-more="" onClick={e => events.onMore(e.currentTarget)}
                title="이 칸의 나머지 기능(모양 복사·형광펜 지우기·표 넣기·머리 줄 음영·그림 나란히 등)">⋯ 더 보기</button>
            </div>
          </div>)}
      </PropertyContext.Provider>
    </div>
    <div className="ei-foot">
      <button type="button" className="ei-ghost" data-exam-fx="symbols" onClick={e => events.onFx('symbols', e.currentTarget)} title="특수기호 창: 기출 3년 빈도로 고른 첫 줄 16칸 + 묶음 탭"><Icon name="omega" /> 문자표</button>
      <button type="button" className="ei-ghost exam-marks-toggle" data-exam-marks="" aria-pressed={marks} onClick={events.onMarks}
        title="조판 부호 — 고정 띄어쓰기 빨간 V · 내어쓰기·여백 초록 선 (화면에만)">조판 부호 보기</button>
    </div>
  </>
}

export function mountHwpInspector(host: HTMLElement, events: InspectorEvents) {
  const render = mountView<State>(host, state => <Inspector state={state} events={events} />)
  return (state: State) => {
    host.dataset.simple = state.simple ? '1' : '0'
    render(state)
  }
}
