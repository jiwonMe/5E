import type { ElementFactory } from '../core/elements'
import { LABEL_INK as INK } from '../core/typography'
import { italicCorrection } from './parser'
import { ASC, DESC, textLayout } from './text'
import type { Atom, Font, FormulaPorts, LayoutBox, Row, Script, ScriptKind } from './model'

// 인식하지 못한 낱말의 미리보기와 입력칸이 같은 순서로 색을 사용한다.
export const MARK_COLORS = ['#ecd68f', '#e9b7cb', '#b9d4a6', '#b3c8e3', '#d0c0e6']

export function formulaLayout(ports: FormulaPorts, el: ElementFactory, owner: () => Document) {
  const layoutText = textLayout(ports, el, owner)
  const { SLOT } = ports
  function layoutRow(node: Row, F: number, font: Font): LayoutBox {
    const kids = node.items.map((n) => layout(n, F, font))
    let w = 0,
      ascent = F * ASC,
      descent = F * DESC
    for (const k of kids) {
      w += k.w
      if (k.ascent > ascent) ascent = k.ascent
      if (k.descent > descent) descent = k.descent
    }
    return {
      w,
      ascent,
      descent,
      draw(g, x, baseY) {
        let cx = x
        for (const k of kids) {
          k.draw(g, cx, baseY)
          cx += k.w
        }
      },
    }
  }

  function layoutScript(node: Script, F: number, font: Font): LayoutBox {
    const base = layout(node.base, F, font)
    const sf = F * 0.66
    const scriptFont = (kind: ScriptKind): Font =>
      node[`${kind}Role`]
        ? {
            ...font,
            style: node[`${kind}Role`] === 'quantity' ? 'italic' : 'normal',
            forceUpright: node[`${kind}Role`] !== 'quantity',
          }
        : font
    const sub = node.sub ? layout(node.sub, sf, scriptFont('sub')) : null
    const sup = node.sup ? layout(node.sup, sf, scriptFont('sup')) : null
    // 기울임 보정(11-14): 기울어진 문자(I·f·V…) 위첨자는 글자 꼭대기가 오른쪽으로 나와 겹친다 — 위첨자만 그만큼 오른쪽으로.
    const last = node.base?.type === 'text' ? String(node.base.value || '').slice(-1) : ''
    const leans = /[A-Za-zα-ω]/.test(last) && font.style === 'italic' && !font.forceUpright
    const supShift = sup && leans ? F * italicCorrection(last) : 0
    const scriptW = Math.max(sub ? sub.w : 0, sup ? sup.w + supShift : 0)
    const pre = node.base?.type === 'row' && !node.base.items?.length
    const w = base.w + scriptW + F * (pre ? 0.02 : 0.04)
    const supDrop = F * 0.42
    const subDrop = F * 0.2
    let ascent = base.ascent,
      descent = base.descent
    if (sup) ascent = Math.max(ascent, supDrop + sup.ascent)
    if (sub) descent = Math.max(descent, subDrop + sub.descent)
    return {
      w,
      ascent,
      descent,
      draw(g, x, baseY) {
        base.draw(g, x, baseY)
        const sx = x + base.w + F * 0.02
        // 1.7.3: 빈 밑글자 첨자({}^{235}_{92}U) = 좌측 첨자(질량수·원자 번호) — 원소 기호 쪽(오른쪽)으로 맞춘다.
        if (pre) {
          if (sup) sup.draw(g, sx + scriptW - sup.w, baseY - supDrop)
          if (sub) sub.draw(g, sx + scriptW - sub.w, baseY + subDrop)
          return
        }
        if (sup) sup.draw(g, sx + supShift, baseY - supDrop)
        if (sub) sub.draw(g, sx, baseY + subDrop)
      },
    }
  }

  function rule(g: SVGGElement, x1: number, y1: number, x2: number, y2: number, F: number) {
    const ln = el('line', {
      x1,
      y1,
      x2,
      y2,
      stroke: INK,
      'stroke-width': Math.max(F * 0.035, 0.08),
      'stroke-linecap': 'round',
    })
    g.appendChild(ln)
  }

  function layoutFrac(node: Extract<Atom, { type: 'frac' }>, F: number, font: Font): LayoutBox {
    const partF = F * 0.88
    const num = layout(node.num, partF, font)
    const den = layout(node.den, partF, font)
    const pad = F * 0.05 // 분수 좌우 여백(작게 — 뒤 글자와 너무 벌어지지 않게)
    const inner = Math.max(num.w, den.w)
    const w = inner + 2 * pad
    const axis = F * 0.22
    const gap = F * 0.08
    const barRel = -axis
    const numBaseRel = barRel - gap - num.descent
    const denBaseRel = barRel + gap + den.ascent
    const ascent = num.ascent - numBaseRel
    const descent = denBaseRel + den.descent
    return {
      w,
      ascent,
      descent,
      draw(g, x, baseY) {
        rule(g, x + pad * 0.45, baseY + barRel, x + w - pad * 0.45, baseY + barRel, F)
        num.draw(g, x + pad + (inner - num.w) / 2, baseY + numBaseRel)
        den.draw(g, x + pad + (inner - den.w) / 2, baseY + denBaseRel)
      },
    }
  }

  function layoutVec(node: Extract<Atom, { type: 'vec' }>, F: number, font: Font): LayoutBox {
    const body = layout(node.body, F, font)
    const minBodyW = Math.max(body.w, F * 0.18)
    const overhang = Math.min(F * 0.05, Math.max(minBodyW * 0.05, F * 0.015))
    const w = Math.max(minBodyW + overhang * 2, F * 0.32)
    const gap = F * 0.14
    const stroke = Math.max(F * 0.055, 0.08)
    const head = Math.max(F * 0.085, stroke * 1.8)
    const arrowRel = -(body.ascent + gap + head * 0.55 + stroke * 0.5)
    const ascent = body.ascent + gap + head * 1.1 + stroke
    return {
      w,
      ascent,
      descent: body.descent,
      draw(g, x, baseY) {
        body.draw(g, x + (w - body.w) / 2, baseY)
        const y = baseY + arrowRel
        const bodyCenter = x + w / 2
        const arrowLen = Math.min(Math.max(body.w, F * 0.24) * 1.04, w)
        const start = bodyCenter - arrowLen / 2
        const end = bodyCenter + arrowLen / 2
        const p = el('path', {
          d:
            `M ${start} ${y} L ${end} ${y} ` +
            `M ${end - head} ${y - head * 0.55} L ${end} ${y} L ${end - head} ${y + head * 0.55}`,
          fill: 'none',
          stroke: INK,
          'stroke-width': stroke,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        })
        g.appendChild(p)
      },
    }
  }

  function layoutSqrt(node: Extract<Atom, { type: 'sqrt' }>, F: number, font: Font): LayoutBox {
    if (node.index) return layoutRoot(node.body, node.index, F, font)
    const body = layout(node.body, F, font)
    const lead = F * 0.55
    const topGap = F * 0.12
    const tail = F * 0.06
    const w = lead + body.w + tail + F * 0.04
    const vincRel = -(body.ascent + topGap)
    const ascent = body.ascent + topGap + F * 0.06
    const descent = Math.max(body.descent, F * 0.12)
    return {
      w,
      ascent,
      descent,
      draw(g, x, baseY) {
        body.draw(g, x + lead, baseY)
        const yTop = baseY + vincRel
        const yBottom = baseY + Math.min(descent, F * 0.2)
        const yMid = baseY - body.ascent * 0.35
        const p = el('path', {
          d:
            `M ${x} ${yMid} ` +
            `L ${x + lead * 0.35} ${yBottom} ` +
            `L ${x + lead * 0.72} ${yTop} ` +
            `L ${x + lead + body.w + tail} ${yTop}`,
          fill: 'none',
          stroke: INK,
          'stroke-width': F * 0.06,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        })
        g.appendChild(p)
      },
    }
  }

  // 11-29: n제곱근 — 작은 지수를 루트 기호 왼쪽 위에 얹는다.
  function layoutRoot(body: Row, index: Row, F: number, font: Font): LayoutBox {
    const plain = layoutSqrt({ type: 'sqrt', body }, F, font)
    const idx = layout(index, F * 0.55, font)
    const shift = Math.max(0, idx.w - F * 0.3)
    return {
      w: plain.w + shift,
      ascent: Math.max(plain.ascent, F * 0.3 + idx.ascent + idx.descent),
      descent: plain.descent,
      draw(g, x, baseY) {
        idx.draw(g, x, baseY - F * 0.3 - idx.descent)
        plain.draw(g, x + shift, baseY)
      },
    }
  }

  // 1.7.3: 모자 x̂ · 점 ẋ · 두 점 ẍ — 글자 위 가운데(기울임이면 그만큼 오른쪽).
  function layoutAccent(node: Extract<Atom, { type: 'accent' }>, F: number, font: Font): LayoutBox {
    const body = layout(node.body, F, font)
    const gap = F * 0.08,
      h = F * 0.14,
      w = Math.max(body.w, F * 0.3)
    return {
      w,
      ascent: body.ascent + gap + h,
      descent: body.descent,
      draw(g, x, baseY) {
        body.draw(g, x + (w - body.w) / 2, baseY)
        const lean = font.style === 'italic' && !font.forceUpright ? F * 0.1 : 0
        const cx = x + w / 2 + lean,
          top = baseY - body.ascent - gap
        if (node.kind === 'hat') {
          rule(g, cx - F * 0.13, top, cx, top - h, F)
          rule(g, cx, top - h, cx + F * 0.13, top, F)
          return
        }
        const dots = node.kind === 'ddot' ? [cx - F * 0.09, cx + F * 0.09] : [cx]
        for (const dx of dots) {
          const c = el('circle', { cx: dx, cy: top - h * 0.45, r: Math.max(F * 0.045, 0.1), fill: INK })
          g.appendChild(c)
        }
      },
    }
  }

  // 11-29: 위 막대(평균 x̄)
  function layoutBar(node: Extract<Atom, { type: 'bar' }>, F: number, font: Font): LayoutBox {
    const body = layout(node.body, F, font)
    const gap = F * 0.1,
      w = Math.max(body.w, F * 0.3)
    return {
      w,
      ascent: body.ascent + gap + F * 0.06,
      descent: body.descent,
      draw(g, x, baseY) {
        body.draw(g, x + (w - body.w) / 2, baseY)
        const lean = font.style === 'italic' && !font.forceUpright ? F * 0.08 : 0
        rule(
          g,
          x + F * 0.02 + lean,
          baseY - body.ascent - gap,
          x + w - F * 0.02 + lean,
          baseY - body.ascent - gap,
          F,
        )
      },
    }
  }

  // 11-29: 빈칸 틀(▢) — 파란 점선 네모. 형광펜 — 글자 뒤에 물 빠진 색 네모.
  function layoutSlot(F: number): LayoutBox {
    const w = F * 0.62,
      h = F * 0.72
    return {
      w: w + F * 0.08,
      ascent: F * ASC,
      descent: F * DESC,
      draw(g, x, baseY) {
        const r = el('rect', {
          x: x + F * 0.04,
          y: baseY - h * 0.92,
          width: w,
          height: h,
          rx: F * 0.06,
          fill: 'rgba(77,108,150,0.08)',
          stroke: '#4d6c96',
          'stroke-width': F * 0.04,
          'stroke-dasharray': `${F * 0.1} ${F * 0.07}`,
          'data-formula-slot': '',
        })
        g.appendChild(r)
      },
    }
  }
  function layoutMark(node: Extract<Atom, { type: 'mark' }>, F: number, font: Font): LayoutBox {
    const body = layout(node.body, F, font)
    const pad = F * 0.06
    return {
      w: body.w + pad * 2,
      ascent: body.ascent,
      descent: body.descent,
      draw(g, x, baseY) {
        const r = el('rect', {
          x,
          y: baseY - body.ascent,
          width: body.w + pad * 2,
          height: body.ascent + body.descent,
          rx: F * 0.06,
          fill: MARK_COLORS[node.k % MARK_COLORS.length],
          'data-formula-mark': String(node.k),
        })
        g.appendChild(r)
        body.draw(g, x + pad, baseY)
      },
    }
  }

  function layout(node: Atom, F: number, font: Font): LayoutBox {
    switch (node.type) {
      case 'row':
        return layoutRow(node, F, font)
      case 'text':
        return node.value === SLOT ? layoutSlot(F) : layoutText(node.value, F, font)
      case 'bar':
        return layoutBar(node, F, font)
      case 'accent':
        return layoutAccent(node, F, font)
      case 'rm':
        return layout(node.body, F, { ...font, style: 'normal', forceUpright: true })
      case 'mark':
        return layoutMark(node, F, font)
      case 'space':
        return { w: F * node.em, ascent: 0, descent: 0, draw() {} }
      case 'func':
        return layoutText(node.value, F, font, true)
      case 'script':
        return layoutScript(node, F, font)
      case 'frac':
        return layoutFrac(node, F, font)
      case 'vec':
        return layoutVec(node, F, font)
      case 'sqrt':
        return layoutSqrt(node, F, font)
      default:
        return layoutText('', F, font)
    }
  }

  return { layout, layoutText }
}
