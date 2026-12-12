import type { Atom, Range, Row } from './model'
// 기울임 보정값(em, 11-14): 기울어진 글자 꼭대기가 오른쪽으로 나오는 만큼. 대문자·f·v처럼 위가 넓은 글자는 크게, x·c·a는 거의 없다.
const ITALIC_CORRECTION: Readonly<Record<string, number>> = {
  I: 0.16,
  V: 0.16,
  W: 0.15,
  Y: 0.16,
  T: 0.14,
  F: 0.14,
  P: 0.12,
  U: 0.12,
  X: 0.1,
  H: 0.1,
  N: 0.1,
  M: 0.1,
  K: 0.1,
  f: 0.12,
  v: 0.05,
  y: 0.05,
  r: 0.05,
  q: 0.04,
  j: 0.06,
  l: 0.04,
  d: 0.04,
}
export function italicCorrection(ch: string) {
  return ITALIC_CORRECTION[ch] ?? (/[A-Z]/.test(ch) ? 0.08 : 0.02)
}
const MAX_DEPTH = 8

/* ----- Greek names → glyphs (whole-word match only; unknown words pass through) ----- */
const GREEK: Readonly<Record<string, string>> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  omicron: 'ο',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
}

// 표준 수식 함수명(LaTeX \sin 등) — 백슬래시로 입력하면 정자(로만)로 렌더, 변수와 구분.
const FUNCTION_NAMES = new Set([
  'sin',
  'cos',
  'tan',
  'sec',
  'csc',
  'cot',
  'sinh',
  'cosh',
  'tanh',
  'coth',
  'arcsin',
  'arccos',
  'arctan',
  'log',
  'ln',
  'lg',
  'exp',
  'lim',
  'max',
  'min',
  'sup',
  'inf',
  'det',
  'dim',
  'ker',
  'deg',
  'gcd',
  'arg',
  'mod',
])

const BARE_FUNCTIONS = new Set(['sin', 'cos', 'tan', 'log', 'ln', 'lim'])
// 기호 명령(LaTeX \pm 등) — 백슬래시로 입력하면 해당 글리프로. 팔레트 버튼도 이걸 넣는다.
const SYMBOLS: Readonly<Record<string, string>> = {
  pm: '±',
  mp: '∓',
  times: '×',
  cdot: '·',
  div: '÷',
  ast: '∗',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  propto: '∝',
  sim: '∼',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  cdots: '⋯',
  ldots: '…',
  angle: '∠',
  perp: '⊥',
  parallel: '∥',
  circ: '∘',
  pm2: '±',
  // 11-29: 가역 반응·각도·짝 없는 괄호 글자
  rightleftharpoons: '⇌',
  degree: '°',
  therefore: '∴',
  because: '∵',
  hbar: 'ħ',
  prime: '′',
  lbrace: '{',
  rbrace: '}',
}

// 11-14: 수식 간격은 친 띄어쓰기가 아니라 수식 규칙으로 — 함수 이름(sin…) 뒤는 붙여 씀(1.7.3),
// 이항 기호(+ − × = ± · → < > ≤ ≥ ÷) 둘레는 같은 너비(0.22em, 등호·화살표 0.28em). 기호 옆 띄어쓰기는 지운다.
// 맨 앞이나 여는 괄호·다른 기호 바로 뒤의 + −는 부호라 띄우지 않는다. 그 밖의 띄어쓰기(0.5 m 같은 단위 앞)는 그대로.
const BIN_OPS = new Set(['+', '−', '-', '×', '±', '∓', '·', '÷'])
const REL_OPS = new Set(['=', '≠', '≈', '<', '>', '≤', '≥', '→', '←', '⇒', '∝', '⇌', '⇔', '↔', '≡'])
function isSpace(node?: Atom) {
  return node?.type === 'text' && /^\s+$/.test(node.value)
}
function isOperator(node?: Atom) {
  return node?.type === 'text' && (BIN_OPS.has(node.value) || REL_OPS.has(node.value))
}
function isCommand(node?: Atom) {
  return node?.type === 'text' && node.cmd
}
function followsOperator(node?: Atom) {
  return node?.type === 'space' && node.opSpaced
}

// 앞뒤 공백을 판단할 때 수식 전체를 복사하지 않고 다음 유효한 조각의 위치만 앞으로 옮긴다.
function tidySpacing(items: Atom[]) {
  const out: Atom[] = []
  let nextIndex = 0
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (nextIndex <= i) {
      nextIndex = i + 1
      while (isSpace(items[nextIndex])) nextIndex++
    }
    const next = items[nextIndex]
    if (isSpace(item)) {
      const prev = out.at(-1)
      if (
        isOperator(next) ||
        isCommand(next) ||
        prev?.type === 'func' ||
        followsOperator(prev) ||
        isCommand(prev) ||
        isSpace(prev)
      )
        continue
      out.push(item)
      continue
    }
    if (item.type !== 'text' || !isOperator(item)) {
      out.push(item)
      continue
    }
    while (isSpace(out.at(-1))) out.pop()
    const prev = out.at(-1)
    const op = item.value
    const sign = op === '+' || op === '−' || op === '-'
    const unary =
      sign &&
      (!next ||
        !prev ||
        isOperator(prev) ||
        followsOperator(prev) ||
        (prev.type === 'text' && /^[([{,]$/.test(prev.value)))
    const node = op === '-' ? { ...item, value: '−' } : item
    // 묶음 끝의 부호는 이온 전하일 수 있어 앞뒤를 띄우지 않는다.
    if (unary) {
      out.push(node)
      continue
    }
    const em = REL_OPS.has(op) ? 0.28 : 0.22
    const tail =
      prev?.type === 'text'
        ? prev.value
        : prev?.type === 'script' && prev.base.type === 'text' && !prev.sub && !prev.sup
          ? prev.base.value
          : ''
    const lean = /[A-Za-zα-ω]$/.test(tail)
      ? Math.max(0.09, italicCorrection(tail.slice(-1)))
      : prev?.type === 'script'
        ? 0.06
        : 0
    out.push({ type: 'space', em: em + lean }, node, { type: 'space', em, opSpaced: true })
  }
  while (isSpace(out.at(-1))) out.pop()
  return out
}
export function parseFormula(src: string): Row {
  const s = String(src == null ? '' : src)
  let i = 0
  const groupRanges = new WeakMap<Row, Range | null>()

  const isLetter = (c: string) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
  const isDigit = (c: string) => c >= '0' && c <= '9'

  function readWord() {
    let j = i
    while (j < s.length && isLetter(s[j])) j++
    const w = s.slice(i, j)
    i = j
    return w
  }
  function readNumber() {
    let j = i
    while (j < s.length && (isDigit(s[j]) || s[j] === '.')) j++
    const w = s.slice(i, j)
    i = j
    return w
  }
  function skipSpaces() {
    while (i < s.length && s[i] === ' ') i++
  }

  function parseGroup(depth: number): Row {
    i++
    const start = i
    const node = parseSeq(depth + 1, true)
    const end = i
    const closed = s[i] === '}'
    if (closed) i++
    groupRanges.set(node, closed && end > start ? { start, end } : null)
    return node
  }

  function parseSeq(depth: number, inGroup: boolean): Row {
    const items: Atom[] = []
    let guard = 0
    while (i < s.length) {
      if (inGroup && s[i] === '}') break
      const before = i
      const atom = parseAtomWithScripts(depth)
      if (atom) items.push(atom)
      if (i === before) i++
      if (++guard > 100000) break
    }
    return { type: 'row', items: tidySpacing(items) }
  }

  function parseScriptUnit(depth: number): { node: Atom; range: Range | null } {
    if (s[i] === '{') {
      const node = parseGroup(depth)
      return { node, range: groupRanges.get(node) ?? null }
    }
    const start = i
    const c = s[i]
    if (c === undefined) return { node: { type: 'row', items: [] }, range: null }
    let node: Atom
    if (isLetter(c)) {
      const w = readWord()
      node = { type: 'text', value: GREEK[w] || w }
    } else if (isDigit(c)) node = { type: 'text', value: readNumber() }
    else {
      i++
      node = { type: 'text', value: c }
    }

    const valid = c !== '}' && c !== '_' && c !== '^' && !/[\uD800-\uDFFF]/.test(c)
    return { node, range: valid ? { start, end: i } : null }
  }

  function parseAtom(depth: number): Atom | null {
    const c = s[i]
    if (c === undefined) return null
    if (c === '{') return parseGroup(depth)
    if (c === '\\') {
      i++
      return commandAtom(readWord(), depth, true)
    } // 백슬래시 명령(\sin \theta \frac)
    if (isLetter(c)) return commandAtom(readWord(), depth, false) // bare word(하위호환: theta·frac 등)
    if (isDigit(c)) return { type: 'text', value: readNumber() }
    // 11-14: 𝜃 같은 BMP 밖 글자(두 칸)와 뒤따르는 결합 문자(위 점·화살 등)는 한 글자로 — 반으로 쪼개져 깨지던 것.
    const cp = s.codePointAt(i) ?? 0
    let glyph = String.fromCodePoint(cp)
    i += glyph.length
    while (i < s.length && /[\u0300-\u036f\u20d0-\u20ff\ufe0e\ufe0f]/.test(s[i])) glyph += s[i++]
    return { type: 'text', value: glyph }
  }

  // 명령/단어 하나를 원자로 변환. isCommand = 백슬래시로 시작했는지.
  function commandAtom(w: string, depth: number, isCommand: boolean): Atom {
    // 11-29: n제곱근 sqrt[3]{x}(전에는 글자로 나왔다)
    if (depth < MAX_DEPTH && w === 'sqrt' && s[i] === '[') {
      const close = s.indexOf(']', i)
      if (close > i && s[close + 1] === '{') {
        const index = parseFormula(s.slice(i + 1, close))
        i = close + 1
        return { type: 'sqrt', index, body: parseGroup(depth) }
      }
    }
    // 11-29: 평균 막대(bar·overline)·바로 선 글씨(rm)·형광펜(\mark{k}{…}, 미리보기 전용)
    if (depth < MAX_DEPTH && s[i] === '{' && (w === 'bar' || w === 'overline'))
      return { type: 'bar', body: parseGroup(depth) }
    // 1.7.3: 모자(단위 벡터 x̂)·점(시간 미분 ẋ, ẍ)
    if (depth < MAX_DEPTH && s[i] === '{' && (w === 'hat' || w === 'dot' || w === 'ddot'))
      return { type: 'accent', kind: w, body: parseGroup(depth) }
    if (
      depth < MAX_DEPTH &&
      s[i] === '{' &&
      (w === 'rm' || w === 'mathrm' || (isCommand && (w === 'text' || w === 'textrm')))
    )
      return { type: 'rm', body: parseGroup(depth) }
    if (isCommand && w === 'mark' && s[i] === '{') {
      const k = parseGroup(depth).items[0]
      const body: Row = s[i] === '{' ? parseGroup(depth) : { type: 'row', items: [] }
      return { type: 'mark', k: Number(k && 'value' in k ? k.value : 0) || 0, body }
    }
    // 구조 명령(분수·벡터·루트) — bare·백슬래시 모두 허용(하위호환)
    if (depth < MAX_DEPTH && s[i] === '{' && (w === 'frac' || w === 'vec' || w === 'sqrt')) {
      if (w === 'frac') {
        const num = parseGroup(depth)
        skipSpaces()
        const den: Row = s[i] === '{' ? parseGroup(depth) : { type: 'row', items: [] }
        return { type: 'frac', num, den }
      }
      if (w === 'vec') return { type: 'vec', body: parseGroup(depth) }
      return { type: 'sqrt', body: parseGroup(depth) }
    }
    // 백슬래시 명령을 먼저 읽는다. sin 등 일부 함수명은 백슬래시 없이도 정자로 쓴다.
    if (isCommand) {
      if (w === 'quad' || w === 'qquad') {
        skipSpaces() // 명령 뒤 공백은 구분자이며 별도 글자 간격으로 더하지 않는다.
        return { type: 'space', em: w === 'qquad' ? 2 : 1 }
      }
      if (FUNCTION_NAMES.has(w)) return { type: 'func', value: w } // \sin \cos… → 정자(로만)
      if (SYMBOLS[w] != null) return { type: 'text', value: SYMBOLS[w], cmd: true }
    }
    // 그리스문자 치환(bare·백슬래시 모두) 또는 리터럴 텍스트
    // 1.7.3: 한글 수식처럼 백슬래시 없이 친 sin·cos·tan·log·ln·lim도 함수 이름(정자, 뒤 붙여 씀)으로.
    if (BARE_FUNCTIONS.has(w)) return { type: 'func', value: w }
    return GREEK[w] ? { type: 'text', value: GREEK[w], cmd: true } : { type: 'text', value: w }
  }

  function parseAtomWithScripts(depth: number): Atom | null {
    const base = parseAtom(depth)
    if (!base) return null
    let sub: Atom | null = null,
      sup: Atom | null = null
    let subRange: Range | null = null,
      supRange: Range | null = null
    while (s[i] === '_' || s[i] === '^') {
      const kind = s[i]
      i++
      const unit = parseScriptUnit(depth)
      if (kind === '_') {
        if (!sub) {
          sub = unit.node
          subRange = unit.range
        }
      } else if (!sup) {
        sup = unit.node
        supRange = unit.range
      }
    }
    return sub || sup ? { type: 'script', base, sub, sup, subRange, supRange } : base
  }

  return parseSeq(0, false)
}
