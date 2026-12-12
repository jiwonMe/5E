import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { LineInputs } from './line-fields'

test('전선 기호의 종류와 간격 단위, 반대쪽 단추를 유지한다', () => {
  const html = renderToStaticMarkup(<LineInputs />)
  const options = [...html.matchAll(/<option value="([^"]*)">([^<]+)<\/option>/g)]
  assert.deepEqual(options.map(([, id, name]) => [id, name]), [
    ['', '없음'], ['cold', '한랭'], ['warm', '온난'], ['stationary', '정체'], ['occluded', '폐색'],
  ])
  assert.match(html, /기호 간격<\/label><input type="number" class="insp-input" min="2" max="40" step="0.5"\/>/)
  assert.match(html, /<span class="insp-unit">mm<\/span><button [^>]*title="기호가 붙는 쪽을 뒤집는다">반대쪽/)
})

test('라벨과 부분 점선의 반전 단추를 구분하고 산점 설정은 전선 기호 다음에 둔다', () => {
  const html = renderToStaticMarkup(<LineInputs />)
  assert.deepEqual([...html.matchAll(/<button [^>]+>([^<]+)<\/button>/g)].map(([, text]) => text),
    ['반전', '방향 반전', '반대쪽', '속 빈 원'])
  assert.match(html, /<input type="checkbox" class="insp-cb"\/><label class="insp-field-label">점만 표시\(산점\)<\/label>/)
  assert.ok(html.indexOf('전선 기호') < html.indexOf('점만 표시(산점)'))
})
