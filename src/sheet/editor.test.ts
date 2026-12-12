import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSheetEditor } from './application/editor'
import type { EditableSheet } from './domain/editing'
import { normalizeCollections, orderChanges, validateExams } from './domain/exams'

function start() {
  let sheet: EditableSheet = { questions: [{ id: 'a' }, { id: 'b' }], ideas: [] }
  let current = sheet.questions[1]
  const state = {
    undo: false, redo: false, locked: false, copies: 0, saves: 0, renders: 0,
    review: 0, error: '', only: '', dirty: '',
  }
  const editor = createSheetEditor({
    read: () => sheet, selected: () => current,
    replace(next, id) {
      sheet = next
      current = sheet.questions.find(q => q.id === id) ?? sheet.questions[0]
    },
    activeExam: () => state.locked ? { title: '중간', status: 'ended' } : null,
    copy(data) { state.copies++; return structuredClone(data) },
    clone: structuredClone,
    validate(data, { only }) {
      state.only = only?.id ?? '*'
      if (data.questions.some(q => q.ask === '잘못된 입력')) throw Error('검사 실패')
    },
    now: () => '2026-01-01',
    markDirty(q) { state.dirty = q?.id ?? '*' },
    remember() { state.saves++ },
    render() { state.renders++; editor.syncButtons() },
    sync() {}, syncAuthoring() {},
    buttons(undo, redo) { Object.assign(state, { undo, redo }) },
    failed(message) { state.error = message },
    demoted(n) { state.review += n },
  })
  const type = (ask: string) => editor.mutate(() => Object.assign(current, { ask }), { key: 'card:ask', render: false })
  return { state, editor, type, sheet: () => sheet, current: () => current }
}

test('연속 입력은 한 번에 되돌리고 카드 한 장만 검사한다. 아이디어 판은 독립적이다', () => {
  const { state, type, current, sheet, editor } = start()
  const ideas = sheet().ideas
  assert.ok(type('첫'))
  assert.ok(type('첫째'))
  assert.equal(state.copies, 1)
  assert.equal(state.only, 'b')
  assert.equal(state.dirty, 'b')
  assert.equal(state.renders, 0)
  editor.replay('undo')
  assert.equal(current().id, 'b')
  assert.equal(current().ask, undefined)
  assert.equal(state.undo, false)
  assert.equal(state.redo, true)
  assert.equal(state.dirty, '*')
  assert.equal(sheet().ideas, ideas)
  editor.replay('redo')
  assert.equal(current().ask, '첫째')
  editor.endGroup()
  type('둘째')
  editor.replay('undo')
  assert.equal(current().ask, '첫째')
})

test('입력 중 검증 실패와 새 작업의 예외가 자료와 다시 실행 기록을 손상시키지 않는다', () => {
  const { editor, type, current, state, sheet } = start()
  type('원문')
  assert.equal(type('잘못된 입력'), false)
  assert.equal(current().ask, '원문')
  assert.equal(state.error, '검사 실패')
  assert.equal(state.saves, 1)
  editor.replay('undo')
  assert.equal(editor.mutate(() => {
    sheet().questions.length = 0
    throw Error('중단')
  }), false)
  assert.equal(sheet().questions.length, 2)
  assert.equal(state.undo, false)
  assert.equal(state.redo, true)
  editor.replay('redo')
  assert.equal(current().ask, '원문')
})

test('종료된 시험지는 직접 수정을 차단하며 예외 허용 범위와 조판 저장을 구별한다', () => {
  const { state, editor, current } = start()
  state.locked = true
  assert.equal(editor.mutate(() => assert.fail()), false)
  assert.match(state.error, /중간/)
  assert.throws(() => editor.withLocked(() => { throw Error('취소') }), /취소/)
  assert.equal(editor.mutate(() => assert.fail()), false)
  assert.ok(editor.mutate(() => Object.assign(current(), { typeset: {} }), { render: false, record: false }))
  assert.equal(state.undo, false)
  assert.ok(editor.withLocked(() => editor.mutate(() => {})))
  assert.equal(state.undo, true)
})

test('완성 문항의 본문 변경은 검토로 돌리며 실패한 편집은 알림이나 저장을 남기지 않는다', () => {
  const { current, type, state, editor } = start()
  current().workflow = 'complete'
  assert.equal(type('잘못된 입력'), false)
  assert.equal(current().workflow, 'complete')
  assert.equal(state.saves + state.review, 0)
  assert.ok(type('수정'))
  assert.equal(current().workflow, 'review')
  assert.equal(state.review, 1)
  editor.replay('undo')
  assert.equal(current().workflow, 'complete')
})

test('실행 취소는 최근 10개만 남기고 새 작업은 다시 실행 목록을 비운다', () => {
  const { editor, type, state, current } = start()
  for (let n = 0; n < 12; n++) {
    editor.endGroup()
    type(String(n))
  }
  for (let n = 0; n < 12; n++) editor.replay('undo')
  assert.equal(current().ask, '1')
  assert.equal(state.redo, true)
  type('새 입력')
  assert.equal(state.redo, false)
})

test('배치 규칙은 원본을 유지하고 옮길 시험지 두 개의 변경만 반환한다', () => {
  const exams = [
    { id: 'a', title: '가', status: 'drafting', items: ['1', '2'] },
    { id: 'b', title: '나', status: 'drafting', items: ['3'] },
    { id: 'c', title: '다', status: 'ended', items: [] },
  ] as const
  const changes = orderChanges({ exams }, { type: 'assign', id: '1', examId: 'b', at: 0 })
  assert.deepEqual(changes, [{ examId: 'a', items: ['2'] }, { examId: 'b', items: ['1', '3'] }])
  assert.deepEqual(exams[0].items, ['1', '2'])
  const questions = ['1', '2', '3'].map(id => ({ id }))
  validateExams({ exams, questions })
  assert.throws(() => validateExams({ questions, exams: [...exams, { ...exams[1], id: 'd' }] }), /문항 목록/)
})

test('옛 시험지와 휴지통은 기준 시각으로 이전하며 정확히 14일 된 항목은 보존한다', () => {
  const recent = { at: '2026-01-02T00:00:00Z' }
  const trash = { questions: [{ at: '2026-01-01T23:59:59Z' }, recent], exams: [] }
  const previous = { examSet: { items: ['q'] }, trash }
  const time = Date.parse('2026-01-16T00:00:00Z')
  const next = normalizeCollections(previous, time, 'a')
  assert.equal(next.exams[0].id, 'a')
  assert.deepEqual(next.exams[0].items, ['q'])
  assert.deepEqual(next.trash.questions, [recent])
  assert.equal(previous.trash.questions.length, 2)
  const again = normalizeCollections(next, time)
  assert.equal(again.exams, next.exams)
  assert.equal(again.trash, next.trash)
})
