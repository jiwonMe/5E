import { finite, type TickLabel, type Offset } from './model'
import type { GraphContext } from './marks'
import { GRID_MAX_LINES, type Frame } from './frame'
// dominant-baseline(구식 addName) → renderGraphLabel vAlign 매핑.
export function baselineToVAlign(b: string) {
  return b === 'hanging' ? 'top' : b === 'middle' ? 'middle' : 'baseline'
}

/* ----- format a tick value: kill float noise, trim trailing zeros ----- */
export function fmtTick(v: number) {
  if (!finite(v)) return ''
  const r = Math.round(v * 1e6) / 1e6
  if (Object.is(r, -0)) return '0'
  if (Number.isInteger(r)) return String(r)
  return String(parseFloat(r.toFixed(6)))
}

export function drawTicks(context: GraphContext, frame: Frame) {
  const {
    svg,
    coordinateTicks,
    worldXFromMathX,
    worldYFromMathY,
    measureGraphLabel,
    EXAM_STYLE,
    descriptionTickLabelLanes,
  } = context
  const {
    obj,
    renderGraphLabel,
    g,
    color,
    gridColor,
    tickColor,
    sw,
    xMin,
    xMax,
    yMin,
    yMax,
    left,
    right,
    top,
    bottom,
    addLine,
    boxFrame,
    logX,
    logY,
    xAxisVisible,
    yAxisVisible,
    tickAxisX,
    tickAxisY,
    hasYArm,
    xBoth,
    yBoth,
    rich,
    stepX,
    stepY,
    kx,
    ky,
    skipTickX,
    skipTickY,
    applyGridStyle,
  } = frame
  // ----- TICK MARKS on the visible axes (skip the origin + box-edge ends) -----
  // 눈금은 '데이터 쪽(안쪽)으로만' 뻗는다(요구): ㄴ자면 x축 눈금은 위로만(아래로 안 튀어나옴),
  // y축 눈금은 오른쪽으로만(왼쪽으로 안 튀어나옴). 반대쪽으로는 그 방향에 데이터가 있을 때만
  // (십자=양쪽). x축 아래쪽은 y가 음수 범위(yBoth)일 때만, y축 왼쪽은 x가 음수 범위(xBoth)일 때만.
  const tIn = obj.tickLength || sw * 4.8
  const tickSw = obj.tickStrokeWidth || sw * 0.8
  if (obj.showTicks) {
    if (xAxisVisible && !logX && !Array.isArray(obj.explicitTicksX)) {
      const up = tIn,
        down = yBoth && !boxFrame ? tIn : 0 // 위=항상, 아래=y음수범위일 때만
      if (kx.kEnd - kx.kStart <= GRID_MAX_LINES)
        for (let k = kx.kStart; k <= kx.kEnd; k++) {
          if (k === 0 || (!xBoth && k < 0) || skipTickX(k * kx.step)) continue
          const vx = worldXFromMathX(obj, k * kx.step)
          addLine(vx, tickAxisY - up, vx, tickAxisY + down, tickColor, tickSw) // -y = 위(안쪽)
        }
    }
    if (hasYArm && yAxisVisible && !logY && !Array.isArray(obj.explicitTicksY)) {
      const rightLen = tIn,
        leftLen = xBoth && !boxFrame ? tIn : 0 // 오른쪽=항상, 왼쪽=x음수범위일 때만
      if (ky.kEnd - ky.kStart <= GRID_MAX_LINES)
        for (let k = ky.kStart; k <= ky.kEnd; k++) {
          if (k === 0 || (!yBoth && k < 0) || skipTickY(k * ky.step)) continue
          const vy = worldYFromMathY(obj, k * ky.step)
          addLine(tickAxisX - leftLen, vy, tickAxisX + rightLen, vy, tickColor, tickSw) // +x = 오른쪽(안쪽)
        }
    }
  }

  // ----- TICK LABELS (숫자 또는 기호) -----
  const numSize = Math.max(obj.tickLabelSize || 2.6, 1)
  // 축↔라벨 간격: 눈금이 안쪽으로만 뻗으니 라벨을 축 바로 밑에 더 바짝(요구: 여전히 낮다).
  // 11-11: 복원 그래프는 숫자가 축에 닿지 않게 글자 높이의 22%를 띄운다(사용자 판단 「라벨이 축과 겹친다」).
  const tickGap = numSize * (obj.reconstruction ? 0.22 : 0.04) + sw * 1.5
  const descriptionXTicks: TickLabel[] = []
  // 11-14 지적 21: 눈금 숫자가 차지하는 끝(세로축 숫자의 왼쪽 끝·가로축 숫자의 아래 끝) — 복원 그래프 축 이름이 숫자와 겹치지 않게 비켜 놓는 데 쓴다.
  let yTickLeft = Infinity,
    xTickBottom = -Infinity
  // 눈금 숫자 이동(요구 ②): 숫자마다 {dx,dy} 오프셋을 적용하고, data-tick으로 태깅한다
  // (모달 미리보기가 그 태그를 잡아 드래그로 오프셋을 조정). tag=`${axis}:${ord}`.
  const addNumber = (
    text: string,
    nx: number,
    ny: number,
    anchor: string,
    baseline: string,
    tag: string | null,
    tickValue?: number,
  ) => {
    let node
    if (rich) {
      // 눈금 숫자도 halo를 켠다 — 예전엔 흰 사각형 블록이 대신 가려 줬는데 그 블록을
      // 없앴으므로(glyph 윤곽만 남김), 격자 파선이 숫자를 뚫고 지나가지 않게 하려면 필요하다.
      node = renderGraphLabel(text, {
        x: nx,
        y: ny,
        size: numSize,
        color,
        anchor,
        vAlign: baselineToVAlign(baseline),
        halo: true,
        haloRatio: obj.haloRatio,
        weight: obj.labelWeight,
      })
      if (node) g.appendChild(node)
    } else {
      node = svg('text')
      node.setAttribute('x', String(nx))
      node.setAttribute('y', String(ny))
      node.setAttribute('font-size', String(numSize))
      node.setAttribute('font-weight', String(obj.labelWeight ?? 400))
      // Upright serif numerals (math-axis convention); NOT the italic 물리량 font.
      node.setAttribute('font-family', "'Times New Roman', 'IBM Plex Serif', serif")
      node.setAttribute('fill', color)
      node.setAttribute('text-anchor', anchor)
      node.setAttribute('dominant-baseline', baseline)
      node.textContent = text
      g.appendChild(node)
    }
    if (node && tag) node.setAttribute('data-tick', tag)
    // 눈금 값도 단다. 자동 눈금의 순번(tickOrd)은 편집기의 눈금 목록 순번과 축 모양에 따라 달라, 값으로 맞춰야 한다(M34).
    if (node && finite(tickValue)) node.setAttribute('data-tick-value', String(tickValue))
    if (node && obj.reconstruction && (tag?.startsWith('y:') || tag?.startsWith('x:'))) {
      const m = measureGraphLabel(text, EXAM_STYLE.label, false, obj.labelWeight ?? 400, true, {
        parenthesesAreUnits: false,
      })
      if (tag.startsWith('y:') && anchor === 'end')
        yTickLeft = Math.min(yTickLeft, nx - (m.w * numSize) / EXAM_STYLE.label)
      if (tag.startsWith('x:') && baseline === 'hanging')
        xTickBottom = Math.max(xTickBottom, ny + (m.h * numSize) / EXAM_STYLE.label)
    }
    if (node && tag?.startsWith('x:') && obj.graphStyle?.descriptionLayout) {
      const metric = measureGraphLabel(text, EXAM_STYLE.label, false, obj.labelWeight ?? 400, true, {
        parenthesesAreUnits: false,
      })
      const off = obj.tickOffX?.[Number(tag.slice(2))]
      descriptionXTicks.push({
        node,
        x: nx,
        y: ny,
        width: (metric.w * numSize) / EXAM_STYLE.label,
        height: (metric.h * numSize) / EXAM_STYLE.label,
        pinned: !!(off?.dx || off?.dy),
      })
    }
    return node
  }
  // 눈금별 이동 오프셋 조회(월드 mm). obj.tickOffX/Y = [{dx,dy}, …] (순번 기준).
  const tickOffOf = (arr: Offset[] | undefined, ord: number) => {
    const o = arr && arr[ord]
    return o && (finite(o.dx) || finite(o.dy)) ? { dx: o.dx || 0, dy: o.dy || 0 } : { dx: 0, dy: 0 }
  }
  // 눈금 라벨 모드: "none"(없음) | "number"(자동 숫자) | "text"(문자 눈금 — t_0, 2t_0 등 직접).
  // 구파일 호환: tickLabelMode 없으면 showTickLabels로 판정.
  // 문자 눈금은 '가장 아래(축 팔의 맨 끝) → 위' 순서로 배열이 붙는다(요구: ㅏ자 음의 y축에도
  // 입력 가능해야 함). 원점(k=0)은 건너뛴다. 아래 tickOrd(k,kStart)가 그 순번을 준다 —
  // 양의 방향만 있는 축(ㄴ자·1사분면: kStart 0 또는 1)에서는 항상 k-1이 되어 기존 동작과 동일하다.
  const tickMode = obj.tickLabelMode || (obj.showTickLabels ? 'number' : 'none')
  // kStart..k 사이 0이 아닌 눈금 중 k의 0-based 순번(원점 건너뜀 보정).
  const tickOrd = (k: number, kStart: number) => k - kStart - (kStart <= 0 && k >= 0 ? 1 : 0)
  if (tickMode !== 'none') {
    // 숫자 눈금값 = k × 격자 간격. 격자선이 곧 그 값의 자리이므로 별도 배율을 곱하지 않는다
    // (간격 0.5면 격자가 0.5마다 그어지고 라벨도 0, 0.5, 1… 로 따라붙는다).
    const labelFor = (k: number, labelStep: number, arr: string[] | undefined, kStart: number) => {
      if (tickMode !== 'text') return fmtTick(k * labelStep)
      if (!arr) return ''
      const ord = tickOrd(k, kStart)
      return ord >= 0 && arr[ord] != null ? String(arr[ord]) : ''
    }
    if (xAxisVisible && !logX && !Array.isArray(obj.explicitTicksX)) {
      if (kx.kEnd - kx.kStart <= GRID_MAX_LINES)
        for (let k = kx.kStart; k <= kx.kEnd; k++) {
          if (k === 0 || (!xBoth && k < 0) || skipTickX(k * kx.step)) continue
          const txt = labelFor(k, kx.step, obj.tickTextX, kx.kStart)
          if (!txt) continue
          const ordX = tickOrd(k, kx.kStart)
          const offX = tickOffOf(obj.tickOffX, ordX)
          const vx = worldXFromMathX(obj, k * kx.step)
          // 눈금 라벨을 눈금선보다 살짝 왼쪽으로(요구): 아래첨자(t₀의 ₀) 때문에 우측으로
          // 치우쳐 보이는 걸 보정.
          addNumber(
            txt,
            vx - numSize * 0.14 + offX.dx,
            tickAxisY + tickGap + offX.dy,
            'middle',
            'hanging',
            'x:' + ordX,
            Number((k * kx.step).toPrecision(12)),
          )
        }
    }
    if (hasYArm && yAxisVisible && !logY && !Array.isArray(obj.explicitTicksY)) {
      if (ky.kEnd - ky.kStart <= GRID_MAX_LINES)
        for (let k = ky.kStart; k <= ky.kEnd; k++) {
          if (k === 0 || (!yBoth && k < 0) || skipTickY(k * ky.step)) continue
          const txt = labelFor(k, ky.step, obj.tickTextY, ky.kStart)
          if (!txt) continue
          const ordY = tickOrd(k, ky.kStart)
          const offY = tickOffOf(obj.tickOffY, ordY)
          const vy = worldYFromMathY(obj, k * ky.step)
          addNumber(
            txt,
            tickAxisX - tickGap + offY.dx,
            vy + offY.dy,
            'end',
            'middle',
            'y:' + ordY,
            Number((k * ky.step).toPrecision(12)),
          )
        }
    }
  }

  if (obj.showGrid && (logX || logY)) {
    for (const axis of ['x', 'y'] as const)
      for (const value of coordinateTicks(obj, axis, axis === 'x' ? stepX : stepY).slice(0, GRID_MAX_LINES)) {
        if (axis === 'x' ? obj.showGridX === false : obj.showGridY === false) continue
        const x = worldXFromMathX(obj, value),
          y = worldYFromMathY(obj, value)
        if (axis === 'x') addLine(x, top, x, bottom, gridColor, sw * 0.5)
        else if (hasYArm) addLine(left, y, right, y, gridColor, sw * 0.5)
        g.lastElementChild!.setAttribute(
          'stroke-dasharray',
          `${Math.max(sw * 1.8, 0.4)} ${Math.max(sw * 1.8, 0.4) * 1.35}`,
        )
        applyGridStyle(g.lastElementChild!)
      }
  }
  for (const axis of ['x', 'y'] as const) {
    if (
      !(axis === 'x' ? logX : logY) ||
      (axis === 'y' && !hasYArm) ||
      Array.isArray(axis === 'x' ? obj.explicitTicksX : obj.explicitTicksY)
    )
      continue
    coordinateTicks(obj, axis, 1)
      .slice(0, GRID_MAX_LINES)
      .forEach((value, index) => {
        const x = worldXFromMathX(obj, value),
          y = worldYFromMathY(obj, value)
        if (obj.showTicks) {
          if (axis === 'x') addLine(x, tickAxisY - tIn, x, tickAxisY, tickColor, tickSw)
          else addLine(tickAxisX, y, tickAxisX + tIn, y, tickColor, tickSw)
        }
        if (tickMode !== 'none' && (axis === 'x' ? obj.showTickX !== false : obj.showTickY !== false)) {
          const label = rich ? `10^{${Math.round(Math.log10(value))}}` : `10^${Math.round(Math.log10(value))}`
          if (axis === 'x') addNumber(label, x, tickAxisY + tickGap, 'middle', 'hanging', `x:${index}`)
          else addNumber(label, tickAxisX - tickGap, y, 'end', 'middle', `y:${index}`)
        }
      })
  }

  for (const axis of ['x', 'y'] as const) {
    const entries = axis === 'x' ? obj.explicitTicksX : obj.explicitTicksY
    if (!Array.isArray(entries)) continue
    entries.forEach((tick, index) => {
      const value = tick.value
      if (!finite(value) || value < (axis === 'x' ? xMin : yMin) || value > (axis === 'x' ? xMax : yMax)) return
      const wx = worldXFromMathX(obj, value),
        wy = worldYFromMathY(obj, value)
      const off = tickOffOf(axis === 'x' ? obj.tickOffX : obj.tickOffY, index)
      if (obj.showTicks) {
        if (axis === 'x') addLine(wx, tickAxisY - tIn, wx, tickAxisY, tickColor, tickSw)
        else addLine(tickAxisX, wy, tickAxisX + tIn, wy, tickColor, tickSw)
      }
      if (tickMode !== 'none' && tick.label !== '') {
        if (axis === 'x')
          addNumber(tick.label, wx + off.dx, tickAxisY + tickGap + off.dy, 'middle', 'hanging', `x:${index}`)
        else addNumber(tick.label, tickAxisX - tickGap + off.dx, wy + off.dy, 'end', 'middle', `y:${index}`)
      }
    })
  }

  // ----- AXIS NAME LABELS + ORIGIN -----
  // A requested symbolic tick can arrive as a text annotation (e.g. π next
  // to the numeric tick 3). Keep that annotation at its actual coordinate and
  // reserve its space before laying out automatic numeric labels.
  if (obj.graphStyle?.descriptionLayout)
    for (const annotation of obj.graphAnnotations || []) {
      if (
        annotation.kind !== 'text' ||
        annotation.orientation === 'vertical' ||
        !finite(annotation.x) ||
        !finite(annotation.y)
      )
        continue
      const x = worldXFromMathX(obj, annotation.x),
        y = worldYFromMathY(obj, annotation.y)
      if (x < left || x > right || y < tickAxisY || y > tickAxisY + numSize * 1.8) continue
      const size = annotation.fontSize || annotation.size || numSize
      const metric = measureGraphLabel(
        annotation.displayText ?? annotation.text ?? '',
        EXAM_STYLE.label,
        false,
        annotation.fontWeight ?? obj.labelWeight ?? 400,
        true,
        { parenthesesAreUnits: false },
      )
      const height = (metric.h * size) / EXAM_STYLE.label
      descriptionXTicks.push({
        x,
        y: y - height / 2,
        width: (metric.w * size) / EXAM_STYLE.label,
        height,
        pinned: true,
      })
    }
  let descriptionXTickDepth = 0
  for (const label of descriptionTickLabelLanes(descriptionXTicks, numSize * 0.18)) {
    if (label.dy && label.node)
      label.node.setAttribute(
        'transform',
        `translate(0 ${label.dy}) ${label.node.getAttribute('transform') || ''}`,
      )
    descriptionXTickDepth = Math.max(descriptionXTickDepth, label.y + label.dy + label.height - tickAxisY)
  }
  return { tIn, tickSw, numSize, tickGap, yTickLeft, xTickBottom, addNumber, descriptionXTickDepth }
}
export type Ticks = ReturnType<typeof drawTicks>
