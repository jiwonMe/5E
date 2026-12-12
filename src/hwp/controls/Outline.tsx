import { useRef, useState, type DragEvent } from 'react'
import { mountView } from './shared'

type Question = {
  sec: number
  start: number
  head: number
  number: number
  label: string
  preview: string
  essay?: boolean
  group?: { from: number; to: number }
}
type Events = {
  onJump: (index: number) => void
  onMove: (index: number, dir: number, keyboard: boolean) => void
  onDrop: (from: number, to: number) => void
  onCopy: (index: number) => void
  onDelete: (index: number) => void
}

function canMove(source: Question, target?: Question) {
  return target && source.sec === target.sec && !source.group && !target.group && !!source.essay === !!target.essay
}

export function Outline({ blocks, events }: { blocks: readonly Question[]; events: Events }) {
  const dragFrom = useRef(-1)
  const [target, setTarget] = useState(-1)
  function endDrag() {
    dragFrom.current = -1
    setTarget(-1)
  }
  function drop(e: DragEvent, index: number) {
    const from = dragFrom.current
    endDrag()
    if (from < 0 || index === from) return
    e.preventDefault()
    events.onDrop(from, index)
  }
  return <section className="exam-outline" aria-label="문항 목록" hidden={!blocks.length}>
    <h2>문항 <small>{blocks.length}</small></h2>
    <ol className="exam-qlist">{blocks.map((q, i) =>
      <li key={i} className={target === i ? 'is-drop-target' : undefined}
        onDragOver={e => {
          if (dragFrom.current < 0) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          setTarget(i)
        }}
        onDragLeave={e => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(current => current === i ? -1 : current)
        }}
        onDrop={e => drop(e, i)}>
        <button type="button" className="exam-q" data-exam-q={i} draggable={!q.group}
          title={q.label + ' ' + q.preview + ' — 끌어서 옮기기 · ⌥↑↓로 순서 바꾸기'}
          onClick={() => events.onJump(i)}
          onKeyDown={e => {
            if (!e.altKey || e.metaKey || e.ctrlKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.preventDefault()
            e.stopPropagation()
            events.onMove(i, e.key === 'ArrowUp' ? -1 : 1, true)
          }}
          onDragStart={e => {
            dragFrom.current = i
            e.dataTransfer.setData('text/plain', '5e-question:' + i)
            e.dataTransfer.effectAllowed = 'move'
          }}
          onDragEnd={endDrag}>
          {q.group && q.start !== q.head && <><small className="exam-qgroup" title="묶음 문항 — 지문과 함께라 순서는 그대로">[{q.group.from}~{q.group.to}]</small>{' '}</>}
          <b>{q.essay ? '서술형 ' + q.number : q.number + '.'}</b> {q.preview || '(빈 문항)'}
        </button>
        {[-1, 1].map(dir => {
          const label = dir === -1 ? '위로' : '아래로'
          return <button key={dir} type="button" className="exam-qmove" data-exam-qmove={i + ':' + dir}
            title={label} aria-label={q.label + ' ' + label} disabled={!canMove(q, blocks[i + dir])}
            onClick={() => events.onMove(i, dir, false)}>{dir === -1 ? '↑' : '↓'}</button>
        })}
        <button type="button" className="exam-qmove" data-exam-qdup={i} title="복제(바로 뒤에 한 벌 더)"
          aria-label={q.label + ' 복제'} onClick={() => events.onCopy(i)}>⧉</button>
        <button type="button" className="exam-qmove" data-exam-qdel={i} title="지우기"
          aria-label={q.label + ' 지우기'} onClick={() => events.onDelete(i)}>×</button>
      </li>)}</ol>
  </section>
}

export function mountHwpOutline(host: HTMLElement, events: Events) {
  return mountView<readonly Question[]>(host, blocks => <Outline blocks={blocks} events={events} />)
}
