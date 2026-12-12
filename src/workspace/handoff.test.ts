import assert from 'node:assert/strict'
import test from 'node:test'
import { deliverHandoff, isHandoffAction, type HandoffPorts, type HandoffRequest } from './application/handoff'

const question = {
  action: 'handoff', requestId: 'r1',
  packet: { format: '5e-question-sheet-v2', version: 2, question: { id: 'q1' }, typeset: { verified: true } },
} as const satisfies HandoffRequest

const exam = {
  action: 'exam-handoff', requestId: 'r2', qid: 'exam1', title: '시험지', bytes: new Uint8Array([80, 75]),
} as const satisfies HandoffRequest

function fixture() {
  const events: unknown[] = []
  const ports: HandoffPorts = {
    editor: {
      async receiveStructuredQuestion(packet) { events.push(packet); return { warnings: ['그림 확인'] } },
      async receiveExamDocument(bytes, title, options) { events.push({ bytes, title, options }) },
    },
    send: reply => events.push(reply),
    closeSheet: () => events.push('닫기'),
    hideProgress: () => events.push('진행 표시 지우기'),
  }
  return { ports, events }
}

test('전달 요청 두 종류만 한글 편집기로 보낸다', () => {
  assert.deepEqual(
    ['handoff', 'exam-handoff', 'handoff-ready', 'exam-handoff-ready', 'review', 'capture', undefined].filter(isHandoffAction),
    ['handoff', 'exam-handoff'],
  )
})

test('문항 조판이 끝나기 전에 응답하거나 출제 창을 닫지 않는다', async () => {
  const { events, ports } = fixture()
  let finish!: () => void
  const ready = new Promise<void>(resolve => { finish = resolve })
  ports.editor.receiveStructuredQuestion = async packet => {
    assert.equal(packet, question.packet)
    await ready
    return { warnings: ['표 확인'] }
  }
  const work = deliverHandoff(question, ports)
  assert.deepEqual(events, [])
  finish()
  await work
  assert.deepEqual(events, [{ action: 'handoff-ready', requestId: 'r1', warnings: ['표 확인'] }, '닫기'])
})

test('이전 형식 문항도 그대로 전달하고 요청 번호와 경고를 돌려준다', async () => {
  const { events, ports } = fixture()
  const packet = { format: '5e-question-sheet-v2', version: 1, question: { id: 'q1' } } as const
  await deliverHandoff({ ...question, packet }, ports)
  assert.deepEqual(events, [packet, { action: 'handoff-ready', requestId: 'r1', warnings: ['그림 확인'] }, '닫기'])
})

test('시험지는 HWPX와 기출 코드를 넘긴 뒤 완료를 알리고 진행 표시를 지운다', async () => {
  for (const wholeCode of ['p1_2025_03', undefined]) {
    const { events, ports } = fixture()
    await deliverHandoff({ ...exam, wholeCode }, ports)
    assert.deepEqual(events, [
      { bytes: exam.bytes, title: exam.title, options: { wholeCode: wholeCode ?? '' } },
      { action: 'exam-handoff-ready', requestId: 'r2' },
      '닫기', '진행 표시 지우기',
    ])
  }
})

test('한글 편집기가 실패하면 원래 오류를 통신 경계로 보내고 출제 창을 유지한다', async () => {
  for (const request of [question, exam]) {
    const { events, ports } = fixture()
    const error = new Error('조판 오류')
    const fail = async () => { throw error }
    ports.editor = { receiveStructuredQuestion: fail, receiveExamDocument: fail }
    await assert.rejects(deliverHandoff(request, ports), reason => reason === error)
    assert.deepEqual(events, request.action === 'exam-handoff' ? ['진행 표시 지우기'] : [])
  }
})

test('시험지 완료 응답을 보내지 못해도 진행 표시가 남지 않는다', async () => {
  const { events, ports } = fixture()
  ports.send = () => { throw new Error('통신 오류') }
  await assert.rejects(deliverHandoff(exam, ports), /통신 오류/)
  assert.deepEqual(events.slice(1), ['진행 표시 지우기'])
})
