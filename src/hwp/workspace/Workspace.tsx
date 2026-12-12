import * as Effect from 'effect/Effect'
import { memo } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Header, type Brand, type HeaderCommands } from './Header'
import { FigurePane, type Figure, type FigureCommands } from './Figures'
import { DraftDialog, DrawBar, JobLayer, JobToast, type Draft, type DraftCommands,
  type DrawCommands, type Job, type JobCommands, type Toast } from './Overlays'
import { CheckerPattern, RegionFields, SourceCrop, SourceToolbar, type Region, type SourceCommands } from './Source'

type Placement = { url: string; existing: boolean; hint?: string; enabled: boolean }
type View = {
  busy: boolean
  editing: boolean
  menuOpen: boolean
  canRestore: boolean
  collapsed: boolean
  locked: boolean
  loading: boolean
  status: string
  error?: boolean
  placement?: Placement
  figures: readonly Figure[]
  selected?: string
  figureSlot?: HTMLElement
  sourceBar?: HTMLElement
  region?: Region
  crop?: Region['bounds']
  checker: boolean
  checkerDefs?: SVGDefsElement
  drawing: boolean
  drafts?: readonly Draft[]
  jobs: readonly Job[]
  toast?: Toast
}

type Commands = {
  brand: Brand
  header: HeaderCommands
  rename: () => void
  files: Record<'hwp' | 'project' | 'png', (input: HTMLInputElement) => void>
  figures: FigureCommands
  source: Omit<SourceCommands, 'toggleChecker'>
  draw: DrawCommands
  jobs: JobCommands
  drafts: DraftCommands
}

function PlacementRow({ placement, disabled, action }: {
  placement?: Placement
  disabled: boolean
  action: HeaderCommands['action']
}) {
  return <div className="exam-placement" hidden={!placement}>
    <img alt="보낼 영역 미리보기" src={placement?.url}/>
    <div>
      <strong>{placement?.existing ? '이 탭에 연결된 그림을 갱신합니다' : '삽입할 위치를 선택하세요'}</strong>
      <span data-placement-hint="">{placement?.existing
        ? '기존 위치와 객체 크기를 유지하며 보내는 영역을 바꿉니다. 확인하면 선택한 영역으로 바뀝니다.'
        : placement?.hint || '본문이나 표 셀에서 위치를 클릭한 뒤 확인하세요.'}</span>
    </div>
    <button type="button" data-exam-action="cancel-placement" disabled={disabled}
      onClick={() => action('cancel-placement')}>취소</button>
    <button type="button" data-exam-action="confirm-placement" className="exam-primary"
      disabled={disabled || !placement?.enabled} onClick={() => action('confirm-placement')}>확인</button>
  </div>
}

// 엔진이 삽입한 iframe은 문서가 바뀌어도 같은 호스트를 유지해야 한다.
const Studio = memo(function Studio({ loading }: { loading: boolean }) {
  return <div id="exam-studio">{loading && <div className="exam-loading">시험지 편집기를 준비합니다…</div>}</div>
})

type WorkspaceProps = {
  doc: Document
  regionInspector: HTMLElement
  canvas: SVGSVGElement | null
  view: View
  commands: Commands & { source: SourceCommands }
  onCollapse: (value: boolean) => void
}

function Workspace({ doc, canvas, regionInspector, view, commands, onCollapse }: WorkspaceProps) {
  const disabled = view.busy || view.editing
  return <>
    <Header {...commands.brand} commands={commands.header} disabled={disabled} editing={view.editing} locked={view.locked}
      menuOpen={view.menuOpen} canRestore={view.canRestore} collapsed={view.collapsed} onCollapse={onCollapse}/>
    <div className="exam-body">
      <aside className="exam-sidebar">
        <header className="exam-header">
          <input id="exam-name" defaultValue="새 시험지" maxLength={200} aria-label="시험지 이름"
            disabled={disabled} onInput={commands.rename}/>
          <PlacementRow placement={view.placement} disabled={disabled} action={commands.header.action}/>
        </header>
        <section className="exam-left-tools" aria-label="5E 기능"/>
        {view.figureSlot && createPortal(
          <FigurePane figures={view.figures} selected={view.selected} disabled={disabled} commands={commands.figures}/>,
          view.figureSlot)}
        <footer className="exam-footer">
          <span id="exam-status" role="status" aria-live="polite" data-error={view.error}>{view.status}</span>
        </footer>
      </aside>
      <Studio loading={view.loading}/>
      <div className="exam-focusbar exam-inspector" role="toolbar" aria-label="인스펙터 — 고른 글·표·그림·쪽 설정"/>
    </div>
    <div className="exam-pop" role="dialog" hidden/>
    <input id="exam-hwp-file" type="file" accept=".hwp,.hwpx" hidden onChange={event => commands.files.hwp(event.currentTarget)}/>
    <input id="exam-project-file" type="file" accept=".5e" hidden onChange={event => commands.files.project(event.currentTarget)}/>
    <input id="exam-png-file" type="file" accept=".png" hidden onChange={event => commands.files.png(event.currentTarget)}/>
    {view.sourceBar && createPortal(
      <SourceToolbar checker={view.checker} busy={view.busy} commands={commands.source}/>, view.sourceBar)}
    {view.checkerDefs && createPortal(<CheckerPattern/>, view.checkerDefs)}
    {canvas && createPortal(<SourceCrop bounds={view.crop}/>, canvas)}
    {createPortal(
      <RegionFields region={view.region} busy={view.busy} commands={commands.source}
        error={view.editing && view.error ? view.status : undefined}/>, regionInspector)}
    {createPortal(<>
      <JobLayer jobs={view.jobs} commands={commands.jobs}/>
      <JobToast toast={view.toast} commands={commands.jobs}/>
      {view.drawing && <DrawBar doc={doc} commands={commands.draw}/>}
      {view.drafts && <DraftDialog rows={view.drafts} commands={commands.drafts}/>}
    </>, doc.body)}
  </>
}

const leftKey = '5e.hwp.leftCollapsed'
const backgroundKey = '5e.exam.editBackground'
const readPreference = (key: string) => Effect.runSync(
  Effect.try(() => localStorage.getItem(key)).pipe(Effect.orElseSucceed(() => null)))
const savePreference = (key: string, value: string) => Effect.runSync(
  Effect.try(() => localStorage.setItem(key, value)).pipe(Effect.ignore))

export function mountHwpWorkspace(doc: Document, options: Commands) {
  const panel = doc.createElement('section')
  panel.id = 'rhwp-exam-workspace'
  panel.hidden = true
  panel.setAttribute('aria-label', '시험지 작업 공간')
  panel.setAttribute('role', 'dialog')
  const canvas = doc.querySelector<SVGSVGElement>('#canvas')
  const regionInspector = doc.createElement('section')
  regionInspector.id = 'exam-region-inspector'
  regionInspector.hidden = true
  doc.querySelector('#panel-right')?.prepend(regionInspector)
  const root = createRoot(panel)
  let view: View = {
    busy: false, editing: false, menuOpen: false, canRestore: false, locked: false,
    collapsed: readPreference(leftKey) === '1', checker: false, drawing: false,
    loading: true, status: '준비 중', figures: [], jobs: [],
  }
  function collapse(collapsed: boolean) {
    panel.classList.toggle('exam-left-collapsed', collapsed)
    savePreference(leftKey, collapsed ? '1' : '0')
    update({ collapsed })
  }
  function syncChecker() {
    const checker = readPreference(backgroundKey) === 'checker'
    doc.body.classList.toggle('exam-edit-checker', checker)
    if (canvas && !canvas.querySelector('#exam-edit-checker')) {
      const checkerDefs = doc.createElementNS('http://www.w3.org/2000/svg', 'defs')
      canvas.prepend(checkerDefs)
      update({ checker, checkerDefs })
    } else update({ checker })
  }
  const commands = {
    ...options,
    source: {
      ...options.source,
      toggleChecker(checker: boolean) {
        savePreference(backgroundKey, checker ? 'checker' : 'white')
        syncChecker()
      },
    },
  }
  // 파일 메뉴의 높이·초점과 조판 엔진 연결은 같은 이벤트 안에서 최신 DOM을 읽는다.
  function render() {
    flushSync(() => root.render(<Workspace doc={doc} view={view} commands={commands}
      canvas={canvas} regionInspector={regionInspector} onCollapse={collapse}/>))
  }
  function update(patch: Partial<View>) {
    if (!(Object.keys(patch) as (keyof View)[]).some(key => view[key] !== patch[key])) return
    view = { ...view, ...patch }
    render()
  }
  panel.classList.toggle('exam-left-collapsed', view.collapsed)
  doc.body.append(panel)
  render()
  return {
    panel, regionInspector, update, syncChecker,
    get hasError() { return !!view.error },
    syncCrop(bounds?: Region['bounds']) {
      const crop = view.crop
      if (!bounds) {
        if (crop) update({ crop: undefined })
      } else if (!crop || crop.x !== bounds.x || crop.y !== bounds.y || crop.w !== bounds.w || crop.h !== bounds.h) {
        update({ crop: { ...bounds } })
      }
    },
    hideToast(id?: string) {
      if (!id || view.toast?.id === id) update({ toast: undefined })
    },
  }
}
