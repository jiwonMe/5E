import { Fragment } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { svg, type SceneState } from './model'

type PaperProps = { w: number; h: number; tile: number; interval: number; opacity: number }

// 가로와 세로의 원점은 모두 종이 중심이다. 다섯 칸마다 진한 눈금과 수치를 표시한다.
function Grid({ w, h, interval, opacity }: PaperProps) {
  const ink = (alpha: number) => `rgba(0,0,0,${alpha.toFixed(2)})`
  const major = ink(opacity / 10),
    minor = ink((opacity / 10) * 0.5)
  function ticks(vertical: boolean) {
    const half = (vertical ? w : h) / 2
    const start = Math.ceil(-half / interval) * interval
    const end = Math.floor(half / interval) * interval
    const lines = []
    for (let pos = start; pos <= end; pos += interval) {
      const strong = pos % (5 * interval) === 0
      const coords = vertical
        ? { x1: pos, y1: -h / 2, x2: pos, y2: h / 2 }
        : { x1: -w / 2, y1: pos, x2: w / 2, y2: pos }
      lines.push(
        <Fragment key={pos}>
          <line
            {...coords}
            stroke={strong ? major : minor}
            strokeWidth={strong ? 0.3 : 0.2}
            vectorEffect="non-scaling-stroke"
          />
          {strong && (
            <text
              x={vertical ? pos : -w / 2 - 1}
              y={vertical ? h / 2 + 1.5 : pos}
              fontSize="1.8"
              fill={major}
              textAnchor={vertical ? 'middle' : 'end'}
              dominantBaseline={vertical ? 'hanging' : 'middle'}
              fontFamily="IBM Plex Mono, monospace"
            >
              {pos}
            </text>
          )}
        </Fragment>,
      )
    }
    return lines
  }
  return (
    <g id="grid-layer" pointerEvents="none">
      {ticks(true)}
      {ticks(false)}
    </g>
  )
}

export function Paper(props: PaperProps) {
  const { w, h, tile } = props
  return (
    <>
      {tile > 0 && (
        <pattern id="artboard-display-checker" patternUnits="userSpaceOnUse" width={tile} height={tile}>
          <rect x={0} y={0} width={tile} height={tile} fill="#e5e7eb" />
          <rect x={0} y={0} width={tile / 2} height={tile / 2} fill="#b9bec6" />
          <rect x={tile / 2} y={tile / 2} width={tile / 2} height={tile / 2} fill="#b9bec6" />
        </pattern>
      )}
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill={tile > 0 ? 'url(#artboard-display-checker)' : '#ffffff'}
        stroke="#d0d7de"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {props.interval > 0 && <Grid {...props} />}
    </>
  )
}

// 배경은 종이·격자 설정이 바뀔 때만 React로 다시 만든다. 본문과 같은 조각에 복제해
// 한 번에 교체해야 포인터 이동마다 확대경과 MutationObserver가 다시 계산되지 않는다.
export function paperLayer() {
  const template = svg('svg')
  let failure: unknown
  const root = createRoot(template, {
    onUncaughtError(error) {
      failure = error
    },
  })
  let previous: PaperProps | undefined
  function append(state: SceneState, scene: SVGGElement, fragment: DocumentFragment, defs: SVGDefsElement) {
    const { w, h } = state.artboard
    const tile =
      state.artboardDisplay === 'checkerboard'
        ? (state.viewBox.w / Math.max(1, scene.ownerSVGElement?.clientWidth || 1000)) * 16
        : 0
    const interval = state.grid?.visible ? Math.max(1, Number(state.grid.interval) || 10) : 0
    const opacity = interval ? state.grid.opacity : 0
    if (
      !previous ||
      previous.w !== w ||
      previous.h !== h ||
      previous.tile !== tile ||
      previous.interval !== interval ||
      previous.opacity !== opacity
    ) {
      const props = { w, h, tile, interval, opacity }
      failure = undefined
      // 실패하면 React가 비운 배경을 복구 전 문서의 배경으로 잘못 재사용하지 않는다.
      previous = undefined
      flushSync(() => root.render(<Paper {...props} />))
      if (failure) throw failure
      previous = props
    }
    for (const child of template.children) {
      const target = child.localName === 'pattern' ? defs : fragment
      target.appendChild(child.cloneNode(true))
    }
  }
  return { append, dispose: () => root.unmount() }
}
