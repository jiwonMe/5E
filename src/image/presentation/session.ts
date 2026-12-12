import { createContext, useContext, useSyncExternalStore } from 'react'
import type { editorCommands, EditorServices, ImageState } from '../application/editor'

import type { LockMode } from '../domain/view'

export type PageAction = { sep: true } | { label: string; danger?: boolean; disabled?: boolean; act(): void }
export interface EditorPorts extends EditorServices {
  pages: { select(id: string): void; add(): void; items(id: string): PageAction[] }
  clipboardKey(): string | undefined
  toggleClipboard(): void
  undo(): void
  redo(): void
  registerEscapeLayer(node: HTMLElement, close: () => void): () => void
  selectTool(tool: string): void
  setLock(mode: LockMode, point: { x: number; y: number }): void
  zoom(key: string): void
  zoomPercent(): number
  render(state: ImageState, change?: string): void
  disposeScene(): void
  primeCanvasBox(svg: SVGSVGElement): void
  observeSize(options: { target: SVGSVGElement; refresh(): void }): () => void
  isMac: boolean
  blocksCanvasShortcut(event: KeyboardEvent): boolean
  blocksFullscreen(event: KeyboardEvent): boolean
  showAlert(message: string, options: { title: string }): void
}

export type SessionValue = EditorPorts & ReturnType<typeof editorCommands>
export const Session = createContext<SessionValue | null>(null)
export const Ready = createContext(false)
export const useEditor = () => useContext(Session)
const idle = () => () => {}

export function useImageValue<T>(select: (state: ImageState) => T, fallback: T) {
  const editor = useEditor()
  return useSyncExternalStore(
    editor?.state.subscribe ?? idle,
    () => (editor ? select(editor.state.get()) : fallback),
    () => fallback,
  )
}
