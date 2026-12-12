import { memo, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react'
import { Results } from './results'

const statusIcons = {
  review: 'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  completed: 'm20 6-11 11-5-5',
  busy: 'M12 8v4l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  interrupted: 'M12 7v6 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  failed: 'M12 8v4 M12 16h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
}

interface TaskActions {
  choose(id: string, toggle: boolean, range: boolean, trusted: boolean): void
  toggle(id: string): void
  selectAll(): void
  menu(id: string, event: MouseEvent | KeyboardEvent, running: boolean): void
  remove(id: string): void
  job(id: string, action: 'retry' | 'cancel'): Promise<void>
}

interface TaskItem {
  scope: string
  id: string
  title: string
  hint: string
  state: keyof typeof statusIcons | 'idle'
  stateLabel: string
  thumbnail?: string
  timing: string
  linked: boolean
  warning: boolean
  attention: boolean
  selected: boolean
  batchSelected: boolean
  disabled: boolean
  jobId?: string
  jobState?: 'queued' | 'running' | 'failed'
  actions: TaskActions
}

export interface TaskNavigation {
  rows: readonly TaskItem[]
  graph: boolean
  selectedCount: number
  locked: boolean
  readOnly: boolean
  issue: string
  shortcut: string
  add(): void
  selectAll(): void
  clear(): void
}

function JobButton({ id, retry, title, run }: {
  id: string
  retry: boolean
  title: string
  run: TaskActions['job']
}) {
  const [pending, setPending] = useState(false)
  const action = retry ? 'retry' : 'cancel'
  return (
    <button type="button" className="ai-task-job-action" disabled={pending}
      data-ai-workspace-job-action={action}
      aria-label={title + (retry ? ' 다시 시도' : ' 변환 취소')}
      title={retry ? '변환 다시 시도' : '변환 취소'}
      onClick={async (event) => {
        event.stopPropagation()
        setPending(true)
        try { await run(id, action) } finally { setPending(false) }
      }}>
      {retry ? '↻' : '■'}
    </button>
  )
}

function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
  if (!['Home', 'End', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key)) return
  const current = event.currentTarget
  const list = current.closest('[data-ai-tab-list]')
  if (!list) return
  const controls = [...list.querySelectorAll<HTMLButtonElement>(':scope > .ai-task-tab .ai-task-tab-select:not(:disabled)')]
  const direction = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1
  const next = event.key === 'Home' ? controls[0] : event.key === 'End' ? controls.at(-1)
    : controls[(controls.indexOf(current) + direction + controls.length) % controls.length]
  if (!next) return
  event.preventDefault()
  next.focus()
  // 위아래 방향키로 작업대를 여는 처리는 목록 밖에서도 동작하는 문서 단축키가 맡는다.
  if (next !== current && !event.shiftKey && !['ArrowUp', 'ArrowDown'].includes(event.key)) {
    next.click()
    next.focus({ preventScroll: false })
  }
}

// 작업 시간만 바뀔 때 다른 작업의 큰 원본 이미지와 선택 버튼은 그대로 둔다.
const TaskCard = memo(function TaskCard(task: TaskItem) {
  const { id, actions, state, jobState, jobId } = task
  const button = useRef<HTMLButtonElement>(null)
  const icon = state === 'idle' ? null : statusIcons[state]
  const running = state === 'busy' || jobState === 'running'
  const label = task.title + ' · ' + task.stateLabel
  const choose = (event: MouseEvent) => {
    if (!task.disabled) actions.choose(id, event.metaKey || event.ctrlKey, event.shiftKey, event.isTrusted)
  }
  const openMenu = (event: MouseEvent | KeyboardEvent) => actions.menu(id, event, running || jobState === 'queued')
  return (
    <div className={['ai-task-tab', task.linked && 'is-exam-linked', task.selected && 'is-on',
      task.batchSelected && 'is-batch-selected'].filter(Boolean).join(' ')}
      data-tab-id={id} data-ai-workspace-link={task.scope} data-work-state={state}
      data-ai-batch-selected={String(task.batchSelected)} data-ai-generation-active={String(running)}
      data-ai-workspace-job={jobId} title={label + ' · ' + task.hint}
      onClick={(event) => {
        if ((event.target as Element).closest('button, a, input, select, textarea')) return
        button.current?.focus({ preventScroll: true })
        choose(event)
      }}
      onContextMenu={openMenu}
      onKeyDown={(event) => {
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openMenu(event)
        if (event.target !== button.current || event.altKey || event.metaKey || event.ctrlKey) return
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault()
          event.stopPropagation()
          if (!event.repeat) actions.remove(id)
        }
      }}>
      {icon && (
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" className="ai-task-tab-status">
          <path d={icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <button ref={button} type="button" className="ai-task-tab-select" disabled={task.disabled}
        data-result-attention={String(task.attention)} aria-pressed={task.selected} aria-label={label}
        onClick={choose}
        onKeyDown={(event) => {
          const mod = event.metaKey || event.ctrlKey
          if (event.key === ' ' && mod) {
            event.preventDefault()
            actions.toggle(id)
          } else if (mod && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'a') {
            event.preventDefault()
            event.stopPropagation()
            actions.selectAll()
          } else moveFocus(event)
        }}>
        <span className="ai-task-tab-thumb-frame" aria-hidden="true">
          {task.thumbnail && <img className="ai-task-tab-thumb" src={task.thumbnail} alt="" />}
        </span>
        <span className="ai-task-tab-copy">
          <span className="ai-task-tab-title" title={task.title}>{task.title}</span>
          <small className="ai-task-tab-time">{jobState === 'queued' ? '실행 대기' : task.timing}</small>
          {task.attention && <small className="ai-result-notice">새 결과</small>}
          {task.warning && <small>연결 확인 필요</small>}
        </span>
      </button>
      {jobId && <JobButton key={jobId} id={jobId} title={task.title || id} retry={jobState === 'failed'} run={actions.job} />}
    </div>
  )
})

function useTaskNavigation() {
  const source = useContext(Results).tasks
  return useSyncExternalStore(source.subscribe, source.read, () => null)
}

function addTitle(data: TaskNavigation) {
  const hint = data.graph ? '그래프 작업대에 새 그래프를 추가합니다' : '이미지를 추가할 새 이미지 작업대를 엽니다'
  return hint + ' · ' + data.shortcut
}

export function TaskRail() {
  return <TaskList data={useTaskNavigation()} />
}

// 접기 단추는 패널 배치 코드가 이동한다. 이 칸에 단추가 있을 때만 목록 변경을 구독한다.
export function TaskMini() {
  const head = useRef<HTMLDivElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  useLayoutEffect(() => {
    const slot = head.current!
    const sync = () => setCollapsed(!!slot.firstElementChild)
    slot.addEventListener('5e:task-toggle-moved', sync)
    sync()
    return () => slot.removeEventListener('5e:task-toggle-moved', sync)
  }, [])
  return (
    <aside className="ai-task-mini" data-ai-task-mini="" aria-label="작업 목록(접힘)">
      <div ref={head} className="ai-task-mini-head" data-ai-task-mini-head="" />
      <div className="ai-task-mini-list" role="list">{collapsed && <MiniTasks />}</div>
    </aside>
  )
}

function MiniTasks() {
  return <TaskNumbers data={useTaskNavigation()} />
}

export function TaskNumbers({ data }: { data: TaskNavigation | null }) {
  if (!data) return null
  return (
    <>
      {data.rows.map((task, index) => {
        const title = task.title + ' · ' + task.stateLabel + ' · ' + task.hint
        return (
          <button key={task.scope + ':' + task.id} type="button" role="listitem"
            className={'ai-task-mini-tab' + (task.selected ? ' is-on' : '')}
            data-ai-mini-tab-id={task.id} aria-current={task.selected} title={title} aria-label={title}
            onClick={() => { if (!task.disabled) task.actions.choose(task.id, false, false, false) }}>
            {index + 1}
            {task.state === 'busy' && <i className="ai-task-mini-dot" aria-hidden="true" />}
          </button>
        )
      })}
      {!data.readOnly && (
        <button type="button" className="ai-task-mini-add" title={addTitle(data)} onClick={data.add}>＋</button>
      )}
    </>
  )
}

export function TaskList({ data }: { data: TaskNavigation | null }) {
  const rows = data?.rows ?? []
  const allSelected = rows.length > 0 && data?.selectedCount === rows.length
  const graph = data?.graph
  const title = graph ? '그래프 작업대' : '이미지 작업대'
  const locked = data?.locked || data?.readOnly
  return (
    <aside className="ai-task-rail" aria-label={title}>
      <div className="ai-rail-heading">
        <strong>{title}</strong>
        <span className="ai-rail-title" aria-hidden="true">작업 목록</span>
      </div>
      <div className="ai-rail-selection-row">
        {data && <output data-ai-selection-count="">{data.selectedCount}개 선택</output>}
        <div className="ai-rail-actions" role="group" aria-label="작업 목록 관리">
          <button type="button" className={'ai-rail-icon' + (allSelected ? ' is-on' : '')}
            data-ai-tab-select-all="" disabled={!!data && (locked || !rows.length)}
            aria-pressed={allSelected} aria-label="전체 선택" title="전체 선택 · ⌘A" onClick={data?.selectAll}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <rect x="2" y="2" width="12" height="12" rx="2" />
              <path d="M5 8.2l2 2 4-4.4" />
            </svg>
          </button>
          <button type="button" className="ai-rail-icon" data-ai-tab-clear="" disabled={locked || !data?.selectedCount}
            aria-label="삭제" title="고른 작업 삭제 · ⌫ (원본 파일은 지우지 않습니다)" onClick={data?.clear}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5" />
            </svg>
          </button>
        </div>
      </div>
      <nav className="ai-task-tabs" data-ai-tabs="" aria-label={title}>
        <div className="ai-task-tab-list" data-ai-tab-list="">
          {rows.map((task) => <TaskCard key={task.scope + ':' + task.id} {...task} />)}
          {data && !data.readOnly && (
            <button type="button" className="ai-task-tab ai-task-add" data-ai-task-add=""
              title={addTitle(data)} onClick={data.add}>
              {graph ? '＋ 그래프 추가' : '＋ 이미지 추가'}
            </button>
          )}
        </div>
        {data && (
          <div data-ai-workspace-batch="" hidden={!data.issue}>
            {data.issue && <p role="alert">{data.issue}</p>}
          </div>
        )}
      </nav>
    </aside>
  )
}
