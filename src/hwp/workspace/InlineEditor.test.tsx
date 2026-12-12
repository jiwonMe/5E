import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { moveCrop } from './InlineCrop'
import { InlineEditor } from './InlineEditor'
import { QuickConvert, conversions } from './QuickConvert'

const figures = ['a', 'b', 'c', 'd'].map(id => ({ id, name: '<그림 ' + id + '>', src: '' }))

test('그래프는 다시 그리기를 골랐을 때만 그래프 변환을 요청한다', () => {
  assert.deepEqual(conversions(figures, [
    { on: true, kind: 'graph', method: '', request: ' 라벨 ' },
    { on: true, kind: 'graph', method: 'redraw', request: ' 선 ' },
    { on: false, kind: 'graph', method: 'redraw', request: '' },
    { on: true, kind: '', method: '', request: '' },
  ]), [
    { id: 'a', conversionKind: 'image', labelOnly: true, request: '라벨' },
    { id: 'b', conversionKind: 'graph', labelOnly: false, request: '선' },
    { id: 'd', conversionKind: 'image', labelOnly: false, request: '' },
  ])
})

test('빠른 변환은 전체 선택으로 시작하고 빠진 설정과 선택한 그림 수를 표시한다', () => {
  const many = renderToStaticMarkup(<QuickConvert figures={figures} finish={() => {}}/>)
  assert.match(many, /그림 4개 빠른 변환/)
  assert.match(many, /정하지 않은 그림 4개/)
  assert.equal(many.match(/type="checkbox"[^>]*checked/g)?.length, 4)
  assert.match(many, /data-go="" disabled=""/)
  const one = renderToStaticMarkup(<QuickConvert figures={[figures[0]]} finish={() => {}}/>)
  assert.match(one, /&lt;그림 a&gt; 빠른 변환/)
  assert.doesNotMatch(one, /data-go=|type="checkbox"/)
})

test('자르기 이동은 원본 경계에서 멈추고 모서리 크기 조절은 반대쪽 점을 고정한다', () => {
  const full = { x: -50, y: -20, w: 100, h: 40 }
  const drag = { start: { x: -10, y: -10 }, before: { x: -10, y: -10, w: 30, h: 20 }, kind: 'move' }
  assert.deepEqual(moveCrop(full, drag, { x: 40, y: 20 }), { x: 20, y: 0, w: 30, h: 20 })
  assert.deepEqual(moveCrop(full, { ...drag, kind: 'nw' }, { x: 28, y: 16 }), { x: 20, y: 10, w: 8, h: 6 })
  assert.deepEqual(moveCrop(full, { ...drag, kind: 'new' }, { x: -28, y: 6 }), { x: -28, y: -10, w: 18, h: 16 })
})

test('그래프 편집은 복원 단추를 강조하고 경로가 있는 지시선은 꺾임점 추가를 잠근다', () => {
  const state = {
    graph: true, canUndo: true,
    label: { text: '점', font: 'custom', size: 12, stroke: .3, routed: true },
  }
  const html = renderToStaticMarkup(<InlineEditor state={state}
    options={{ fonts: [], applyTitle: '', onAction: () => {} }}/>)
  assert.match(html, /class="exam-inline-tool is-suggested" data-inline-action="restore"/)
  assert.match(html, /data-inline-restore-label="">그래프 편집/)
  assert.match(html, /data-inline-action="elbow" disabled/)
  assert.match(html, /data-inline-action="redo" disabled/)
  assert.doesNotMatch(html, /data-inline-action="undo" disabled/)
  assert.match(html, /<option value="custom">현재 글꼴/)
})
