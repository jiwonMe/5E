import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { renderToString } from 'react-dom/server'
import { editorCommands, type EditorServices, type ImageState } from './application/editor'
import { gridInterval, pageSelector, zoomShortcut } from './domain/view'
import { ImageEditor } from './presentation/editor'
import { ImageWorkbench } from './presentation/workbench'
import { workbenchModel } from './presentation/results'

function fixture() {
  const state: ImageState = {
    activeTool: 'V',
    activePageId: 'a',
    pages: [{ id: 'a', name: '한 장' }],
    autoSnap: true,
    undoStack: [],
    redoStack: [],
    grid: { visible: false, interval: 10, opacity: 0.2 },
    viewBox: { x: 0, y: 0, w: 100, h: 100 },
  }
  const saved = new Map<string, string>()
  let cleared = 0
  const services: EditorServices = {
    state: {
      get: () => state,
      update: (action) => action(state),
      subscribe: () => () => {},
    },
    storage: { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) },
    clearGuides: () => {
      cleared++
    },
    isLite: () => false,
  }
  return { services, state, saved, cleared: () => cleared }
}

test('그림과 AI 작업실의 초기 화면은 동일한 컴포넌트로 재현되며 호스트 ID가 겹치지 않는다', () => {
  const index = readFileSync('index.html', 'utf8')
  const app = renderToString(<ImageEditor />)
  const bench = renderToString(<ImageWorkbench />)
  assert.ok(index.includes('<div class="app">' + app + '</div>'))
  assert.ok(index.includes(bench))
  const ids = [...(app + bench).matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(new Set(ids).size, ids.length)
  for (const id of [
    'canvas',
    'scene',
    'inspector',
    'tool-list',
    'page-tab-bar',
    'ai-version-list',
    'ai-image-title',
  ]) {
    assert.ok(ids.includes(id), id)
  }
})

test('도형 편집에는 탭 참조를 유지하고 이름·한글 연결·순서 변화는 즉시 반영한다', () => {
  const { state } = fixture()
  const read = pageSelector()
  const first = read(state)
  state.viewBox.w = 50
  assert.equal(first, read(state))
  const page = state.pages![0]
  page.name = '바꾼 이름'
  assert.equal(first[0].name, '한 장')
  assert.equal(read(state)[0].name, page.name)
  page.meta = { examLink: {}, examRevisionId: '1' }
  assert.equal(read(state)[0].linked, true)
  delete page.meta.examLink
  assert.equal(read(state)[0].linked, false)
  state.pages!.unshift({ id: 'b', name: '앞장' })
  assert.deepEqual(
    read(state).map((tab) => tab.id),
    ['b', 'a'],
  )
  state.pages!.reverse()
  assert.deepEqual(
    read(state).map((tab) => tab.id),
    ['a', 'b'],
  )
})

test('자동 스냅을 끌 때만 안내선을 지우고 다음 실행에서 환경설정을 복원한다', () => {
  const { state, services, saved, cleared } = fixture()
  const command = editorCommands(services)
  command.toggleSnap()
  assert.equal(cleared(), 1)
  assert.equal(saved.get('5e.autoSnap'), 'false')
  state.autoSnap = true
  command.restoreSnap()
  assert.equal(state.autoSnap, false)
  command.toggleSnap()
  assert.equal(state.autoSnap, true)
  assert.equal(cleared(), 1)
})

test('환경설정 접근 실패는 편집을 막지 않고 오류가 난 문서의 변경은 호출자에게 알린다', () => {
  const { state, services } = fixture()
  const unavailable = () => {
    throw new Error('저장 불가')
  }
  services.storage = { getItem: unavailable, setItem: unavailable }
  const command = editorCommands(services)
  command.saveCollapsed('tools', true)
  assert.equal(command.collapsed('tools', false), true)
  command.restoreSnap()
  assert.equal(state.autoSnap, true)
  command.toggleSnap()
  assert.equal(state.autoSnap, false)
  services.state.update = unavailable
  assert.throws(command.toggleGrid, /저장 불가/)
})

test('격자 간격이 0이 되는 입력을 막고 Lite에서는 격자를 열지 않는다', () => {
  const { services, state } = fixture()
  const command = editorCommands(services)
  for (const n of [NaN, 0, -100, 0.25, 12]) {
    command.setGrid('interval', n)
    assert.ok(state.grid.interval >= 1)
  }
  assert.equal(gridInterval(NaN), 10)
  assert.equal(gridInterval(-10), 1)
  command.setGrid('opacity', 0)
  assert.equal(state.grid.opacity, 0)
  services.isLite = () => true
  command.toggleGrid()
  assert.equal(state.grid.visible, false)
})

test('확대와 맞춤의 단축키를 운영체제 표기에 맞춘다', () => {
  assert.equal(zoomShortcut('Mod+=', true), '⌘+')
  assert.equal(zoomShortcut('Shift+1', true), '⇧1')
  assert.equal(zoomShortcut('Mod+-', false), 'Ctrl+−')
})

test('새 AI 작업실은 원본 선택과 결과를 공유하지 않고 닫은 구독자를 부르지 않는다', () => {
  const a = workbenchModel(),
    b = workbenchModel()
  let changes = 0
  const detach = a.sources.subscribe(() => {
    changes++
  })
  const source = { visible: true, options: [{ value: 'a', label: '원본' }], selected: 'a', pick: () => {} }
  a.sources.show(source)
  assert.equal(a.sources.read(), source)
  assert.equal(b.sources.read(), null)
  detach()
  a.sources.show({ ...source, selected: 'b' })
  assert.equal(changes, 1)
})
