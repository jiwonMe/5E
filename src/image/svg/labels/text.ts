import { svg } from '../core/elements'
import type { BoxShape, Line } from '../shapes/model'
import type { LabelPorts, RunStyle, TextObject, TextRun, CaptionOptions, BoxCaption } from './model'

export function boxLabelSlots(obj: BoxCaption) {
  if (obj.labelInner != null || obj.labelOuter != null) {
    return {
      inner: { text: obj.labelInner || '', type: obj.labelInnerType || '' },
      outer: {
        text: obj.labelOuter || '',
        pos: obj.labelOuterPos || 'right',
        // 바깥도 물리량을 쓸 수 있다(2026-07-31). 부재는 옛 규칙대로 이름표.
        type: obj.labelOuterType || 'label',
      },
    }
  }
  const pos = obj.labelPos || 'center'
  if (pos === 'center') {
    return {
      inner: { text: obj.label || '', type: obj.labelType || '' },
      outer: { text: '', pos: 'right', type: 'label' },
    }
  }
  return { inner: { text: '', type: '' }, outer: { text: obj.label || '', pos, type: 'label' } }
}

export function estimateLabelBlock(text: string, size: number, pad: number) {
  const s = String(text ?? '')
  const lines = s.length ? s.split('\n') : ['']
  const lineHeight = size * 1.2
  const isWide = (code: number) =>
    (code >= 0x1100 && code <= 0x11ff) ||
    (code >= 0x3000 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef)
  let maxEm = 0
  for (const line of lines) {
    let em = 0
    for (const ch of line) em += isWide(ch.codePointAt(0) ?? 0) ? 1.0 : 0.6
    maxEm = Math.max(maxEm, em)
  }
  const blockW = maxEm * size
  const blockH = lines.length * lineHeight
  return { hw: blockW / 2 + pad, hh: blockH / 2 + pad }
}

export function textRunLines(runs: readonly TextRun[]) {
  const lines: TextRun[][] = [[]]
  for (const run of runs) {
    const parts = String(run.text ?? '').split('\n')
    parts.forEach((part, index) => {
      if (index > 0) lines.push([])
      if (part) lines[lines.length - 1].push({ text: part, style: run.style || {} })
    })
  }
  return lines
}

export function createSvgLabels({
  LABEL_INK,
  grayHex,
  rotPt,
  applySvgTextFont,
  fillTextWithRomanRuns,
  applyObjectLabelFont,
  LABEL_OPTICAL_CENTER_EM,
  labelInkOffsets,
  makeLabelKnockout,
  applyGlyphHalo,
  measureFormula,
  renderFormula,
  DEFAULT_TEXT_FONT,
  DEFAULT_TEXT_SIZE_MM,
  OBJECT_LABEL_QUANTITY_FONT_FAMILY,
  EQUATION_FONT_STYLE,
  resolveTextFontStyle,
  resolveTextLetterSpacing,
  resolveTextWidthScale,
  normalizeTextRuns,
  hasStyledTextRuns,
}: LabelPorts) {
  // 각 줄의 숫자도 정자로 나오도록 부모의 글꼴과 스타일을 복사한다.
  function inheritLineFont(child: SVGTSpanElement, parent: SVGTextElement) {
    const ff = parent.getAttribute('font-family')
    if (ff) child.setAttribute('font-family', ff)
    const fs = parent.getAttribute('font-style')
    if (fs) child.setAttribute('font-style', fs)
  }

  function applySvgTextRunStyle(t: SVGTSpanElement, style: RunStyle = {}) {
    applySvgTextFont(t, {
      family: style.fontFamily || DEFAULT_TEXT_FONT,
      style: style.italic === true ? 'italic' : 'normal',
      weight: style.fontWeight || 'normal',
      letterSpacing: resolveTextLetterSpacing(style),
    })
    const deco = []
    if (style.underline) deco.push('underline')
    if (style.strikeout) deco.push('line-through')
    if (deco.length) t.setAttribute('text-decoration', deco.join(' '))
    else t.removeAttribute('text-decoration')
  }

  // 일반 글자는 첫 줄에서 아래로, 라벨은 가운데 줄을 기준으로 위아래로 쌓는다.
  function appendRunLine(parent: SVGTextElement, line: readonly TextRun[], x: number, dy: number) {
    const span = svg('tspan', { x, dy })
    if (!line.length) span.textContent = '\u00a0'
    for (const run of line) {
      const text = svg('tspan')
      applySvgTextRunStyle(text, run.style)
      text.textContent = run.text
      span.appendChild(text)
    }
    parent.appendChild(span)
  }

  // 도형의 선·면 색을 전달하는 기존 호출에서도 라벨 색은 검정으로 고정한다.
  function makeUprightLabel(
    text: string | undefined,
    x: number,
    y: number,
    _color: string,
    sizeMm = DEFAULT_TEXT_SIZE_MM,
    options: CaptionOptions = {},
  ) {
    const s = String(text ?? '')
    if (!s) return null
    const t = svg('text')
    // 앵커·baseline은 기본값(상수 보정)으로 두고, centerInk가 켜지면 아래에서 실측으로 덮는다.
    let anchorX = x
    let baselineY = y + sizeMm * LABEL_OPTICAL_CENTER_EM
    t.setAttribute('x', String(anchorX))
    t.setAttribute('y', String(baselineY))
    t.setAttribute('font-size', String(sizeMm))

    if (options.fontFamily) {
      applySvgTextFont(t, {
        family: options.fontFamily,
        style: options.fontStyle || 'normal',
        weight: options.fontWeight || 'normal',
        letterSpacing: 'normal',
      })
    } else {
      applyObjectLabelFont(
        t,
        options.labelType,
        options.labelKind === 'callout' || options.italic === false ? 'label' : 'quantity',
      )
    }
    t.setAttribute('fill', LABEL_INK)
    t.setAttribute('text-anchor', 'middle')
    // dominant-baseline은 일부러 지정하지 않는다(=alphabetic). 위 y 보정이 대신한다.
    // HWP·Illustrator 등 외부 SVG 임포터가 dominant-baseline을 무시하는 문제도 함께 사라진다.

    t.setAttribute('paint-order', 'stroke')
    t.setAttribute('stroke', 'white')
    t.setAttribute('stroke-width', String(sizeMm * 0.16))
    t.setAttribute('stroke-linejoin', 'round')

    if (options.styled && Array.isArray(options.runs) && options.runs.length) {
      const runLines = textRunLines(options.runs)
      const lineHeight = sizeMm * 1.2
      runLines.forEach((line, i) => {
        const dy =
          runLines.length === 1 ? 0 : i === 0 ? (-lineHeight * (runLines.length - 1)) / 2 : lineHeight
        appendRunLine(t, line, x, dy)
      })
      return withKnockout(
        t,
        runLines.map((line) => line.map((r) => r.text).join('')),
        x,
        y + sizeMm * LABEL_OPTICAL_CENTER_EM,
        sizeMm,
        options,
      )
    }

    const lines = s.split('\n')

    if (options.centerInk && lines.length === 1) {
      const ink = labelInkOffsets(lines[0], sizeMm, textFontParts(t), textLetterSpacingEm(t, sizeMm))
      if (ink) {
        t.setAttribute('x', String(x + ink.dx))
        t.setAttribute('y', String(y + ink.dy))
        baselineY = y + ink.dy
        anchorX = x + ink.dx
      }
    }
    if (lines.length === 1) {
      fillTextWithRomanRuns(t, lines[0])
    } else {
      const lineHeight = sizeMm * 1.2
      lines.forEach((line, i) => {
        const ts = svg('tspan', {
          x: anchorX,
          dy: i === 0 ? (-lineHeight * (lines.length - 1)) / 2 : lineHeight,
        })
        inheritLineFont(ts, t)
        fillTextWithRomanRuns(ts, line || '\u00a0')
        t.appendChild(ts)
      })
    }
    return withKnockout(t, lines, anchorX, baselineY, sizeMm, options)
  }

  function textFontParts(t: SVGElement) {
    return {
      style: t.getAttribute('font-style') || 'normal',
      weight: t.getAttribute('font-weight') || 'normal',
      family: t.getAttribute('font-family') || 'serif',
    }
  }

  function textLetterSpacingEm(t: SVGElement, sizeMm: number) {
    const raw = (t.getAttribute('letter-spacing') || '').trim()
    if (!raw || raw === 'normal') return 0
    const n = parseFloat(raw)
    if (!Number.isFinite(n)) return 0
    return raw.endsWith('em') ? n : sizeMm > 0 ? n / sizeMm : 0
  }

  function withKnockout(
    t: SVGTextElement,
    lines: string[],
    x: number,
    baselineY: number,
    sizeMm: number,
    options: CaptionOptions = {},
  ) {
    if (options.knockout === false) return t
    // 기본: 글자 모양대로만 가린다(core.applyGlyphHalo). 옆 글자를 건드리지 않는다.
    applyGlyphHalo(t, sizeMm, options.haloRatio)
    // labelBg가 켜졌을 때만 라벨 뒤를 흰 사각형으로 통째로 지운다 — 회색 면·격자 위처럼
    // 글자 사이 틈으로 배경이 비치는 게 거슬리는 그림에서만 쓴다(2026-07-26 교사 결정).
    if (!options.labelBg) return t
    const rect = makeLabelKnockout(lines, x, baselineY, sizeMm, {
      anchor: 'middle',
      lineHeight: sizeMm * 1.2,
      fontFamily: t.getAttribute('font-family') || undefined,
      fontStyle: t.getAttribute('font-style') || undefined,
      fontWeight: t.getAttribute('font-weight') || undefined,
    })
    if (!rect) return t
    const g = svg('g')
    g.appendChild(rect)
    g.appendChild(t)
    return g
  }

  function boxLabelAnchor(obj: BoxShape, pos: string, gap: number) {
    const cx = obj.x + obj.w / 2
    const cy = obj.y + obj.h / 2
    let lx = 0,
      ly = 0
    if (pos === 'above') ly = -(obj.h / 2 + gap)
    else if (pos === 'below') ly = obj.h / 2 + gap
    else if (pos === 'left') lx = -(obj.w / 2 + gap)
    else if (pos === 'right') lx = obj.w / 2 + gap
    return rotPt(cx + lx, cy + ly, cx, cy, obj.rotation || 0)
  }

  function makeQuantityBoxLabel(text: string, ax: number, ay: number, sizeMm: number) {
    const family = OBJECT_LABEL_QUANTITY_FONT_FAMILY
    const fm = measureFormula(text, sizeMm, { family, weight: 'normal', style: EQUATION_FONT_STYLE })
    if (!fm) return null
    return renderFormula({
      x: ax - fm.w / 2,
      y: ay - fm.h / 2,
      source: text,
      fontSize: sizeMm,
      fontFamily: family,
    })
  }

  function makeLabelEl(text: string, ax: number, ay: number, sizeMm: number, opts: CaptionOptions = {}) {
    const s = String(text ?? '')
    if (!s) return null
    const type = opts.labelType
    if (type !== 'label' && /[_^]/.test(s)) {
      const el = makeQuantityBoxLabel(s, ax, ay, sizeMm)
      if (el) return el // 수식 파서가 실패하면 아래 정자 경로로 흘린다
    }
    return makeUprightLabel(s, ax, ay, opts.color || LABEL_INK, sizeMm, {
      labelType: type,
      labelBg: opts.labelBg,
      haloRatio: opts.haloRatio,
      italic: opts.italic,
      centerInk: opts.centerInk,
    })
  }

  function withBoxLabel(shapeEl: SVGElement, obj: BoxShape & BoxCaption) {
    const size = obj.labelSize || DEFAULT_TEXT_SIZE_MM
    const gap = size * 0.85
    const { inner, outer } = boxLabelSlots(obj)
    const parts = []

    if (inner.text) {
      const a = boxLabelAnchor(obj, 'center', gap)
      // 물리량이면서 첨자 문법이 있을 때만 수식 경로. 그 외는 기존 텍스트 경로 그대로.
      const el =
        inner.type === 'quantity' && /[_^]/.test(inner.text)
          ? makeQuantityBoxLabel(inner.text, a.x, a.y, size)
          : // 사각형 안의 이름표는 정자로 놓고 실제 잉크의 중심을 맞춘다.
            makeUprightLabel(
              inner.text,
              a.x,
              a.y,
              grayHex(obj.strokeLevel),
              size,
              obj.type === 'rect'
                ? {
                    labelType: inner.type,
                    italic: false,
                    labelBg: obj.labelBg,
                    haloRatio: obj.haloRatio,
                    centerInk: true,
                  }
                : { labelType: inner.type, labelBg: obj.labelBg, haloRatio: obj.haloRatio },
            )
      if (el) parts.push(el)
    }

    if (outer.text) {
      // 바깥도 안쪽과 같은 두 서체를 쓴다(2026-07-31 교사 결정). 상자 안이 이름(A·B)이고
      // 바깥이 질량(m·2m)인 도판이 있어서다 — 기본값은 여전히 이름표(정체)다.
      // 바깥 배치는 도형에서 gap만큼 떨어뜨리는 게 기준이라 centerInk를 켜지 않는다.
      const a = boxLabelAnchor(obj, outer.pos, gap)
      const el =
        outer.type === 'quantity' && /[_^]/.test(outer.text)
          ? makeQuantityBoxLabel(outer.text, a.x, a.y, size)
          : // outer.type 은 항상 quantity|label 중 하나라 fallback(italic 플래그)은 쓰지 않는다.
            makeUprightLabel(outer.text, a.x, a.y, grayHex(obj.strokeLevel), size, {
              labelType: outer.type,
              labelBg: obj.labelBg,
              haloRatio: obj.haloRatio,
            })
      if (el) parts.push(el)
    }

    if (!parts.length) return shapeEl
    const g = svg('g')
    if (obj.id) {
      g.dataset.id = obj.id
      delete shapeEl.dataset.id
    }
    g.appendChild(shapeEl)
    parts.forEach((p) => g.appendChild(p))
    return g
  }

  function withLineLabel(bodyEl: SVGElement, obj: Line) {
    if (!(obj.labelShow && String(obj.label ?? ''))) return bodyEl

    if (obj.lineStyle === 'dimensionArrow') return bodyEl
    const mx = (obj.p1.x + obj.p2.x) / 2
    const my = (obj.p1.y + obj.p2.y) / 2
    const size = obj.labelSize || DEFAULT_TEXT_SIZE_MM

    // 기본은 화면 위쪽이며 labelFlip을 켜면 선분의 반대쪽에 놓는다.
    const dx = obj.p2.x - obj.p1.x,
      dy = obj.p2.y - obj.p1.y
    const len = Math.hypot(dx, dy) || 1
    let nx = -dy / len,
      ny = dx / len
    if (ny > 0) {
      nx = -nx
      ny = -ny
    }
    const side = obj.labelFlip ? -1 : 1
    const off = size
    const lx = mx + nx * off * side
    const ly = my + ny * off * side
    // 물리량이면서 첨자 문법이 있으면 수식 경로 — 상자 라벨(withBoxLabel)·회로 소자 라벨과
    // 같은 정책이다. 이게 없어서 실·용수철·선의 label 만 v_0 이 v₀ 로 바뀌지 않았다(2026-07-31).
    // 기본값(labelType 미지정)은 물리량이다 — 글꼴 정책(applyObjectLabelFont)과 같은 기준.
    const lbl =
      obj.labelType !== 'label' && /[_^]/.test(String(obj.label))
        ? makeQuantityBoxLabel(String(obj.label), lx, ly, size)
        : makeUprightLabel(obj.label, lx, ly, grayHex(obj.strokeLevel), size, {
            labelType: obj.labelType,
            labelBg: obj.labelBg,
            haloRatio: obj.haloRatio,
          })
    if (!lbl) return bodyEl
    const g = svg('g')
    if (obj.id) {
      g.dataset.id = obj.id
      if (bodyEl.dataset) delete bodyEl.dataset.id
    }
    g.appendChild(bodyEl)
    g.appendChild(lbl)
    return g
  }

  function renderText(obj: TextObject) {
    const el = svg('text', { x: obj.x, y: obj.y, 'font-size': obj.fontSize, fill: LABEL_INK })

    applySvgTextFont(el, {
      family: obj.fontFamily || DEFAULT_TEXT_FONT,
      style: resolveTextFontStyle(obj),
      weight: obj.fontWeight || 'normal',
      letterSpacing: resolveTextLetterSpacing(obj),
    })
    const deco = []
    if (obj.underline) deco.push('underline')
    if (obj.strikeout) deco.push('line-through')
    if (deco.length) el.setAttribute('text-decoration', deco.join(' '))

    const vertical = obj.textOrient === 'vertical'
    el.setAttribute('text-anchor', vertical ? 'middle' : 'start')
    el.setAttribute('dominant-baseline', 'hanging')
    // 흰 테두리(halo) — 기본 켜짐. 시험지 그림에서 글자가 선·채움 위에 얹히는 게 일상이라
    // 평가원 원본처럼 항상 가독성을 확보한다. 인스펙터에서 obj.halo=false로 끌 수 있다.
    // (부재 = 켜짐이므로 구파일 백필 불필요 — project-io 규칙 "부재가 곧 신호"와 일치)
    if (obj.halo !== false) {
      el.setAttribute('paint-order', 'stroke')
      el.setAttribute('stroke', 'white')
      el.setAttribute('stroke-width', String((obj.fontSize || DEFAULT_TEXT_SIZE_MM) * 0.16))
      el.setAttribute('stroke-linejoin', 'round')
    }
    if (obj.id) el.dataset.id = obj.id
    // 글자가 시작되는 왼쪽 위 점을 고정해 장평을 조절한 뒤 같은 점을 중심으로 회전한다.
    const rot = obj.rotation ?? 0
    const wsx = resolveTextWidthScale(obj)
    const tf = []
    if (rot) tf.push(`rotate(${rot},${obj.x},${obj.y})`)
    if (wsx !== 1) tf.push(`translate(${obj.x},0) scale(${wsx},1) translate(${-obj.x},0)`)
    if (tf.length) el.setAttribute('transform', tf.join(' '))

    // 사용자 서식과 팔레트 기호는 지정된 글꼴로 출력하고 일반 텍스트의 구간 I/II/III는 자동으로 구분한다.
    if (vertical && !hasStyledTextRuns(obj)) {
      // 줄바꿈은 무시하고 글자 단위로 쌓는다 — 세로 축 이름은 한 기둥이 원칙이다.
      // 줄 간격 1.4배(가로 여러 줄)보다 촘촘한 1.05배를 쓴다: 가로쓰기의 줄 간격을
      // 그대로 쓰면 글자 사이가 벌어져 축 이름이 아니라 낱글자 여러 개로 보인다.
      const chars = Array.from((obj.text || '').replace(/\n/g, ''))
      chars.forEach((ch, i) => {
        const ts = svg('tspan', {
          x: obj.x,
          dy: i === 0 ? '0' : (obj.fontSize || DEFAULT_TEXT_SIZE_MM) * 1.05,
        })
        inheritLineFont(ts, el)
        fillTextWithRomanRuns(ts, ch === ' ' ? ' ' : ch)
        el.appendChild(ts)
      })
    } else if (hasStyledTextRuns(obj)) {
      textRunLines(normalizeTextRuns(obj)).forEach((line, i) =>
        appendRunLine(el, line, obj.x, i === 0 ? 0 : obj.fontSize * 1.4),
      )
    } else {
      const lines = (obj.text || '').split('\n')
      if (lines.length === 1) {
        fillTextWithRomanRuns(el, lines[0])
      } else {
        lines.forEach((line, i) => {
          const ts = svg('tspan', { x: obj.x, dy: i === 0 ? '0' : obj.fontSize * 1.4 })
          inheritLineFont(ts, el)
          fillTextWithRomanRuns(ts, line || '\u00a0')
          el.appendChild(ts)
        })
      }
    }
    return el
  }

  return {
    makeLabelEl,
    makeUprightLabel,
    boxLabelSlots,
    withBoxLabel,
    withLineLabel,
    estimateLabelBlock,
    renderText,
  }
}
