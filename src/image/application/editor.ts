import * as Effect from 'effect/Effect'
import { gridInterval, type Page } from '../domain/view'

export type ImageState = {
  activeTool: string
  activePageId?: string
  pages?: Page[]
  undoStack: unknown[]
  redoStack: unknown[]
  autoSnap: boolean
  grid: { visible: boolean; interval: number; opacity: number }
  viewBox: { x: number; y: number; w: number; h: number }
  draftText?: { nativeEditor?: boolean }
}
export interface EditorServices {
  state: {
    get(): ImageState
    update(fn: (value: ImageState) => void): void
    subscribe(fn: (value: ImageState, change?: string) => void): () => void
  }
  storage: { getItem(key: string): string | null; setItem(key: string, value: string): void }
  clearGuides(): void
  isLite(): boolean
}

// 환경설정은 저장이 차단되어도 편집을 막지 않는다. 문서 편집 오류는 호출자에게 그대로 전달한다.
const optional = <A>(action: () => A, fallback: A) =>
  Effect.runSync(Effect.try(action).pipe(Effect.orElseSucceed(() => fallback)))

export function editorCommands(ports: EditorServices) {
  const { state, storage } = ports
  const key = '5e.toolSections.v1'
  const sections = optional<Record<string, boolean>>(() => {
    const saved: unknown = JSON.parse(storage.getItem(key) || '{}')
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Record<string, boolean>) : {}
  }, {})
  return {
    helpVisible: () => optional(() => storage.getItem('lite.helpVisible') !== 'false', true),
    saveHelp: (visible: boolean) =>
      optional(() => storage.setItem('lite.helpVisible', String(visible)), undefined),
    collapsed: (id: string, initial: boolean) => (typeof sections[id] === 'boolean' ? sections[id] : initial),
    saveCollapsed(id: string, value: boolean) {
      if (!id) return
      sections[id] = value
      optional(() => storage.setItem(key, JSON.stringify(sections)), undefined)
    },
    restoreSnap() {
      const saved = optional(() => storage.getItem('5e.autoSnap') === 'true', state.get().autoSnap)
      state.update((s) => {
        s.autoSnap = saved
      })
    },
    toggleSnap() {
      const on = state.get().autoSnap === false
      if (!on) ports.clearGuides()
      state.update((s) => {
        s.autoSnap = on
      })
      optional(() => storage.setItem('5e.autoSnap', String(on)), undefined)
    },
    toggleGrid() {
      if (!ports.isLite())
        state.update((s) => {
          s.grid.visible = !s.grid.visible
        })
    },
    setGrid(field: 'interval' | 'opacity', value: number) {
      state.update((s) => {
        s.grid[field] = field === 'interval' ? gridInterval(value) : value
      })
    },
  }
}
