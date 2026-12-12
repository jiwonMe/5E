import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import type { Item, Sheet, Sized } from '../model'
import { contentBounds, exportRegion, isExportHidden, type Geometry } from './geometry'
import { insertPngPhys, pngBlobWithDpi } from './png'

const rect = { id: 'r', type: 'rect', x: 1, y: 2, w: 10, h: 20, strokeWidth: 2 } as const
const state: Sheet = {
  artboard: { w: 60, h: 80 },
  layers: [{ id: 1, visible: true }, { id: 2, visible: false }],
  objects: [rect],
}
const geometry: Geometry = {
  getObjectBBox: () => rect,
  getLineDecorationBounds: () => null,
  isLabApparatus: (item: Item): item is Sized => item.type === 'apparatus',
  bubbleLayout: obj => obj,
  vesselLayout: obj => obj,
}

test('내용에 맞춤은 회전한 그림의 획과 그래프 글자까지 감싸며 여백을 바깥으로 더한다', () => {
  assert.deepEqual(contentBounds(geometry, [], new Map(), 1), null)
  const graph: Item = { ...rect, type: 'coordplane', rotation: 90 }
  const measured = new Map([[graph, { x: -5, y: 9, w: 18, h: 20 }]])
  const fitted = contentBounds(geometry, [graph], measured, 3)
  assert.ok(fitted)
  assert.deepEqual([fitted.x, fitted.y, fitted.w, fitted.h].map(Math.round), [-9, 3, 29, 30])
  assert.deepEqual(contentBounds(geometry, [rect], new Map(), -10), { x: 0, y: 1, w: 12, h: 22 })
})

test('영역을 고르지 않았을 때는 원점이 가운데인 아트보드 전체를 쓴다', () => {
  const board = { x: -30, y: -40, w: 60, h: 80 }
  assert.deepEqual(exportRegion(state, null), board)
  assert.deepEqual(exportRegion(state, { ...rect, w: 0 }), board)
  assert.deepEqual(exportRegion(state, rect), { x: 1, y: 2, w: 10, h: 20 })
})

test('그림을 위한 도구 표시는 빼고 잠긴 AI 라벨 배경과 따라 그리기용 사진을 구분한다', () => {
  const reference = { ...rect, type: 'image', mode: 'background', locked: true } as const
  const ai = { ...reference, aiLabelEditingBackground: true }
  const options = { includeReferenceImages: false }
  assert.equal(isExportHidden(state, { ...rect, delayedCut: true }), true)
  assert.equal(isExportHidden(state, { ...rect, exportable: false }), true)
  assert.equal(isExportHidden(state, { ...rect, layerId: 2 }), true)
  assert.equal(isExportHidden(state, reference, options), true)
  assert.equal(isExportHidden(state, ai, options), false)
  assert.equal(isExportHidden(state, ai, { excludeAllImages: true }), true)
})

test('PNG 해상도는 IHDR 뒤에 미터당 픽셀과 검증값을 넣고 원래 화상은 보존한다', async () => {
  const source = new Uint8Array(45)
  source.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  source.set([0x49, 0x45, 0x4e, 0x44], 37)
  const output = await pngBlobWithDpi(new Blob([source]), 600)
  const data = new Uint8Array(await output.arrayBuffer())
  const chunk = new DataView(data.buffer, 33)
  assert.deepEqual(data.slice(0, 33), source.slice(0, 33))
  assert.deepEqual(data.slice(54), source.slice(33))
  assert.equal(new TextDecoder().decode(data.slice(37, 41)), 'pHYs')
  assert.equal(chunk.getUint32(0), 9)
  assert.equal(chunk.getUint32(8), 23622)
  assert.equal(chunk.getUint32(12), 23622)
  assert.equal(chunk.getUint8(16), 1)
  assert.equal(chunk.getUint32(17), crc32(data.subarray(37, 50)))
  const other = new ArrayBuffer(40)
  assert.equal(insertPngPhys(other, 300), other)
})
