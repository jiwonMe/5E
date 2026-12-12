import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { DialogBody } from './Dialog'
import { PaletteDock } from './Dock'

const noop = () => {}

test('팔레트 블럭은 배경 명도에 맞는 글자색, 칸 배치와 편집 손잡이를 유지한다', () => {
  const block = { type: 'char', name: '글자 <가>', row: 1, col: 2, rows: 1, span: 3 }
  const tab = { name: '메인', cols: 8, blocks: [
    { ...block, id: 'a', color: '#ffffff' }, { ...block, id: 'b', row: 2, color: '#000000' },
    { ...block, id: 'c', row: 3, color: 'invalid' },
  ] }
  const html = render(<PaletteDock state={{ main: tab, tabs: [tab], tab, next: 1, editing: true }}
    events={{ label: b => b.name, select: noop, execute: noop, dispatch: noop, edit: noop, add: noop }} />)
  assert.match(html, /--block-color:#ffffff;--block-ink:#000000/)
  assert.match(html, /--block-color:#000000;--block-ink:#ffffff/)
  assert.doesNotMatch(html, /--block-color:invalid/)
  assert.match(html, /grid-column:3\/span 3;grid-row:2\/span 1/)
  assert.equal(html.match(/class="palette-resize"/g)?.length, 3)
  assert.match(html, /글자 &lt;가&gt;/)
})

test('프리셋의 문단 간격만 원래 단위를 100으로 나눠 표시한다', () => {
  const html = render(<DialogBody kind="profile" name="검사용" imageStyles={{}} spec={{
    question: { prev_spacing: 250, next_spacing: 100, indentation: -1000, line_spacing: 160 },
  }} />)
  for (const [key, value] of Object.entries({ prev_spacing: 2.5, next_spacing: 1, indentation: -10, line_spacing: 160 })) {
    assert.match(html, new RegExp('name="question\\.' + key + '"[^>]*value="' + value + '"'))
  }
})

test('서식 가져오기와 빈칸 채우기는 자료의 태그와 기호를 글자로 표시한다', () => {
  const fill = render(<DialogBody kind="fill" names={['<그림>', '', 'A&B']} />)
  assert.match(fill, /&lt;그림&gt;/)
  assert.match(fill, /빈칸 2/)
  assert.match(fill, /A&amp;B/)
  const html = render(<DialogBody kind="register" category="서식" name="글자 크기" label="크기" slots={[]}
    tags="" subcat="" text="" count={0} capture={() => []} actions={[{ func: '크기', value: 9 }]}
    catalog={{ functions: [{ key: '크기', kind: 'number' }], spin: { 크기: [1, 100, 0.5] }, defaults: { 크기: 11 }, fonts: [] }} />)
  assert.match(html, /data-function="크기" checked/)
  assert.match(html, /data-function-value="크기"[^>]*step="0.5"[^>]*value="9"/)
})
