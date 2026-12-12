import assert from 'node:assert/strict'
import test from 'node:test'
import { trianglePoints } from './elements'
import { brushPath, viewport } from './images'
import { lineBody, lineBounds, lineStyle, wavePath } from './line-geometry'
import { cutBorder, openPolyline } from './paths'
import type { Line, LineMetrics } from './model'

const line: Line = { type: 'line', p1: { x: 0, y: 0 }, p2: { x: 30, y: 0 }, strokeWidth: 1 }
const metrics: LineMetrics = {
  DEFAULT_TEXT_SIZE_MM: 3.7,
  LABEL_OPTICAL_CENTER_EM: 0.316,
  estimateLabelBlock: (_, size, pad) => ({ hw: size + pad, hh: size * 0.5 + pad }),
}

test('부분 점선을 뒤집어도 실선이 먼저 나오며 기준 점은 그대로 둔다', () => {
  const obj = { ...line, partialDash: true, dashLength: 1, dashRatio: 0.25, dashFlip: true }
  assert.deepEqual(lineBody(obj, lineStyle(obj), 30, 1, 0, metrics).segments, [
    { x1: 22.5, y1: 0, x2: 30, y2: 0, dashed: false },
    { x1: 0, y1: 0, x2: 22.5, y2: 0, dashed: true },
  ])
})

test('옛 치수선은 같은 길이 화살표로 읽고 여백이 모자라면 선을 끊지 않는다', () => {
  const obj = { ...line, lineStyle: 'dimensionArrow', dimensionGap: 5 }
  const style = lineStyle(obj)
  assert.equal(style.mode, 'lengthArrow')
  const { segments, gapApplied } = lineBody(obj, style, 30, 1, 0, metrics)
  assert.equal(gapApplied, true)
  assert.equal(segments[1].x1 - segments[0].x2, 5)
  assert.equal(lineBody({ ...obj, dimensionGap: 30 }, style, 30, 1, 0, metrics).gapApplied, false)
  assert.equal('_lengthGapApplied' in obj, false)
})

test('물결의 직선 꼬리는 축에 닿고 내보내기 범위에는 화살촉이 들어간다', () => {
  const obj = { ...line, lineStyle: 'wavyArrow' }
  assert.ok(wavePath(obj, 1, 30, 1, 0).endsWith('L 25.500 0.000'))
  assert.deepEqual(lineBounds(obj, metrics), { x: 0, y: -2.6, w: 30, h: 5.2 })
})

test('닫힌 도형의 자른 변을 건너뛰고 화살촉을 당겨도 원본 꼭짓점은 보존한다', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ]
  assert.equal(cutBorder(pts, new Set([1, 3])), 'M0 0L10 0M10 10L0 10')
  assert.equal(openPolyline(pts, 'both', 1).draw[0].x, 3.15)
  assert.deepEqual(pts[0], { x: 0, y: 0 })
  assert.equal(
    trianglePoints({ type: 'triangle', x: 1, y: 2, w: 3, h: 4, flipX: true, flipY: true }),
    '4,2 1,2 4,6',
  )
})

test('잘린 그림은 원본 비율과 지우개 위치를 독립적으로 계산한다', () => {
  assert.deepEqual(viewport({ x: 10, y: 20, w: 50, h: 15 }, { x: 0.1, y: 0.5, w: 0.5, h: 0.25 }), {
    width: 100,
    height: 60,
    viewBox: '10 30 50 15',
  })
  assert.deepEqual(
    brushPath({ type: 'brush', diameterX: 0.5, diameterY: 0.25, points: [{ x: 0.5, y: 0.5 }] }),
    { transform: 'scale(0.5,0.25)', d: 'M 1 2 l .000001 0' },
  )
})
