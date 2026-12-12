import assert from 'node:assert/strict'
import test from 'node:test'
import { graphMathNodes, verticalAxisLines } from './graph-math'
import { boxLabelSlots, estimateLabelBlock, textRunLines } from './text'

test('예전 바깥 이름표와 새 안팎 라벨을 같은 위치 규칙으로 읽는다', () => {
  const outer = { text: 'A', pos: 'left', type: 'label' }
  assert.deepEqual(boxLabelSlots({ label: 'A', labelPos: 'left' }).outer, outer)
  assert.deepEqual(
    boxLabelSlots({ labelInner: 'v_2', labelInnerType: 'quantity', labelOuter: 'A', labelOuterPos: 'left' }),
    { inner: { text: 'v_2', type: 'quantity' }, outer },
  )
})

test('여러 줄에 걸친 글꼴과 빈 줄을 보존하고 가장 긴 줄로 폭을 계산한다', () => {
  const style = { italic: true }
  assert.deepEqual(textRunLines([{ text: 'A\n\nB', style }, { text: 'C' }]), [
    [{ text: 'A', style }],
    [],
    [{ text: 'B', style }, { text: 'C', style: {} }],
  ])
  assert.deepEqual(estimateLabelBlock('x\n물체', 5, 1), { hw: 6, hh: 7 })
})

test('세로 축의 단위 묶음과 복합 첨자·분수의 의미를 보존한다', () => {
  assert.deepEqual(verticalAxisLines('온도 (K) v_0'), ['온', '도', '(K)', 'v_0'])
  const [node] = graphMathNodes('\\frac{속도}{x_1^-12}')
  assert.ok(node.kind === 'frac')
  assert.deepEqual(node.num, [{ kind: 'literal', text: '속도' }])
  assert.deepEqual(node.den, [{
    kind: 'scripts', base: [{ kind: 'literal', text: 'x' }],
    sub: [{ kind: 'literal', text: '1' }], sup: [{ kind: 'literal', text: '−12' }],
  }])
})
