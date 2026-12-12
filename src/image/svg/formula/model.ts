// 아래첨자·위첨자의 범위는 여닫는 중괄호를 제외한 원문 UTF-16 위치다.
export type ScriptKind = 'sub' | 'sup'
export type ScriptRole = 'text' | 'name' | 'quantity' | 'chemical' | 'unit' | 'number' | 'symbol'
export type Range = { start: number; end: number }
export type Span = Range & { kind: ScriptKind }
export type ScriptStyle = Span & { role: ScriptRole }
export type Row = { type: 'row'; items: Atom[] }
export type Script = {
  type: 'script'
  base: Atom
  sub: Atom | null
  sup: Atom | null
  subRange: Range | null
  supRange: Range | null
  subRole?: ScriptRole
  supRole?: ScriptRole
}
export type Atom =
  | Row
  | Script
  | { type: 'text'; value: string; cmd?: boolean }
  | { type: 'func'; value: string }
  | { type: 'space'; em: number; opSpaced?: boolean }
  | { type: 'frac'; num: Row; den: Row }
  | { type: 'sqrt'; body: Row; index?: Row }
  | { type: 'vec'; body: Row }
  | { type: 'bar'; body: Row }
  | { type: 'rm'; body: Row }
  | { type: 'accent'; kind: 'hat' | 'dot' | 'ddot'; body: Row }
  | { type: 'mark'; k: number; body: Row }

export type Font = {
  family: string
  weight?: string
  style?: string
  forceUpright?: boolean
  scriptStyles?: readonly ScriptStyle[]
}

export type TextStyle = {
  fontFamily?: string
  fontWeight?: string
  fontStyle?: string
  forceUpright?: boolean
  italic?: boolean
}

export type Formula = TextStyle & {
  id?: string
  x: number
  y: number
  source: string
  fontSize?: number
  scriptStyles?: readonly ScriptStyle[]
  rotation?: number
  halo?: boolean
  noHalo?: boolean
}

export type FormulaPorts = {
  DEFAULT_TEXT_FONT: string
  DEFAULT_TEXT_SIZE_MM: number
  resolveTextFontStyle(obj: TextStyle): string
  resolveTextLetterSpacing(obj: { fontFamily: string }): string | null
  isEquationFontFamily(family: string): boolean
  needsGrammar(text: string): boolean
  toFormulaSource(text: string): { source: string }
  SLOT: string
}

// 측정과 그리기는 같은 배치 결과를 쓴다. x는 왼쪽 끝이고 y는 글자 기준선이다.
export type LayoutBox = {
  w: number
  ascent: number
  descent: number
  draw(group: SVGGElement, x: number, baseY: number): void
}
