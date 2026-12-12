import * as Effect from 'effect/Effect'
import { attempt, request, run } from '../../../shared/application/effect'
import { elementFactory } from '../core/elements'
import type { Box, Sheet } from '../model'
import { bounds as rect } from '../shapes/elements'
import { exportRegion, type Include } from './geometry'
import { svgBlob, type createVectorOutput } from './svg'

type RasterOptions = { dpi?: number; bounds?: Box | null; options?: Include }
type Build = ReturnType<typeof createVectorOutput>['buildExportSvg']

function decode(url: string) {
  return request(() => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('SVG rasterization failed'))
    image.src = url
  }))
}

export function createRasterOutput(owner: () => Document, build: Build) {
  return function rasterizeExportCanvas(state: Sheet, { dpi = 300, bounds = null, options = {} }: RasterOptions = {}) {
    const box = exportRegion(state, bounds)
    const width = Math.round(box.w / 25.4 * dpi)
    const height = Math.round(box.h / 25.4 * dpi)
    const image = build(state, bounds, options)
    // PNG·한글·클립보드는 흰 바탕이다. 벡터 파일의 투명도는 바꾸지 않는다.
    const svg = elementFactory(owner)
    image.insertBefore(svg('rect', { ...rect(box), fill: 'white' }), image.querySelector('g'))
    image.setAttribute('width', String(width))
    image.setAttribute('height', String(height))
    const blob = svgBlob(image, 'image/svg+xml;charset=utf-8')

    // 디코딩, 캔버스 생성, 그리기 중 어디에서 실패해도 호출자에게 오류를 보내고 URL을 해제한다.
    return run(Effect.acquireUseRelease(
      attempt(() => URL.createObjectURL(blob)),
      url => decode(url).pipe(Effect.flatMap(decoded => attempt(() => {
        const canvas = owner().createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('그림을 담을 캔버스를 만들지 못했습니다.')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(decoded, 0, 0, width, height)
        return { canvas, widthMm: box.w, heightMm: box.h }
      }))),
      url => Effect.sync(() => URL.revokeObjectURL(url)),
    ))
  }
}
