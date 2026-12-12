import type { ElementFactory } from '../core/elements'
import { LABEL_INK } from '../core/typography'
import type { Font, FormulaPorts, LayoutBox } from './model'

export const ASC = 0.74
export const DESC = 0.24

// 수식 글꼴에서 영문 변수와 그리스 소문자만 기울인다. 한글·연산자·숫자는 정자로 재고 그린다.
const ITALIC_CHAR = /[A-Za-zα-ωϑϕϵ\u{1D400}-\u{1D7FF}]/u
type Run = { text: string; style: 'normal' | 'italic' }
export function numberStyleRuns(text: string) {
  const chars = Array.from(text)
  if (chars.every((ch) => ITALIC_CHAR.test(ch))) return null
  const runs: Run[] = []
  for (const ch of chars) {
    const style = ITALIC_CHAR.test(ch) ? 'italic' : 'normal'
    const previous = runs.at(-1)
    if (previous?.style === style) previous.text += ch
    else runs.push({ text: ch, style })
  }
  return runs
}

export function textLayout(
  { isEquationFontFamily, resolveTextFontStyle, resolveTextLetterSpacing }: FormulaPorts,
  el: ElementFactory,
  owner: () => Document,
) {
  let canvas: HTMLCanvasElement | undefined
  function width(text: string, size: number, font: Font, style = font.style) {
    if (!text) return 0
    canvas ??= owner().createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('수식 글꼴을 측정할 수 없습니다.')
    ctx.font = `${style || 'normal'} ${font.weight || 'normal'} ${size}px ${font.family}`
    return ctx.measureText(text).width
  }
  return function layoutText(value: string, size: number, font: Font, isFunction = false): LayoutBox {
    // 한 번 구분한 기울임 구간을 측정과 SVG에 같이 써야 뒤따르는 첨자의 위치도 일치한다.
    const runs =
      !isFunction && font.style === 'italic' && isEquationFontFamily(font.family)
        ? numberStyleRuns(value)
        : null
    const w = runs
      ? runs.reduce((sum, run) => sum + width(run.text, size, font, run.style), 0)
      : width(value, size, font, isFunction ? 'normal' : font.style)
    return {
      w,
      ascent: size * ASC,
      descent: size * DESC,
      draw(group, x, baseY) {
        if (!value && !isFunction) return
        const t = el('text', { x, y: baseY, 'font-size': size, 'font-family': font.family })
        // 함수명은 정자로 표시한다. 일반 글자와 함수명의 SVG 속성 순서도 이전과 같다.
        if (isFunction) t.setAttribute('font-style', 'normal')
        if (font.weight && font.weight !== 'normal') t.setAttribute('font-weight', font.weight)
        if (!isFunction)
          t.setAttribute(
            'font-style',
            font.forceUpright
              ? 'normal'
              : resolveTextFontStyle({ fontFamily: font.family, fontStyle: font.style }),
          )
        const spacing = resolveTextLetterSpacing({ fontFamily: font.family })
        if (spacing) t.setAttribute('letter-spacing', spacing)
        t.setAttribute('fill', LABEL_INK)
        t.setAttribute('text-anchor', 'start')
        if (runs) {
          for (const run of runs) {
            if (run.style === 'normal') {
              const span = el('tspan', { 'font-style': 'normal' })
              span.textContent = run.text
              t.appendChild(span)
            } else t.appendChild(owner().createTextNode(run.text))
          }
        } else t.textContent = value
        group.appendChild(t)
      },
    }
  }
}
