import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { imageCache } from './images'
import { Paper } from './Paper'
import type { SceneState } from './model'

test('종이 원점과 눈금은 mm 단위로 유지되고 바둑판 타일만 배율을 따른다', () => {
  const props = { w: 80, h: 60, tile: 4, interval: 5, opacity: 6 }
  const render = (tile: number) =>
    renderToStaticMarkup(
      <svg>
        <Paper {...props} tile={tile} />
      </svg>,
    )
  const base = render(4)
  assert.match(base, /<rect x="-40" y="-30" width="80" height="60"/)
  assert.match(base, /patternUnits="userSpaceOnUse" width="4" height="4"/)
  assert.equal(base.match(/<line /g)?.length, 30)
  assert.equal(base.match(/<text /g)?.length, 6)
  assert.equal(base.split('id="grid-layer"')[1], render(2).split('id="grid-layer"')[1])
  assert.doesNotMatch(render(0), /pattern|checker/)
})

const picture = (id: string) => ({
  id,
  type: 'image' as const,
  x: 0,
  y: 0,
  w: 10,
  h: 10,
  src: 'data:image/png;base64,' + Buffer.from(id.repeat(2048)).toString('base64'),
})

function sheet(): SceneState {
  return {
    grid: { visible: false, interval: 10, opacity: 6 },
    viewBox: { x: -50, y: -40, w: 100, h: 80 },
    artboard: { w: 80, h: 60 },
    objects: [],
    activeLayerId: 1,
    activeTool: 'V',
    activePageId: 'first',
    pages: [{ id: 'first', objects: [] }],
  }
}

test('그림 주소는 다른 쪽과 편집 세션에서도 재사용하고 새 문서로 바꾸면 놓아 준다', () => {
  const cache = imageCache()
  const state = sheet()
  const a = picture('a'),
    b = picture('b')
  state.pages = [{ id: 'first' }, { id: 'second', objects: [a] }]
  state.imageEditSession = b
  cache.begin(state)
  const first = cache.resolve(a.src),
    second = cache.resolve(b.src)
  try {
    assert.match(first, /^blob:/)
    for (let i = 0; i < 100; i++) cache.begin(state)
    assert.equal(cache.resolve(a.src), first)
    assert.equal(cache.resolve(b.src), second)
    cache.begin(sheet())
    assert.equal(resolveObjectURL(first), undefined)
    assert.equal(resolveObjectURL(second), undefined)
  } finally {
    cache.clear()
  }
})

test('활성 쪽의 옛 사본이 그림 주소를 붙들지 않고 편집 종료 시 남은 주소를 모두 해제한다', () => {
  const cache = imageCache()
  const state = sheet()
  const stale = picture('old'),
    active = picture('new')
  state.pages = [{ id: 'first', objects: [stale] }]
  state.objects = [active]
  cache.begin(state)
  const before = cache.resolve(stale.src),
    after = cache.resolve(active.src)
  try {
    for (let i = 0; i < 50; i++) cache.begin(state)
    assert.ok(resolveObjectURL(before))
    for (let i = 0; i < 25; i++) cache.begin(state)
    assert.equal(resolveObjectURL(before), undefined)
    assert.ok(resolveObjectURL(after))
  } finally {
    cache.clear()
  }
  assert.equal(resolveObjectURL(after), undefined)
})

test('복구한 다른 페이지에 잘못된 값이 섞여도 거기서 쓰는 그림은 남긴다', () => {
  const cache = imageCache()
  const image = picture('second')
  cache.begin(sheet())
  const url = cache.resolve(image.src)
  try {
    const recovered = sheet()
    recovered.pages = [{ id: 'second', objects: JSON.parse('[null,3,"잘못된 값"]') }]
    recovered.pages[0].objects?.push(image)
    cache.begin(recovered)
    assert.ok(resolveObjectURL(url))
  } finally {
    cache.clear()
  }
})
