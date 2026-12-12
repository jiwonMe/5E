import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Kind, WorkState } from './Figures'

export type Draft = { projectId: string; name: string; updatedAt: number | string }
export type DraftCommands = { dismiss: () => void; restore: (projectId: string) => void }

export function DraftDialog({ rows, commands }: { rows: readonly Draft[]; commands: DraftCommands }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className="exam-draft-dialog" ref={ref} onCancel={commands.dismiss}>
    <h3>자동 저장한 프로젝트</h3>
    {rows.map(row => <button type="button" key={row.projectId} onClick={() => commands.restore(row.projectId)}>
      {row.name} · {new Date(row.updatedAt).toLocaleString('ko-KR')}
    </button>)}
    <button type="button" onClick={commands.dismiss}>닫기</button>
  </dialog>
}

export type DrawCommands = { hasObjects: () => boolean; finish: (send: boolean) => void }

export function DrawBar({ doc, commands }: { doc: Document; commands: DrawCommands }) {
  const [empty, setEmpty] = useState(false)
  useLayoutEffect(() => {
    const back = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || doc.querySelector('.area-capture, .capture-overlay')) return
      event.preventDefault()
      commands.finish(false)
    }
    doc.addEventListener('keydown', back, true)
    return () => doc.removeEventListener('keydown', back, true)
  }, [commands, doc])
  return <div className="exam-draw-bar" role="group" aria-label="그림 그려서 시험지에 넣기">
    <span>{empty ? '캔버스가 아직 비어 있습니다. 그림을 그리거나 붙여 넣은 뒤 다시 누르세요.'
      : '그림을 그리거나 붙여 넣은 뒤 「시험지에 넣기」를 누르세요.'}</span>
    <button type="button" data-draw="back" onClick={() => commands.finish(false)}>돌아가기</button>
    <button type="button" className="exam-primary" data-draw="send" onClick={() => {
      if (!commands.hasObjects()) setEmpty(true)
      else commands.finish(true)
    }}>시험지에 넣기</button>
  </div>
}

type Box = { x: number; y: number; w: number; h: number }
export type Toast = { id: string; kind: Kind; state: WorkState; label?: string }
export type Job = Toast & { startedAt: number; flash?: number; box?: Box; viewport?: Box }
export type JobCommands = { open: (id: string) => void; hide: () => void }

export function JobToast({ toast, commands }: { toast?: Toast; commands: JobCommands }) {
  const text = toast && (toast.label || '그림') + ' — '
    + (toast.kind === 'graph' ? 'AI 그래프 복원' : 'AI 이미지 변환')
    + (toast.state === 'failed' ? '에 실패했습니다' : '이 끝났습니다')
  return <div className="exam-ai-toast" hidden={!toast} role="status" data-figure-id={toast?.id} data-state={toast?.state}>
    <span data-ai-toast-text="">{text}</span>
    <button type="button" data-ai-toast-open="" onClick={() => toast && commands.open(toast.id)}>결과 보기</button>
    <button type="button" data-ai-toast-close="" aria-label="알림 닫기" title="닫기" onClick={commands.hide}>×</button>
  </div>
}

function jobName({ kind, state }: Job) {
  return kind === 'graph'
    ? (state === 'busy' ? '그래프 복원 중' : state === 'failed' ? '복원 실패' : '복원 끝')
    : (state === 'busy' ? '이미지 변환 중' : state === 'failed' ? '변환 실패' : '변환 끝')
}

function clock(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000))
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}

const flashing = (job: Job, now: number) => !!job.flash && now - job.flash < 2600

// 좌표는 엔진의 watchView에서만 받는다. 시간이 바뀌어도 조판 엔진이나 다른 화면을 다시 그리지 않는다.
export const JobLayer = memo(function JobLayer({ jobs, commands }: {
  jobs: readonly Job[]
  commands: JobCommands
}) {
  const [, tick] = useState(0)
  const now = Date.now()
  const delay = jobs.some(job => flashing(job, now)) ? 200 : jobs.some(job => job.state === 'busy') ? 1000 : 0
  useEffect(() => {
    if (!delay) return
    const timer = setInterval(() => tick(value => value + 1), delay)
    return () => clearInterval(timer)
  }, [delay])
  return <div className="exam-ai-jobs">
    {jobs.map(job => {
      const { box: g, viewport: v, id, state } = job
      const visible = g && v && g.x + g.w > v.x && g.y + g.h > v.y && g.x < v.x + v.w && g.y < v.y + v.h
      const busy = state === 'busy'
      return <div key={id} className="exam-ai-job" data-ai-job={id} data-state={state}
        data-flash={flashing(job, now) || undefined} hidden={!visible}
        style={visible ? { left: g.x - 3, top: g.y - 3, width: g.w + 6, height: g.h + 6 } : undefined}
        onClick={() => { if (!busy) commands.open(id) }}>
        <button type="button" className="exam-ai-job-label" tabIndex={busy ? -1 : 0}
          title={busy ? 'AI 창을 닫아도 작업은 계속됩니다' : 'AI 창을 열어 결과를 보고 「한글 파일에 넣기」를 누르세요'}>
          {busy ? '● ' + jobName(job) + ' · ' + clock(now - job.startedAt) : jobName(job) + ' · 눌러서 보기'}
        </button>
      </div>
    })}
  </div>
})
