import assert from 'node:assert/strict'
import test from 'node:test'
import { parseFormula } from './parser'
import { styledFormulaTree } from './scripts'
import { numberStyleRuns } from './text'

test('음수 앞의 덧셈 기호만 양쪽을 띄우고 부호는 숫자에 붙인다', () => {
  const { items } = parseFormula('x + -2')
  assert.deepEqual(items, parseFormula('x+-2').items)
  assert.deepEqual(items.slice(-2), [
    { type: 'text', value: '−' },
    { type: 'text', value: '2' },
  ])
})

test('결합 부호를 밑글자에 남기고 첨자 위치는 원문의 UTF-16 단위로 센다', () => {
  const [node] = parseFormula('𝜃\u0307^2').items
  assert.ok(node.type === 'script')
  assert.deepEqual(node.base, { type: 'text', value: '𝜃\u0307' })
  assert.deepEqual(node.supRange, { start: 4, end: 5 })
})

test('중첩된 첨자의 서식은 각각 지정한 범위와 현재 배치에만 적용한다', () => {
  const input = 'm_{B_i}'
  const [outer] = styledFormulaTree(input, [
    { kind: 'sub', start: 3, end: 6, role: 'name' },
    { kind: 'sub', start: 5, end: 6, role: 'quantity' },
  ]).items
  assert.ok(outer.type === 'script' && outer.sub?.type === 'row')
  const [inner] = outer.sub.items
  assert.ok(inner.type === 'script')
  assert.equal(outer.subRole, 'name')
  assert.equal(inner.subRole, 'quantity')
  const [plain] = parseFormula(input).items
  assert.ok(plain.type === 'script')
  assert.equal(plain.subRole, undefined)
})

test('한글·숫자·기호를 정자로 묶고 변수만 있는 수식은 별도 구간 없이 그린다', () => {
  assert.deepEqual(numberStyleRuns('v2+θ한글'), [
    { text: 'v', style: 'italic' },
    { text: '2+', style: 'normal' },
    { text: 'θ', style: 'italic' },
    { text: '한글', style: 'normal' },
  ])
  assert.equal(numberStyleRuns('xα'), null)
})
