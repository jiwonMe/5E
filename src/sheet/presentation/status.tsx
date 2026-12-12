import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import * as styles from './notice.css'

type Options = { keep?: boolean, background?: boolean }
const saving = (message: string) => message === '저장 중…' || /^저장됨 · /.test(message)
const progress = (message: string) => message.endsWith('…') && !saving(message)

function createNotice(doc: Document) {
  const box = doc.createElement('div')
  box.id = 'ep-notice'
  box.className = styles.notice
  box.setAttribute('role', 'status')
  box.setAttribute('aria-live', 'polite')
  doc.body.append(box)
  const root = createRoot(box)
  let timer: number
  return (message: string, error: boolean) => {
    window.clearTimeout(timer)
    box.dataset.error = String(error)
    flushSync(() => root.render(<><i aria-hidden="true">{error ? '!' : '✓'}</i><p>{message}</p></>))
    box.hidden = false
    box.classList.remove('in')
    void box.offsetWidth
    box.classList.add('in')
    timer = window.setTimeout(() => { box.hidden = true }, error ? 7000 : 4000)
  }
}

// 기존 버튼 안의 이벤트와 React 노드를 보존하여 진행 표시가 끝나면 그대로 돌려놓는다.
function trackButton(doc: Document) {
  let pressed: HTMLElement | null = null
  let pressedAt = 0
  let active: HTMLElement | null = null
  let release = () => {}
  function capture(event: Event) {
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return
    const button = event.target instanceof Element && event.target.closest<HTMLElement>('button,label[for]')
    if (button) {
      pressed = button
      pressedAt = performance.now()
    }
  }
  doc.addEventListener('pointerdown', capture, true)
  doc.addEventListener('keydown', capture, true)
  return (message: string) => {
    if (!progress(message)) return release()
    const button = pressed
    if (!button?.isConnected || performance.now() - pressedAt >= 1500 || button === active || button.hasAttribute('aria-busy')) return
    release()
    active = button
    const children = [...button.childNodes]
    const spinner = doc.createElement('i')
    spinner.className = 'busy-ring'
    spinner.setAttribute('aria-hidden', 'true')
    const label = doc.createElement('span')
    label.className = 'sr-only'
    label.textContent = message.slice(0, -1)
    button.style.minWidth = button.offsetWidth + 'px'
    button.setAttribute('aria-busy', 'true')
    button.replaceChildren(spinner, label)
    const timer = window.setTimeout(() => release(), 60000)
    release = () => {
      window.clearTimeout(timer)
      button.replaceChildren(...children)
      button.removeAttribute('aria-busy')
      button.style.minWidth = ''
      active = null
      release = () => {}
    }
  }
}

// 부모 문서와 기존 시트가 #status의 글과 data-error를 동기적으로 읽는다.
export function createSheetStatus(line: HTMLElement) {
  const doc = line.ownerDocument
  const busy = trackButton(doc)
  let notify: ReturnType<typeof createNotice> | undefined
  const notice = (message: string, error = false) => (notify ??= createNotice(doc))(message, error)
  let held = '', until = 0, delay = 0, expiry = 0, lastProgress = false
  let deferred: { message: string, options: Options } | undefined
  const unchanged = () => line.textContent === held && line.dataset.error !== 'true'

  function status(message: string, error = false, options: Options = {}) {
    // 사용자 안내를 2.5초 동안 유지한다. 대기 중인 자동 안내를 저장 시각보다 먼저 표시한다.
    const save = saving(message)
    if (!error && (save || options.background) && held && performance.now() < until && unchanged()) {
      if (!save || !deferred || saving(deferred.message)) deferred = { message, options }
      window.clearTimeout(delay)
      delay = window.setTimeout(() => {
        const pending = unchanged() && deferred
        held = ''
        deferred = undefined
        if (pending) status(pending.message, false, pending.options)
      }, Math.max(0, until - performance.now()) + 20)
      return
    }
    if (!save) {
      window.clearTimeout(delay)
      deferred = undefined
      held = error ? '' : message
      until = performance.now() + 2500
    }
    window.clearTimeout(expiry)
    const finishing = lastProgress && !progress(message) && !message.startsWith('저장됨')
    lastProgress = progress(message)
    line.textContent = message
    line.dataset.error = String(error)
    line.dataset.busy = String(!error && lastProgress)
    busy(error ? '' : message)
    if (error || finishing) notice(message, error)
    if (error && !options.keep) expiry = window.setTimeout(() => {
      if (line.textContent !== message) return
      line.textContent = ''
      line.dataset.error = 'false'
    }, 6000)
  }
  return { status, notice }
}
