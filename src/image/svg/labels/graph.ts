import { svg as el } from '../core/elements'
import { graphMathNodes, verticalAxisLines, type MathNode } from './graph-math'
import type { Core, FormulaPorts } from './model'

type Part = { g: SVGGElement; width: number; ascent: number; descent: number }
type Roles = { unit?: string; parenthesesAreUnits?: boolean }
type GraphOptions = Roles & {
  x?: number
  y?: number
  size?: number
  color?: string
  anchor?: string
  vAlign?: string
  halo?: boolean
  haloRatio?: number
  upright?: boolean
  orientation?: string
  weight?: string | number
  fontWeight?: string | number
  sourceHeight?: boolean
}
type GraphPorts = FormulaPorts &
  Pick<Core, 'HALO_RATIO' | 'applyGlyphHalo'> & {
    TEXT_FONT_FAMILY: string
    EQUATION_FONT_FAMILY: string
    graphLabelUnitSource(source: string, unit?: string): string
    graphLabelRuns(
      line: string,
      parenthesesAreUnits: boolean,
    ): { kind: 'math' | 'ko' | 'unit'; text: string }[]
  }

export function createSvgGraphLabels({
  HALO_RATIO,
  applyGlyphHalo,
  TEXT_FONT_FAMILY,
  EQUATION_FONT_FAMILY,
  renderFormula,
  measureFormula,
  graphLabelUnitSource,
  graphLabelRuns,
}: GraphPorts) {
  const GRAPH_LABEL_RENDER_VERSION = 'graph-label-v3-semantic-units'

  function labelWeight(value: unknown) {
    return Number.isFinite(Number(value)) ? Math.max(100, Math.min(900, Number(value))) : 400
  }

  // 한글(자모·완성형) 판정. 공백·숫자·라틴은 비한글(=수식 런)으로 흘러 formula가 처리.
  const HANGUL_RE = /[가-힣ᄀ-ᇿ㄰-㆏]/
  // 한글은 같은 font-size라도 라틴/수식보다 커 보인다 → 더 줄여 시각 균형(요구: 한글 더 작게).
  const KO_SCALE = 0.72
  // 기호(영문·괄호·수식) 런은 한글과 같은 크기면 더 커 보인다 → 기본값에서 2pt 축소(요구).
  // 1pt = 0.3528mm → 2pt ≈ 0.71mm. 최소 1mm 보장.
  const MATH_TRIM_MM = 0.71

  // 오프스크린 캔버스로 한글 런 폭 측정(getBBox 회피, 앱 관례). mm를 px로 취급해도
  // 폭이 폰트크기에 선형 비례하므로 mm 폭이 그대로 나온다(돋움은 시스템 폰트라 측정 신뢰 가능).
  let measured: CanvasRenderingContext2D | null = null
  function measurement() {
    measured ??= document.createElement('canvas').getContext('2d')
    if (!measured) throw new Error('그래프 라벨 글꼴을 측정할 수 없습니다.')
    return measured
  }
  function measureKo(text: string, sizeMm: number, weight = 400) {
    const ctx = measurement()
    ctx.font = `${weight} ${sizeMm}px ${TEXT_FONT_FAMILY}`
    return ctx.measureText(text).width
  }

  // 한 줄을 한글 / 수식(이탤릭) / 단위(괄호 안, 정자) 런으로 분해. 인접 동종 문자는 합친다.
  // kind: "ko"(한글 정자) | "math"(formula 이탤릭) | "unit"(formula 정자 — 괄호+괄호 안 라틴)
  // formula.js 결과 <g>의 글리프 색을 라벨 색으로 통일(투명 히트 rect는 제거).
  function recolorFormula(g: SVGGElement, color: string) {
    g.querySelectorAll('rect').forEach((r) => {
      if (r.getAttribute('fill') === 'transparent') r.remove()
    })
    g.querySelectorAll('text, tspan, path, line, polygon').forEach((n) => {
      if (n.getAttribute('fill') !== 'none' && n.getAttribute('fill') !== 'transparent')
        n.setAttribute('fill', color)
      if (n.getAttribute('stroke') && n.getAttribute('stroke') !== 'none') n.setAttribute('stroke', color)
    })
  }

  // 한 줄을 baseline y=0, 좌측 x=0 기준의 <g>로 빌드. { g, width, ascent, descent } 반환.
  // ascent/descent는 실제 렌더 내용 기준(한글은 koSize) — 줄바꿈 간격을 촘촘히 쌓기 위함(요구).
  // upright=true면 영문·수식 런까지 정자로 렌더한다(요구: 라벨러 표시점 A·B·C…는 기울임 없음).
  // 점 이름은 변수가 아니라 '이름표'라 이탤릭이 어울리지 않는다 — 단위 런과 같은 처리로 통일.

  function sourceEmSize(height: number, family: string, sample: string, weight: number) {
    const ctx = measurement()
    ctx.font = `${weight} 128px ${family}`
    const m = ctx.measureText(sample)
    const ratio = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 128
    return height / (Number.isFinite(ratio) && ratio > 0 ? ratio : 0.75)
  }
  function mathSize(size: number, weight: number, sourceHeight: boolean) {
    return sourceHeight
      ? sourceEmSize(size, EQUATION_FONT_FAMILY, 'H0', weight)
      : Math.max(1, size - MATH_TRIM_MM)
  }
  function buildPlainLine(
    line: string,
    size: number,
    color: string,
    upright = false,
    weight = 400,
    sourceHeight = false,
    parenthesesAreUnits = true,
  ): Part {
    const g = el('g')
    let cx = 0,
      asc = 0,
      desc = 0
    const koSizeOf = () =>
      sourceHeight ? sourceEmSize(size, TEXT_FONT_FAMILY, '가', weight) : size * KO_SCALE
    // 1.7.1: 수식 런 앞뒤의 띄어쓰기는 formula.js(수식 모드)가 버린다 → 「경과 시간」이 「경과시간」처럼
    // 붙어 보였다. 런 경계의 공백은 한글 글꼴 띄어쓰기 폭만큼 가로로 띄운다(글자는 그리지 않음).
    const space = (text: string) => {
      if (text) cx += measureKo(text, koSizeOf(), weight)
    }
    const runs = graphLabelRuns(line, parenthesesAreUnits)
    runs.forEach((whole, index) => {
      let run = whole,
        trail = ''
      if (run.text === '') return
      if (run.kind !== 'ko') {
        const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(run.text)
        if (!match) return
        const [, lead, core, after] = match
        // 줄 맨 앞·맨 끝 공백은 예전처럼 폭을 두지 않는다(가운데 맞춤이 밀리지 않게).
        if (index > 0) space(lead)
        if (!core) return
        run = { ...run, text: core }
        trail = index < runs.length - 1 ? after : ''
      }
      if (run.kind === 'ko') {
        const koSize = koSizeOf()
        const t = el('text', {
          x: cx,
          y: 0,
          'font-size': koSize,
          'font-weight': weight,
          'font-family': TEXT_FONT_FAMILY,
          'font-style': 'normal',
          fill: color,
          'dominant-baseline': 'alphabetic',
        })
        t.textContent = run.text
        g.appendChild(t)
        cx += measureKo(run.text, koSize, weight)
        asc = Math.max(asc, koSize * 0.82) // 한글 실제 높이(koSize 기준)
        desc = Math.max(desc, koSize * 0.18)
      } else {
        // 영문/수식 런: formula.js(첨자·분수·그리스·함수정자)로 렌더.
        // math=변수 이탤릭 / unit(괄호·단위)=정자 — fontStyle만 바꾸면 formula가 둘 다 처리.
        const style = run.kind === 'unit' || upright ? 'normal' : 'italic'
        const mSize = mathSize(size, weight, sourceHeight)
        const fh = { family: EQUATION_FONT_FAMILY, weight: String(weight), style }
        const m = measureFormula(run.text, mSize, fh)
        // halo:false 필수 — renderFormula의 기본 halo는 글리프에 '흰색 stroke'를 건다. 그런데
        // 바로 아래 recolorFormula가 stroke를 라벨 색(검정)으로 덮어써서, 흰 테두리가 '검은
        // 테두리'로 바뀌어 글자가 굵은 슬랩체처럼 뭉개진다(눈금 숫자 굵기 버그).
        // 축 이름처럼 halo가 필요한 경우는 renderGraphLabel이 applyHalo로 따로 씌우므로
        // (그쪽은 stroke를 흰색으로 다시 설정) 여기서 formula 자체 halo는 꺼야 한다.
        const fg = renderFormula({
          source: run.text,
          x: cx,
          y: -m.ascent,
          fontSize: mSize,
          fontFamily: EQUATION_FONT_FAMILY,
          fontStyle: style,
          fontWeight: String(weight),
          halo: false,
        })
        recolorFormula(fg, color)
        // 단위 런 정자 강제: resolveTextFontStyle이 수식 글꼴을 무조건 이탤릭으로 되돌리므로
        // (state.js — 일반 수식 객체용 규칙), 여기서 글리프 스타일만 정자로 덮어쓴다.
        // 폭은 위 measureFormula가 이미 normal 기준으로 쟀으니 어긋나지 않는다.
        if (run.kind === 'unit' || upright) {
          fg.querySelectorAll('text, tspan').forEach((t) => t.setAttribute('font-style', 'normal'))
        }
        g.appendChild(fg)
        cx += m.w
        // 공백만인 런(줄 안의 띄어쓰기·들여쓰기용)은 가로 폭만 차지하고 줄 높이(ascent/descent)엔
        // 기여하지 않는다. 안 그러면 공백의 수식-글꼴 높이가 한글 줄 높이를 부풀려, 스페이스를
        // 넣는 순간 위·아래 줄 간격이 벌어진다(사용자 보고 버그).
        if (run.text.trim() !== '') {
          asc = Math.max(asc, m.ascent)
          desc = Math.max(desc, m.descent)
        }
      }
      space(trail)
    })
    if (asc === 0 && desc === 0) {
      asc = size * 0.78
      desc = size * 0.22
    } // 빈 줄 fallback
    return { g, width: cx, ascent: asc, descent: desc }
  }

  function buildGraphMath(
    nodes: MathNode[],
    size: number,
    color: string,
    upright: boolean,
    weight: number,
    sourceHeight = false,
    parenthesesAreUnits = true,
  ): Part {
    const g = el('g')
    let width = 0,
      ascent = 0,
      descent = 0,
      unitDepth = 0
    const put = (child: Part, x: number, y: number) => {
      child.g.setAttribute('transform', `translate(${x},${y})`)
      g.appendChild(child.g)
    }
    const F = mathSize(size, weight, sourceHeight),
      scaled = (ratio: number) => (sourceHeight ? size * ratio : F * ratio + MATH_TRIM_MM)
    for (const node of nodes) {
      let b: Part | undefined
      const inUnit = upright || (parenthesesAreUnits && unitDepth > 0)
      if (node.kind === 'delimiter') {
        if (node.opening) unitDepth++
        b = node.text
          ? buildPlainLine(node.text, size, color, true, weight, sourceHeight)
          : { g: el('g'), width: 0, ascent: 0, descent: 0 }
        if (!node.opening) unitDepth = Math.max(0, unitDepth - 1)
      } else if (node.kind === 'literal')
        b = buildPlainLine(node.text, size, color, inUnit, weight, sourceHeight, parenthesesAreUnits)
      else if (node.kind === 'space') b = { g: el('g'), width: F * node.em, ascent: 0, descent: 0 }
      else if (node.kind === 'upright' || node.kind === 'group')
        b = buildGraphMath(
          node.nodes,
          size,
          color,
          node.kind === 'upright' || inUnit,
          weight,
          sourceHeight,
          parenthesesAreUnits,
        )
      else if (node.kind === 'frac') {
        const n = buildGraphMath(
            node.num,
            scaled(0.88),
            color,
            inUnit,
            weight,
            sourceHeight,
            parenthesesAreUnits,
          ),
          d = buildGraphMath(node.den, scaled(0.88), color, inUnit, weight, sourceHeight, parenthesesAreUnits)
        const pad = F * 0.05,
          inner = Math.max(n.width, d.width),
          bar = -F * 0.22,
          nb = bar - F * 0.08 - n.descent,
          db = bar + F * 0.08 + d.ascent,
          fg = el('g')
        n.g.setAttribute('transform', `translate(${pad + (inner - n.width) / 2},${nb})`)
        d.g.setAttribute('transform', `translate(${pad + (inner - d.width) / 2},${db})`)
        const rule = el('line', {
          x1: pad * 0.45,
          x2: inner + 2 * pad - pad * 0.45,
          y1: bar,
          y2: bar,
          stroke: color,
          'stroke-width': Math.max(F * 0.035, 0.08),
          'stroke-linecap': 'round',
        })
        fg.append(rule, n.g, d.g)
        b = { g: fg, width: inner + 2 * pad, ascent: n.ascent - nb, descent: db + d.descent }
      } else if (node.kind === 'scripts') {
        b = buildGraphMath(node.base, size, color, inUnit, weight, sourceHeight, parenthesesAreUnits)
        let sw = 0
        for (const [kind, dy] of [
          ['sup', -F * 0.42],
          ['sub', F * 0.2],
        ] as const)
          if (node[kind]) {
            const script = buildGraphMath(
              node[kind],
              scaled(0.66),
              color,
              inUnit,
              weight,
              sourceHeight,
              parenthesesAreUnits,
            )
            script.g.setAttribute('transform', `translate(${b.width + F * 0.02},${dy})`)
            b.g.append(script.g)
            sw = Math.max(sw, script.width)
            b.ascent = Math.max(b.ascent, script.ascent - dy)
            b.descent = Math.max(b.descent, script.descent + dy)
          }
        b.width += sw + F * 0.04
      }
      if (b) {
        put(b, width, 0)
        width += b.width
        ascent = Math.max(ascent, b.ascent)
        descent = Math.max(descent, b.descent)
      }
    }
    return { g, width, ascent, descent }
  }
  function buildLine(
    line: string,
    size: number,
    color: string,
    upright = false,
    weight = 400,
    sourceHeight = false,
    parenthesesAreUnits = true,
  ): Part {
    return /\\(?:mathrm|text|left|right)\b|\\;/.test(line) || (/\\frac\b/.test(line) && HANGUL_RE.test(line))
      ? buildGraphMath(graphMathNodes(line), size, color, upright, weight, sourceHeight, parenthesesAreUnits)
      : buildPlainLine(line, size, color, upright, weight, sourceHeight, parenthesesAreUnits)
  }

  // 다음 줄의 기준선은 이전 줄의 하강 높이와 이 줄의 상승 높이를 더한 곳에 둔다.
  const INTERLINE_GAP = 0.12

  // 세로 축 이름도 단위와 수식은 한 덩어리로 유지한다.
  function renderGraphLabel(source: string, opts: GraphOptions = {}): SVGGElement | null {
    const text = graphLabelUnitSource(source, opts.unit)
    if (text.trim() === '') return null
    if (opts.orientation === 'vertical') {
      return renderGraphLabel(verticalAxisLines(text).join('\n'), {
        ...opts,
        orientation: 'horizontal',
        upright: !/[\\_^{}]/.test(text),
      })
    }
    const {
      x = 0,
      y = 0,
      size = 3.5,
      color = '#000',
      anchor = 'start',
      vAlign = 'baseline',
      halo = true,
      upright = false,
      haloRatio,
    } = opts

    const lines = text
      .split('\n')
      .map((l) =>
        buildLine(
          l,
          size,
          color,
          upright,
          labelWeight(opts.weight ?? opts.fontWeight),
          opts.sourceHeight === true,
          opts.parenthesesAreUnits !== false,
        ),
      )
    const n = lines.length
    const gap = size * INTERLINE_GAP
    // 상대 baseline: 이전 줄 descent + 여백 + 현재 줄 ascent 만큼 내려간다(각 줄 실제 높이 기준).
    const baseYs = [0]
    for (let i = 1; i < n; i++) baseYs[i] = baseYs[i - 1] + lines[i - 1].descent + gap + lines[i].ascent
    const ascent = lines[0].ascent
    const descent = lines[n - 1].descent
    const blockBottom = baseYs[n - 1] + descent // 첫 baseline 기준 블록 하단
    let firstBaseY
    if (vAlign === 'top') firstBaseY = y + ascent
    else if (vAlign === 'bottom') firstBaseY = y - blockBottom
    else if (vAlign === 'middle') firstBaseY = y + (ascent - blockBottom) / 2
    else firstBaseY = y

    // 흰 테두리는 글리프에만 적용해 라벨 사이의 선을 남긴다.
    const wrap = el('g')
    lines.forEach((ln, i) => {
      const dx = anchor === 'end' ? -ln.width : anchor === 'middle' ? -ln.width / 2 : 0
      ln.g.setAttribute('transform', `translate(${x + dx}, ${firstBaseY + baseYs[i]})`)
      wrap.appendChild(ln.g)
    })
    if (opts.orientation === 'rotate') wrap.setAttribute('transform', `rotate(-90 ${x} ${y})`)
    if (halo) applyGlyphHalo(wrap, size, haloRatio)
    return wrap
  }

  // 라벨 블록의 대략 크기(배치 계산용). { w, ascent, descent, h }.
  function measureGraphLabel(
    source: string,
    size = 3.5,
    upright = false,
    weight = 400,
    sourceHeight = false,
    roles: Roles = {},
  ) {
    const text = graphLabelUnitSource(source, roles.unit)
    if (text.trim() === '') return { w: 0, ascent: 0, descent: 0, h: 0 }
    const lines = text
      .split('\n')
      .map((l) =>
        buildLine(
          l,
          size,
          '#000',
          upright,
          labelWeight(weight),
          sourceHeight,
          roles.parenthesesAreUnits !== false,
        ),
      )
    const w = Math.max(...lines.map((l) => l.width), 0)
    const gap = size * INTERLINE_GAP
    let h = lines[0].ascent + lines[0].descent
    for (let i = 1; i < lines.length; i++) h += gap + lines[i].ascent + lines[i].descent
    return { w, ascent: lines[0].ascent, descent: lines[lines.length - 1].descent, h }
  }

  return {
    GRAPH_LABEL_RENDER_VERSION,
    HALO_RATIO,
    graphMathNodes,
    verticalAxisLines,
    renderGraphLabel,
    measureGraphLabel,
  }
}
