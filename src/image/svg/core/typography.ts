import type { ElementFactory } from './elements'

// 물리량과 이름표는 바탕 도형의 회색 농도에 관계없이 같은 먹색으로 그린다.
export const LABEL_INK = '#0d1117'
// 라벨 중심은 대문자 높이의 절반을 기준으로 한다. 외부 SVG 가져오기에서
// dominant-baseline이 무시돼도 같은 곳에 놓이도록 직접 기준선을 보정한다.
export const LABEL_OPTICAL_CENTER_EM = 0.316
export const HALO_RATIO = 0.13
export const DIM_HALO_RATIO = 0.34

export type FontPorts = {
  DEFAULT_TEXT_FONT: string
  TOOL_LABEL_FONT_FAMILY: string
  EQUATION_LETTER_SPACING: string
  VARIABLE_LABEL_FONT_STYLE: string
  OBJECT_LABEL_TYPES: readonly string[]
  OBJECT_LABEL_QUANTITY_FONT_FAMILY: string
  OBJECT_LABEL_TEXT_FONT_FAMILY: string
  resolveTextLetterSpacing(obj: { fontFamily: string }): string | null
  fillSvgTextWithRomanRuns(parent: SVGTextElement | SVGTSpanElement, text: string): void
}

type Font = { family?: string; style?: string; weight?: string | null; letterSpacing?: string | null }
type Knockout = {
  anchor?: string
  lineHeight?: number
  fontFamily?: string
  fontStyle?: string
  fontWeight?: string
}

export function applyGlyphHalo(node: SVGElement, sizeMm: number, ratio?: number) {
  const r = ratio !== undefined && Number.isFinite(ratio) && ratio >= 0 ? ratio : HALO_RATIO
  const targets = node.tagName === 'text' ? [node] : Array.from(node.querySelectorAll('text, tspan'))
  for (const target of targets) {
    target.setAttribute('paint-order', 'stroke')
    target.setAttribute('stroke', 'white')
    target.setAttribute('stroke-width', String(sizeMm * r))
    target.setAttribute('stroke-linejoin', 'round')
  }
}

export function typography(svg: ElementFactory, owner: () => Document, fonts: FontPorts) {
  let measured: CanvasRenderingContext2D | null = null
  const context = () => (measured ??= owner().createElement('canvas').getContext('2d'))

  // 사각형 안의 글자만 잉크 중심에 맞춘다. 내보내는 동안 getBBox는 0을 돌려줄 수 있어
  // 별도 캔버스에서 크게 재고 줄인다. 실물 크기로 재면 소수점 반올림이 눈에 띈다.
  function labelInkOffsets(text: string, sizeMm: number, font: Font = {}, letterSpacingEm = 0) {
    const value = String(text ?? '')
    if (!value || !(sizeMm > 0)) return null
    const ctx = context()
    if (!ctx) return null
    const hasSpacing = 'letterSpacing' in ctx
    try {
      const ref = 400,
        k = sizeMm / ref
      ctx.font = `${font.style || 'normal'} ${font.weight || 'normal'} ${ref}px ${font.family || 'serif'}`
      if (hasSpacing) ctx.letterSpacing = `${letterSpacingEm * ref}px`
      const m = ctx.measureText(value)
      const left = -m.actualBoundingBoxLeft,
        right = m.actualBoundingBoxRight
      const top = -m.actualBoundingBoxAscent,
        bottom = m.actualBoundingBoxDescent
      if (![left, right, top, bottom, m.width].every(Number.isFinite) || m.width <= 0) return null
      return { dx: -((left + right) / 2 - m.width / 2) * k, dy: -((top + bottom) / 2) * k }
    } catch {
      return null
    } finally {
      if (hasSpacing) ctx.letterSpacing = '0px'
    }
  }

  // 글자 테두리만으로 글자 사이 틈을 가릴 수 없는 경우에만 별도 흰 배경을 쓴다.
  function makeLabelKnockout(
    lines: readonly string[] | string,
    x: number,
    baselineY: number,
    sizeMm: number,
    opts: Knockout = {},
  ) {
    const arr = (Array.isArray(lines) ? lines : [lines]).map((s) => String(s ?? ''))
    if (!arr.length || arr.every((s) => s.trim() === '')) return null
    const ctx = context()
    if (!ctx) return null
    const size = Number(sizeMm) > 0 ? Number(sizeMm) : 3.7
    ctx.font = `${opts.fontStyle || 'normal'} ${opts.fontWeight || 'normal'} ${size}px ${opts.fontFamily || 'serif'}`
    let w = 0
    for (const line of arr) w = Math.max(w, ctx.measureText(line).width)
    if (!(w > 0)) return null
    const anchor = opts.anchor || 'middle'
    const span = (opts.lineHeight || size * 1.2) * (arr.length - 1)
    const padX = size * 0.14,
      padTop = size * 0.82,
      padBot = size * 0.26
    const left = anchor === 'middle' ? x - w / 2 - padX : anchor === 'end' ? x - w - padX : x - padX
    return svg('rect', {
      x: left,
      y: baselineY - span / 2 - padTop,
      width: w + padX * 2,
      height: padTop + padBot + span,
      fill: 'white',
      stroke: 'none',
      'pointer-events': 'none',
    })
  }

  function applySvgTextFont(t: SVGElement, { family, style, weight, letterSpacing }: Font) {
    t.setAttribute('font-family', family || fonts.DEFAULT_TEXT_FONT)
    t.setAttribute('font-style', style || 'normal')
    if (weight) t.setAttribute('font-weight', weight)
    if (letterSpacing != null) t.setAttribute('letter-spacing', letterSpacing)
    else t.removeAttribute('letter-spacing')
  }
  function resolveLabelType(labelType?: string | null, fallback = 'quantity') {
    return labelType != null && fonts.OBJECT_LABEL_TYPES.includes(labelType) ? labelType : fallback
  }
  function applyObjectLabelFont(t: SVGElement, labelType?: string | null, fallback = 'quantity') {
    applySvgTextFont(
      t,
      resolveLabelType(labelType, fallback) === 'label'
        ? { family: fonts.OBJECT_LABEL_TEXT_FONT_FAMILY, style: 'normal', letterSpacing: 'normal' }
        : {
            family: fonts.OBJECT_LABEL_QUANTITY_FONT_FAMILY,
            style: fonts.VARIABLE_LABEL_FONT_STYLE,
            letterSpacing: fonts.EQUATION_LETTER_SPACING,
          },
    )
  }
  function cText(
    g: SVGElement,
    x: number,
    y: number,
    text: string,
    size: number,
    color: string,
    fontFamily?: string | null,
    fontStyle?: string | null,
    labelType?: string | null,
  ) {
    const t = svg('text', { x, y: y + size * LABEL_OPTICAL_CENTER_EM, 'font-size': size })
    if (fontFamily || fontStyle) {
      applySvgTextFont(t, {
        family: fontFamily || fonts.TOOL_LABEL_FONT_FAMILY,
        style: fontStyle || fonts.VARIABLE_LABEL_FONT_STYLE,
        letterSpacing: fontFamily
          ? fonts.resolveTextLetterSpacing({ fontFamily })
          : fonts.EQUATION_LETTER_SPACING,
      })
    } else applyObjectLabelFont(t, labelType)
    t.setAttribute('fill', color)
    t.setAttribute('text-anchor', 'middle')
    fonts.fillSvgTextWithRomanRuns(t, text)
    g.appendChild(t)
  }
  return {
    labelInkOffsets,
    makeLabelKnockout,
    cText,
    applySvgTextFont,
    resolveLabelType,
    applyObjectLabelFont,
    fillTextWithRomanRuns: fonts.fillSvgTextWithRomanRuns,
  }
}
