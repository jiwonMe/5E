import type { TaskNavigation } from './tasks'
import { chatHistory } from './chat'
import {
  createContext,
  Fragment,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { flushSync } from 'react-dom'
import { PreviewCard, ReferenceOrder, type Preview, type Reference } from './previews'

interface Candidate {
  id: string
  title: string
  selected: boolean
  child: boolean
  detail?: { thumb?: string; sub?: string }
}
interface Versions {
  title: string
  rows: Candidate[]
  refresh?(): void
  pick(id: string): void
  edit?(id: string, action: string): void
}
interface Sources {
  references?: readonly Reference[]
  visible: boolean
  options: { value: string; label: string }[]
  selected: string
  pick(id: string): void
}
interface Review {
  state: string
  label: string
  summary?: string
  issues: { message: string; highlight?: () => void }[]
  correction?: { label: string; request(): void }
}

// 작업마다 독립된 결과 목록을 가진다. 이미지 크기와 스크롤을 측정하기 전에 DOM 반영을 끝낸다.
function channel<T>() {
  let value: T | null = null
  const listeners = new Set<() => void>()
  return {
    read: () => value,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => {
        listeners.delete(notify)
      }
    },
    show(next: T) {
      value = next
      flushSync(() => listeners.forEach((notify) => notify()))
    },
  }
}
export const workbenchModel = () => ({
  chat: chatHistory(),
  tasks: channel<TaskNavigation>(),
  versions: channel<Versions>(),
  sources: channel<Sources>(),
  comparison: channel<Preview | null>(),
  combined: channel<Preview | null>(),
  review: channel<Review>(),
})
export const Results = createContext<ReturnType<typeof workbenchModel>>(workbenchModel())
function useResult<T>(source: ReturnType<typeof channel<T>>) {
  return useSyncExternalStore(source.subscribe, source.read, () => null)
}

export function PreviewCards() {
  const view = useContext(Results)
  const comparison = useResult(view.comparison)
  const combined = useResult(view.combined)
  const sources = useResult(view.sources)
  return (
    <>
      <PreviewCard preview={comparison} />
      <PreviewCard preview={combined} />
      <ReferenceOrder items={sources?.references ?? []} />
    </>
  )
}

export function SourcePicker() {
  const data = useResult(useContext(Results).sources)
  const label = data?.options.find((item) => item.value === data.selected)?.label
  return (
    <label data-ai-source-picker="" hidden={!data?.visible}>
      <select
        data-ai-source-select=""
        aria-label="살펴볼 원본 선택"
        disabled={!!data && !data.visible}
        title={data?.visible ? label || '원본 선택' : undefined}
        value={data?.selected ?? ''}
        onChange={(e) => data?.pick(e.currentTarget.value)}
      >
        {data?.options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

const commands = [
  ['rename', '이름 바꾸기'],
  ['duplicate', '복제해서 새 판으로'],
  ['delete', '지우기'],
] as const
export function VersionPicker() {
  const data = useResult(useContext(Results).versions)
  const rows = data?.rows ?? []
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [more, setMore] = useState<string>()
  const [current, setCurrent] = useState(0)
  function close(restore = true) {
    setOpen(false)
    setMore(undefined)
    if (restore) trigger.current?.focus()
  }
  function show(last = false) {
    data?.refresh?.()
    setCurrent(last ? rows.length - 1 : 0)
    setOpen(true)
  }
  useLayoutEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!trigger.current?.contains(event.target as Node) && !list.current?.contains(event.target as Node))
        close(false)
    }
    const doc = list.current!.ownerDocument
    doc.addEventListener('pointerdown', outside)
    return () => doc.removeEventListener('pointerdown', outside)
  }, [open])
  useLayoutEffect(() => {
    if (!open) return
    if (more) list.current?.querySelector<HTMLButtonElement>('[data-ai-version-menu] button')?.focus()
    else list.current?.querySelectorAll<HTMLButtonElement>('[data-ai-candidate-option]')[current]?.focus()
  }, [open, more, current])
  function navigate(event: React.KeyboardEvent) {
    switch (event.key) {
      case 'ArrowDown':
        setMore(undefined)
        setCurrent((current + 1) % rows.length)
        break
      case 'ArrowUp':
        setMore(undefined)
        setCurrent((current + rows.length - 1) % rows.length)
        break
      case 'Home':
        setMore(undefined)
        setCurrent(0)
        break
      case 'End':
        setMore(undefined)
        setCurrent(rows.length - 1)
        break
      case 'Enter':
        ;(list.current?.ownerDocument.activeElement as HTMLElement)?.click()
        break
      case 'Escape':
        event.stopPropagation()
        close()
        break
      default:
        return
    }
    event.preventDefault()
  }
  return (
    <div className="ai-version-picker">
      <button
        type="button"
        data-ai-version-button=""
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="ai-version-list"
        disabled={!rows.length}
        title={data?.title}
        ref={trigger}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => {
          if (!open && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            show(e.key === 'ArrowUp')
          }
        }}
      >
        {data?.title || '생성 결과 없음'}
      </button>
      <div
        id="ai-version-list"
        className="ai-version-list"
        data-ai-version-list=""
        role="listbox"
        aria-label="생성 결과 버전"
        tabIndex={-1}
        hidden={!open}
        ref={list}
        onKeyDown={navigate}
      >
        {rows.map(({ id, title, detail, selected, child }, index) => (
          <Fragment key={id}>
            <button
              type="button"
              role="option"
              data-ai-candidate-option={id}
              aria-selected={selected}
              tabIndex={(open ? index === current : selected) ? 0 : -1}
              className={detail ? 'ai-version-row' + (child ? ' is-child' : '') : undefined}
              aria-label={detail ? [title, detail.sub].filter(Boolean).join(' · ') : undefined}
              onClick={() => {
                data?.pick(id)
                close()
              }}
            >
              {detail ? (
                <>
                  <img alt="" draggable={false} src={detail.thumb || undefined} />
                  <span>
                    <b>{title}</b>
                    {detail.sub && <small>{detail.sub}</small>}
                  </span>
                  {selected && <i aria-hidden="true">✓</i>}
                  {data?.edit && (
                    <span
                      className="ai-version-more"
                      data-ai-version-more={id}
                      role="button"
                      aria-label={title + ' 메뉴'}
                      onClick={(event) => {
                        event.stopPropagation()
                        setMore(id)
                      }}
                    >
                      ⋯
                    </span>
                  )}
                </>
              ) : (
                title
              )}
            </button>
            {more === id && (
              <div className="ai-version-menu" data-ai-version-menu={id} role="menu">
                {commands.map(([action, text]) => (
                  <button
                    key={action}
                    type="button"
                    role="menuitem"
                    data-ai-version-menu-action={action}
                    onClick={(event) => {
                      event.stopPropagation()
                      close()
                      data?.edit?.(id, action)
                    }}
                  >
                    {text}
                  </button>
                ))}
              </div>
            )}
          </Fragment>
        ))}
        {rows.some((item) => item.detail) && (
          <div className="ai-version-foot" aria-hidden="true">
            ↑↓ 고르기 · Enter 보기 · 대화의 결과 카드와 같은 목록
          </div>
        )}
      </div>
    </div>
  )
}

export const useReview = () => useResult(useContext(Results).review)
export function ReviewOverview() {
  const review = useReview()
  return (
    <div className="ai-review-overview" hidden>
      <div
        className="ai-review-summary"
        data-ai-review-summary=""
        data-state={review?.state ?? 'idle'}
        role="status"
        aria-live="polite"
      >
        {review?.label ?? '준비됨'}
      </div>
      <label className="ai-review-toggle">
        <input type="checkbox" data-ai-review-mode="" defaultChecked />
        {' 결과 확인'}
      </label>
    </div>
  )
}
export function ReviewIssues() {
  const review = useReview()
  const issues = review?.issues ?? []
  return (
    <section
      data-ai-label-quality-issues=""
      className="ai-label-quality-issues"
      aria-label="라벨 생성 결과 확인 사항"
      hidden={!issues.length && !review?.summary}
    >
      {review?.summary && <p data-ai-label-review-summary="">{review.summary}</p>}
      {!!issues.length && (
        <>
          <strong>{'결과 확인 사항 ' + issues.length + '개'}</strong>
          <ul>
            {issues.map(({ message, highlight }, index) => (
              <li key={index}>
                {highlight ? (
                  <button type="button" title="그림에서 위치 확인" onClick={highlight}>
                    {message}
                  </button>
                ) : (
                  <span>{message}</span>
                )}
              </li>
            ))}
          </ul>
          {review?.correction && (
            <button type="button" data-ai-label-correction-draft="" onClick={review.correction.request}>
              {review.correction.label + ' 교정 요청 준비'}
            </button>
          )}
        </>
      )}
    </section>
  )
}
