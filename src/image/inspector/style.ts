import type { DrawingObject, Id, Panel } from './model'

export interface StylePorts {
  fonts: { css: string, label: string }[]
  defaultFont: string
  defaultSize: number
  minSize: number
  letterSpacing: [number, number]
  widthScale: [number, number]
  colors: { level: number, hex: string }[]
  ptToMm(value: number): number
  mmToPt(value: number): number
  resolve(object: DrawingObject): DrawingObject
  runStyle(object: DrawingObject, fallback: DrawingObject): unknown
  editLabel(id: Id, leader: boolean): void
  applies(object: DrawingObject, key: 'fill' | 'text', ids: Id[]): boolean
}

const common = <A>(items: DrawingObject[], read: (o: DrawingObject) => A) => {
  if (!items.length) return null
  const first = read(items[0])
  return items.every(o => read(o) === first) ? first : null
}

export function readStyles(ports: StylePorts, panel: Panel, selected: DrawingObject[]) {
  const texts = panel.multiText ? selected.filter(o => o.type === 'text' || o.type === 'formula')
    : panel.text ? [ports.resolve(selected[0])] : []
  const first = texts[0]
  const ids = selected.map(o => o.id)
  const fills = !panel.fill ? [] : panel.multi
    ? selected.map(o => ports.resolve(o)).filter(o => ports.applies({ ...o, locked: false }, 'fill', ids))
    : [ports.resolve(selected[0])]
  const size = (o: DrawingObject) => Math.round(ports.mmToPt(o.fontSize ?? (panel.multi ? ports.defaultSize : 0)) * 10) / 10
  return {
    font: {
      count: texts.length, locked: panel.multi && texts.every(o => o.locked),
      family: common(texts, o => o.fontFamily || ports.defaultFont) ?? '',
      size: common(texts, size) ?? ('' as const),
      bold: first?.fontWeight === 'bold',
      italic: first?.italic === true,
      halo: first?.halo !== false,
      vertical: first?.textOrient === 'vertical',
      spacing: Number(first?.letterSpacing) || 0,
      width: Math.round((Number(first?.widthScale) > 0 ? Number(first.widthScale) : 1) * 100),
    },
    fill: {
      none: common(fills, o => !!o.fillNone),
      level: common(fills, o => o.fillLevel ?? 255),
      pattern: fills[0]?.fillStyle || 'solid',
    },
  }
}

export type SelectedStyles = ReturnType<typeof readStyles>

export type TextChange = { fontFamily: string } | { fontSize: number } | { fontWeight: string }
  | { italic: boolean } | { halo: boolean } | { textOrient: boolean }
  | { letterSpacing: number } | { widthScale: number }

export function applyTextStyle(ports: StylePorts, object: DrawingObject, change: TextChange) {
  if ('halo' in change) {
    if (change.halo) delete object.halo
    else object.halo = false
  } else if ('textOrient' in change) {
    if (object.type !== 'text') return false
    if (change.textOrient) object.textOrient = 'vertical'
    else delete object.textOrient
  } else {
    Object.assign(object, change)
    if ('italic' in change) object.fontStyle = change.italic ? 'italic' : 'normal'
    if (object.type === 'text') {
      object.textRuns = object.text ? [{ text: object.text, style: ports.runStyle(object, object) }] : []
    }
  }
  return true
}
