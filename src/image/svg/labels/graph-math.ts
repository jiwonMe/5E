// 그래프 라벨은 일반 수식에 더해 한글 분수, 정자 단위, 괄호 묶음을 다룬다.
type ScriptNode = { kind: 'scripts'; base: MathNode[]; sup?: MathNode[]; sub?: MathNode[] }
export type MathNode =
  | { kind: 'literal'; text: string }
  | { kind: 'delimiter'; text: string; opening: boolean }
  | { kind: 'frac'; num: MathNode[]; den: MathNode[] }
  | { kind: 'upright' | 'group'; nodes: MathNode[] }
  | { kind: 'space'; em: number }
  | ScriptNode

export function graphMathNodes(source: string, depth = 0): MathNode[] {
  if (depth > 16) return [{ kind: 'literal', text: source }]
  let i = 0
  const nodes: MathNode[] = []
  const group = () => {
    while (/\s/.test(source[i] || '') && i < source.length) i++
    if (source[i] !== '{') return null
    const start = ++i
    let level = 1
    while (i < source.length) {
      if (source[i] === '\\' && /[{}]/.test(source[i + 1] || '')) {
        i += 2
        continue
      }
      if (source[i] === '{') level++
      if (source[i] === '}' && --level === 0) {
        const body = source.slice(start, i)
        i++
        return body
      }
      i++
    }
    return null
  }
  const literal = (text: string) => {
    const prev = nodes.at(-1)
    if (prev?.kind === 'literal') prev.text += text
    else nodes.push({ kind: 'literal', text })
  }
  while (i < source.length) {
    if (source[i] === '\\') {
      const delimiter = /^\\(left|right)\s*([()[\]|.])/.exec(source.slice(i))
      if (delimiter) {
        nodes.push({
          kind: 'delimiter',
          text: delimiter[2] === '.' ? '' : delimiter[2],
          opening: delimiter[1] === 'left',
        })
        i += delimiter[0].length
        continue
      }
      const start = i,
        match = /^\\(mathrm|text|frac)\b/.exec(source.slice(i))
      if (match) {
        i += match[0].length
        const body = group()
        if (body !== null) {
          if (match[1] === 'frac') {
            const den = group()
            if (den !== null) {
              nodes.push({
                kind: 'frac',
                num: graphMathNodes(body, depth + 1),
                den: graphMathNodes(den, depth + 1),
              })
              continue
            }
          } else {
            nodes.push({ kind: 'upright', nodes: graphMathNodes(body, depth + 1) })
            continue
          }
        }
        i = start
      }
      if (source[i + 1] === ';') {
        nodes.push({ kind: 'space', em: 5 / 18 })
        i += 2
        continue
      }
      if (source[i + 1] === ',') {
        nodes.push({ kind: 'space', em: 3 / 18 })
        i += 2
        continue
      }
      const command = /^\\[A-Za-z]+/.exec(source.slice(i))
      if (command) {
        literal(command[0])
        i += command[0].length
        continue
      }
    }
    if ((source[i] === '^' || source[i] === '_') && nodes.length) {
      const kind = source[i++] === '^' ? 'sup' : 'sub'
      let body
      // 교사는 10^14, 10^-3, s^-1처럼 중괄호 없이 쓴다. 위첨자 뒤 숫자 묶음(앞의 −까지)은 한꺼번에 올린다. 중괄호는 그대로.
      const run = kind === 'sup' && source[i] !== '{' ? /^[-−]?\d+/.exec(source.slice(i)) : null
      if (source[i] === '{') body = group()
      else if (run) {
        body = run[0].replace('-', '−')
        i += run[0].length
      } else body = source[i++] || ''
      if (body !== null) {
        const last = nodes.pop()
        if (!last) continue
        const node: ScriptNode = last.kind === 'scripts' ? last : { kind: 'scripts', base: [last] }
        node[kind] = graphMathNodes(body, depth + 1)
        nodes.push(node)
        continue
      }
    }
    if (source[i] === '{') {
      const start = i,
        body = group()
      if (body !== null) {
        nodes.push({ kind: 'group', nodes: graphMathNodes(body, depth + 1) })
        continue
      }
      i = start
    }
    literal(source[i++])
  }
  return nodes
}
export function verticalAxisLines(text: string) {
  const lines = []
  for (const part of String(text).split(/(\([^()]*\)|\[[^[\]]*\])/u)) {
    const t = part.trim()
    if (!t) continue
    if (/^[([]/.test(t) && /[)\]]$/.test(t)) {
      lines.push(t)
      continue
    }
    for (const run of t.split(/([가-힣ᄀ-ᇿ㄰-㆏])/u)) {
      const r = run.trim()
      if (!r) continue
      if (/[\\_^{}]/.test(r)) lines.push(r)
      else lines.push(...[...r].filter((ch) => ch.trim()))
    }
  }
  return lines
}
