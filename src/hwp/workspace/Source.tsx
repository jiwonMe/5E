import { memo, useLayoutEffect, useRef } from 'react'

export type SourceCommands = {
  apply: () => void
  back: () => void
  toggleChecker: (checker: boolean) => void
  undo: (redo: boolean) => void
  recrop: () => void
  settings: (anchor: HTMLButtonElement) => void
}

export function SourceToolbar({ checker, busy, commands }: {
  checker: boolean
  busy: boolean
  commands: SourceCommands
}) {
  return <>
    <span className="exam-edit-bg-toggle" role="group" aria-label="편집 바탕">
      <button type="button" data-edit-bg="white" title="흰 바탕에서 고칩니다" disabled={busy}
        aria-pressed={!checker} onClick={() => commands.toggleChecker(false)}>흰 바탕</button>
      <button type="button" data-edit-bg="checker" title="투명한 곳이 보이도록 격자 바탕에서 고칩니다" disabled={busy}
        aria-pressed={checker} onClick={() => commands.toggleChecker(true)}>투명 격자</button>
    </span>
    <div className="exam-region-actions">
      <button type="button" data-source-apply="" className="exam-primary" disabled={busy}
        onClick={commands.apply}>한글에 넣기</button>
      <button type="button" disabled={busy} onClick={commands.back}>돌아가기</button>
    </div>
  </>
}

export function CheckerPattern() {
  return <pattern id="exam-edit-checker" width="2" height="2" patternUnits="userSpaceOnUse">
    <rect width="2" height="2" fill="#ffffff"/>
    <rect width="1" height="1" fill="#e3e6ea"/>
    <rect x="1" y="1" width="1" height="1" fill="#e3e6ea"/>
  </pattern>
}

const bounds = [['x', 'X'], ['y', 'Y'], ['w', '너비'], ['h', '높이']] as const
const padding = [['top', '위'], ['bottom', '아래'], ['left', '왼쪽'], ['right', '오른쪽']] as const
export type Region = {
  bounds: Record<typeof bounds[number][0], number>
  padding: Record<typeof padding[number][0], number>
  canUndo: boolean
  canRedo: boolean
}

export const SourceCrop = memo(function SourceCrop({ bounds }: { bounds?: Region['bounds'] }) {
  const fill = useRef<SVGRectElement>(null)
  // #scene은 그림 엔진이 그린다. 흰 바탕만 그 아래로 보내고 안내선은 그 위에 둔다.
  useLayoutEffect(() => {
    const node = fill.current
    const scene = node?.parentElement?.querySelector('#scene')
    if (node && scene && node.nextSibling !== scene) node.parentElement!.insertBefore(node, scene)
  }, [bounds])
  const box = bounds && { x: bounds.x, y: bounds.y, width: bounds.w, height: bounds.h }
  return <>
    {box && <rect ref={fill} id="exam-source-crop-fill" {...box} fill="#fff" pointerEvents="none"/>}
    <g id="exam-source-crop" pointerEvents="none">
      {box && <rect {...box} fill="none" stroke="#6ba4f8" strokeWidth={1.5}
        strokeDasharray="6 4" vectorEffect="non-scaling-stroke"/>}
    </g>
  </>
})

type FieldProps = { name: string; label: string; busy: boolean; value?: number; margin?: boolean }
function Field({ name, label, value, busy, margin }: FieldProps) {
  const ref = useRef<HTMLInputElement>(null)
  // 원본 이동 시에도 편집 중인 숫자는 유지한다. 커밋은 엔진이 기존 change 이벤트에서 처리한다.
  useLayoutEffect(() => {
    const input = ref.current!
    if (value !== undefined && input !== input.ownerDocument.activeElement) {
      input.value = String(Number(value.toFixed(3)))
    }
  })
  const title = margin ? label + ' 여백' : label
  return <label>
    <span>{title}</span>
    <input type="number" step="0.5" disabled={busy} ref={ref}
      data-source-region={margin ? undefined : name} data-source-padding={margin ? name : undefined}
      aria-label={(margin ? '그림 ' : '보내는 영역 ') + title}/>mm
  </label>
}

export const RegionFields = memo(function RegionFields({ region, busy, error, commands }: {
  region?: Region
  busy: boolean
  error?: string
  commands: SourceCommands
}) {
  return <>
    <h3>시험지에 보낼 영역</h3>
    <div className="exam-region-fields">
      {bounds.map(([key, label]) => <Field key={key} name={key} label={label} busy={busy} value={region?.bounds[key]}/>)}
    </div>
    <div className="exam-region-fields">
      {padding.map(([key, label]) => <Field key={key} name={key} label={label} busy={busy} value={region?.padding[key]} margin/>)}
    </div>
    <div className="exam-region-history">
      <button type="button" data-region-undo="" disabled={busy || !region?.canUndo}
        onClick={() => commands.undo(false)}>영역 실행 취소</button>
      <button type="button" data-region-redo="" disabled={busy || !region?.canRedo}
        onClick={() => commands.undo(true)}>다시 실행</button>
    </div>
    <button type="button" data-source-recrop="" disabled={busy} onClick={commands.recrop}>영역 다시 드래그</button>
    <button type="button" data-source-settings="" disabled={busy}
      onClick={event => commands.settings(event.currentTarget)}>문서 배치·간격</button>
    <p>영역을 넓히면 원본 또는 빈 공간이 보입니다. 객체의 크기는 유지됩니다.</p>
    <p data-region-status="" role="status" hidden={!error}>{error}</p>
  </>
})
