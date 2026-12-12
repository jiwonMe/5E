import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { runSync } from 'effect/Effect'
import { inspectorActions } from './actions'
import type { InspectorPorts } from './actions'
import { inspectDrawing, scienceSections } from './model'
import type { Drawing, DrawingObject } from './model'
import { InspectorPanel } from './panel'
import { readStyles } from './style'
import { createScienceForm, ScienceFields } from './science'

function fixture(objects: DrawingObject[]) {
  const drawing: Drawing = {
    objects, selectedIds: objects.map(o => o.id), groups: [], undoStack: [], redoStack: [],
    layers: [{ id: 1, name: '바닥' }, { id: 2, name: '앞면' }], activeLayerId: 1,
    artboard: { w: 90, h: 60 },
  }
  const ports: InspectorPorts = {
    state: { get: () => drawing, update: write => write(drawing) },
    cloneObjects: structuredClone, newGroupId: () => 'group',
    pushBoardHistory: s => s.undoStack.push('artboard'),
    keys: { group: '⌘G', ungroup: '⇧⌘G', undo: '⌘Z' },
    compare() {}, cutout() {}, arrange() {},
    describe: objects => ({ units: objects.length, total: objects.length, text: '' }),
    style: {
      fonts: [{ css: 'serif', label: '명조' }], colors: [{ level: 0, hex: '#000' }],
      defaultFont: 'serif', defaultSize: 4, minSize: 6, letterSpacing: [-0.1, 0.5], widthScale: [70, 150],
      ptToMm: pt => pt / 3, mmToPt: mm => mm * 3, resolve: o => o,
      runStyle: o => ({ fontSize: o.fontSize }), editLabel() {},
      applies: (o, _, ids) => ids.length <= 1 || !o.locked,
    },
  }
  const actions = inspectorActions(ports)
  const inspect = () => inspectDrawing(drawing)
  function render() {
    const { panel, selected } = inspect()
    return renderToStaticMarkup(<InspectorPanel panel={panel} selection={ports.describe(selected)}
      actions={actions} editors={new Map()} styles={readStyles(ports.style, panel, selected)} />)
  }
  return { drawing, actions, inspect, render }
}

test('속성 칸은 편집기 순서와 레이어 앞뒤를 유지하고 문서 이름을 텍스트로 출력한다', () => {
  const { drawing, render } = fixture([])
  drawing.layers[0].name = '<바닥>'
  const html = render()
  assert.equal(html.match(/<details\b/g)?.length, 41)
  assert.ok(html.indexOf('data-insp-arrange') < html.indexOf('insp-bg-section'))
  assert.ok(html.indexOf('앞면') < html.indexOf('&lt;바닥&gt;'))
  for (const [, title] of scienceSections) assert.ok(html.includes(title))
})

test('도형·선·글꼴·과학 칸은 선택과 이미지 편집 상태에 따라 전환된다', () => {
  const { drawing, inspect } = fixture([{ id: 'a', type: 'polyline' }])
  assert.equal(inspect().panel.fill, false)
  drawing.objects[0].closed = true
  assert.equal(inspect().panel.fill, true)
  drawing.objects[0].type = 'text'
  assert.equal(inspect().panel.text, true)
  assert.equal(inspect().panel.line, false)
  for (const [type] of scienceSections) {
    drawing.objects[0].type = type
    assert.equal(inspect().panel.type, type)
  }
  drawing.imageEditSession = {}
  assert.equal(inspect().panel.type, '')
  assert.equal(inspect().panel.protect, false)
  drawing.imageEditSession = null
  drawing.selectedIds = []
  assert.equal(inspect().panel.board, true)
})

test('묶기·분리·보호는 명령 실행 시 선택을 읽으며 잠금과 이력을 지킨다', () => {
  const { drawing, inspect, actions } = fixture([
    { id: 1, type: 'rect', positionLocked: true }, { id: 2, type: 'line' }, { id: 3, type: 'rect', locked: true },
  ])
  assert.equal(inspect().panel.mixedPosition, true)
  runSync(actions.group)
  assert.deepEqual(drawing.groups[0].memberIds, [1, 2])
  assert.equal(drawing.objects[2].groupId, undefined)
  drawing.selectedIds = [1, 2]
  assert.equal(inspect().panel.grouped, true)
  assert.equal(inspect().panel.geometry, true)
  assert.equal(inspect().panel.protect, false)
  drawing.targetedId = 2
  assert.equal(inspect().panel.ungroup, true)
  assert.equal(inspect().panel.line, false)
  runSync(actions.ungroup)
  runSync(actions.protect('locked', true))
  runSync(actions.protect('locked', true))
  assert.equal(inspect().panel.locked, true)
  assert.equal(drawing.undoStack.length, 3)
})

test('레이어 선택과 아트보드 변경은 도형 좌표와 개별 잠금을 건드리지 않는다', () => {
  const { drawing, actions } = fixture([{ id: 'x', type: 'rect', locked: true }])
  runSync(actions.toggleLayer(2))
  runSync(actions.renameLayer(2, '  라벨  '))
  assert.equal(drawing.activeLayerId, 1)
  assert.equal(drawing.layers[1].visible, false)
  assert.equal(drawing.layers[1].name, '라벨')
  runSync(actions.activateLayer(2))
  assert.deepEqual(drawing.selectedIds, [])
  runSync(actions.resize(0, 201))
  runSync(actions.resize(10, 200))
  assert.deepEqual(drawing.artboard, { w: 10, h: 200 })
  assert.deepEqual(drawing.undoStack, ['artboard'])
  assert.equal(drawing.objects[0].locked, true)
})

test('이미지 관리는 한 곳에서만 제공하고 임시 원본은 도형 입력 칸을 열지 않는다', () => {
  const { drawing, inspect, render } = fixture([{ id: 'i', type: 'image', mode: 'edit' }])
  assert.equal(render().match(/class="modal-btn smart-cutout-start"/g)?.length, 1)
  assert.ok(inspect().panel.geometry)
  drawing.selectedIds = ['image-edit-session']
  drawing.imageEditSession = { id: 'image-edit-session' }
  const { panel } = inspect()
  assert.equal(panel.geometry, false)
  assert.equal(panel.line, false)
  assert.equal(panel.images.length, 1)
  assert.equal(panel.images[0].id, 'i')
  assert.doesNotMatch(render(), />이미지<\/summary>/)
})

test('이미지 잠금과 투명도 변경은 선택과 별개로 처리하며 드래그는 한 번만 기록한다', () => {
  const { drawing, actions, inspect } = fixture([
    { id: 'image', type: 'image', mode: 'background', locked: true, aiReviewDraft: true, opacity: 1 },
    { id: 'label', type: 'text', aiParentImageId: 'image' },
  ])
  drawing.selectedIds = ['label']
  assert.equal(inspect().panel.review, true)
  runSync(actions.imageLock('image', 'imageSelectionLocked', false))
  assert.deepEqual(drawing.selectedIds, ['image'])
  assert.equal(drawing.objects[0].locked, false)
  const before = runSync(actions.snapshot)
  runSync(actions.opacity('image', 0.7))
  runSync(actions.opacity('image', 0.5))
  runSync(actions.commitSnapshot(before))
  assert.equal(drawing.objects[0].opacity, 0.5)
  assert.equal(before[0].opacity, 1)
  assert.equal(drawing.undoStack.length, 2)
  runSync(actions.remove('image'))
  assert.deepEqual(drawing.selectedIds, [])
  assert.equal(inspect().panel.images.length, 0)
})

test('여러 개의 글꼴 편집은 잠긴 항목과 도형을 건너뛰고 텍스트 런도 갱신한다', () => {
  const { actions, drawing, inspect } = fixture([
    { id: 'a', type: 'text', text: '가', fontSize: 3 },
    { id: 'b', type: 'text', text: '나', fontSize: 4, locked: true },
    { id: 'c', type: 'rect' },
  ])
  assert.equal(inspect().panel.multiText, true)
  runSync(actions.applyText({ fontSize: 5 }))
  assert.deepEqual(drawing.objects.map(o => o.fontSize), [5, 4, undefined])
  assert.deepEqual(drawing.objects[0].textRuns, [{ text: '가', style: { fontSize: 5 } }])
  assert.equal(drawing.undoStack.length, 1)
})

test('과학 입력은 선택지의 저장값과 이름, 수치 범위, 단위와 안내를 보존한다', () => {
  const form = createScienceForm({
    direction: { type: 'select', label: '방향', options: [['horizontal', '가로로 자르기']] },
    gap: { type: 'number', label: '두 줄 간격', min: 0.1, step: 0.1, unit: 'mm', title: '줄 사이의 거리' },
    visible: { type: 'checkbox', label: '라벨 표시' },
  })
  const html = renderToStaticMarkup(<ScienceFields form={form} />)
  assert.match(html, /value="horizontal">가로로 자르기/)
  assert.match(html, /title="줄 사이의 거리"/)
  assert.match(html, /min="0.1" step="0.1"/)
  assert.match(html, /class="insp-unit">mm/)
  assert.match(html, /type="checkbox"/)
})

test('실험장치와 광학대는 도구별 속성, 버튼과 복합 수치 칸을 유지한다', () => {
  const form = createScienceForm({
    rail: { type: 'number', label: '레일 길이(m)', benchControl: 'railLength', liteControl: 'bench-railLength', min: 0.2 },
    media: { type: 'textarea', rows: 2, label: '매질', labControl: 'media', maxLength: 32 },
    copy: { type: 'button', label: '복사', row: true, labAction: 'copy' },
    point: { type: 'group', label: '삼중점', step: 0.01, min: 0, max: 1,
      parts: ['x', 'y'].map(name => ({ name, placeholder: name, type: 'number', style: { flex: 1, minWidth: 0 } })) },
    colors: { type: 'colors', label: '조각 색' },
  })
  const html = renderToStaticMarkup(<ScienceFields form={form} />)
  assert.match(html, /data-bench-control="railLength"/)
  assert.match(html, /aria-label="레일 길이\(m\)"/)
  assert.match(html, /data-lab-control="media"/)
  assert.match(html, /maxLength="32"/i)
  assert.match(html, /data-lab-action="copy"/)
  assert.equal(html.match(/step="0.01"/g)?.length, 2)
  assert.match(html, /placeholder="x".*placeholder="y"/)
  assert.match(html, /조각 색/)
})
