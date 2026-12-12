import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

type Destination = 'image' | 'graph'
type Action = 'copy' | 'duplicate' | 'send' | 'remove'
interface Operations<T> {
  copy(target: T): unknown
  duplicate(target: T): unknown
  send(target: T, kind: Destination): unknown
  remove(target: T): unknown
  onError(error: unknown): void
}
interface Availability {
  canCopy?: boolean
  readOnly?: boolean
  running?: boolean
}
interface Menu extends Availability {
  x: number
  y: number
  destination: Destination
  close(restore?: boolean): void
  choose(action: Action): void
}

function TaskMenu({ menu }: { menu: Menu }) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = host.current!
    box.scrollTop = 0
    box.style.left = Math.max(8, Math.min(menu.x, innerWidth - box.offsetWidth - 8)) + 'px'
    box.style.top = Math.max(8, Math.min(menu.y, innerHeight - box.offsetHeight - 8)) + 'px'
    box.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    const dismiss = () => menu.close()
    const outside = (event: PointerEvent) => {
      if (!box.contains(event.target as Node)) dismiss()
    }
    document.addEventListener('pointerdown', outside)
    window.addEventListener('5e:ai-workspace-activate', dismiss)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('5e:ai-workspace-activate', dismiss)
      window.removeEventListener('resize', dismiss)
    }
  }, [menu])

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const { key } = event
    if (key === 'Escape' || key === 'Tab') {
      if (key === 'Escape') event.preventDefault()
      event.stopPropagation()
      menu.close(true)
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const index = buttons.findIndex((button) => button === document.activeElement)
    const count = buttons.length
    const next =
      key === 'Home' ? 0 : key === 'End' ? count - 1 : (index + (key === 'ArrowUp' ? -1 : 1) + count) % count
    buttons[next]?.focus()
  }

  const blocked = menu.readOnly || !menu.canCopy
  return (
    <div
      className="ai-task-context-menu"
      ref={host}
      role="menu"
      aria-label="작업대 메뉴"
      onKeyDown={navigate}
    >
      <button
        type="button"
        role="menuitem"
        data-task-action="copy"
        disabled={!menu.canCopy}
        onClick={() => menu.choose('copy')}
      >
        클립보드 복사
      </button>
      <button
        type="button"
        role="menuitem"
        data-task-action="duplicate"
        disabled={blocked}
        onClick={() => menu.choose('duplicate')}
      >
        현 작업대에 추가
      </button>
      <button
        type="button"
        role="menuitem"
        data-task-action="send"
        data-direct={menu.destination}
        disabled={blocked}
        onClick={() => menu.choose('send')}
      >
        {menu.destination === 'graph' ? '그래프 복원으로 보내기' : '이미지 변환으로 보내기'}
      </button>
      <button
        type="button"
        role="menuitem"
        data-task-action="delete"
        disabled={menu.readOnly || menu.running}
        onClick={() => menu.choose('remove')}
      >
        작업대에서 삭제
      </button>
    </div>
  )
}

// 메뉴를 여는 순간의 작업을 캡처한다. 상태가 바뀌어도 다른 작업의 이미지를 내보내지 않는다.
export function createTaskContextMenu<T>(operations: Operations<T>) {
  const root = createRoot(document.createDocumentFragment())
  return {
    open(
      event: MouseEvent | globalThis.KeyboardEvent,
      target: T,
      { canCopy = true, readOnly = false, running = false }: Availability = {},
    ) {
      event.preventDefault()
      event.stopPropagation()
      const opener =
        (event.currentTarget as Element | null)?.querySelector<HTMLElement>('.ai-task-tab-select') ??
        (event.target as Element).closest<HTMLElement>('.ai-task-tab-select')
      const rect = opener?.getBoundingClientRect()
      const destination =
        document.getElementById('ai-image-panel')?.dataset.aiMode === 'graph' ? 'image' : 'graph'
      const menu: Menu = {
        x: ('clientX' in event && event.clientX) || rect?.right || 8,
        y: ('clientY' in event && event.clientY) || rect?.top || 8,
        canCopy,
        readOnly,
        running,
        destination,
        close(restore) {
          flushSync(() => root.render(null))
          if (restore && opener?.isConnected) opener.focus({ preventScroll: true })
        },
        choose(action) {
          menu.close()
          // Safari에서 복사 권한이 유지되도록 클릭을 처리하는 동안 바로 호출한다.
          try {
            const result =
              action === 'send' ? operations.send(target, destination) : operations[action](target)
            Promise.resolve(result).catch(operations.onError)
          } catch (error) {
            operations.onError(error)
          }
        },
      }
      flushSync(() => root.render(createPortal(<TaskMenu menu={menu} />, document.body)))
    },
    dispose: () => root.unmount(),
  }
}
