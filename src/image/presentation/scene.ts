import { useLayoutEffect, useRef } from 'react'
import { useEditor } from './session'
import type { ImageState } from '../application/editor'

// React가 SVG 뿌리를 유지하고 장면 엔진이 그 아래의 도형과 편집 중인 텍스트를 관리한다.
export function useScene() {
  const surface = useRef<SVGSVGElement>(null)
  const editor = useEditor()
  useLayoutEffect(() => {
    const svg = surface.current
    if (!editor || !svg) return
    const events = new AbortController()
    const { signal } = events
    let tab = false
    document.addEventListener(
      'keydown',
      (event) => {
        tab = event.key === 'Tab'
      },
      { capture: true, signal },
    )
    document.addEventListener(
      'pointerdown',
      () => {
        tab = false
      },
      { capture: true, signal },
    )
    svg.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button === 0 && !(event.target as Element).closest('input, textarea, [contenteditable]')) {
          svg.classList.add('pointer-focused')
          svg.focus({ preventScroll: true })
        }
      },
      { signal },
    )
    svg.addEventListener(
      'focus',
      () => {
        if (!tab) svg.classList.add('pointer-focused')
      },
      { signal },
    )
    svg.addEventListener('blur', () => svg.classList.remove('pointer-focused'), { signal })

    const nativeInput = (s: ImageState, change?: string) =>
      change === 'native-text-input' && s.draftText?.nativeEditor
    const project = (s: ImageState, change?: string) => {
      if (nativeInput(s, change)) return
      const { x, y, w, h } = s.viewBox
      svg.setAttribute('viewBox', [x, y, w, h].join(' '))
    }
    // 동기식 구독을 유지해야 불러오기 중 그리기 오류가 저장소의 복구 경로로 전달된다.
    const stopDrawing = editor.state.subscribe((s, change) => {
      if (!nativeInput(s, change)) editor.primeCanvasBox(svg)
      editor.render(s, change)
    })
    const stopProjection = editor.state.subscribe(project)
    const stopSize = editor.observeSize({
      target: svg,
      refresh() {
        project(editor.state.get())
        svg.dispatchEvent(new Event('5e:resize'))
      },
    })
    project(editor.state.get())
    return () => {
      events.abort()
      stopDrawing()
      stopProjection()
      stopSize()
      editor.disposeScene()
    }
  }, [editor])
  return surface
}
