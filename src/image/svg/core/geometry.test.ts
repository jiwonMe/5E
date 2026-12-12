import assert from 'node:assert/strict'
import test from 'node:test'
import {
  catmullRomClosedPath,
  catmullRomPath,
  curveSamplePoints,
  polylineMidpoint,
  roundedPolylinePath,
} from './geometry'
import { grayHex, normalizeDashPattern } from './strokes'

const points = [
  { x: 0, y: 0 },
  { x: 6, y: 12 },
  { x: 18, y: 0 },
]
test('열린 곡선과 닫힌 곡선의 SVG와 스냅 표본이 같은 꼭짓점을 지난다', () => {
  assert.equal(catmullRomPath(points), 'M 0 0 C 1 2 3 12 6 12 C 9 12 16 2 18 0')
  assert.ok(catmullRomClosedPath(points).endsWith('0 0 Z'))
  const samples = curveSamplePoints({ points, closed: true }, 3)
  assert.deepEqual(
    samples.filter((_, i) => i % 3 === 0),
    [...points, points[0]],
  )
  assert.deepEqual(curveSamplePoints({ points }, 2)[1], { x: 2.25, y: 6.75 })
})

test('모서리 둥글림은 길이의 1/4에서 멈추고 화살표는 전체 길이의 중간에 놓인다', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 8, y: 4 },
  ]
  assert.equal(roundedPolylinePath(pts, 10, false), 'M 0 0 L 7 0 Q 8 0 8 1 L 8 4')
  assert.deepEqual(polylineMidpoint(pts), { x: 6, y: 0, dx: 1, dy: 0 })
  assert.equal(polylineMidpoint([pts[0], pts[0]]), null)
})

test('점선 배열은 유효한 수치만 허용하고 흑백 농도는 0~255 안에서 반올림한다', () => {
  assert.deepEqual(normalizeDashPattern(['2', 1, 0, 1]), [2, 1, 0, 1])
  for (const input of [[], [0, 0], [1, -1], [1, Infinity]]) assert.equal(normalizeDashPattern(input), null)
  assert.deepEqual([-1, 127.8, 512].map(grayHex), ['#000000', '#808080', '#ffffff'])
})
