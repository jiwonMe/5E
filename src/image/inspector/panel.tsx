import { geometryFields } from './geometry-fields'
import { lineFields } from './line-fields'
import { linePreviews, linePreviewState } from './line-previews'
import { drawingFields } from './drawing-fields'
import { useCallback, useState } from 'react'
import { createScienceForm, ScienceFields } from './science'
import type { FieldSchema, ScienceForm } from './science'
import type { ReactNode } from 'react'
import { Font, TextDetail } from './font'
import { Fill } from './fill'
import { readStyles } from './style'
import type { SelectedStyles } from './style'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { inspectorActions } from './actions'
import type { Actions, InspectorPorts } from './actions'
import { inspectDrawing, scienceSections } from './model'
import type { Arrangement, Drawing, Panel } from './model'
import { Arrange } from './arrange'
import { ImageManager } from './images'
import { Artboard, Group, Layers, Protection, show } from './sections'
import { mountInspectorColor, mountInspectorMode } from './widgets'

type Editors = Map<string, {
  element: HTMLDetailsElement
  setForm(form: ScienceForm): void
}>

interface Props {
  panel: Panel
  selection: Arrangement
  actions: Actions
  styles: SelectedStyles
  editors: Editors
}

const objectSections = [
  ['pendulum', '진자'], ['spring', '용수철'], ['apparatus', '기구 설정'],
  ['apparatus', '광학대 조건'], ['apparatus', '실험장치 조건'],
  ['chargefield', '전기력선'], ['fieldlines', '자기력선'], ['standingwave', '정상파'],
  ['coordplane', '좌표평면'], ['funcgraph', '함수 그래프'],
] as const

/** 좌표·과학 수치 칸의 편집 세션은 선택이 바뀌어도 유지한다.
 * 각 전용 편집기는 처음 한 번 본문을 연결하고, 섹션과 순서는 React가 관리한다. */
function FieldSection({ editors, title, id = title, visible, children, className = '' }: {
  editors: Editors, title: string, id?: string, visible: boolean, children?: ReactNode, className?: string
}) {
  const [form, setForm] = useState<ScienceForm>()
  const register = useCallback((element: HTMLDetailsElement | null) => {
    if (element) editors.set(id, { element, setForm })
    else editors.delete(id)
  }, [id, editors])
  return <details open className={('insp-section ' + className).trim()} style={show(visible)} ref={register}>
    <summary className="insp-summary">{title}{children}</summary>
    {form && <ScienceFields form={form} />}
  </details>
}

export function InspectorPanel({ panel, selection, actions, editors, styles }: Props) {
  return <>
    <Arrange selection={selection} actions={actions} />
    <ImageManager panel={panel} actions={actions} />
    <div id="inspector-empty" style={show(panel.empty)} />
    <div id="inspector-content" style={show(!panel.empty)} onFocus={({ target }) => {
      if (target instanceof HTMLInputElement && target.type === 'number') target.select()
    }}>
      <p data-ai-label-review-draft-notice="" hidden={!panel.review}>
        검토용 결과 · 자동 검수 미통과. 라벨을 클릭해 수정하고 위치와 연결 대상을 확인하세요.
      </p>
      <Group panel={panel} actions={actions} split />
      <FieldSection editors={editors} title="선" visible={panel.line}>
        <TextDetail panel={panel} actions={actions} leader />
      </FieldSection>
      <Font font={styles.font} panel={panel} actions={actions} />
      <Fill fill={styles.fill} visible={panel.fill} actions={actions} />
      <Font font={styles.font} panel={panel} actions={actions} multi />
      <FieldSection editors={editors} title="크기·위치" visible={panel.geometry}
        className={'insp-section-geometry' + (panel.grouped ? ' insp-is-group' : '')} />
      <Protection panel={panel} actions={actions} />
      {objectSections.map(([type, title]) =>
        <FieldSection key={title} editors={editors} title={title} visible={type === panel.type} />)}
      {scienceSections.map(([type, title]) =>
        <FieldSection key={type} editors={editors} title={title} id={type} visible={type === panel.type} />)}
    </div>
    <Artboard panel={panel} actions={actions} />
    <Layers panel={panel} actions={actions} />
  </>
}

export function mountImageInspector(host: HTMLElement, ports: InspectorPorts, dashes: readonly { label: string }[] = []) {
  const root = createRoot(host)
  const editors: Editors = new Map()
  const actions = inspectorActions(ports)
  const previews = linePreviews(dashes)
  const lineLayout = lineFields()
  const { rows, portals } = drawingFields(ports.style.minSize)
  const geometry = geometryFields(ports.style.minSize)
  let previous: string | undefined
  function draw(state: Drawing) {
    const result = inspectDrawing(state)
    const { panel, selected } = result
    const line = linePreviewState(selected[0])
    const styles = readStyles(ports.style, panel, selected)
    const selection = ports.describe(panel.arrange ? selected : [])
    // 캔버스의 포인터 이동은 속성 칸 값을 바꾸지 않는 한 다시 그릴 필요가 없다.
    const key = JSON.stringify([panel, selection, styles, line])
    if (key !== previous) {
      previous = key
      flushSync(() => root.render(
        <>
          <InspectorPanel panel={panel} selection={selection} actions={actions} editors={editors} styles={styles} />
          {portals}
          {geometry.portals}
          {lineLayout.portals}
          {previews.render(line)}
        </>
      ))
    }
    return result
  }
  draw(ports.state.get())
  return {
    draw, rows, linePreviews: previews.controls,
    geometry: geometry.controls, lineLayout: lineLayout.controls,
    mountMode: mountInspectorMode,
    makeColorPicker: mountInspectorColor,
    bindFields(id: string, schema: FieldSchema, plain = false) {
      const section = editors.get(id)
      if (!section) throw new Error('등록되지 않은 과학 속성 칸 ' + id)
      const form = createScienceForm(schema, plain)
      flushSync(() => section.setForm(form))
      return { ...form, section: section.element }
    },
    bindSection(id: string, body: HTMLElement) {
      const section = editors.get(scienceSections.find(([, title]) => title === id)?.[0] ?? id)?.element
      if (!section) throw new Error('등록되지 않은 속성 칸 ' + id)
      section.appendChild(body)
      return section
    },
  }
}
