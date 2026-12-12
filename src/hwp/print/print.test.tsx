import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { run } from '../../shared/application/effect'
import { printNativePages, renderSheetPages, sheetPageSvg } from './index'
import { nativePlan, sheetPlan } from './plan'
import { PrintDocument, printJob } from './PrintDocument'

const paper = (width: number, height: number) => ({ width: width / 25.4 * 7200, height: height / 25.4 * 7200 })
const page = (n: number) => `<svg width="980" height="1440" viewBox="0 0 980 1440"><defs><clipPath id="body-clip"><rect width="10" height="20"/></clipPath></defs><g clip-path="url(#body-clip)"><text>${n}쪽</text></g><use href="#body-clip"/><use xlink:href="#body-clip"/></svg>`
const sheet = {
  getPageDef: () => paper(257, 364),
  pageCount: () => 2,
  renderPageSvg: page,
  free() {},
}

test('구역의 가로·세로·B4를 한 번씩만 읽고 각 쪽의 참조를 자기 SVG에 묶는다', () => {
  const read: number[] = []
  const drawn: number[] = []
  let portable = false
  const doc = {
    ...sheet,
    pageCount: () => 4,
    getPageInfo: (i: number) => JSON.stringify({ sectionIndex: [0, 1, 1, 2][i] }),
    getPageDef(section: number) {
      read.push(section)
      return JSON.stringify([paper(210, 297), paper(297, 210), paper(257, 364)][section])
    },
    renderPageSvg(i: number) {
      assert.ok(portable)
      drawn.push(i)
      return page(i + 1)
    },
    free() { assert.fail('편집 중 문서는 소유자가 해제한다.') },
  }
  const plan = nativePlan({
    borrowDocumentHandle: () => doc,
    withPortableMetrics(draw) {
      portable = true
      try { return draw() } finally { portable = false }
    },
  }, true)
  assert.ok(plan)
  assert.deepEqual(read, [0, 1, 2])
  assert.deepEqual(drawn, [0, 1, 2, 3])
  assert.deepEqual(plan.pages.map(row => row.className), ['p paper0', 'p paper1', 'p paper1', 'p paper2'])
  assert.match(plan.css, /^@page\{size:210\.0mm 297\.0mm;margin:0\}/)
  assert.match(plan.css, /@page paper1\{size:297\.0mm 210\.0mm;/)
  assert.match(plan.css, /@page paper2\{size:257\.0mm 364\.0mm;/)
  const html = render(<PrintDocument plan={plan}/>)
  assert.equal((html.match(/<svg viewBox=/g) ?? []).length, 4)
  assert.ok(html.includes('<rect width="10" height="20"/>'))
  assert.equal((html.match(/p3-body-clip/g) ?? []).length, 4)
  assert.ok(html.includes('url(#p4-body-clip)'))
  assert.equal(plan.message, '4쪽 인쇄 창을 열었습니다 · 인쇄 창에서 「PDF로 저장」을 고르세요.')
})

test('구역을 읽지 못하면 첫 구역, 첫 구역 용지도 없으면 A4를 적용한다', () => {
  const doc = {
    ...sheet,
    getPageInfo: (i: number) => i === 0 ? '{' : { sectionIndex: 3 },
    getPageDef: (section: number) => section === 3 ? '[]' : paper(257, 364),
  }
  const plan = nativePlan({ borrowDocumentHandle: () => doc }, false)
  assert.deepEqual(plan?.pages.map(p => p.className), ['p paper0', 'p paper0'])
  assert.ok(plan?.css.includes('257.0mm 364.0mm'))
  const fallback = nativePlan({ borrowDocumentHandle: () => ({ ...doc, getPageDef: () => '{' }) }, false)
  assert.ok(fallback?.css.includes('210.0mm 297.0mm'))
  assert.equal(fallback?.message, '2쪽 인쇄 창을 열었습니다.')
})

test('시트 미리보기·인쇄의 글자 폭과 참조 분리는 같고 A4 축소는 용지에만 적용한다', () => {
  let calls = 0
  let freed = 0
  const metrics = { withPortableMetrics(draw: () => string) { calls++; return draw() } }
  const doc = {
    ...sheet,
    renderPageSvg: (i: number) => page(i).replace('</svg>', '<script>없음</script></svg>'),
    free() { freed++ },
  }
  const part = sheetPageSvg(metrics, doc, 0, 5)
  assert.match(part, /id="q5-body-clip"/)
  const drawn = renderSheetPages(metrics, () => doc)
  assert.equal(calls, 3)
  assert.equal(freed, 1)
  assert.match(drawn.pages[0], /id="u\d+-body-clip"/)
  assert.notEqual(drawn.pages[0].match(/id="(.*?)"/)?.[1], drawn.pages[1].match(/id="(.*?)"/)?.[1])
  const full = sheetPlan(drawn, '시험지', null)
  const reduced = sheetPlan(drawn, '<견본> & 문제', 'A4')
  assert.deepEqual(full.pages, reduced.pages)
  assert.match(full.css, /width:257\.0mm;height:364\.0mm/)
  assert.match(reduced.css, /width:210\.0mm;height:297\.0mm/)
  assert.match(reduced.message, /A4로 82% 줄임/)
  assert.match(sheetPlan({ ...drawn, widthMm: 210, heightMm: 297 }, '시험지', 'A4').message, /이미 A4라 그대로/)
  const html = render(<PrintDocument plan={reduced}/>)
  assert.match(html, /<title>&lt;견본&gt; &amp; 문제<\/title>/)
  assert.match(html, /<svg width="980" height="1440"/)
  assert.doesNotMatch(html, /<script>/)
})

test('시트의 두 번째 쪽을 그릴 때 실패해도 문서는 한 번만 해제하고 원래 오류를 전달한다', () => {
  let freed = 0
  const expected = new Error('두 번째 쪽')
  const doc = {
    ...sheet,
    renderPageSvg(i: number) { if (i) throw expected; return page(i) },
    free() { freed++ },
  }
  assert.throws(() => renderSheetPages({}, () => doc), e => e === expected)
  assert.equal(freed, 1)
})

test('빈 문서와 읽기 실패는 인쇄 틀을 만들기 전에 안내한다', async () => {
  const messages: string[] = []
  const ctx = { message(text: string) { messages.push(text) } }
  const empty = { ...sheet, pageCount: () => 0, getPageInfo: () => '{}' }
  await printNativePages({ wasm: { borrowDocumentHandle: () => empty } }, ctx, false)
  await printNativePages({ wasm: { borrowDocumentHandle() { throw new Error('문서 없음') } } }, ctx, false)
  assert.deepEqual(messages, ['인쇄할 쪽이 없습니다.', '인쇄 창을 열지 못했습니다: 문서 없음'])
})

test('인쇄 틀을 만드는 중에 실패하면 인쇄하지 않고 즉시 정리한다', async () => {
  const order: string[] = []
  const plan = sheetPlan(renderSheetPages({}, () => sheet), '문서', null)
  const job = printJob(() => plan, () => ({
    render() { order.push('그리기'); throw new Error('그리기 실패') },
    print() { order.push('인쇄') },
    dispose() { order.push('해제') },
  }))
  await assert.rejects(run(job), /그리기 실패/)
  assert.deepEqual(order, ['그리기', '해제'])
})

test('인쇄 명령이 반환된 뒤에도 브라우저가 쪽을 읽는 동안 틀을 보존한다', async t => {
  const order: string[] = []
  const plan = sheetPlan(renderSheetPages({}, () => sheet), '문서', null)
  const job = printJob(() => plan, () => ({
    render(view) { assert.equal(view, plan); order.push('그리기') },
    print() {
      order.push('인쇄')
      t.mock.timers.enable({ apis: ['setTimeout'] })
    },
    dispose() { order.push('해제') },
  }))
  assert.equal(await run(job), plan.message)
  t.mock.timers.tick(59_999)
  assert.deepEqual(order, ['그리기', '인쇄'])
  t.mock.timers.tick(1)
  assert.deepEqual(order, ['그리기', '인쇄', '해제'])
})
