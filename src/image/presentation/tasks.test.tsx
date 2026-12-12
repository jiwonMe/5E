import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { TaskList, TaskNumbers, type TaskNavigation } from './tasks'
import { workbenchModel } from './results'

type Row = TaskNavigation['rows'][number]
const noop = () => {}
const first: Row = {
  scope: 'a', id: 'task-0', title: '그림 <1>', state: 'completed', stateLabel: '변환 완료 · 새 결과',
  hint: '앱 삭제', timing: '1:02', linked: true, warning: false, attention: true, selected: true,
  thumbnail: 'data:image/png;base64,AA==', batchSelected: true, disabled: false,
  actions: { choose: noop, toggle: noop, selectAll: noop, menu: noop, remove: noop, job: async () => {} },
}
const initial: TaskNavigation = {
  rows: [first], graph: false, selectedCount: 1, locked: false, readOnly: false, issue: '',
  shortcut: '⌘N', add: noop, selectAll: noop, clear: noop,
}
const draw = (patch: Partial<TaskNavigation> = {}) =>
  renderToStaticMarkup(<TaskList data={{ ...initial, ...patch }} />)

test('작업 목록은 연결 상태와 새 결과를 표시하고 목록 끝에 한 번만 추가 단추를 둔다', () => {
  const html = draw()
  assert.match(html, /ai-task-tab is-exam-linked is-on is-batch-selected/)
  assert.match(html, /data-ai-tab-select-all="" aria-pressed="true"/)
  assert.match(html, /aria-label="그림 &lt;1&gt; · 변환 완료 · 새 결과"/)
  assert.match(html, /ai-task-tab-thumb" src="data:image\/png;base64,AA=="/)
  assert.match(html, /ai-task-tab-time">1:02<\/small><small class="ai-result-notice">새 결과/)
  assert.match(html, /data-ai-selection-count="">1개 선택/)
  assert.equal(html.split('data-ai-task-add=').length, 2)
  assert.ok(html.indexOf('data-ai-task-add=') > html.indexOf('data-tab-id='))
})

test('서로 다른 작업대의 같은 번호를 구분하고 대기와 실패에 맞는 동작을 제공한다', () => {
  const html = draw({ rows: [
    { ...first, jobId: 'job-1', jobState: 'queued', timing: '잘못된 경과 시간' },
    { ...first, scope: 'b', jobId: 'job-2', jobState: 'failed', selected: false, batchSelected: false },
  ], issue: '연결 상태 확인' })
  assert.match(html, /data-ai-workspace-link="a"/)
  assert.match(html, /data-ai-workspace-link="b"/)
  assert.match(html, /data-ai-tab-select-all="" aria-pressed="false"/)
  assert.doesNotMatch(html, /잘못된 경과 시간/)
  assert.match(html, />실행 대기<\/small>/)
  assert.match(html, /data-ai-workspace-job-action="cancel"/)
  assert.match(html, /data-ai-workspace-job-action="retry"/)
  assert.match(html, /<p role="alert">연결 상태 확인<\/p>/)
})

test('그래프 작업대와 읽기 전용 작업대의 편집 제어를 분리한다', () => {
  const graph = draw({ graph: true })
  assert.match(graph, /그래프 작업대에 새 그래프를 추가합니다 · ⌘N/)
  assert.match(graph, /＋ 그래프 추가/)
  const shared = draw({ readOnly: true })
  assert.doesNotMatch(shared, /data-ai-task-add=/)
  assert.match(shared, /data-ai-tab-clear="" disabled=""/)
  assert.match(shared, /data-ai-tab-select-all="" disabled=""/)
  assert.doesNotMatch(shared, /ai-task-tab-select" disabled/)
})

test('작업대별 목록 상태와 구독은 작업을 전환해도 독립적이다', () => {
  const firstView = workbenchModel().tasks
  const other = workbenchModel().tasks
  let updates = 0
  const stop = firstView.subscribe(() => { updates++ })
  firstView.show(initial)
  other.show({ ...initial, rows: [] })
  assert.equal(firstView.read()?.rows.length, 1)
  assert.equal(other.read()?.rows.length, 0)
  stop()
  firstView.show({ ...initial, issue: '일시 중지' })
  assert.equal(updates, 1)
})

test('접힌 목록도 원본과 같은 작업 상태에서 순번과 진행 표시를 그린다', () => {
  const data = { ...initial, rows: [first, { ...first, scope: 'b', state: 'busy' as const, selected: false }] }
  const mini = renderToStaticMarkup(<TaskNumbers data={data} />)
  assert.match(mini, /ai-task-mini-tab is-on" data-ai-mini-tab-id="task-0" aria-current="true"/)
  assert.match(mini, />1<\/button>/)
  assert.match(mini, />2<i class="ai-task-mini-dot"/)
  assert.equal(mini.split('ai-task-mini-dot').length, 2)
  assert.match(mini, /ai-task-mini-add/)
  assert.doesNotMatch(mini, /ai-task-tab-thumb|data:image/)
  assert.doesNotMatch(renderToStaticMarkup(<TaskNumbers data={{ ...data, readOnly: true }} />), /ai-task-mini-add/)
})
