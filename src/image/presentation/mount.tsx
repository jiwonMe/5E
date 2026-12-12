import { flushSync } from 'react-dom'
import { hydrateRoot, createRoot } from 'react-dom/client'
import { editorCommands } from '../application/editor'
import { ImageEditor } from './editor'
import { ImageWorkbench } from './workbench'
import { Ready, Session, type EditorPorts, type SessionValue } from './session'
import { Results, workbenchModel } from './results'

const views = new WeakMap<Element, ReturnType<typeof workbenchModel>>()

export function workbenchView(panel: HTMLElement) {
  // 독립 창에서 작업실만 여는 경우에는 이 호출이 화면 수명도 맡는다.
  const dispose = views.has(panel) ? undefined : mountWorkbench(panel)
  return { ...views.get(panel)!, dispose }
}

// 새 작업은 첫 화면과 같은 컴포넌트를 사용하고, 선택과 검토 내역은 작업별로 격리한다.
export function mountWorkbench(panel: HTMLElement, initial = false) {
  const model = workbenchModel()
  views.set(panel, model)
  const screen = (
    <Results.Provider value={model}>
      <ImageWorkbench />
    </Results.Provider>
  )
  const root = initial ? hydrateRoot(panel, screen) : createRoot(panel)
  if (!initial) flushSync(() => root.render(screen))
  return () => {
    views.delete(panel)
    root.unmount()
  }
}

export function hydrateEditors(doc: Document) {
  const host = doc.querySelector('body > .app')
  const panel = doc.getElementById('ai-image-panel')
  if (!host || !panel) throw new Error('그림 편집기 시작 화면을 찾을 수 없습니다.')
  const screen = (editor: SessionValue | null, ready: boolean) => (
    <Session.Provider value={editor}>
      <Ready.Provider value={ready}>
        <ImageEditor />
      </Ready.Provider>
    </Session.Provider>
  )
  const { image, disposeWorkbench } = flushSync(() => ({
    image: hydrateRoot(host, screen(null, false)),
    disposeWorkbench: mountWorkbench(panel, true),
  }))
  return {
    connect(ports: EditorPorts) {
      const editor = { ...ports, ...editorCommands(ports) }
      flushSync(() => image.render(screen(editor, false)))
      return () => {
        editor.restoreSnap()
        flushSync(() => image.render(screen(editor, true)))
      }
    },
    dispose() {
      image.unmount()
      disposeWorkbench()
    },
  }
}
