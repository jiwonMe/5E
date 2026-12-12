import { createRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { drawingFields } from './drawing-fields'
import type { linePreviews } from './line-previews'

const fronts = [
  ['', '없음'], ['cold', '한랭'], ['warm', '온난'], ['stationary', '정체'], ['occluded', '폐색'],
] as const
const frame: CSSProperties = {
  border: '1px solid var(--border)', borderRadius: 6, background: 'var(--bg-input)', color: 'var(--text-primary)',
}
const button: CSSProperties = { ...frame, fontSize: 11, cursor: 'pointer', padding: '4px 10px' }
const compact: CSSProperties = { ...button, padding: '2px 8px' }
const stack: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 5 }

function lineRefs() {
  return {
    lineLabelFlipRow: createRef<HTMLDivElement>(),
    lineLabelFlipBtn: createRef<HTMLButtonElement>(),
    dashSliders: createRef<HTMLDivElement>(),
    partialControls: createRef<HTMLDivElement>(),
    flipBtn: createRef<HTMLButtonElement>(),
    frontRow: createRef<HTMLDivElement>(),
    frontSel: createRef<HTMLSelectElement>(),
    frontGapRow: createRef<HTMLDivElement>(),
    frontGapInp: createRef<HTMLInputElement>(),
    frontFlipBtn: createRef<HTMLButtonElement>(),
    scatterRow: createRef<HTMLDivElement>(),
    scatterCb: createRef<HTMLInputElement>(),
    scatterOpenBtn: createRef<HTMLButtonElement>(),
  }
}

export function LineInputs({ fields = lineRefs() }: { fields?: ReturnType<typeof lineRefs> }) {
  return <>
    <div className="insp-row" ref={fields.lineLabelFlipRow}>
      <label className="insp-field-label" />
      <button type="button" ref={fields.lineLabelFlipBtn} style={button}>반전</button>
    </div>
    <div ref={fields.dashSliders} style={stack} />
    <div ref={fields.partialControls} style={stack}>
      <div className="insp-row">
        <label className="insp-field-label" />
        <button type="button" ref={fields.flipBtn} style={button}>방향 반전</button>
      </div>
    </div>
    <div className="insp-row" ref={fields.frontRow}>
      <label className="insp-field-label">전선 기호</label>
      <select ref={fields.frontSel} style={{ ...frame, flex: 1, minWidth: 0, fontSize: 12, padding: '2px 4px' }}>
        {fronts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
    <div className="insp-row" ref={fields.frontGapRow}>
      <label className="insp-field-label">기호 간격</label>
      <input ref={fields.frontGapInp} type="number" className="insp-input" min={2} max={40} step={0.5} />
      <span className="insp-unit">mm</span>
      <button type="button" ref={fields.frontFlipBtn} style={compact} title="기호가 붙는 쪽을 뒤집는다">반대쪽</button>
    </div>
    <div className="insp-row" ref={fields.scatterRow}>
      <input ref={fields.scatterCb} type="checkbox" className="insp-cb" />
      <label className="insp-field-label">점만 표시(산점)</label>
      <button type="button" ref={fields.scatterOpenBtn} style={compact} title="점을 ● 대신 ○ 로 — 두 자료를 구분할 때">
        속 빈 원
      </button>
    </div>
  </>
}

type Rows = ReturnType<typeof drawingFields>['rows']
type Previews = ReturnType<typeof linePreviews>['controls']
type Section = (title: string, body: HTMLDivElement) => HTMLDetailsElement

export function lineFields() {
  const body = document.createElement('div')
  body.className = 'insp-body insp-line-grid'
  const fields = lineRefs()
  const portals = createPortal(<LineInputs fields={fields} />, body, 'line-fields')

  // 공용 입력과 미리보기는 이미 각자의 포털에 렌더링되어 있다. 처음 연결할 때만
  // 호스트를 배치해 선택을 바꿔도 편집 중인 글자와 슬라이더의 포커스를 유지한다.
  function connect(rows: Rows, previews: Previews, color: HTMLElement, makeSection: Section) {
    const lineLabelFlipRow = fields.lineLabelFlipRow.current!
    const dashSliders = fields.dashSliders.current!
    const partialControls = fields.partialControls.current!
    const frontRow = fields.frontRow.current!
    const scatterRow = fields.scatterRow.current!
    color.dataset.liteControl = 'color'
    lineLabelFlipRow.before(
      color, rows.width.row, previews.arrowRow, previews.lineModeRow,
      rows.dimensionLabel.row, rows.dimensionType.row, rows.dimensionSize.row,
      rows.waveLength.row, rows.waveAmp.row, rows.tailRatio.row,
      rows.lineLabel.row, rows.lineType.row, rows.lineLabelShow.row,
    )
    dashSliders.before(rows.lineSize.row, previews.dashRow, rows.targetMarker.row, rows.targetDotSize.row)
    dashSliders.append(rows.dashLength.row, rows.dashGap.row)
    partialControls.prepend(rows.ratio.row)
    frontRow.before(rows.close.row)
    scatterRow.before(rows.inline.row, rows.inlinePos.row)
    scatterRow.after(rows.round.row, rows.curveRadius.row, rows.lineAngle.row)
    const sec1 = makeSection('선', body)
    sec1.dataset.liteSection = 'line'
    return {
      sec1, lineLabelFlipRow, lineLabelFlipBtn: fields.lineLabelFlipBtn.current!,
      dashSliders, partialControls, flipBtn: fields.flipBtn.current!,
      frontRow, frontSel: fields.frontSel.current!, frontGapRow: fields.frontGapRow.current!,
      frontGapInp: fields.frontGapInp.current!, frontFlipBtn: fields.frontFlipBtn.current!,
      scatterRow, scatterCb: fields.scatterCb.current!, scatterOpenBtn: fields.scatterOpenBtn.current!,
    }
  }
  return { portals, controls: { connect } }
}
