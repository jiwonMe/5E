import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { chatHistory, ChatLines } from './chat'

const format = {
  clock: (ms: number) => String(ms / 1000) + '초',
  status: (step: { state: string }) => (step.state === 'current' ? '그리는 중' : '그림 완료'),
  result: (id: string) => ({
    id,
    src: 'data:image/png;base64,AA==',
    viewing: true,
    side: null,
    comparable: true,
    name: '결과 1',
    subline: '4초',
    chips: [],
  }),
}
const markup = (history: ReturnType<typeof chatHistory>) =>
  renderToStaticMarkup(<ChatLines state={history.read()} />)

test('대화 기록에는 사용자가 남긴 내용과 결과 식별자만 저장하고 현재 비교 안내는 제외한다', () => {
  const history = chatHistory()
  history.text('**원문**', 'user')
  history.text('<그림> **완료**', 'assistant')
  history.text('비교 중', 'assistant', true)
  history.thinking()
  history.usage('4초')
  history.entry({ type: 'result', id: 'a' }, format)
  assert.match(markup(history), /&lt;그림&gt; <strong>완료<\/strong>/)
  assert.deepEqual(history.snapshot(), [
    { text: '**원문**', kind: 'user' },
    { text: '<그림> 완료', kind: 'assistant' },
    { kind: 'assistant', text: '', chat: { type: 'result', id: 'a' } },
  ])
  history.sync(true, () => undefined)
  assert.match(markup(history), /지운 결과/)
  assert.doesNotMatch(markup(history), /data-ai-chat-open/)
  assert.deepEqual(chatHistory().snapshot(), [])
})

test('다른 작업을 복원할 때 한 번만 알리고 이전 작업의 늦은 타이머로 새 대화를 바꾸지 않는다', () => {
  const history = chatHistory()
  const previous = history.usage('1초')
  let paints = 0
  const stop = history.subscribe(() => paints++)
  history.restore(() => {
    history.text('새 작업', 'user')
    history.entry({ type: 'status', rows: [{ key: 'draw', state: 'current' }], elapsedMs: 4000 }, format)
  })
  history.usage('5초', previous)
  assert.equal(paints, 1)
  assert.match(markup(history), /그림 완료<\/span><time>4초/)
  assert.doesNotMatch(markup(history), /5초/)
  const saved = history.snapshot()
  assert.throws(() =>
    history.restore(() => {
      history.text('이전 작업', 'user')
      throw new Error('복원 중단')
    }),
  )
  assert.deepEqual(history.snapshot(), saved)
  stop()
})

test('새 대화의 구분선과 되돌리기는 마지막 대화에만 적용한다', () => {
  const history = chatHistory()
  history.text('첫 대화', 'user')
  history.entry({ type: 'divider' }, format)
  history.text('다음 대화', 'user')
  history.entry({ type: 'divider' }, format)
  history.undo(true)
  assert.equal(markup(history).match(/data-ai-newchat-undo/g)?.length, 1)
  assert.equal(markup(history).match(/is-before-reset/g)?.length, 3)
  history.removeDivider()
  assert.equal(markup(history).match(/is-before-reset/g)?.length, 1)
  assert.doesNotMatch(markup(history), /data-ai-newchat-undo/)
})

test('다음 단계의 실행 정보는 복원해도 보존하고 진행 중인 작업에서는 눌리지 않게 한다', () => {
  const history = chatHistory()
  history.entry(
    { type: 'chips', chips: [{ id: 'convert-style', label: '화풍 바꾸기', payload: { kind: 'exam' } }] },
    format,
  )
  const saved = history.snapshot()[0]!.chat!
  history.restore(() => {
    history.entry(saved, format)
  })
  history.sync(true)
  assert.match(markup(history), /data-ai-chip-payload="\{&quot;kind&quot;:&quot;exam&quot;\}"/)
  assert.match(markup(history), /disabled=""/)
  history.clear('chips')
  assert.deepEqual(history.snapshot(), [])
})
