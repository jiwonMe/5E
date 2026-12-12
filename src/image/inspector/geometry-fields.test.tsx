import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { GeometryPanel } from './geometry-fields'

function markup() {
  return renderToStaticMarkup(<GeometryPanel minSize={6} controls={{ nodes: {}, rows: {}, axisVarBtns: {} }} />)
}

test('회전 다음에 X·Y와 W·H가 묶음 좌표 행으로 나오고 각도 쌍에는 도 단위를 쓴다', () => {
  const html = markup()
  assert.equal(html.match(/insp-group-geometry/g)?.length, 3)
  assert.match(html, /회전<\/label>[^<]*<input[^>]*step="1"[^>]*\/><span class="insp-unit">°/)
  const titles = [...html.matchAll(/<label class="insp-field-label">([^<]+)<\/label>/g)].map(match => match[1])
  assert.deepEqual(titles.slice(0, 9), ['회전', 'X', 'Y', 'W', 'H', '비율고정', '반지름', '시작각', '사잇각'])
  assert.match(html, /점 지름.*min="0.2" max="20" step="0.1"/)
})

test('상자 안팎의 라벨을 따로 켜며 공통 글자 크기와 기구별 선택지를 보존한다', () => {
  const html = markup()
  assert.equal(html.match(/maxLength="60"/gi)?.length, 2)
  assert.match(html, /안쪽<\/label>.*서체<\/label>.*바깥<\/label>.*서체<\/label>.*위치<\/label>.*크기<\/label>/)
  assert.match(html, /min="6" max="400" step="1"/)
  assert.match(html, /aria-label="선–글자 간격"/)
  assert.match(html, /<option value="1">시계반대<\/option><option value="-1">시계<\/option>/)
  assert.match(html, /<option value="basic">기본형<\/option><option value="simple">단순형<\/option>/)
})
