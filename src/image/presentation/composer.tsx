import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

const labels = [
  ['none', '없음', '라벨 없이 그림만 그립니다'],
  ['embedded', '그림 속 글자', '라벨 글자를 그림에 함께 그립니다(기본)'],
  ['editable', '편집 라벨', '그림은 글자 없이 그리고 라벨을 따로 올려 바로 고칠 수 있게 합니다'],
] as const

type Ports = {
  signal: AbortSignal
  clientScope: string
  mac: boolean
  keyLabel(key: string): string
  label(mode: typeof labels[number][0]): void
  reference(kind: 'file' | 'clipboard' | 'library'): void
  draw(kind: 'edit' | 'new' | 'all' | 'reset'): void
}
type View = {
  running: boolean
  editing: boolean
  busy: boolean
  hideLabels: boolean
  labelReason: string
  hint: string
  newNote: string
  canReset: boolean
  hasResult: boolean
  showReference: boolean
}
type Menu = {
  source: 'more' | 'clip' | 'add'
  anchor: HTMLButtonElement
  position?: CSSProperties
}

function composerHosts(panel: HTMLElement) {
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!
  return {
    dock: find('.ai-dock'),
    composer: find('.ai-chat-composer'),
    row: find('[data-ai-run-row]'),
    resultTools: find('.ai-result-pane .ai-result-tools'),
    caption: find('.ai-conversation-caption strong'),
    workbench: find('.ai-workbench'),
  }
}

function ComposerLabels({ view, ports }: { view: View | null; ports: Ports }) {
  // 다른 작업 공간에서 고른 라벨 방식을 건드리지 않도록 라디오 그룹을 나눈다.
  const name = 'figure-label-mode-' + (ports.clientScope || 'main')
  const reason = view?.labelReason
  return (
    <fieldset className="ai-create-label-options" hidden={!view || view.hideLabels} disabled={view?.busy || view?.running}>
      <legend>라벨 방식</legend>
      <span className="ai-create-label-name" aria-hidden="true">{view?.editing ? '다음 그림 라벨' : '라벨'}</span>
      <div className="ai-create-label-choice" hidden={!!reason}>
        {labels.map(([mode, text, title]) => (
          <label key={mode} title={title}>
            <input type="radio" name={name} data-ai-figure-label-mode="" value={mode}
              defaultChecked={mode === 'embedded'} onChange={() => ports.label(mode)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
      <span className="ai-create-label-note" data-ai-create-label-note="" hidden={!reason}>{reason}</span>
    </fieldset>
  )
}

function ComposerTools({ hosts, ports, view }: {
  hosts: ReturnType<typeof composerHosts>
  ports: Ports
  view: View | null
}) {
  const [menu, setMenu] = useState<Menu | null>(null)
  const moreMenu = useRef<HTMLDivElement>(null)
  const refMenu = useRef<HTMLDivElement>(null)
  const active = !!view
  const moreOpen = menu?.source === 'more'
  const libraryKey = ports.mac ? '⇧⌘L' : 'Ctrl+Shift+L'
  const fileKey = ports.keyLabel('Ctrl+O')

  useLayoutEffect(() => {
    if (!menu) return
    if (!active) { setMenu(null); return }
    const current = moreOpen ? moreMenu.current : refMenu.current
    current?.querySelector('button')?.focus()
    const doc = menu.anchor.ownerDocument
    const dismiss = (event: PointerEvent) => {
      if (!(event.target as Element)?.closest('.ai-create-menu, [data-ai-create-clip], [data-ai-create-add-ref], [data-ai-create-more]')) setMenu(null)
    }
    doc.addEventListener('pointerdown', dismiss, true)
    return () => doc.removeEventListener('pointerdown', dismiss, true)
  }, [menu, moreOpen, active])

  function toggle(source: Menu['source'], anchor: HTMLButtonElement) {
    if (menu?.anchor === anchor) return setMenu(null)
    if (source === 'more') return setMenu({ source, anchor })
    const box = anchor.getBoundingClientRect()
    const host = hosts.workbench.getBoundingClientRect()
    setMenu({ source, anchor, position: {
      left: Math.max(8, Math.min(box.left - host.left, host.width - 240)),
      ...(source === 'add' ? { top: box.bottom - host.top + 4 } : { bottom: host.bottom - box.top + 6 }),
    } })
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setMenu(null)
      menu?.anchor.focus()
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const at = items.findIndex(item => item === item.ownerDocument.activeElement)
    items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  const draw = (kind: Parameters<Ports['draw']>[0]) => { setMenu(null); ports.draw(kind) }
  const reference = (kind: Parameters<Ports['reference']>[0]) => { setMenu(null); ports.reference(kind) }
  const choices = <ComposerLabels view={view} ports={ports} />
  const more = (
    <button type="button" className="ai-create-more" data-ai-create-more="" aria-haspopup="menu"
      aria-expanded={moreOpen} aria-label="다른 그리기" hidden={!view?.hasResult} disabled={view?.busy}
      title="다른 그리기 · 이 그림 고치기 / 새로 그리기 / 처음부터 다시 그리기 / 새 대화"
      onClick={event => toggle('more', event.currentTarget)}>
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
  )
  return <>
    {createPortal(<div className="ai-composer-frame" aria-hidden="true" />, hosts.dock)}
    {createPortal(<>
      <button type="button" className="ai-create-clip" data-ai-create-clip="" aria-haspopup="menu"
        aria-label="레퍼런스 추가" aria-expanded={menu?.source === 'clip'} disabled={view?.busy}
        title={`레퍼런스 추가 (라이브러리 ${libraryKey} · 파일 ${fileKey})`}
        onClick={event => toggle('clip', event.currentTarget)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m20.5 11.5-8.2 8.2a5.2 5.2 0 0 1-7.4-7.4l8.6-8.6a3.5 3.5 0 0 1 5 5l-8.6 8.5a1.8 1.8 0 0 1-2.5-2.5l7.9-7.9"/>
        </svg>
      </button>
      <span className="ai-create-hint" data-ai-create-hint="">{view?.hint}</span>
      {!hosts.row && choices}
      <div className="ai-create-menu ai-create-more-menu" role="menu" ref={moreMenu} hidden={!moreOpen} onKeyDown={navigate}>
        <button type="button" role="menuitem" data-ai-create-edit="" onClick={() => draw('edit')}>이 그림 고치기 <kbd>{ports.mac ? '⌘Enter' : 'Ctrl+Enter'}</kbd></button>
        <button type="button" role="menuitem" data-ai-create-new="" onClick={() => draw('new')}>새로 그리기 <small data-ai-create-new-note="">{view?.newNote}</small></button>
        <button type="button" role="menuitem" data-ai-create-all="" onClick={() => draw('all')}>처음부터 다시 그리기 <small>대화 전체로</small></button>
        <hr aria-hidden="true" />
        <button type="button" role="menuitem" data-ai-create-reset="" disabled={!view?.canReset} onClick={() => draw('reset')}>새 대화 <small>대화를 비우고 결과는 남김</small></button>
      </div>
      {!hosts.row && more}
    </>, hosts.composer)}
    {hosts.row && createPortal(<>{choices}{more}</>, hosts.row)}
    {hosts.resultTools?.parentElement && createPortal(
      <button type="button" className="ai-create-add-ref" data-ai-create-add-ref="" aria-haspopup="menu"
        title="레퍼런스 추가 · 파일·클립보드·자료 라이브러리" hidden={!view?.showReference} disabled={view?.busy}
        aria-expanded={menu?.source === 'add'} onClick={event => toggle('add', event.currentTarget)}>＋ 레퍼런스</button>,
      hosts.resultTools.parentElement,
    )}
    {createPortal(
      <div className="ai-create-menu ai-create-ref-menu" role="menu" ref={refMenu}
        hidden={!menu || moreOpen} style={menu?.position} onKeyDown={navigate}>
        <button type="button" role="menuitem" data-ai-create-ref="library" onClick={() => reference('library')}>자료 라이브러리에서 <kbd>{libraryKey}</kbd></button>
        <button type="button" role="menuitem" data-ai-create-ref="file" onClick={() => reference('file')}>파일에서 <kbd>{fileKey}</kbd></button>
        <button type="button" role="menuitem" data-ai-create-ref="clipboard" onClick={() => reference('clipboard')}>클립보드에서 <kbd>{ports.keyLabel('Ctrl+V')}</kbd></button>
      </div>, hosts.workbench,
    )}
    {hosts.caption?.parentElement && createPortal(
      <button type="button" className="ai-create-newchat" data-ai-create-newchat="" disabled={!view?.canReset}
        title="새 대화 · 대화를 끊고 새로 시작합니다(위 대화는 그림에 쓰지 않음, 결과는 그대로)" onClick={() => draw('reset')}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M13.5 8.5v3.5a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5h3.5"/>
          <path d="m11.2 2.3 2.5 2.5-5.4 5.4-2.9.4.4-2.9z"/>
        </svg>새 대화
      </button>, hosts.caption.parentElement,
    )}
  </>
}

// 입력칸과 실행 단추는 작업실이 계속 소유한다. 포털은 같은 줄에 있는 도구만 갱신해 한글 조합과 선택을 보존한다.
export function mountAiComposer(panel: HTMLElement, ports: Ports) {
  const hosts = composerHosts(panel)
  const root = createRoot(panel.ownerDocument.createDocumentFragment())
  let hideLabels = true
  const update = (next: View | null) => {
    if (ports.signal.aborted) return
    if (!next?.running) hideLabels = next?.hideLabels ?? true
    const view = next && { ...next, hideLabels }
    flushSync(() => root.render(<ComposerTools hosts={hosts} ports={ports} view={view} />))
  }
  update(null)
  // 포털이 추가한 형제 요소만 기존 도구 사이에 한 번 배치한다.
  hosts.dock.prepend(hosts.dock.querySelector('.ai-composer-frame')!)
  hosts.row?.prepend(hosts.row.querySelector('.ai-create-label-options')!)
  hosts.resultTools?.before(panel.querySelector('[data-ai-create-add-ref]')!)
  hosts.caption?.after(panel.querySelector('[data-ai-create-newchat]')!)
  ports.signal.addEventListener('abort', () => root.unmount(), { once: true })
  return { update }
}
