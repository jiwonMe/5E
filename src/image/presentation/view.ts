import { useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'
import * as Effect from 'effect/Effect'
import { lockLabels, zoomShortcut, type LockMode } from '../domain/view'
import { Ready, useEditor } from './session'

export function useToolSection(id: string, initial: boolean) {
  const editor = useEditor()
  const section = useRef<HTMLDivElement>(null)
  const [collapsed, setCollapsed] = useState(initial)
  useLayoutEffect(() => {
    if (editor) setCollapsed(editor.collapsed(id, initial))
  }, [editor, id, initial])
  function toggle() {
    const next = !section.current?.classList.contains('is-collapsed')
    setCollapsed(next)
    editor?.saveCollapsed(id, next)
  }
  return { section, collapsed, toggle }
}

function useMenu(escape: boolean) {
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    if (!open) return
    const events = new AbortController()
    const options = { capture: true, signal: events.signal }
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!box.current?.contains(event.target as Node)) setOpen(false)
      },
      options,
    )
    if (escape)
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            event.stopPropagation()
          }
        },
        options,
      )
    return () => events.abort()
  }, [escape, open])
  return { box, open, setOpen }
}

export function useCanvasLock() {
  const editor = useEditor()
  const ready = useContext(Ready)
  const x = useRef<HTMLInputElement>(null)
  const y = useRef<HTMLInputElement>(null)
  const { box, open, setOpen } = useMenu(false)
  const [mode, setMode] = useState<LockMode>('free')
  const apply = useCallback(
    (next: LockMode) => {
      editor?.setLock(next, { x: Number(x.current?.value) || 0, y: Number(y.current?.value) || 0 })
      setMode(next)
      setOpen(false)
    },
    [editor, setOpen],
  )
  useLayoutEffect(() => {
    if (ready) apply('coordinate')
  }, [ready, apply])
  useLayoutEffect(() => {
    const events = new AbortController()
    const { signal } = events
    if (mode === 'coordinate')
      for (const input of [x.current, y.current]) input?.addEventListener('change', () => apply(mode), { signal })
    if (mode !== 'free') window.addEventListener('5e:start-screen-done', () => apply(mode), { signal })
    return () => events.abort()
  }, [mode, apply])
  return {
    control: box,
    x,
    y,
    label: lockLabels[mode],
    mode,
    open,
    apply,
    toggle: () => {
      if (!editor?.isLite()) setOpen(!open)
    },
  }
}

export function useZoom() {
  const editor = useEditor()
  const { box, open, setOpen } = useMenu(true)
  const [percent, setPercent] = useState(100)
  useLayoutEffect(() => {
    if (!editor) return
    const events = new AbortController()
    const { signal } = events
    const svg = document.getElementById('canvas')
    // 장면을 그린 직후에는 레이아웃을 다시 읽지 않고 프레임당 한 번만 측정한다.
    let frame = 0
    function schedule() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          setPercent(editor!.zoomPercent())
        })
    }
    const stop = editor.state.subscribe((s, change) => {
      if (!(change === 'native-text-input' && s.draftText?.nativeEditor)) schedule()
    })
    svg?.addEventListener('5e:resize', schedule, { signal })
    schedule()
    window.addEventListener(
      'keydown',
      (event) => {
        if (
          !event.shiftKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          editor.blocksCanvasShortcut(event)
        )
          return
        if (event.code !== 'Digit1' && event.code !== 'Digit2') return
        event.preventDefault()
        editor.zoom(event.code === 'Digit1' ? 'fit' : 'sel')
      },
      { signal },
    )
    return () => {
      cancelAnimationFrame(frame)
      stop()
      events.abort()
    }
  }, [editor])
  function choose(key: string) {
    if (key === 'menu') return setOpen(!open)
    editor?.zoom(key)
    if (key !== 'in' && key !== 'out') setOpen(false)
  }
  return { box, open, choose, percent, shortcut: (key: string) => zoomShortcut(key, !!editor?.isMac) }
}

interface DesktopScreen {
  get(): Promise<boolean>
  onChange(sync: (value: boolean) => void): void | (() => void)
  toggle(): Promise<void>
}
function desktopScreen() {
  return (window as Window & { fiveEDesktop?: { fullscreen?: DesktopScreen } }).fiveEDesktop?.fullscreen
}
type SafariDocument = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?(): void }
const isFull = () => Boolean(document.fullscreenElement || (document as SafariDocument).webkitFullscreenElement)

export function useFullscreen() {
  const editor = useEditor()
  const [active, setActive] = useState(false)
  const [error, setError] = useState('')
  const sync = useCallback((value: boolean) => {
    if (desktopScreen()) document.documentElement.classList.toggle('is-native-fullscreen', Boolean(value))
    setActive(value)
    setError('')
  }, [])
  const toggle = useCallback(() => {
    if (!editor || editor.isLite()) return
    const desktop = desktopScreen()
    const exit = isFull()
    const task = Effect.tryPromise(async () => {
      if (desktop) return desktop.toggle()
      if (exit) {
        const close = document.exitFullscreen || (document as SafariDocument).webkitExitFullscreen
        return close!.call(document)
      }
      const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?(): void }
      const open = root.requestFullscreen || root.webkitRequestFullscreen
      return open!.call(root)
    })
    void Effect.runPromise(
      task.pipe(
        Effect.catchAll((reason) =>
          Effect.sync(() => {
            console.error('전체화면 전환 실패', reason)
            if (desktop) return
            sync(isFull())
            const message = exit
              ? '전체화면을 해제하지 못했습니다. 다시 시도해 주세요.'
              : '전체화면을 시작하지 못했습니다. 다시 시도해 주세요.'
            setError(message)
            editor.showAlert(message, { title: '전체화면' })
          }),
        ),
      ),
    )
  }, [editor, sync])
  useLayoutEffect(() => {
    if (!editor) return
    const events = new AbortController()
    const { signal } = events
    const desktop = desktopScreen()
    const stop = desktop?.onChange(sync)
    if (desktop)
      void desktop
        .get()
        .then((value) => {
          if (!signal.aborted) sync(value)
        })
        .catch(console.error)
    else {
      const update = () => sync(isFull())
      document.addEventListener('fullscreenchange', update, { signal })
      document.addEventListener('webkitfullscreenchange', update, { signal })
      update()
    }
    window.addEventListener(
      'keydown',
      (event) => {
        if (
          !event.altKey ||
          event.key !== 'Enter' ||
          event.repeat ||
          event.defaultPrevented ||
          editor.blocksFullscreen(event)
        )
          return
        event.preventDefault()
        toggle()
      },
      { signal },
    )
    return () => {
      events.abort()
      stop?.()
    }
  }, [editor, toggle, sync])
  const label = error || (active ? '전체화면 해제' : '전체화면')
  return { active, label, title: error || label + ' (Alt+Enter)', toggle }
}
