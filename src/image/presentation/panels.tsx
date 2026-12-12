import { Fragment, useLayoutEffect, useState } from 'react'
import { DrawingIcon, toolTitles, type ToolName } from './icons'
import { useImageValue } from './session'

type Side = 'left' | 'right'
export function PanelHeading({ side, mini = false }: { side: Side; mini?: boolean }) {
  return (
    <div className={mini ? 'pf-mini pf-mini-' + side : 'pf-head'}>
      <span className="pf-title">{side === 'left' ? '도구' : '속성'}</span>
    </div>
  )
}

function openPanel(side: Side, action: () => void) {
  const toggle = document.getElementById('drawer-' + side + '-toggle')
  const panel = document.getElementById('panel-' + side)
  if (toggle?.getAttribute('aria-expanded') === 'false') toggle.click()
  const started = performance.now()
  const ready = () => {
    if (!panel?.isConnected) return
    if (
      (!panel.hidden && !panel.inert && !panel.classList.contains('is-panel-moving')) ||
      performance.now() - started > 1000
    )
      action()
    else requestAnimationFrame(ready)
  }
  requestAnimationFrame(ready)
}

const names = (Object.keys(toolTitles) as ToolName[]).filter((name) => name !== 'T' && name !== 'labeler')
const startsGroup = new Set(['O', 'L', 'tool-text-merged', 'node'])

function select(name: ToolName) {
  const button = document.querySelector<HTMLElement>(
    '#tool-list .tool-btn:is([data-tool="' + name + '"],[data-symbol="' + name + '"],[id="' + name + '"])',
  )
  if (button?.getAttribute('aria-haspopup') === 'true') openPanel('left', () => button.click())
  else button?.click()
}

function LeftRail() {
  const tool = useImageValue((s) => s.activeTool, '')
  const [active, setActive] = useState('')
  useLayoutEffect(() => {
    const section = document.querySelector('#tool-list .tool-section')!
    // 한 배치 도구를 여러 과학 부품이 공유한다. 실제로 선택한 버튼만 표시한다.
    const sync = () => {
      const current = section.querySelector<HTMLElement>('.tool-btn.is-active:not(.lite-tool-direct)')
      setActive(current?.dataset.tool || current?.dataset.symbol || current?.id || '')
    }
    const observer = new MutationObserver(sync)
    observer.observe(section, { subtree: true, attributes: true, attributeFilter: ['class'] })
    sync()
    return () => observer.disconnect()
  }, [])
  return (
    <nav className="ds-rail ds-rail-left" aria-label="공통 도구 (접힌 패널)">
      {names.map((name) => (
        <Fragment key={name}>
          {startsGroup.has(name) && <span className="ds-rail-sep" aria-hidden="true" />}
          <button
            type="button"
            title={toolTitles[name]}
            aria-label={toolTitles[name]}
            onClick={() => select(name)}
            className={'ds-rail-btn' + (active === name ? ' is-active' : '')}
          >
            <DrawingIcon name={name} tool={tool} />
          </button>
        </Fragment>
      ))}
    </nav>
  )
}

const properties = [
  [
    '이미지 관리',
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m20.5 16-5-5-8 8" />
    </>,
  ],
  ['아트보드', <path d="M7 3v14a1 1 0 0 0 1 1h13M3 7h14a1 1 0 0 1 1 1v13" />],
  ['레이어', <path d="m12 4 8.5 4.5L12 13 3.5 8.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5" />],
] as const

function showProperty(label: string) {
  openPanel('right', () => {
    const section = [...document.querySelectorAll<HTMLDetailsElement>('#inspector details.insp-section')].find(
      (element) => element.offsetParent && element.querySelector('summary')?.textContent?.includes(label),
    )
    if (!section) return
    section.open = true
    section.scrollIntoView({ block: 'nearest' })
    section.querySelector('summary')?.focus({ preventScroll: true })
  })
}

export function Rails() {
  return (
    <>
      <PanelHeading mini side="left" />
      <PanelHeading mini side="right" />
      <LeftRail />
      <nav className="ds-rail ds-rail-right" aria-label="속성 섹션 (접힌 패널)">
        {properties.map(([label, icon]) => (
          <button
            key={label}
            type="button"
            className="ds-rail-btn"
            title={label}
            aria-label={label}
            onClick={() => showProperty(label)}
          >
            <svg
              className="ds-ico"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {icon}
            </svg>
          </button>
        ))}
      </nav>
    </>
  )
}
