import * as Effect from 'effect/Effect'
import { clampBoard, selectionLocked } from './model'
import type { Arrangement, Drawing, DrawingObject, FillStyle, Id } from './model'
import { applyTextStyle } from './style'
import type { StylePorts, TextChange } from './style'

export interface InspectorPorts {
  style: StylePorts
  state: { get(): Drawing, update(write: (s: Drawing) => void): void }
  cloneObjects(objects: DrawingObject[]): DrawingObject[]
  pushBoardHistory(s: Drawing): void
  compare(o: DrawingObject): void
  cutout(id: Id): void
  keys: { group: string, ungroup: string, undo: string }
  newGroupId(): Id
  arrange(key: string, spacing: boolean): void
  describe(objects: DrawingObject[]): Arrangement
}

type Change = (s: Drawing) => boolean
type ImageLock = 'positionLocked' | 'aspectLocked' | 'imageSelectionLocked'

function selectImage(s: Drawing, id: Id) {
  s.selectedIds = [id]
  s.targetedId = null
  s.activeTool = 'V'
}

function deselectImage(s: Drawing, id: Id) {
  s.selectedIds = s.selectedIds.filter(key => key !== id)
  if (s.targetedId === id) s.targetedId = null
}

export function inspectorActions(ports: InspectorPorts) {
  const { state } = ports
  const update = (change: (s: Drawing) => void) => Effect.sync(() => state.update(change))
  const snapshot = Effect.sync(() => ports.cloneObjects(state.get().objects))
  const record = (s: Drawing, previous: DrawingObject[]) => {
    s.undoStack.push(previous)
    s.redoStack = []
  }
  // 문서와 이력을 같은 update에서 변경해야 구독자가 중간 상태를 보지 않는다.
  const edit = (change: Change) => Effect.flatMap(snapshot, previous =>
    update(s => { if (change(s)) record(s, previous) }))
  const layer = (id: Id, change: (entry: Drawing['layers'][number]) => void) =>
    update(s => {
      const entry = s.layers.find(item => item.id === id)
      if (entry) change(entry)
    })
  const applyFill = (s: Drawing, change: FillStyle) => {
    const ids = new Set(s.selectedIds)
    for (const o of s.objects) {
      if (ids.has(o.id) && ports.style.applies(o, 'fill', s.selectedIds)) Object.assign(o, change)
    }
    return ids.size > 0
  }
  return {
    style: ports.style,
    editLabel: (leader: boolean) => Effect.sync(() => {
      const id = state.get().selectedIds[0]
      if (id != null) ports.style.editLabel(id, leader)
    }),
    applyText: (change: TextChange) => edit(s => {
      const ids = new Set(s.selectedIds)
      let changed = false
      for (const o of s.objects) {
        if (!ids.has(o.id) || !['text', 'formula'].includes(o.type)) continue
        if (!ports.style.applies(o, 'text', s.selectedIds)) continue
        if (ids.size > 1 && (('fontFamily' in change && o.fontFamily === change.fontFamily) ||
          ('fontSize' in change && o.fontSize === change.fontSize))) continue
        if (applyTextStyle(ports.style, o, change)) changed = true
      }
      return changed
    }),
    paint: (change: FillStyle) => edit(s => applyFill(s, change)),
    shade: (fillLevel: number) => update(s => { applyFill(s, { fillLevel }) }),
    keys: ports.keys,
    arrange: (key: string, spacing: boolean) => Effect.sync(() => ports.arrange(key, spacing)),
    group: edit(s => {
      const mutable = new Map(s.objects.filter(o => !o.locked).map(o => [o.id, o]))
      const memberIds = s.selectedIds.filter(id => mutable.has(id))
      if (memberIds.length < 2) return false
      const id = ports.newGroupId()
      for (const key of memberIds) mutable.get(key)!.groupId = id
      s.groups.push({ id, memberIds })
      return true
    }),
    ungroup: edit(s => {
      const id = s.targetedId || s.selectedIds[0]
      const groupId = s.objects.find(o => o.id === id)?.groupId
      if (!groupId) return false
      const members = new Set(s.groups.find(g => g.id === groupId)?.memberIds)
      for (const o of s.objects) if (members.has(o.id)) delete o.groupId
      s.groups = s.groups.filter(g => g.id !== groupId)
      s.targetedId = null
      return true
    }),
    protect: (field: 'positionLocked' | 'locked', value: boolean) => edit(s => {
      const selected = new Set(s.selectedIds)
      let changed = false
      for (const o of s.objects) {
        if (!selected.has(o.id) || !!o[field] === value) continue
        o[field] = value
        changed = true
      }
      return changed
    }),
    activateLayer: (id: Id) => update(s => {
      s.activeLayerId = id
      s.selectedIds = []
      s.targetedId = null
    }),
    renameLayer: (id: Id, name: string) => layer(id, entry => { entry.name = name.trim() || entry.name }),
    toggleLayer: (id: Id) => layer(id, entry => { entry.visible = entry.visible === false }),
    resize: (width: number, height: number) => update(s => {
      const w = clampBoard(width), h = clampBoard(height)
      if (s.artboard.w === w && s.artboard.h === h) return
      s.artboard = { w, h }
      ports.pushBoardHistory(s)
    }),
    beginResize: update(s => { s.artboardResizeMode = true }),
    display: (value: string) => update(s => { s.artboardDisplay = value }),
    constrain: (value: boolean) => update(s => { s.constrainImagesToArtboard = value }),
    manage: (id: Id) => update(s => {
      const image = s.objects.find(o => o.id === id)
      if (!image) return
      if (selectionLocked(image)) s.selectedIds = s.selectedIds.filter(key => key !== id)
      else selectImage(s, id)
    }),
    imageLock: (id: Id, field: ImageLock, enabled: boolean) => edit(s => {
      const image = s.objects.find(o => o.id === id)
      if (!image || (field !== 'imageSelectionLocked' && selectionLocked(image))) return false
      image[field] = enabled
      if (field === 'imageSelectionLocked') {
        if (enabled) {
          image.positionLocked = false
          deselectImage(s, id)
        } else {
          if (image.mode === 'background' && image.locked) image.locked = false
          selectImage(s, id)
        }
      }
      return true
    }),
    snapshot,
    opacity: (id: Id, value: number) => update(s => {
      const image = s.objects.find(o => o.id === id)
      if (image) image.opacity = Math.max(0, Math.min(1, value))
    }),
    commitSnapshot: (before: DrawingObject[]) => update(s => record(s, before)),
    compare: (id: Id) => Effect.sync(() => {
      const object = state.get().objects.find(o => o.id === id)
      if (object) ports.compare(object)
    }),
    cutout: (id: Id) => Effect.sync(() => ports.cutout(id)),
    remove: (id: Id) => edit(s => {
      const kept = s.objects.filter(o => o.id !== id)
      if (kept.length === s.objects.length) return false
      s.objects = kept
      deselectImage(s, id)
      return true
    }),
  }
}
export type Actions = ReturnType<typeof inspectorActions>
