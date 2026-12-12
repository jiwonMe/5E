import { useLayoutEffect, useRef, useState } from 'react'
import { runSync } from 'effect/Effect'
import type { Actions } from './actions'
import type { DrawingObject, Panel } from './model'
import { show } from './sections'

type Image = Panel['images'][number]

function Opacity({ image, actions }: { image: Image, actions: Actions }) {
  const snapshot = useRef<DrawingObject[] | null>(null)
  const slider = useRef<HTMLInputElement>(null)
  // React의 range onChange는 이동 중에도 실행된다. 이력 확정은 네이티브 change 한 번이다.
  useLayoutEffect(() => {
    const element = slider.current!
    const commit = () => {
      const previous = snapshot.current
      snapshot.current = null
      if (previous) runSync(actions.commitSnapshot(previous))
    }
    element.addEventListener('change', commit)
    return () => element.removeEventListener('change', commit)
  }, [actions])
  return <div className="insp-row">
    <label className="insp-field-label">투명도</label>
    <input type="range" min={0} max={1} step={0.01} className="insp-range" style={{ flex: 1 }}
      ref={slider} value={image.opacity}
      onInput={e => {
        snapshot.current ??= runSync(actions.snapshot)
        runSync(actions.opacity(image.id, e.currentTarget.valueAsNumber))
      }} />
    <span className="insp-unit" style={{ minWidth: 38, textAlign: 'right' }}>
      {Math.round(image.opacity * 100) + '%'}
    </span>
  </div>
}

const locks = [
  ['imageSelectionLocked', '선택금지'], ['positionLocked', '위치고정'], ['aspectLocked', '비율고정'],
] as const

export function ImageManager({ panel, actions }: { panel: Panel, actions: Actions }) {
  const { images, selectedImage } = panel
  const [managed, setManaged] = useState(selectedImage)
  const image = images.find(item => item.id === (selectedImage ?? managed)) ?? images[0]
  useLayoutEffect(() => { setManaged(image?.id) }, [image?.id])
  return <details open className="insp-section insp-bg-section" style={show(!!image)}>
    <summary className="insp-summary">이미지 관리</summary>
    <div className="insp-body">
      {!image ? <div className="objectify-status" style={{ margin: 0 }}>이미지 없음</div> : <>
        <div className="insp-row">
          <label className="insp-field-label">이미지 선택</label>
          <select className="insp-input" style={{ flex: 1 }} value={image.id} onChange={e => {
            const id = images[e.currentTarget.selectedIndex].id
            setManaged(id)
            runSync(actions.manage(id))
          }}>
            {images.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </div>
        <Opacity image={image} actions={actions} key={image.id} />
        <div className="insp-row insp-image-locks">
          {locks.map(([field, label]) => {
            const selection = field === 'imageSelectionLocked'
            const disabled = !selection && image.selectionLocked
            return <label key={field} style={disabled ? { opacity: 0.45, cursor: 'default' } : undefined}>
              <input type="checkbox" className="insp-cb" disabled={disabled}
                checked={field === 'imageSelectionLocked' ? image.selectionLocked : image[field]}
                onChange={e => runSync(actions.imageLock(image.id, field, e.currentTarget.checked))} />
              <span className="insp-field-label" style={{ margin: 0 }}>{label}</span>
            </label>
          })}
        </div>
        <button type="button" className="modal-btn smart-cutout-start" style={{ width: '100%' }}
          title="남길 물체를 자유롭게 둘러싼 뒤 감도를 조절해 배경을 투명하게 제거"
          onClick={() => runSync(actions.cutout(image.id))}>스마트 누끼</button>
        <div className="insp-row" style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="insp-ab-preset" style={{ flex: 1 }}
            title="영역을 지정해 원본 이미지와 내가 그린 그림을 좌우로 비교"
            onClick={() => runSync(actions.compare(image.id))}>비교</button>
          <button type="button" className="insp-ab-preset insp-image-delete-btn" style={{ flex: 1 }}
            title={'이 이미지를 삭제합니다 (' + actions.keys.undo + '로 실행 취소 가능)'}
            onClick={() => runSync(actions.remove(image.id))}>삭제</button>
        </div>
      </>}
    </div>
  </details>
}
