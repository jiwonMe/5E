import { memo, useEffect, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

interface Chip {
  id: string
  label: string
  strong?: boolean
  title?: string
  kind?: string
  target?: string
  text?: string
  payload?: { kind?: string }
}
interface Card {
  id: string
  name?: string
  src: string
  subline: string
  viewing: boolean
  side: 'left' | 'right' | null
  comparable: boolean
  chips: readonly Chip[]
}
interface Step {
  key: string
  state: string
  text?: string
}
type Status = { type: 'status'; rows: readonly Step[]; elapsedMs?: number }
type Entry =
  { type: 'divider' } | { type: 'chips'; chips: readonly Chip[] } | { type: 'result'; id: string } | Status
type Message =
  | { type: 'text'; kind: string; text: string; transient?: boolean }
  | { type: 'thinking' }
  | { type: 'usage'; text: string }
  | { type: 'entry'; entry: Entry; card?: Card; steps?: readonly Step[]; time?: string }

type Line = Message & { key: number }
interface State {
  lines: readonly Line[]
  busy: boolean
  undo: boolean
  restored: boolean
}
type Format = {
  result(id: string): Card | undefined
  status(row: Step): string
  clock(ms: number): string
}
type Stored = { text: string; kind: string; chat?: Entry }
const emphasis = /\*\*([^*\n]+)\*\*/g

/** 화면의 버튼·소요 시간·비교 안내는 저장하지 않는다. 예전 작업 파일과 같은 메시지 형식을 쓴다. */
function snapshot(lines: readonly Line[]): Stored[] {
  const messages: Stored[] = []
  for (const line of lines) {
    if (line.type === 'entry')
      messages.push({ kind: 'assistant', text: '', chat: structuredClone(line.entry) })
    if (line.type === 'text' && !line.transient) {
      const text = line.kind === 'assistant' ? line.text.replace(emphasis, '$1') : line.text
      messages.push({ text, kind: line.kind === 'user' || line.kind === 'error' ? line.kind : 'assistant' })
    }
  }
  return messages
}

const initial: State = { lines: [], busy: false, undo: false, restored: false }

// 작업실마다 한 벌을 만든다. 복원 중에는 대화 전체를 한 번에 반영해 이전 작업의 상태와 섞이지 않게 한다.
export function chatHistory() {
  let state = initial
  let serial = 0
  let restoring = false
  const subscribers = new Set<() => void>()
  const update = (next: Partial<State>) => {
    state = { ...state, ...next }
    if (!restoring) flushSync(() => subscribers.forEach((notify) => notify()))
  }
  function put(message: Message, key?: number) {
    const line = { ...message, key: key ?? ++serial }
    if (key === undefined) update({ lines: [...state.lines, line] })
    else if (state.lines.some((row) => row.key === key))
      update({ lines: state.lines.map((row) => (row.key === key ? line : row)) })
    return line.key
  }
  function omit(predicate: (line: Line) => boolean) {
    const lines = state.lines.filter((line) => !predicate(line))
    if (state.lines.length !== lines.length) update({ lines })
  }
  return {
    read: () => state,
    subscribe(notify: () => void) {
      subscribers.add(notify)
      return () => {
        subscribers.delete(notify)
      }
    },
    snapshot: () => snapshot(state.lines),
    restore(fill: () => void) {
      restoring = true
      const previous = state
      state = { ...initial, restored: true, busy: previous.busy }
      try {
        fill()
      } catch (error) {
        state = previous
        throw error
      } finally {
        restoring = false
      }
      update({})
    },
    text: (text: string, kind: string, transient = false) => put({ type: 'text', text, kind, transient }),
    thinking: () => put({ type: 'thinking' }),
    usage: (text: string, key?: number) => put({ type: 'usage', text }, key),
    entry(entry: Entry, format: Format, live = false, key?: number) {
      switch (entry.type) {
        case 'result':
          return put({ type: 'entry', entry, card: format.result(entry.id) })
        case 'chips':
        case 'divider':
          return put({ type: 'entry', entry })
        case 'status': {
          const steps = (entry.rows ?? []).map((step) => {
            const row = live ? step : { ...step, state: 'done' }
            return { ...row, text: format.status(row) }
          })
          const time = Number.isFinite(entry.elapsedMs) ? format.clock(entry.elapsedMs!) : undefined
          return put({ type: 'entry', entry, steps, time }, key)
        }
      }
    },
    sync(busy: boolean, result?: Format['result']) {
      let changed = busy !== state.busy
      const lines = result
        ? state.lines.map((line) => {
            if (line.type !== 'entry' || line.entry.type !== 'result') return line
            changed = true
            return { ...line, card: result(line.entry.id) }
          })
        : state.lines
      if (changed) update({ busy, lines })
    },
    undo(enabled: boolean) {
      if (state.undo !== enabled) update({ undo: enabled })
    },
    remove(key: number) {
      omit((line) => line.key === key)
    },
    clear(kind: 'chips' | 'status') {
      omit((line) => line.type === 'entry' && line.entry.type === kind)
    },
    removeDivider() {
      const last = [...state.lines]
        .reverse()
        .find((line) => line.type === 'entry' && line.entry.type === 'divider')
      if (last) omit((line) => line === last)
      update({ undo: false })
    },
  }
}

function TextMessage({ text, kind }: { text: string; kind: string }) {
  if (kind !== 'assistant') return text
  return text.split(emphasis).map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part))
}

const steps = [
  [0, '생각하는 중'],
  [4000, '말씀을 정리하는 중'],
  [10000, '그림 구성을 짜는 중'],
  [20000, '조금만 더 기다려 주세요'],
] as const
function Thinking() {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const timer = setInterval(() => setElapsed(Date.now() - start), 500)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.floor(elapsed / 1000)
  const label = [...steps].reverse().find(([at]) => elapsed >= at)?.[1]
  return (
    <>
      <span className="ai-chat-thinking-dots" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="ai-chat-thinking-text">{label}</span>
      <span className="ai-chat-thinking-time">
        {seconds >= 60 ? `${Math.floor(seconds / 60)}분 ${seconds % 60}초` : `${seconds}초`}
      </span>
    </>
  )
}

const styles = [
  ['convert-style-line', 'general', '시험지 선화로', '물체만 깔끔한 흑백 선화(교과서 길)'],
  ['convert-style-photo', 'exam', '실사 느낌으로', '사진의 질감·명암을 살린 흑백(기출 길) · 30~40초'],
] as const
function Chips({ chips, busy, item }: { chips: readonly Chip[]; busy: boolean; item?: string }) {
  const [style, setStyle] = useState<string>()
  return (
    <div className="ai-chat-chips">
      {chips.map((chip) => {
        const menu = chip.id === 'convert-style'
        const fill = item && chip.kind === 'fill'
        return (
          <button
            key={chip.id}
            type="button"
            className={'ai-chat-chip' + (chip.strong ? ' is-strong' : '')}
            data-ai-chip={chip.id}
            data-ai-chip-for={item}
            data-ai-chip-target={chip.target}
            data-ai-chip-text={chip.text}
            data-ai-flow-chip={item ? undefined : ''}
            data-ai-chip-payload={chip.payload && JSON.stringify(chip.payload)}
            title={fill ? '입력칸에 말을 넣습니다 · 고친 뒤 실행하세요' : chip.title || chip.label}
            disabled={busy && !fill}
            aria-expanded={menu ? !!style : undefined}
            onClick={menu ? () => setStyle(style ? undefined : (chip.payload?.kind ?? 'general')) : undefined}
          >
            {chip.label}
          </button>
        )
      })}
      {style && (
        <div className="ai-convert-style-menu" role="menu">
          {styles.map(([id, target, label, note]) => {
            const current = style === target
            return (
              <button
                key={id}
                type="button"
                role="menuitem"
                data-ai-chip={id}
                data-ai-flow-chip=""
                disabled={current || busy}
                className={current ? 'is-current' : undefined}
              >
                <span>{current ? '✓ ' + label : label}</span>
                <small>{current ? '지금 그림 · ' + note : note}</small>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Result({ card, busy }: { card?: Card; busy: boolean }) {
  if (!card) return <div className="ai-chat-result is-gone">지운 결과</div>
  const { id, name, viewing, side } = card
  return (
    <div className={'ai-chat-result' + (viewing ? ' is-viewing' : '') + (side ? ' is-compared' : '')}>
      <button
        type="button"
        className="ai-chat-result-open"
        data-ai-chat-open={id}
        title={viewing ? '지금 보는 결과' : `${name || '결과'}로 보기`}
      >
        <img alt="" src={card.src} draggable={false} />
        <span className="ai-chat-result-meta">
          <b>{name || '생성 결과'}</b>
          <small>{card.subline}</small>
        </span>
      </button>
      {side ? (
        <span className="ai-chat-badge is-side">{side === 'left' ? '왼쪽' : '오른쪽'}</span>
      ) : viewing ? (
        <span className="ai-chat-badge">보는 중</span>
      ) : card.comparable ? (
        <button
          type="button"
          className="ai-chat-badge ai-chat-compare"
          data-ai-chat-compare={id}
          title={`${name || '이 결과'}를 왼쪽에, 보는 결과를 오른쪽에 두고 비교합니다`}
        >
          비교
        </button>
      ) : null}
      {card.chips.length > 0 && <Chips item={id} chips={card.chips} busy={busy} />}
    </div>
  )
}

const ChatLine = memo(function ChatLine({
  line,
  before,
  undo,
  busy,
}: {
  line: Line
  before: boolean
  undo: boolean
  busy: boolean
}) {
  if (line.type === 'usage') return <div className="ai-turn-usage">{line.text}</div>
  const dim = before ? ' is-before-reset' : ''
  if (line.type === 'thinking')
    return (
      <div
        className={'ai-msg assistant ai-chat-thinking' + dim}
        data-ai-chat-thinking=""
        role="status"
        aria-live="polite"
      >
        <Thinking />
      </div>
    )
  if (line.type === 'text')
    return (
      <div className={'ai-msg ' + line.kind + dim} data-ai-transient={line.transient ? '' : undefined}>
        <TextMessage text={line.text} kind={line.kind} />
      </div>
    )
  const { entry } = line
  return (
    <div
      className={'ai-msg ' + (entry.type === 'chips' ? 'assistant chips' : entry.type) + dim}
      data-ai-chat={JSON.stringify(entry)}
      role={entry.type === 'divider' ? 'separator' : undefined}
    >
      {entry.type === 'divider' && (
        <>
          <span>여기부터 새 대화 · 위 대화는 그림에 쓰지 않아요</span>
          {undo && (
            <button type="button" data-ai-newchat-undo="" title="새 대화를 취소하고 앞 대화를 이어 갑니다">
              되돌리기
            </button>
          )}
        </>
      )}
      {entry.type === 'result' && <Result card={line.card} busy={busy} />}
      {entry.type === 'chips' && <Chips chips={entry.chips ?? []} busy={busy} />}
      {entry.type === 'status' && (
        <ul className="ai-status-rows">
          {line.steps?.map((row, i) => (
            <li
              key={row.key}
              className={'ai-status-row is-' + (row.state === 'current' ? 'current' : 'done')}
            >
              <i aria-hidden="true" />
              <span>{row.text}</span>
              {i === line.steps!.length - 1 && line.time && <time>{line.time}</time>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})

export function ChatLines({ state }: { state: State }) {
  let last = -1
  state.lines.forEach((line, i) => {
    if (line.type === 'entry' && line.entry.type === 'divider') last = i
  })
  if (!state.lines.length)
    return (
      <p className="ai-log-empty" data-ai-log-empty="">
        {state.restored
          ? '필요한 것을 말하거나 아래 단추를 바로 누르세요.'
          : '질문이나 전체 그림에 대한 추가 요구사항을 남길 수 있습니다.'}
      </p>
    )
  return state.lines.map((line, i) => (
    <ChatLine
      key={line.key}
      line={line}
      before={i < last}
      undo={state.undo && i === last}
      busy={state.busy}
    />
  ))
}
export function ChatLog({ history }: { history: ReturnType<typeof chatHistory> }) {
  const state = useSyncExternalStore(history.subscribe, history.read, () => initial)
  return <ChatLines state={state} />
}
