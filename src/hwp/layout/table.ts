import {
  parse,
  type LayoutDocument,
  type LayoutBridge,
  type Encoded,
  type EditResult,
  type CursorStep,
  type Position,
  type CellProperties,
} from './native'
import { edit } from './operations'

type TablePosition = Position & CursorStep & { parentParaIndex: number; cellPath?: CursorStep[] }
type CursorList = {
  isCell: boolean
  sectionIndex: number
  hostPara: number
  listId: number
  hostListId: number
  controlIndex: number
  cellIndex: number
}

interface TableDocument
  extends Pick<
    LayoutDocument,
    'getTextRange' | 'getParagraphLength' | 'getTextInCell' | 'getCellParagraphLength'
  > {
  getCursorModel(): Encoded<{ lists: CursorList[] }>
  getCursorRect(section: number, para: number, offset: number): Encoded<{ x: number }>
  getCursorRectByPath(section: number, para: number, path: string, offset: number): Encoded<{ x: number }>
  applyParaFormat(section: number, para: number, props: string): EditResult
  applyParaFormatAtCursor(list: number, para: number, props: string): EditResult
}
type CellChange = { cellIdx: number } & ({ widthDelta: number } | { heightDelta: number })
interface TableBridge extends Pick<LayoutBridge, 'transaction' | 'tableLayoutLocked'> {
  input: {
    getCursorPosition(): TablePosition
    textarea: HTMLTextAreaElement
    cursor: {
      hasSelection(): boolean
      isInCell(): boolean
      isInTextBox(): boolean
      isInCellSelectionMode(): boolean
      isInTableObjectSelection(): boolean
      isInPictureObjectSelection(): boolean
      isInFootnote?(): boolean
      isInHeaderFooter?(): boolean
    }
  }
  wasm: {
    borrowDocumentHandle(): TableDocument
    getCellPropertiesByPath(sec: number, para: number, path: string, cell: number): CellProperties
    getCellProperties(sec: number, para: number, ci: number, cell: number): CellProperties
    resizeTableCellsByPath(sec: number, para: number, path: string, changes: CellChange[]): EditResult
    resizeTableCells(sec: number, para: number, ci: number, changes: CellChange[]): EditResult
  }
  editor: { element: HTMLIFrameElement }
  onChange?(error: unknown): void
}

function pathOf(pos: TablePosition): CursorStep[] {
  if (pos.cellPath?.length) return pos.cellPath
  const { controlIndex, cellIndex, cellParaIndex } = pos
  return [{ controlIndex, cellIndex, cellParaIndex }]
}

// 안쪽 표의 문단 번호는 부모 칸 기준이다. 커서 경로를 한 단계씩 따라가며 목록을 찾는다.
function cellList(document: TableDocument, pos: TablePosition) {
  const { lists } = parse(document.getCursorModel())
  const cellIds = new Set(lists.filter((l) => l.isCell).map((l) => l.listId))
  let hostPara = pos.parentParaIndex
  let list: CursorList | undefined
  for (const step of pathOf(pos)) {
    const parent: CursorList | undefined = list
    list = lists.find(
      (l) =>
        l.isCell &&
        l.sectionIndex === pos.sectionIndex &&
        l.hostPara === hostPara &&
        l.controlIndex === step.controlIndex &&
        l.cellIndex === step.cellIndex &&
        (parent ? l.hostListId === parent.listId : !cellIds.has(l.hostListId)),
    )
    if (!list) throw Error('표의 셀을 다시 클릭하세요.')
    hostPara = step.cellParaIndex
  }
  if (!list) throw Error('표의 셀을 다시 클릭하세요.')
  return list
}

export function applyTableAlignment(bridge: TableBridge, alignment: 'left' | 'center' | 'right') {
  if (!['left', 'center', 'right'].includes(alignment)) throw Error('표 위치를 선택하세요.')
  const pos = bridge.input.getCursorPosition()
  if (!bridge.input.cursor.isInCell()) throw Error('위치를 바꿀 표의 셀을 먼저 클릭하세요.')
  const doc = bridge.wasm.borrowDocumentHandle(),
    list = cellList(doc, pos)
  return edit(bridge, 'table-alignment', () => {
    const props = JSON.stringify({ alignment })
    const result = parse(
      (pos.cellPath?.length || 1) > 1
        ? doc.applyParaFormatAtCursor(list.hostListId, list.hostPara, props)
        : doc.applyParaFormat(pos.sectionIndex, pos.parentParaIndex, props),
    )
    if (result?.ok === false) throw Error('표 위치를 변경하지 못했습니다.')
    return result
  })
}

function currentText(doc: TableDocument, pos: TablePosition, inCell: boolean) {
  const { sectionIndex: sec, paragraphIndex: para, parentParaIndex: parent, controlIndex: ci } = pos
  if (!inCell) return String(doc.getTextRange(sec, para, 0, doc.getParagraphLength(sec, para)) ?? '')
  if ((pos.cellPath?.length || 1) > 1) return ''
  const top = pos.cellPath?.at(-1)
  const cell = pos.cellIndex ?? top?.cellIndex,
    cp = pos.cellParaIndex ?? top?.cellParaIndex
  const length = doc.getCellParagraphLength(sec, parent, ci, cell, cp)
  return String(doc.getTextInCell(sec, parent, ci, cell, cp, 0, length) ?? '')
}

// 커서가 이름표 안에 있어도 「ㄱ.」「①」「(가)」「1.」와 뒤 공백을 모두 내어쓴다.
const labelPattern = /^\s*(?:[ㄱ-ㅎ]\.|[①-⑳]|\([가-힣A-Za-z0-9]{1,2}\)|\d{1,2}\.)[\s\u00a0\u2007\u202f]*/
export function applyHangingIndent(bridge: TableBridge) {
  const input = bridge.input,
    cursor = input?.cursor
  if (
    !cursor ||
    cursor.hasSelection() ||
    cursor.isInHeaderFooter?.() ||
    cursor.isInFootnote?.() ||
    cursor.isInTextBox?.() ||
    cursor.isInCellSelectionMode?.() ||
    cursor.isInTableObjectSelection?.() ||
    cursor.isInPictureObjectSelection?.()
  )
    return false
  const doc = bridge.wasm.borrowDocumentHandle(),
    pos = input.getCursorPosition(),
    inCell = cursor.isInCell()
  const rect = (offset: number) =>
    parse(
      inCell
        ? doc.getCursorRectByPath(pos.sectionIndex, pos.parentParaIndex, JSON.stringify(pathOf(pos)), offset)
        : doc.getCursorRect(pos.sectionIndex, pos.paragraphIndex, offset),
    )
  let at = pos.charOffset
  try {
    const label = currentText(doc, pos, inCell).match(labelPattern)?.[0]
    if (label && at <= label.length) at = label.length
  } catch {
    /* 본문을 읽을 수 없으면 커서 위치를 그대로 쓴다. */
  }
  const start = rect(0),
    caret = rect(at),
    indent = -Math.round(Math.max(0, caret.x - start.x) * 150)
  if (!indent) return false
  edit(bridge, 'hanging-indent', () => {
    const props = JSON.stringify({ indent })
    const result = parse(
      inCell
        ? doc.applyParaFormatAtCursor(
            cellList(doc, pos).listId,
            pos.cellPath?.at(-1)?.cellParaIndex ?? pos.cellParaIndex,
            props,
          )
        : doc.applyParaFormat(pos.sectionIndex, pos.paragraphIndex, props),
    )
    if (result?.ok === false) throw Error('내어쓰기를 적용하지 못했습니다.')
    return result
  })
  return true
}

const installed = new WeakSet<Document>()
const arrows = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])
function consume(event: KeyboardEvent) {
  event.preventDefault()
  event.stopImmediatePropagation()
}
function resizeCell(bridge: TableBridge, event: KeyboardEvent) {
  const pos = bridge.input.getCursorPosition()
  const cellIdx = pos.cellPath?.at(-1)?.cellIndex ?? pos.cellIndex
  if (!Number.isInteger(cellIdx)) return
  const wasm = bridge.wasm,
    path = (pos.cellPath?.length ?? 0) > 1 ? JSON.stringify(pos.cellPath) : null
  const { sectionIndex: sec, parentParaIndex: para, controlIndex: ci } = pos
  let props
  try {
    props = path
      ? wasm.getCellPropertiesByPath(sec, para, path, cellIdx)
      : wasm.getCellProperties(sec, para, ci, cellIdx)
  } catch {
    return
  }
  if (props.cellProtect) return
  const delta = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 300 : -300
  const change: CellChange =
    event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      ? { cellIdx, widthDelta: delta }
      : { cellIdx, heightDelta: delta }
  consume(event)
  try {
    edit(bridge, 'resize-cell-keyboard', () => {
      const result = path
        ? wasm.resizeTableCellsByPath(sec, para, path, [change])
        : wasm.resizeTableCells(sec, para, ci, [change])
      if (parse(result)?.ok === false) throw new Error('이 셀의 크기를 바꾸지 못했습니다.')
      return result
    })
  } catch (error) {
    bridge.onChange?.(error)
  }
}

export function installTableShortcuts(bridge: TableBridge) {
  const doc = bridge.editor.element.contentDocument
  if (!doc || installed.has(doc)) return
  installed.add(doc)
  doc.addEventListener(
    'keydown',
    (event) => {
      const input = bridge.input,
        cursor = input?.cursor
      if (!cursor || event.target !== input.textarea) return
      const arrow = (event.ctrlKey || event.metaKey) && !event.altKey && arrows.has(event.key)
      if (
        bridge.tableLayoutLocked &&
        arrow &&
        (cursor.isInCell() || cursor.isInCellSelectionMode() || cursor.isInTableObjectSelection())
      ) {
        consume(event)
        return
      }
      // 표 안 Shift+Tab은 이전 칸으로 간다. 본문에서만 빠른 내어쓰기를 적용한다.
      if (
        event.key === 'Tab' &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.isComposing &&
        !(cursor.isInCell?.() && !cursor.isInTextBox?.())
      ) {
        try {
          if (applyHangingIndent(bridge)) consume(event)
        } catch (error) {
          consume(event)
          bridge.onChange?.(error)
        }
        return
      }
      // 칸 안 커서에서 줄·칸 크기를 바꾼다. 한글 입력 중에도 Ctrl·⌘ 방향키는 단축키다.
      if (!arrow || (event.ctrlKey && event.metaKey) || event.shiftKey) return
      if (
        !cursor.isInCell() ||
        cursor.isInTextBox() ||
        cursor.isInCellSelectionMode() ||
        cursor.isInTableObjectSelection() ||
        cursor.isInPictureObjectSelection() ||
        cursor.hasSelection() ||
        bridge.editor.element.ownerDocument.querySelector('#rhwp-exam-workspace[aria-busy="true"]')
      )
        return
      resizeCell(bridge, event)
    },
    true,
  )
}
