// rhwp의 문서 손잡이는 빌드에 따라 값 자체나 직렬화된 JSON을 돌려준다.
// 화면 좌표는 px, 용지·표·그림 치수는 HWPUNIT(1/7200인치)이다.
export type Encoded<T> = string | T
export const parse = <T>(value: Encoded<T>): T =>
  typeof value === 'string' ? (JSON.parse(value) as T) : value

export type CursorStep = { controlIndex: number; cellIndex: number; cellParaIndex: number }
// 같은 경로 안에서 긴 이름과 짧은 이름이 섞여도 각 인덱스를 독립적으로 읽는다.
export type CellStep = (
  | { controlIndex: number; controlIdx?: number }
  | { controlIndex?: undefined; controlIdx: number }
) &
  ({ cellIndex: number; cellIdx?: number } | { cellIndex?: undefined; cellIdx: number }) &
  ({ cellParaIndex: number; cellParaIdx?: number } | { cellParaIndex?: undefined; cellParaIdx: number })
export function cellAddress(step: CellStep): Cell {
  return {
    ci: step.controlIndex ?? step.controlIdx,
    cell: step.cellIndex ?? step.cellIdx,
    cp: step.cellParaIndex ?? step.cellParaIdx,
  }
}
export type Position = { sectionIndex: number; paragraphIndex: number; charOffset: number }
export type Issue = { text: string; at: Position | null }
export type Cell = { ci: number; cell: number; cp: number }
export type LineLocation = { sec: number; p: number } & ({ kind: 'body' } | ({ kind: 'cell' } & Cell))
export type Line = { text: string; where: LineLocation }
export type QuestionStart = {
  start: number
  head: number
  number: number
  essay?: boolean
  cell?: Cell
  group?: { head: number; from: number; to: number }
}
export type Question = QuestionStart & { end: number; label: string; preview: string }
export type DocumentQuestion = Question & { sec: number }
export type Paragraph = {
  secIdx: number
  paraIdx: number
  parentParaIdx?: number
  controlIdx?: number
  cellIdx?: number
  cellParaIdx?: number
  cellPath?: CellStep[]
}
type Box = { x: number; y: number; w: number; h: number }
export type TextRun = Paragraph & Box & { text: string }
export type Control = Paragraph & Box & { type: string; ci: number }
export type Column = { x: number; width: number }
type PageInfo = {
  sectionIndex: number
  columns?: Column[]
  bodyLeft: number
  bodyRight: number
  marginBottom: number
  marginFooter: number
  width: number
  height: number
  headerArea?: { x?: number; y: number; width?: number; height: number }
  footerArea?: { y: number }
}
export type PageLayout = { info: PageInfo; runs: TextRun[]; controls: Control[] }
type PageDef = {
  width: number
  height: number
  marginLeft: number
  marginRight: number
  marginGutter?: number
  landscape?: boolean
}
export type Table = { tableWidth: number; outerLeft?: number; outerRight?: number }
export type CellProperties = {
  width: number
  paddingLeft?: number
  paddingRight?: number
  cellProtect?: boolean
}
export type Font = { fontFamily: string; fontSize: number; underline?: boolean; bold?: boolean }
type ParaProperties = { indent: number; spacingBefore?: number }
export type Picture = { sec: number; ppi: number; ci: number; headerFooter?: object; cellPath?: CellStep[] }
type Size = { width: number; height: number }
export type PictureProperties = Size & {
  outerMarginLeft?: number
  outerMarginRight?: number
  description?: string
  shapeComment?: string
}
export type PictureAsset = Size & {
  bytes: Uint8Array
  widthMm: number
  heightMm: number
  extension: string
  name: string
}
export type Grid = (string | { kind: 'multiline'; lines: string[] } | { image: string }[])[][]
export type TableOptions = { width: number; border: 'Solid' | 'None'; heights?: number[] }
export type InsertTable = (
  doc: LayoutDocument,
  at: Position,
  rows: number,
  cols: number,
  grid: Grid,
  assets: Map<string, PictureAsset>,
  options: TableOptions,
) => unknown
export type UnitGapIssues = (doc: LayoutDocument) => {
  text: string
  at: number[]
  where: { kind: 'body'; sec: number; p: number } | ({ kind: 'cell'; sec: number; para: number } & Cell)
}[]

type Result = { ok?: boolean; error?: string }
export type EditResult = Encoded<Result>
type CellAddress = [sec: number, para: number, ci: number, cell: number]
type CellParagraph = [...CellAddress, cp: number]
type ControlAddress = [sec: number, para: number, ci: number]
type ControlEdit = (...at: ControlAddress) => EditResult
type TextRange = [sec: number, para: number, start: number, endPara: number, end: number]
type HfAddress = [sec: number, header: boolean, type: number, para: number]

interface LayoutReader {
  getCellParagraphCount(...at: CellAddress): number
  getCellParagraphLength(...at: CellParagraph): number
  getTextInCell(...at: [...CellParagraph, start: number, end: number]): string
  getCharPropertiesAt(sec: number, para: number, offset: number): Encoded<Font>
  getParaPropertiesAt(sec: number, para: number, offset?: number): Encoded<ParaProperties>
  getTableDimensions(...at: ControlAddress): Encoded<{ cellCount: number }>
  getTableProperties(...at: ControlAddress): Encoded<Table>
}

// 5E가 사용하는 외부 조판 엔진의 연산만 열거한다. 실제 줄바꿈과 쪽 나눔은 rhwp가 계산한다.
export interface LayoutDocument extends LayoutReader {
  pageCount(): number
  getSectionCount(): number
  getParagraphCount(sec: number): number
  getParagraphLength(sec: number, para: number): number
  getTextRange(sec: number, para: number, start: number, end: number): string
  getPageInfo(page: number): Encoded<PageInfo>
  getPageDef(sec: number): Encoded<PageDef>
  getColumnDef(sec: number): Encoded<{ columnCount: number; spacing?: number }>
  getPageTextLayout(page: number): Encoded<{ runs: TextRun[] }>
  getPageControlLayout(page: number): Encoded<{ controls: Control[] }>
  getControlTextPositions(sec: number, para: number): Encoded<readonly unknown[]>
  getTableCellBboxesByPath(
    sec: number,
    para: number,
    path: string,
  ): Encoded<{ cellIdx: number; row: number }[]>
  getCellInfo(...at: CellAddress): Encoded<{ row: number }>
  getCellCharPropertiesAt(...at: [...CellParagraph, offset: number]): Encoded<Font>
  getEquationProperties(...at: CellParagraph): Encoded<{ fontSize: number }>
  getHeaderFooter(sec: number, header: boolean, type: number): Encoded<{ text: string }>
  flushDeferredPagination?(): void

  applyCharFormat(sec: number, para: number, start: number, end: number, props: string): void
  applyCharFormatInCell(...at: [...CellParagraph, start: number, end: number, props: string]): void
  applyParaFormat(sec: number, para: number, props: string): void
  applyParaFormatInCell(...at: [...CellParagraph, props: string]): void
  applyParaFormatInHf(...at: [...HfAddress, props: string]): void
  applyHfTemplate(sec: number, header: boolean, type: number, template: number): EditResult
  setPageDef(sec: number, def: string): void
  setColumnDef(sec: number, count: number, type: number, equal: boolean, spacing: number): void
  setCellProperties(...at: [...CellAddress, props: string]): void
  setEquationProperties(...at: [...CellParagraph, props: string]): EditResult
  insertFieldInHf(...at: [...HfAddress, offset: number, field: number]): EditResult
  insertTextInHeaderFooter(...at: [...HfAddress, offset: number, text: string]): EditResult
  insertTextInCell(...at: [...CellParagraph, offset: number, text: string]): void
  insertText(sec: number, para: number, offset: number, text: string): void
  insertColumnBreak(sec: number, para: number, offset: number): EditResult
  insertPageBreak(sec: number, para: number, offset: number): EditResult
  insertParagraph(sec: number, para: number): void
  splitParagraph(sec: number, para: number, offset: number): EditResult
  mergeParagraph(sec: number, para: number): EditResult
  copySelection(...range: TextRange): EditResult
  pasteInternal(sec: number, para: number, offset: number): EditResult
  deleteParagraph(sec: number, para: number): EditResult
  deleteRange(...range: TextRange): EditResult
  deleteText(sec: number, para: number, offset: number, count: number): EditResult
  deleteTextInCell(...at: [...CellParagraph, offset: number, count: number]): void
  deleteEquationControl: ControlEdit
  deletePictureControl: ControlEdit
  deleteShapeControl: ControlEdit
  deleteTableControl: ControlEdit
  exportHwpx(): Uint8Array
}
export interface OwnedDocument extends LayoutDocument {
  free(): void
}

export interface LayoutWasm extends LayoutReader {
  borrowDocumentHandle(): LayoutDocument
  getCellProperties(...at: CellAddress): Encoded<CellProperties>
  getCellPropertiesByPath(sec: number, para: number, path: string, cell: number): Encoded<CellProperties>
  getCellParaPropertiesAt(...at: CellParagraph): Encoded<ParaProperties>
  resizeTableCells(...at: [...ControlAddress, changes: { cellIdx: number; widthDelta: number }[]]): EditResult
}
export interface LayoutBridge {
  wasm: LayoutWasm
  input: {
    cursor: {
      isInCell?(): boolean
      getSelectedPictureRef?(): Picture | null
      moveTo(position: Position): void
    }
    getCursorPosition(): Position & { parentParaIndex: number; controlIndex: number; cellPath?: CellStep[] }
    updateCaret?(): void
  }
  tableLayoutLocked?: boolean
  transaction<A>(name: string, mutate: () => A): A
  properties(ref: Picture): PictureProperties
  setProperties(ref: Picture, updates: Partial<PictureProperties>): unknown
  documentPictures(): { ref: Picture }[]
  pictureBytes(ref: Picture): Uint8Array
  pictureMime?(ref: Picture): string | null
  pictureRasterSize?(ref: Picture): Size | null
}
