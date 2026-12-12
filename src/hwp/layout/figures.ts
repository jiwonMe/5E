import {
  parse,
  cellAddress,
  type LayoutBridge,
  type Control,
  type CellStep,
  type PictureAsset,
  type Picture,
  type InsertTable,
  type PictureProperties,
  type Table,
} from './native'
import { edit, requireDocument, checkedResult } from './operations'
import { columnWidth, HWP_PER_MM } from './geometry'

const CAPTIONS = ['(가)', '(나)', '(다)', '(라)', '(마)', '(바)', '(사)', '(아)']

// 표 칸 안 그림을 칸 안쪽 너비에 맞춘다(양옆 합쳐 3mm 남김). 그림 비율은 그대로.
export function fitCellPicture(bridge: LayoutBridge) {
  const { input } = requireDocument(bridge)
  const ref = input.cursor.getSelectedPictureRef?.()
  if (!ref) throw new Error('표 칸 안의 그림을 먼저 누르세요.')
  if (!ref.cellPath?.length) throw new Error('표 칸 안에 있는 그림만 칸 너비에 맞출 수 있습니다.')
  const wasm = bridge.wasm,
    last = cellAddress(ref.cellPath[ref.cellPath.length - 1]),
    cellIndex = last.cell
  const cell = parse(
    ref.cellPath.length > 1
      ? wasm.getCellPropertiesByPath(ref.sec, ref.ppi, JSON.stringify(ref.cellPath), cellIndex)
      : wasm.getCellProperties(ref.sec, ref.ppi, last.ci, cellIndex),
  )
  const props = bridge.properties(ref)
  const inner =
    cell.width -
    (cell.paddingLeft || 0) -
    (cell.paddingRight || 0) -
    (props.outerMarginLeft || 0) -
    (props.outerMarginRight || 0)
  const width = Math.max(1, Math.round(inner - 3 * HWP_PER_MM))
  if (!(props.width > 0) || Math.abs(width - props.width) < 20) return false
  const height = Math.max(1, Math.round((props.height * width) / props.width))
  edit(bridge, 'fit-cell-picture', () => bridge.setProperties(ref, { width, height }))
  return true
}

// 표 칸 안에서 그림만 있는 문단을 가운데로(기출 복원 규칙: 그림은 가운데).
export function centerPicturesInCells(bridge: LayoutBridge) {
  const { doc } = requireDocument(bridge)
  const key = (s: number, p: number, path?: CellStep[]) =>
    `${s}:${p}:${JSON.stringify(
      (path || []).map((step) => {
        const { ci, cell, cp } = cellAddress(step)
        return [ci, cell, cp]
      }),
    )}`
  const texted = new Set<string>(),
    targets = new Map<string, Control>()
  for (let page = 0; page < doc.pageCount(); page++) {
    for (const r of parse(doc.getPageTextLayout(page)).runs || [])
      if (r.cellPath?.length && String(r.text || '').trim()) texted.add(key(r.secIdx, r.paraIdx, r.cellPath))
    for (const c of parse(doc.getPageControlLayout(page)).controls || [])
      if (c.type === 'image' && c.cellPath?.length === 1) targets.set(key(c.secIdx, c.paraIdx, c.cellPath), c)
  }
  const todo = [...targets].filter(([k]) => !texted.has(k)).map(([, c]) => c)
  if (!todo.length) return 0
  edit(bridge, 'center-cell-pictures', () => {
    for (const c of todo) {
      const { ci, cell, cp } = cellAddress(c.cellPath![0])
      doc.applyParaFormatInCell(c.secIdx, c.paraIdx, ci, cell, cp, JSON.stringify({ alignment: 'center' }))
    }
    return true
  })
  return todo.length
}

// 커서가 있는 문단의 그림 여러 개를 2×N 표로(윗줄 그림, 아랫줄 캡션 (가)(나)…). 5E 그림 연결(설명)은 그대로 옮긴다.
export function picturesToGrid(insertTable: InsertTable, bridge: LayoutBridge) {
  const { input, doc } = requireDocument(bridge)
  const pos = input.getCursorPosition()
  if (pos.cellPath?.length || input.cursor.isInCell?.())
    throw new Error('표 밖 본문에서 그림이 있는 문단을 누르세요.')
  const pictures = bridge
    .documentPictures()
    .map((p) => p.ref)
    .filter(
      (ref) =>
        !ref.cellPath?.length &&
        !ref.headerFooter &&
        ref.sec === pos.sectionIndex &&
        ref.ppi === pos.paragraphIndex,
    )
    .sort((a, b) => a.ci - b.ci)
  if (pictures.length < 2) throw new Error('그림이 두 개 이상 있는 문단을 누르세요.')
  if (pictures.length > CAPTIONS.length)
    throw new Error(`그림은 ${CAPTIONS.length}개까지 한 표로 묶을 수 있습니다.`)
  const assets = new Map<string, PictureAsset>(),
    descriptions: string[] = []
  pictures.forEach((ref, i) => {
    const props = bridge.properties(ref),
      bytes = new Uint8Array(bridge.pictureBytes(ref))
    const mime = bridge.pictureMime?.(ref) || 'image/png',
      ext = /jpe?g/.test(mime) ? 'jpg' : 'png'
    const pixel = bridge.pictureRasterSize?.(ref) || {
      width: Math.round(props.width / 75),
      height: Math.round(props.height / 75),
    }
    assets.set(`그림${i + 1}`, {
      bytes,
      widthMm: props.width / HWP_PER_MM,
      heightMm: props.height / HWP_PER_MM,
      width: pixel.width,
      height: pixel.height,
      extension: ext,
      name: `그림${i + 1}.${ext}`,
    })
    descriptions.push(props.description || props.shapeComment || '')
  })
  const width = columnWidth(doc, pos.sectionIndex),
    n = pictures.length
  edit(bridge, 'pictures-to-grid', () => {
    for (const ref of [...pictures].reverse()) parse(doc.deletePictureControl(ref.sec, ref.ppi, ref.ci))
    const at = { sectionIndex: pos.sectionIndex, paragraphIndex: pos.paragraphIndex, charOffset: 0 }
    insertTable(
      doc,
      at,
      2,
      n,
      [pictures.map((_, i) => [{ image: `그림${i + 1}` }]), CAPTIONS.slice(0, n)],
      assets,
      { width, border: 'None' },
    )
    return true
  })
  // 새 표 안 그림에 원래 5E 연결 설명을 다시 단다(그래야 「원본 편집」이 그대로 이어진다).
  const placed = bridge
    .documentPictures()
    .map((p) => p.ref)
    .filter(
      (ref) => ref.cellPath?.length === 1 && ref.sec === pos.sectionIndex && ref.ppi === pos.paragraphIndex,
    )
    .sort((a, b) => cellAddress(a.cellPath![0]).cell - cellAddress(b.cellPath![0]).cell)
  placed.forEach((ref, i) => {
    if (descriptions[i])
      try {
        bridge.setProperties(ref, { description: descriptions[i] })
      } catch {}
  })
  centerPicturesInCells(bridge)
  return n
}

// 커서가 있는 표를 단 폭에 맞춘다(칸 비율 그대로).
export function fitTableToColumn(bridge: LayoutBridge) {
  const { input, wasm, doc } = requireDocument(bridge)
  if (!input.cursor.isInCell?.()) throw new Error('폭을 맞출 표의 칸을 먼저 누르세요.')
  const pos = input.getCursorPosition()
  if ((pos.cellPath?.length || 1) > 1) throw new Error('표 안의 표는 아직 폭을 맞출 수 없습니다.')
  const table = parse(wasm.getTableProperties(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex))
  const target = columnWidth(doc, pos.sectionIndex) - (table.outerLeft || 0) - (table.outerRight || 0)
  if (!(table.tableWidth > 0) || Math.abs(target - table.tableWidth) < 30) return false
  const scale = target / table.tableWidth,
    count = parse(wasm.getTableDimensions(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex)).cellCount
  const changes: { cellIdx: number; widthDelta: number }[] = []
  for (let cellIdx = 0; cellIdx < count; cellIdx++) {
    const cell = parse(
      wasm.getCellProperties(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex, cellIdx),
    )
    if (cell.cellProtect) throw new Error('보호된 셀이 있는 표는 폭을 바꿀 수 없습니다.')
    changes.push({ cellIdx, widthDelta: Math.round(cell.width * scale) - cell.width })
  }
  edit(bridge, 'fit-table-column', () => {
    const result = parse(
      wasm.resizeTableCells(pos.sectionIndex, pos.parentParaIndex, pos.controlIndex, changes),
    )
    if (result?.ok === false) throw new Error(result.error || '표 폭을 맞추지 못했습니다.')
    return true
  })
  return true
}

// 넓은 그림·표 모두 단 폭에 맞추기(본문 그림은 비율 유지, 표는 칸 비율 유지). 고친 수를 돌려준다.
export function fitWideObjects(bridge: LayoutBridge) {
  const { wasm, doc } = requireDocument(bridge),
    width = columnWidth(doc, 0)
  const pictures: { ref: Picture; p: PictureProperties }[] = [],
    tables: { key: string; sec: number; para: number; ci: number; t: Table }[] = []
  for (const { ref } of bridge.documentPictures()) {
    if (ref.headerFooter || ref.cellPath?.length) continue
    try {
      const p = bridge.properties(ref)
      if (p.width > width + 30) pictures.push({ ref, p })
    } catch {}
  }
  for (let page = 0; page < doc.pageCount(); page++)
    for (const c of parse(doc.getPageControlLayout(page)).controls || []) {
      if (c.type !== 'table' || c.cellPath?.length) continue
      const ci = c.controlIdx ?? c.ci,
        key = `${c.secIdx}:${c.paraIdx}:${ci}`
      if (tables.some((t) => t.key === key)) continue
      try {
        const t = parse(doc.getTableProperties(c.secIdx, c.paraIdx, ci))
        if (t.tableWidth > width + 30) tables.push({ key, sec: c.secIdx, para: c.paraIdx, ci, t })
      } catch {}
    }
  if (!pictures.length && !tables.length) return 0
  edit(bridge, 'fit-wide-objects', () => {
    for (const { ref, p } of pictures) {
      const w = width - (p.outerMarginLeft || 0) - (p.outerMarginRight || 0)
      bridge.setProperties(ref, { width: w, height: Math.round((p.height * w) / p.width) })
    }
    for (const { sec, para, ci, t } of tables) {
      const target = width - (t.outerLeft || 0) - (t.outerRight || 0),
        scale = target / t.tableWidth,
        count = parse(wasm.getTableDimensions(sec, para, ci)).cellCount,
        changes = []
      for (let cellIdx = 0; cellIdx < count; cellIdx++) {
        const cell = parse(wasm.getCellProperties(sec, para, ci, cellIdx))
        changes.push({ cellIdx, widthDelta: Math.round(cell.width * scale) - cell.width })
      }
      checkedResult(wasm.resizeTableCells(sec, para, ci, changes))
    }
    return true
  })
  return pictures.length + tables.length
}
