import assert from 'node:assert/strict'
import test from 'node:test'
import { autoChoiceColumns } from './choices'
import { columnAt, columnWidth, mmUnits } from './geometry'
import { findFrameOverlaps } from './frames'
import { applyPictureFit, detectFitMode, fitSize, nextFitMode } from './picture-fit'
import { edit, splitAtEnd, withDocumentCopy } from './operations'
import { setTableLayoutLocked } from './lock'
import { parseNumberList } from './worksheet'
import { cellAddress, type Picture } from './native'

test('단 너비는 제본 여백과 단 간격을 빼고 소수점 아래를 버린다', () => {
  const doc = {
    getPageDef: () =>
      JSON.stringify({ width: 60001, marginLeft: 2000, marginRight: 2000, marginGutter: 3000 }),
    getColumnDef: () => ({ columnCount: 2, spacing: 1000 }),
  }
  assert.equal(columnWidth(doc), 26000)
  const column = columnAt([
    { x: 10, width: 100 },
    { x: 130, width: 100 },
  ])
  assert.deepEqual([10, 113, 114, 250].map(column), [0, 0, 1, 1])
})

test('가장 긴 선지와 칸 여백에 맞춰 5열·3열·1열을 고른다', () => {
  const width = mmUnits(90)
  const columns = [3, 5, 9].map((size) => autoChoiceColumns(['① 가', '나'.repeat(size)], width))
  assert.deepEqual(columns, [5, 3, 1])
  assert.deepEqual(parseNumberList('9-7, 3, 9, 5'), [3, 5, 7, 8, 9])
  assert.throws(() => parseNumberList('가'), /번호로 읽지 못했습니다/)
})

test('첫 쪽 두 단에 걸친 머리 틀은 단마다 겹친 첫 본문 문단만 내린다', () => {
  const doc = {
    pageCount: () => 1,
    getPageInfo: () =>
      JSON.stringify({
        height: 900,
        columns: [
          { x: 0, width: 190 },
          { x: 210, width: 190 },
        ],
      }),
    getPageControlLayout: () => JSON.stringify({ controls: [{ paraIdx: 0, x: 0, y: 20, w: 400, h: 65 }] }),
    getPageTextLayout: () =>
      JSON.stringify({
        runs: [
          { secIdx: 0, paraIdx: 0, text: '머리', x: 10, y: 28, w: 60, h: 15 },
          { secIdx: 1, paraIdx: 1, text: '1. 첫 문항', x: 8, y: 52, w: 60, h: 15 },
          { secIdx: 1, paraIdx: 2, text: '후속 문단', x: 8, y: 70, w: 60, h: 15 },
          { secIdx: 1, paraIdx: 3, text: '2. 둘째 문항', x: 215, y: 60, w: 100, h: 15 },
        ],
      }),
  }
  assert.deepEqual(
    findFrameOverlaps(doc).map((x) => [x.col, x.sec, x.paraIdx, x.pushPx]),
    [
      [0, 1, 1, 43],
      [1, 1, 3, 35],
    ],
  )
})

test('개체 뒤 문단 나누기가 거부되면 글 끝에서 한 번만 재시도한다', () => {
  const positions: number[] = []
  const doc = {
    getParagraphLength: () => 6,
    getControlTextPositions: () => '[2, 4]',
    splitParagraph(_sec: number, _para: number, offset: number) {
      positions.push(offset)
      if (offset > 6) throw Error('문단 범위를 넘었습니다.')
      return { ok: true }
    },
  }
  assert.deepEqual(splitAtEnd(doc, 0, 1), { ok: true })
  assert.deepEqual(positions, [8, 6])
  const failure = Error('분리할 수 없는 문단')
  positions.length = 0
  assert.throws(
    () =>
      splitAtEnd(
        {
          ...doc,
          splitParagraph(_s, _p, offset) {
            positions.push(offset)
            throw failure
          },
        },
        0,
        1,
      ),
    (e) => e === failure,
  )
  assert.deepEqual(positions, [8, 6])
})

test('동기 편집이 실패하면 브리지가 먼저 상태를 복구하고 원래 오류를 전달한다', () => {
  const order: string[] = []
  const bridge = {
    transaction<A>(label: string, action: () => A): A {
      order.push(label)
      try {
        return action()
      } catch (error) {
        order.push('되돌리기')
        throw error
      }
    },
  }
  const expected = Object.assign(Error('문서 없음'), { code: 'no-document' })
  assert.throws(
    () =>
      edit(bridge, '문항 이동', () => {
        throw expected
      }),
    (error) => error === expected,
  )
  assert.deepEqual(order, ['문항 이동', '되돌리기'])
  assert.equal(
    edit(bridge, '문항 번호', () => 3),
    3,
  )
})

test('문항 복사 성공·실패 모두 복사본만 한 번씩 해제한다', () => {
  const freed: Copy[] = []
  class Copy {
    constructor(readonly bytes: Uint8Array) {}
    exportHwpx() {
      return this.bytes
    }
    free() {
      freed.push(this)
    }
  }
  const original = new Copy(new Uint8Array([1, 2, 3]))
  assert.deepEqual(
    withDocumentCopy(original, (copy) => copy.exportHwpx()),
    original.bytes,
  )
  assert.throws(
    () =>
      withDocumentCopy(original, () => {
        throw Error('저장 실패')
      }),
    /저장 실패/,
  )
  assert.equal(freed.length, 2)
  assert.notEqual(freed[0], freed[1])
  assert.ok(!freed.includes(original))
})

test('같은 표의 같은 줄만 상하 맞춤에 반영하고 폭을 넘으면 비율에 맞춰 줄인다', () => {
  const changes: unknown[] = []
  const picture = (ci: number, cell: number): Picture => ({
    sec: 0,
    ppi: 2,
    ci,
    cellPath: [{ controlIdx: 1, cellIdx: cell, cellParaIdx: 0 }],
  })
  const original = picture(0, 0)
  const bridge = {
    wasm: {
      getCellProperties: () => ({ width: 5000, paddingLeft: 100, paddingRight: 100 }),
      getCellPropertiesByPath: () => {
        throw Error('겹표가 아닙니다.')
      },
      borrowDocumentHandle: () => ({
        getPageDef: () => ({ width: 30000, height: 48000, marginLeft: 500, marginRight: 500 }),
        getColumnDef: () => ({ columnCount: 1 }),
        getTableCellBboxesByPath: () => [
          { cellIdx: 0, row: 0 },
          { cellIdx: 1, row: 0 },
          { cellIdx: 2, row: 1 },
        ],
      }),
    },
    properties: (ref: Picture) => ({ width: 4000, height: [2000, 2200, 7000][ref.ci] }),
    documentPictures: () => [original, picture(1, 1), picture(2, 2)].map((ref) => ({ ref })),
    transaction<A>(label: string, action: () => A) {
      changes.push(label)
      return action()
    },
    setProperties: (_ref: Picture, size: unknown) => changes.push(size),
  }
  assert.equal(nextFitMode('free'), 'width')
  assert.equal(detectFitMode(bridge, original), 'free')
  assert.equal(fitSize(bridge, original, 'free'), null)
  assert.equal(fitSize(bridge, { ...original, cellPath: [] }, 'height'), 'skip')
  assert.deepEqual(applyPictureFit(bridge, original, 'height'), { width: 4400, height: 2200 })
  assert.deepEqual(changes, ['fit-cell-picture', { width: 4400, height: 2200 }])
  bridge.wasm.getCellProperties = () => ({ width: 4000, paddingLeft: 100, paddingRight: 100 })
  assert.deepEqual(fitSize(bridge, original, 'height'), { width: 3517, height: 1759 })
})

test('구조 잠금은 글 편집을 살리고 자료 표 명령을 전달하며 중복 설치되지 않는다', () => {
  const calls: string[] = []
  const input = {
    examLayoutRules: true,
    examTableEdit(id: string) {
      calls.push(id)
      return true
    },
    dispatcher: {
      dispatchWithResult(id: string): unknown {
        calls.push(id)
        return { ok: true }
      },
    },
    executeOperation(operation: { operationType: string }) {
      calls.push(operation.operationType)
      return true
    },
  }
  setTableLayoutLocked(input, true)
  const wrapped = input.dispatcher.dispatchWithResult
  setTableLayoutLocked(input, true)
  assert.equal(input.dispatcher.dispatchWithResult, wrapped)
  assert.deepEqual(wrapped('table:cell-merge'), { ok: true })
  assert.deepEqual(wrapped('format:bold'), { ok: true })
  assert.equal(input.executeOperation({ operationType: 'pageSetup' }), undefined)
  assert.equal(input.executeOperation({ operationType: 'deleteTable' }), undefined)
  setTableLayoutLocked(input, false)
  assert.equal(input.executeOperation({ operationType: 'pageSetup' }), true)
  assert.deepEqual(calls, ['table:cell-merge', 'format:bold', 'pageSetup'])
})

test('표 경로의 긴 이름과 짧은 이름이 섞여도 0번 칸과 해당 표 번호를 유지한다', () => {
  assert.deepEqual(cellAddress({ controlIdx: 2, cellIndex: 0, cellParaIdx: 4 }), { ci: 2, cell: 0, cp: 4 })
  assert.deepEqual(cellAddress({ controlIndex: 0, cellIdx: 5, cellParaIndex: 1 }), { ci: 0, cell: 5, cp: 1 })
})
