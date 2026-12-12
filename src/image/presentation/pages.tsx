import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pageSelector, type PageTab } from '../domain/view'
import { useEditor, useImageValue, type PageAction } from './session'

type Menu = { tab: HTMLDivElement; x: number; items: PageAction[] }

function PageMenu({ menu, close }: { menu: Menu; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const rect = menu.tab.getBoundingClientRect()
    const scale = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1
    node.style.maxHeight = Math.max(96, rect.top - 16) / scale + 'px'
    const { width, height } = node.getBoundingClientRect()
    node.style.left = Math.min(Math.max(8, menu.x), Math.max(8, window.innerWidth - width - 8)) / scale + 'px'
    node.style.top = Math.max(8, rect.top - height - 8) / scale + 'px'
    const events = new AbortController()
    const options = { capture: true, signal: events.signal }
    document.addEventListener(
      'mousedown',
      (event) => {
        if (!node.contains(event.target as Node)) close()
      },
      options,
    )
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') close()
      },
      options,
    )
    window.addEventListener('blur', close, { signal: events.signal })
    node.querySelector<HTMLButtonElement>('button:enabled')?.focus()
    return () => events.abort()
  }, [menu, close])
  function navigate(event: React.KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const buttons = [...ref.current!.querySelectorAll<HTMLButtonElement>('button:enabled')]
    const position = buttons.findIndex((button) => button === document.activeElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (position + (event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  }
  return createPortal(
    <div
      className="text-ctx-menu page-ctx-menu"
      role="menu"
      aria-label="페이지 관리"
      ref={ref}
      onKeyDown={navigate}
    >
      {menu.items.map((item, index) =>
        'sep' in item ? (
          <div className="page-ctx-sep" key={index} />
        ) : (
          <button
            type="button"
            key={item.label}
            role="menuitem"
            data-i={index}
            className={'text-ctx-item' + (item.danger ? ' is-danger' : '')}
            disabled={item.disabled}
            onClick={() => {
              close()
              item.act()
            }}
          >
            {item.label}
          </button>
        ),
      )}
    </div>,
    document.body,
  )
}

const empty: readonly PageTab[] = []
export function PageBar() {
  const editor = useEditor()
  const select = useMemo(pageSelector, [])
  const tabs = useImageValue(select, empty)
  const active = useImageValue((s) => s.activePageId, undefined)
  const list = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const close = useMemo(
    () => () => {
      setMenu(null)
      menu?.tab.focus()
    },
    [menu],
  )
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() =>
      list.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    )
    return () => cancelAnimationFrame(frame)
  }, [active])
  function show(tab: HTMLDivElement, id: string, x = tab.getBoundingClientRect().left) {
    if (editor) setMenu({ tab, x, items: editor.pages.items(id) })
  }
  function navigate(event: React.KeyboardEvent<HTMLDivElement>, id: string, index: number) {
    if (['Enter', ' ', 'F2'].includes(event.key)) {
      event.preventDefault()
      show(event.currentTarget, id)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const next = (index + (event.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length
      editor?.pages.select(tabs[next].id)
      const tab = list.current?.children[next] as HTMLElement
      tab?.focus()
    }
  }
  return (
    <div className="page-tab-bar" id="page-tab-bar">
      <div className="page-tabs" id="page-tabs" role="tablist" ref={list}>
        {tabs.map(({ id, name, linked }, index) => (
          <div
            key={id}
            role="tab"
            data-id={id}
            tabIndex={active === id ? 0 : -1}
            aria-selected={active === id}
            className={'page-tab' + (active === id ? ' is-active' : '') + (linked ? ' is-exam-linked' : '')}
            title={
              name +
              (linked ? ' · 문서 그림 연결됨 · 연결 해제 전까지 유지' : ' · 더블클릭 또는 Enter로 이름 변경·삭제')
            }
            onClick={() => editor?.pages.select(id)}
            onDoubleClick={(e) => show(e.currentTarget, id)}
            onKeyDown={(e) => navigate(e, id, index)}
            onContextMenu={(e) => {
              e.preventDefault()
              editor?.pages.select(id)
              show(e.currentTarget, id, e.clientX)
            }}
          >
            <span className="page-tab-name">{name}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="page-add-btn"
        id="page-add"
        title="새 페이지 추가"
        aria-label="새 페이지 추가"
        onClick={editor?.pages.add}
      >
        ＋
      </button>
      {menu && <PageMenu menu={menu} close={close} />}
    </div>
  )
}
