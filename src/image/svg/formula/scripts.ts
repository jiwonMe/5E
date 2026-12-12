import { parseFormula } from './parser'
import type { Atom, Row, Script, ScriptRole, ScriptStyle, Span } from './model'

const roles: ReadonlySet<string> = new Set([
  'text',
  'name',
  'quantity',
  'chemical',
  'unit',
  'number',
  'symbol',
] satisfies ScriptRole[])
const kinds = ['sub', 'sup'] as const

// 수식 원문에서 첨자의 범위를 찾는다. 편집 중이거나 닫히지 않은 묶음에는 서식을 지정하지 않는다.
function visitScripts(node: Atom | null, visit: (node: Script) => void) {
  if (!node) return
  if (node.type === 'script') {
    visit(node)
    visitScripts(node.base, visit)
    visitScripts(node.sub, visit)
    visitScripts(node.sup, visit)
  } else if (node.type === 'row') node.items.forEach((child) => visitScripts(child, visit))
  else if (node.type === 'frac') {
    visitScripts(node.num, visit)
    visitScripts(node.den, visit)
  } else if ('body' in node) visitScripts(node.body, visit)
}

function scriptSpans(tree: Row) {
  const spans: Span[] = []
  visitScripts(tree, (node) => {
    for (const kind of kinds) {
      const range = node[`${kind}Range`]
      if (range) spans.push({ ...range, kind })
    }
  })
  return spans.sort((a, b) => a.start - b.start || a.end - b.end)
}

export function getFormulaScriptSpans(source: string) {
  const value = String(source ?? '')
  return scriptSpans(parseFormula(value)).map((span) => ({
    ...span,
    text: value.slice(span.start, span.end),
  }))
}

function isStyle(value: unknown): value is ScriptStyle {
  if (!value || typeof value !== 'object') return false
  return (
    'start' in value &&
    Number.isInteger(value.start) &&
    'end' in value &&
    Number.isInteger(value.end) &&
    'kind' in value &&
    (value.kind === 'sub' || value.kind === 'sup') &&
    'role' in value &&
    typeof value.role === 'string' &&
    roles.has(value.role)
  )
}

function validScriptStyles(tree: Row, styles: unknown) {
  if (!Array.isArray(styles) || styles.length > 64) return []
  const spans = scriptSpans(tree)
  const selections = new Map<string, ScriptStyle | null>()
  for (const style of styles) {
    if (!isStyle(style)) continue
    const { start, end, kind, role } = style
    if (!spans.some((span) => span.start === start && span.end === end && span.kind === kind)) continue
    const key = `${kind}:${start}:${end}`
    const previous = selections.get(key)
    // 같은 범위의 역할이 충돌하면 입력 순서와 무관하게 양쪽을 모두 무시한다.
    selections.set(
      key,
      previous === null || (previous && previous.role !== role) ? null : { start, end, kind, role },
    )
  }
  return [...selections.values()]
    .filter((style): style is ScriptStyle => style !== null)
    .sort((a, b) => a.start - b.start || a.end - b.end)
}

export function normalizeFormulaScriptStyles(source: string, styles: unknown) {
  return validScriptStyles(parseFormula(source), styles)
}

export function styledFormulaTree(source: string, styles: unknown) {
  const tree = parseFormula(source)
  const selected = validScriptStyles(tree, styles)
  if (selected.length)
    visitScripts(tree, (node) => {
      for (const kind of kinds) {
        const range = node[`${kind}Range`]
        const match =
          range &&
          selected.find(
            (style) => style.kind === kind && style.start === range.start && style.end === range.end,
          )
        if (match) node[`${kind}Role`] = match.role
      }
    })
  return tree
}
