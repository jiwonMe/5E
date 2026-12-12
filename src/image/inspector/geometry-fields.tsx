import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { degrees, DrawingField, labelSize, labelType, metric } from './drawing-fields'
import type { Field, Row } from './drawing-fields'

const axisVariants = { cross: '십자', quadrant: 'L자', single: '직선' }
const labelFonts = { quantity: '물리량', label: '이름표' }
const axisButton: CSSProperties = {
  flex: 1, padding: '4px 0', marginLeft: 4, border: '1px solid var(--border)', borderRadius: 4,
  background: 'var(--bg-input)', color: '#ddd', cursor: 'pointer', fontSize: 12,
}
const editButton: CSSProperties = {
  padding: '4px 10px', fontSize: 11, cursor: 'pointer', border: '1px solid var(--border)',
  borderRadius: 6, background: 'var(--bg-input)', color: 'var(--text-primary)',
}

type Controls = {
  nodes: Record<string, HTMLElement>
  rows: Record<string, Row<HTMLDivElement | null>>
  axisVarBtns: Record<string, HTMLButtonElement>
}

const register = <T extends HTMLElement,>(map: Record<string, T>, key: string) => (node: T | null) => {
  if (node) map[key] = node
  else delete map[key]
}

/** 같은 도형을 편집하는 동안 숫자 입력, 라벨 초안과 선택 영역을 유지한다.
 * 위치와 단위는 공통 입력과 공유하고, 도형에 따라 달라지는 행 배치는 여기에서 관리한다. */
export function GeometryPanel({ controls, minSize }: { controls: Controls, minSize: number }) {
  const ref = (name: string) => register(controls.nodes, name)
  const field = (key: string, spec: Field) => {
    const view = controls.rows[key] ??= { row: null, input: null, range: null }
    return <div className={key === 'rotation' ? 'insp-row insp-group-geometry' : 'insp-row'}
      ref={node => { view.row = node }}>
      <DrawingField field={spec} view={view} />
    </div>
  }
  const label = (text: string) => <label className="insp-field-label">{text}</label>
  const row = (key: string, children: ReactNode) => <div className="insp-row" ref={ref(key + 'Row')}>{children}</div>
  const toggle = (key: string, text: string) => row(key, <>
    <input ref={ref(key + 'Cb')} type="checkbox" className="insp-cb" />{label(text)}
  </>)
  const text = (key: string, title: string) => row(key, <>
    {label(title)}<input ref={ref(key + 'Inp')} type="text" className="insp-input" />
  </>)
  const number = (key: string, title: string, step: number, min?: number, unit?: string, max?: number) =>
    row(key, <>
      {label(title)}
      <input ref={ref(key + 'Inp')} type="number" className="insp-input" step={step} min={min} max={max} />
      {unit && <span className="insp-unit">{unit}</span>}
    </>)
  const select = (key: string, title: string, options: Record<string, string>) => row(key, <>
    {label(title)}
    <select ref={ref(key + 'Sel')} className="insp-input">
      {Object.entries(options).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select>
  </>)
  const slot = (key: string, title: string) => row(key, <>
    <label className="insp-field-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <input ref={ref(key + 'Cb')} type="checkbox" style={{ width: 'auto', flex: '0 0 auto', margin: 0 }} />{title}
    </label>
    <input ref={ref(key + 'Inp')} type="text" maxLength={60} className="insp-input" />
  </>)

  return <>
    {field('rotation', degrees('회전'))}
    <div ref={ref('xyPair')} className="insp-geometry-pair insp-group-geometry">
      {field('x', metric('X'))}{field('y', metric('Y'))}
    </div>
    <div ref={ref('whPair')} className="insp-geometry-pair insp-group-geometry">
      {field('w', metric('W'))}{field('h', metric('H'))}
    </div>
    {toggle('lockAspect', '비율고정')}
    {row('trim', <button ref={ref('trimBtn')} type="button" className="modal-btn" style={{ width: '100%' }}
      title={'상자를 실제로 보이는 그림에 맞춰 좁힙니다.\n빈 곳이 눌리거나 정렬·내보내기 여백이 어긋날 때 쓰세요.'}>여백 정리</button>)}

    {field('radius', metric('반지름'))}
    <div ref={ref('arcPair')} className="insp-geometry-pair">
      {field('startAngle', degrees('시작각'))}{field('sweepAngle', degrees('사잇각'))}
    </div>
    <div className="insp-2col">
      {field('objectType', { ...labelType, label: '종류' })}
      {select('labelPos', '위치', { above: '위 (above)', below: '아래 (below)' })}
      {row('nodeSize', <>
        {label('점 지름')}
        <span style={{ position: 'relative', display: 'block', minWidth: 0 }}>
          <input ref={ref('nodeSizeInp')} type="number" min={0.2} max={20} step={0.1} className="insp-input"
            style={{ width: '100%', boxSizing: 'border-box', paddingRight: 26 }} />
          <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
            fontSize: 10, color: 'var(--text-secondary)', pointerEvents: 'none' }}>mm</span>
        </span>
      </>)}
      {text('label', '라벨')}
    </div>
    {row('arcLabelEdit', <>
      {label('')}
      <button ref={ref('arcLabelEditBtn')} type="button" style={editButton} title="각도 라벨/기호 입력기 열기">라벨 편집...</button>
    </>)}
    {toggle('showLabel', '라벨 표시')}
    {number('labelerLen', '길이', 0.1, 0, 'mm')}
    {row('labelBg', <>
      {label('배경 가림')}
      <input ref={ref('labelBgCb')} type="checkbox"
        title="라벨 뒤를 흰 사각형으로 통째로 지웁니다(글자 사이 틈까지). 끄면 글자 모양대로만 가립니다" />
    </>)}
    {row('labelHalo', <>
      {label('가림 굵기')}
      <input ref={ref('labelHaloInp')} type="number" className="insp-input" min={0} max={0.6} step={0.01}
        placeholder="0.13" title="글자 크기 대비 흰 테두리 굵기. 비우면 기본값 0.13" />
    </>)}
    <div ref={ref('labelerLine2Row')} className="insp-row" style={{ flexWrap: 'wrap' }}>
      {label('라벨선')}
      <button ref={ref('labelerLine2Btn')} type="button" className="insp-input"
        title="시작점을 최대 5개까지 지정하고 Enter로 확정합니다" />
      <button ref={ref('removeBranchBtn')} type="button" className="insp-input" title="마지막으로 추가한 시작점을 제거합니다">제거</button>
      <span ref={ref('branchHint')} style={{ flexBasis: '100%', fontSize: 11, color: 'var(--text-secondary)' }} />
      <div className="insp-row" style={{ flexBasis: '100%' }}>
        {label('선–글자 간격')}
        <input ref={ref('gapInput')} type="number" className="insp-input" min={0} step={0.1} aria-label="선–글자 간격" />
        <span className="insp-unit">mm</span>
      </div>
    </div>
    {number('labelerAngle', '각도', 1, undefined, '°')}

    <div ref={ref('labelGridB')} className="insp-2col">
      {slot('labelInner', '안쪽')}{select('labelInnerType', '서체', labelFonts)}
      {slot('labelOuter', '바깥')}{select('labelOuterType', '서체', labelFonts)}
      {select('labelOuterPos', '위치', { above: '위', below: '아래', left: '왼쪽', right: '오른쪽' })}
      {field('boxSize', labelSize('크기', minSize))}
    </div>
    {number('gap', '간격', 0.1, 0.1)}
    {field('height', metric('높이'))}
    {number('bodyScale', '소자 크기', 0.1, 0.5, '×', 3)}
    {row('axisVar', <>
      {label('형태')}
      {Object.entries(axisVariants).map(([key, title]) =>
        <button key={key} ref={register(controls.axisVarBtns, key)} type="button" style={axisButton}>{title}</button>)}
    </>)}
    {text('labelX', 'X 라벨')}{text('labelY', 'Y 라벨')}
    {field('axisType', labelType)}
    {number('tick', '눈금 간격', 0.5, 0.5)}
    {select('centerLine', '중앙 점선', { none: '없음', top: '위쪽', bottom: '아래쪽', full: '전체' })}
    {text('term1', '단자1')}{text('term2', '단자2')}
    {field('terminalType', labelType)}
    {field('size', metric('크기'))}
    {field('angle', degrees('각도'))}
    {select('raDir', '방향', { '1': '시계반대', '-1': '시계' })}
    {field('length', metric('길이'))}
    {field('appAngle', degrees('각도'))}
    {field('thickness', metric('굵기'))}
    {field('needleAngle', degrees('방향각'))}
    {select('pulleyVariant', '형태', { basic: '기본형', simple: '단순형' })}
    {toggle('clampFlip', '좌우 반전')}
    {text('scaleText', '표시값')}
  </>
}

export function geometryFields(minSize: number) {
  const body = document.createElement('div')
  body.className = 'insp-body'
  body.style.padding = '4px 6px'
  const controls: Controls & { body: HTMLDivElement } = { body, nodes: {}, rows: {}, axisVarBtns: {} }
  return {
    controls,
    portals: createPortal(<GeometryPanel controls={controls} minSize={minSize} />, body, 'geometry'),
  }
}
