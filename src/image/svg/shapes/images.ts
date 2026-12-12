import { bounds, identify, listed, svg } from './elements'
import type { Box, Cutout, Picture, ShapePorts } from './model'

export function viewport(obj: Box, sr: Box) {
  // 잘린 상자에서 원래 그림의 mm 단위 크기를 복원한다. 장치별 가로세로 비율도 유지된다.
  const width = obj.w / sr.w,
    height = obj.h / sr.h
  return { width, height, viewBox: `${sr.x * width} ${sr.y * height} ${obj.w} ${obj.h}` }
}

function imageElement(obj: Picture, srcRect: Box | null, href: string, preserveAspectRatio: string) {
  if (!srcRect) return svg('image', { ...bounds(obj), href, preserveAspectRatio })
  const { width, height, viewBox } = viewport(obj, srcRect)
  const nested = svg('svg', { ...bounds(obj), viewBox, preserveAspectRatio: 'none', overflow: 'hidden' })
  nested.appendChild(svg('image', { x: 0, y: 0, width, height, href, preserveAspectRatio }))
  return nested
}

const unitRect = (fill: string) => svg('rect', { x: 0, y: 0, width: 1, height: 1, fill })
const white = '#ffffff'
const black = '#000000'

export function brushPath(cut: Extract<Cutout, { type: 'brush' }>) {
  const { points } = cut
  const dx = Number(cut.diameterX),
    dy = Number(cut.diameterY)
  if (!points?.length || !(dx > 0) || !(dy > 0)) return null
  // 점 하나도 둥근 획으로 표시되게 아주 짧은 선을 붙인다.
  const first = points[0]
  const tail =
    points.length === 1
      ? 'l .000001 0'
      : points
          .slice(1)
          .map((p) => `L ${p.x / dx} ${p.y / dy}`)
          .join(' ')
  return { transform: `scale(${dx},${dy})`, d: `M ${first.x / dx} ${first.y / dy} ${tail}` }
}

function paintCut(parent: SVGElement, cut: Cutout, ink: string) {
  switch (cut.type) {
    case 'rect':
      parent.appendChild(svg('rect', { ...bounds(cut), fill: ink }))
      break
    case 'brush': {
      const path = brushPath(cut)
      if (!path) return
      const group = svg('g', { transform: path.transform })
      group.appendChild(
        svg('path', {
          d: path.d,
          fill: 'none',
          stroke: ink,
          'stroke-width': 1,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      )
      parent.appendChild(group)
      break
    }
    case 'outside-poly':
    case 'poly':
    case 'path':
    case 'lasso': {
      if (!Array.isArray(cut.points) || cut.points.length < 3) return
      const points = listed(cut.points)
      if (cut.type === 'outside-poly') parent.appendChild(unitRect(ink))
      if (cut.type === 'path' || cut.type === 'lasso') {
        parent.appendChild(
          svg('polygon', {
            points,
            fill: ink,
            stroke: ink,
            'stroke-width': cut.brushWidth || 0.03,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        )
      } else parent.appendChild(svg('polygon', { points, fill: cut.type === 'outside-poly' ? white : ink }))
      break
    }
  }
}

function masked(root: SVGGElement, content: SVGElement, obj: Picture, cuts: readonly Cutout[], suffix = '') {
  if (!cuts.length || !(obj.w > 0) || !(obj.h > 0)) return content
  const id = `imgmask_${obj.id}${suffix}`
  const defs = svg('defs')
  // 중첩 SVG는 경계 상자 해석이 브라우저마다 달라 좌표를 직접 준다.
  // 기본 마스크 여백(좌우·상하 10%)과 상자 안 0~1 좌표를 그대로 사용한다.
  const mask = svg('mask', {
    id,
    maskUnits: 'userSpaceOnUse',
    maskContentUnits: 'userSpaceOnUse',
    x: obj.x - obj.w * 0.1,
    y: obj.y - obj.h * 0.1,
    width: obj.w * 1.2,
    height: obj.h * 1.2,
  })
  const frac = svg('g', { transform: `translate(${obj.x},${obj.y}) scale(${obj.w},${obj.h})` })
  frac.appendChild(unitRect(white))
  for (const cut of cuts) paintCut(frac, cut, black)
  mask.appendChild(frac)
  defs.appendChild(mask)
  root.appendChild(defs)
  const group = svg('g', { mask: `url(#${id})` })
  group.appendChild(content)
  return group
}

function cutoutContent(image: SVGElement, obj: Picture, cuts: readonly Cutout[], hasWhite: boolean) {
  if (!cuts.length) return image
  const root = svg('g')
  if (!hasWhite) {
    const result = masked(root, image, obj, cuts)
    if (result === image) return image
    root.appendChild(result)
    return root
  }

  // 흰색으로 덮은 자리도 뒤의 투명 지우개로 지워져야 하므로 원래 작업 순서로 포갠다.
  let content = image
  cuts.forEach((cut, i) => {
    if (cut.background === 'white') {
      const fill = svg('svg', {
        ...bounds(obj),
        viewBox: '0 0 1 1',
        preserveAspectRatio: 'none',
        overflow: 'hidden',
      })
      paintCut(fill, cut, white)
      const group = svg('g')
      group.appendChild(content)
      group.appendChild(fill)
      content = group
    } else content = masked(root, content, obj, [cut], `_step${i}`)
  })
  root.appendChild(content)
  return root
}

function rotate(el: SVGElement, obj: Picture) {
  const rotation = obj.rotation ?? 0
  if (rotation !== 0)
    el.setAttribute('transform', `rotate(${rotation},${obj.x + obj.w / 2},${obj.y + obj.h / 2})`)
  return el
}

export function imageRenderers({ getSvgAsset, normalizeSrcRect, loadableImageSrc }: ShapePorts) {
  type Resolver = (safeUrl: string) => string
  let resolve: Resolver | null = null
  const clipped = (obj: Picture) => (obj.w > 0 && obj.h > 0 ? normalizeSrcRect(obj.srcRect) : null)
  return {
    // 편집 화면에서만 큰 data URL을 캐시된 blob URL로 바꾼다. 내보낼 때는 원본을 쓴다.
    setImageHrefResolver(resolver: Resolver | null) {
      resolve = resolver
    },
    renderImage(obj: Picture) {
      const safe = loadableImageSrc(obj.src)
      const image = imageElement(obj, clipped(obj), resolve ? resolve(safe) : safe, 'none')
      const cuts = Array.isArray(obj.cutouts) ? obj.cutouts : []
      const hasWhite = cuts.some((c) => c.background === 'white')
      if (!hasWhite && obj.opacity != null) image.setAttribute('opacity', String(obj.opacity))
      if (!cuts.length) return rotate(identify(image, obj.id), obj)
      const group = rotate(identify(svg('g'), obj.id), obj)
      if (hasWhite && obj.opacity != null) group.setAttribute('opacity', String(obj.opacity))
      group.appendChild(cutoutContent(image, obj, cuts, hasWhite))
      return group
    },
    renderSvgAsset(obj: Picture) {
      const asset = getSvgAsset(obj.assetId)
      const href = loadableImageSrc(obj.src) || asset?.dataUri || ''
      const group = identify(svg('g'), obj.id)
      group.appendChild(svg('rect', { ...bounds(obj), fill: 'transparent' }))
      const image = imageElement(obj, clipped(obj), href, 'xMidYMid meet')
      const cuts = obj.cutouts || []
      group.appendChild(
        cutoutContent(
          image,
          obj,
          cuts,
          cuts.some((c) => c.background === 'white'),
        ),
      )
      return rotate(group, obj)
    },
  }
}
