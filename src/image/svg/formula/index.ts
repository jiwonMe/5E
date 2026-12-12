import { elementFactory } from '../core/elements'
import { formulaLayout, MARK_COLORS } from './layout'
import { parseFormula } from './parser'
import { getFormulaScriptSpans, normalizeFormulaScriptStyles, styledFormulaTree } from './scripts'
import type { Font, Formula, FormulaPorts, TextStyle } from './model'

export function createFormulaEngine(ports: FormulaPorts, owner: () => Document = () => document) {
  const el = elementFactory(owner)
  const { layout, layoutText } = formulaLayout(ports, el, owner)
  const { DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, resolveTextFontStyle, needsGrammar, toFormulaSource } =
    ports

  function fontOf(obj: TextStyle) {
    return {
      family: obj.fontFamily || DEFAULT_TEXT_FONT,
      weight: obj.fontWeight || 'normal',
      style: obj.forceUpright ? 'normal' : resolveTextFontStyle(obj),
      forceUpright: obj.forceUpright === true,
    }
  }

  // 한글 수식과 묶음 문법을 같은 트리로 읽어 화면·내보내기·선택 상자의 치수를 맞춘다.
  function compose(source: string, size: number, font: Font, styles: unknown) {
    try {
      const input = String(source ?? '')
      const text = needsGrammar(input) ? toFormulaSource(input).source : input
      return layout(styledFormulaTree(text, styles), size, font)
    } catch {
      // 입력 도중 문법이 맞지 않더라도 원문은 계속 보인다.
      return layoutText(String(source || ''), size, font)
    }
  }

  function measureFormula(source: string, fontSize?: number, fontHint?: Font) {
    const font = fontHint || { family: DEFAULT_TEXT_FONT, weight: 'normal', style: 'normal' }
    const { w, ascent, descent } = compose(
      source,
      fontSize || DEFAULT_TEXT_SIZE_MM,
      font,
      fontHint?.scriptStyles,
    )
    return { w, ascent, descent, h: ascent + descent }
  }

  function renderFormula(obj: Formula) {
    const size = obj.fontSize || DEFAULT_TEXT_SIZE_MM
    const font = fontOf(obj)
    const group = el('g')
    if (obj.id) group.dataset.id = obj.id
    const box = compose(obj.source || '', size, font, obj.scriptStyles)
    const { x, y } = obj
    const width = Math.max(box.w, size * 0.2),
      height = Math.max(box.ascent + box.descent, size * 0.2)
    // 글자 사이의 빈 공간도 선택할 수 있도록 수식 전체를 투명한 사각형으로 받친다.
    group.appendChild(el('rect', { x, y, width, height, fill: 'transparent' }))
    box.draw(group, x, y + box.ascent)
    if (obj.halo !== false && !obj.noHalo) {
      // 뿌리 기호나 분수선은 그대로 두고 글자에만 흰 윤곽을 입힌다.
      group.querySelectorAll('text').forEach((t) => {
        t.setAttribute('paint-order', 'stroke')
        t.setAttribute('stroke', 'white')
        t.setAttribute('stroke-width', String(size * 0.16))
        t.setAttribute('stroke-linejoin', 'round')
      })
    }
    if (obj.rotation)
      group.setAttribute('transform', `rotate(${obj.rotation} ${x + width / 2} ${y + height / 2})`)
    return group
  }
  return {
    MARK_COLORS,
    parseFormula,
    getFormulaScriptSpans,
    normalizeFormulaScriptStyles,
    fontOf,
    measureFormula,
    renderFormula,
  }
}
