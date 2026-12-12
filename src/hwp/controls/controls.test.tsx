import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { Inspector } from './Inspector'
import { Outline } from './Outline'
import { Popover } from './Popover'
import { PictureRegion } from './Picture'

const noop = () => {}

test('간단·전체 인스펙터는 자간과 표시 상태를 공유하며 표는 두 모드 모두 전체 칸을 쓴다', () => {
  const fields = {
    values: { spacing: '-3 %', first: 'hang' }, colors: { shade: '#B3E5FC' },
    active: { pratio: true, bold: true }, fonts: [['가', '가 <본문>']] as const,
  }
  const events = {
    onTab: noop, onAction: noop, onStep: noop, onSelect: noop, onSize: noop,
    onMarks: noop, onMore: noop, onFx: noop, papers: { A4: [210, 297] as const },
  }
  const simple = render(<Inspector state={{ pane: 'text', simple: true, marks: true, fields }} events={events} />)
  assert.equal(simple.match(/data-ei-val="spacing">-3 %/g)?.length, 2)
  assert.match(simple, /data-ei-simple-panel="text">/)
  assert.match(simple, /data-ei-panel="text" hidden/)
  assert.match(simple, /ei-hl-dot on" data-ei-act="hl" data-color="#b3e5fc"/)
  assert.match(simple, /가 &lt;본문&gt;/)
  assert.match(simple, /data-exam-marks="" aria-pressed="true"/)
  const table = render(<Inspector state={{ pane: 'table', simple: true, marks: false, fields }} events={events} />)
  assert.match(table, /data-ei-panel="table">/)
  assert.match(table, /data-ei-simple-panel="text" hidden/)
})

test('문항 묶음·서술형·구역 경계를 넘는 방향 단추를 잠근다', () => {
  const q = { sec: 0, start: 1, head: 0, label: '1번', number: 1, preview: '<가>' }
  const html = render(<Outline events={{ onJump: noop, onMove: noop, onCopy: noop, onDelete: noop, onDrop: noop }}
    blocks={[q, q, { ...q, group: { from: 3, to: 4 } }, q, { ...q, essay: true }, { ...q, essay: true, sec: 1 }]} />)
  const disabled = (i: number) => /disabled/.test(html.match(new RegExp('data-exam-qmove="' + i + ':1"[^>]*'))?.[0] ?? '')
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(disabled), [false, true, true, true, true, true])
  assert.match(html, /data-exam-q="2" draggable="false"/)
  assert.match(html, /\[3~4\]/)
  assert.match(html, /&lt;가&gt;/)
})

test('조판 점검은 이동할 수 없는 결과를 잠그고 해당하는 교정 명령만 한 번씩 보인다', () => {
  const html = render(<Popover kind="check" summary="2문항" onJump={noop} onFix={noop}
    issues={[{ text: '<글꼴> 글꼴이 다릅니다' }, { text: '글꼴이 다릅니다', at: {} }]} />)
  assert.equal(html.match(/data-exam-fixfont/g)?.length, 1)
  assert.doesNotMatch(html, /data-exam-fixwide/)
  assert.match(html, /data-exam-jump="0" disabled/)
  assert.match(html, /data-exam-jump="1">/)
  assert.match(html, /&lt;글꼴&gt;/)
})

test('한글 원본 편집에만 조절점을 두고, 문서 그림 도구와 ExamPool 영역 단추의 자리를 구별한다', () => {
  const region = (source: boolean, externalToolbar = false) => render(
    <PictureRegion state={{ fit: 'height', adjustable: true, busy: false }} events={{
      source, externalToolbar, onModify: noop, onSettings: noop, onFit: noop,
      onStart: noop, onMove: noop, onEnd: noop, onCancel: noop,
    }} />)
  const source = region(true, true)
  assert.equal(source.match(/data-region-handle=/g)?.length, 8)
  assert.match(source, /id="exam-edit-bar"/)
  assert.match(source, /id="exam-edit-name"/)
  assert.doesNotMatch(source, /exam-region-actions/)
  assert.match(region(true), /exam-region-actions"><\/div>/)
  const doc = region(false)
  assert.doesNotMatch(doc, /data-region-handle=/)
  assert.match(doc, /data-fit-mode="height"/)
  assert.match(doc, /맞춤: 상하 맞춤/)
})
