import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { openOverlay } from './overlay'

type Point = { x: number; y: number }
type Bounds = Point & { w: number; h: number }
type Crop = { sourceUrl: string; fullBounds: Bounds; initialBounds: Bounds }
type Drag = { start: Point; before: Bounds; kind: string }

function clip(low: number, value: number, high: number) {
  return Math.max(low, Math.min(high, value))
}

export function moveCrop(full: Bounds, { start, before, kind }: Drag, point: Point) {
  const { x, y, w, h } = before
  if (kind === 'move') return {
    ...before,
    x: clip(full.x, x + point.x - start.x, full.x + full.w - w),
    y: clip(full.y, y + point.y - start.y, full.y + full.h - h),
  }
  const anchor = kind === 'new' ? start : {
    x: kind.endsWith('w') ? x + w : x,
    y: kind.startsWith('n') ? y + h : y,
  }
  return {
    x: Math.min(anchor.x, point.x), y: Math.min(anchor.y, point.y),
    w: Math.abs(anchor.x - point.x), h: Math.abs(anchor.y - point.y),
  }
}

type CropProps = Crop & { finish: (bounds: Bounds | null) => void }

function InlineCrop({ sourceUrl, fullBounds, initialBounds, finish }: CropProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef<Drag | null>(null)
  const [bounds, setBounds] = useState(() => ({ ...initialBounds }))
  const { x, y, w, h } = fullBounds
  const corners = [
    ['nw', bounds.x, bounds.y], ['ne', bounds.x + bounds.w, bounds.y],
    ['sw', bounds.x, bounds.y + bounds.h], ['se', bounds.x + bounds.w, bounds.y + bounds.h],
  ] as const
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  function point(event: PointerEvent<SVGSVGElement>) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(event.currentTarget.getScreenCTM()!.inverse())
    return { x: clip(x, p.x, x + w), y: clip(y, p.y, y + h) }
  }
  function start(event: PointerEvent<SVGSVGElement>) {
    event.preventDefault()
    const kind = (event.target as SVGElement).dataset.cropHandle || 'new'
    drag.current = { start: point(event), before: bounds, kind }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (drag.current) setBounds(moveCrop(fullBounds, drag.current, point(event)))
  }
  function stop() { drag.current = null }
  return <dialog id="exam-inline-crop-dialog" ref={dialog} onCancel={event => { event.preventDefault(); finish(null) }}>
    <strong>보낼 영역 조정</strong>
    <p>기존 테두리를 이동하거나 모서리를 드래그하세요. 바깥에서 드래그하면 새 영역을 지정합니다.</p>
    <svg aria-label="보낼 영역" tabIndex={0} viewBox={[x, y, w, h].join(' ')}
      onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}>
      <image href={sourceUrl} x={x} y={y} width={w} height={h}/>
      <g>
        <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill="#6ba4f80a" stroke="#6ba4f8"
          strokeWidth={2} vectorEffect="non-scaling-stroke" data-crop-handle="move"/>
        {corners.map(([name, cx, cy]) => <circle key={name} cx={cx} cy={cy} r={w / 120}
          fill="white" stroke="#6ba4f8" strokeWidth={1.5} vectorEffect="non-scaling-stroke" data-crop-handle={name}/>)}
      </g>
    </svg>
    <div>
      <button type="button" data-crop-cancel="" onClick={() => finish(null)}>취소</button>
      <button type="button" data-crop-confirm="" className="exam-primary"
        disabled={bounds.w < .1 || bounds.h < .1} onClick={() => finish(bounds)}>확인</button>
    </div>
  </dialog>
}

export function chooseInlineCrop(crop: Crop) {
  return openOverlay<Bounds | null>(document, finish => <InlineCrop {...crop} finish={finish}/>)
}
