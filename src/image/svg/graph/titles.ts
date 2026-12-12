import { finite, type Axis } from './model'
import { graphLabelUpright } from './marks'
import { baselineToVAlign, fmtTick, type Ticks } from './ticks'
import type { GraphContext } from './marks'
import { GRID_MAX_LINES, type Frame, type Axes } from './frame'
export function drawTitles(context: GraphContext, frame: Frame, axes: Axes, ticks: Ticks) {
  const {
    svg,
    fillTextWithRomanRuns,
    applyObjectLabelFont,
    coordinateTicks,
    worldYFromMathY2,
    y2RangeOf,
    planeAsY2,
    measureGraphLabel,
    verticalAxisLines,
    EXAM_STYLE,
    descriptionTitleLayout,
    axisTitleOrientation,
    axisTitleBox,
  } = context
  const {
    obj,
    renderGraphLabel,
    g,
    color,
    tickColor,
    sw,
    left,
    right,
    top,
    bottom,
    addLine,
    boxFrame,
    worldX0,
    worldY0,
    xAxisVisible,
    yAxisVisible,
    variant,
    hasYArm,
    yBoth,
    rich,
    yAxisBottom,
    ky,
    skipTickY,
  } = frame
  const { tipRight, tipTop, shaftGap, arrowOn, axisHead } = axes
  const { tIn, tickSw, numSize, tickGap, yTickLeft, xTickBottom, addNumber, descriptionXTickDepth } = ticks
  const nameSize = obj.axisLabelSize ? Math.max(obj.axisLabelSize, 1) : Math.max(sw * 14, 3)
  const addName = (text: string, lx: number, ly: number, anchor: string, baseline: string, size = nameSize) => {
    if (!text) return
    if (rich) {
      // 혼합 라벨러: 한글 정자 + 영문 이탤릭 + 줄바꿈 + 수식 + halo.
      const gl = renderGraphLabel(text, {
        x: lx,
        y: ly,
        size,
        color,
        anchor,
        vAlign: baselineToVAlign(baseline),
        halo: true,
        haloRatio: obj.haloRatio,
        weight: obj.labelWeight,
        upright: true,
      })
      if (gl) g.appendChild(gl)
      return gl
    }
    const t = svg('text', { x: lx, y: ly, 'font-size': size, 'font-weight': obj.labelWeight ?? 400 })
    applyObjectLabelFont(t, obj.labelType)
    if (obj.reconstruction) t.setAttribute('font-style', 'normal')
    t.setAttribute('fill', color)
    t.setAttribute('text-anchor', anchor)
    t.setAttribute('dominant-baseline', baseline)
    fillTextWithRomanRuns(t, text)
    g.appendChild(t)
    return t
  }
  // 축 이름 전용: 저장된 오프셋(labelXOffset/labelYOffset)만큼 옮겨 그리고, 모달 드래그가
  // 잡을 수 있게 data-axisname으로 태깅한다(요구: 축 라벨 이동 가능).
  const offX = obj.labelXOffset && finite(obj.labelXOffset.dx) ? obj.labelXOffset : { dx: 0, dy: 0 }
  const offY = obj.labelYOffset && finite(obj.labelYOffset.dx) ? obj.labelYOffset : { dx: 0, dy: 0 }
  // 축 라벨 이동(요구 2): 옮긴 라벨은 '평면 박스 기준 분율(labelXPos/labelYPos)'로 절대 위치를
  // 잡는다 → 화살표 여백·범위를 바꿔 축(원점)이 움직여도 라벨은 제자리에 남는다. 분율이 없으면
  // (아직 안 옮김) 기존처럼 축 앵커 + 오프셋을 쓴다.
  const posX = obj.labelXPos && finite(obj.labelXPos.fx) ? obj.labelXPos : null
  const posY = obj.labelYPos && finite(obj.labelYPos.fx) ? obj.labelYPos : null
  const addAxisName = (
    which: Axis,
    text: string | undefined,
    lx: number,
    ly: number,
    anchor: string,
    baseline: string,
  ) => {
    if (!text) return
    const off = which === 'x' ? offX : offY
    const pos = which === 'x' ? posX : posY
    let auto = null
    // 11-14 지적 21: 원본에서 글자 높이를 잰 복원 그래프(labelSizeMode 'source-height')는 이미 원본 크기 — 1.3배를 더하면 원본보다 훨씬 커져 눈금 숫자와 겹쳤다.
    const koTitle =
      /[가-힣]/.test(String(text ?? '')) &&
      (obj.graphStyle?.descriptionLayout || obj.reconstruction) &&
      obj.reconstruction?.labelSizeMode !== 'source-height'
        ? 1.3
        : 1
    const source = obj.reconstruction?.source
    if (!pos && obj.graphStyle?.descriptionLayout && source?.plotBox) {
      const b = source.plotBox,
        scale = obj.w / b.w
      // Same canonical measurement as graphLabelRenderer above. This keeps
      // long Korean/unit labels inside the export, at every insertion size.
      const metric = measureGraphLabel(
        text,
        EXAM_STYLE.label,
        graphLabelUpright(obj),
        obj.labelWeight ?? 400,
        true,
        { parenthesesAreUnits: false, unit: obj.reconstruction?.axes?.[which]?.unit },
      )
      auto = descriptionTitleLayout({
        which,
        left,
        right: tipRight,
        top: tipTop,
        axisX: worldX0,
        axisY: worldY0,
        viewport: {
          left: obj.x - b.x * scale,
          right: obj.x + (source.width - b.x) * scale,
          top: obj.y - b.y * scale,
          bottom: obj.y + (source.height - b.y) * scale,
        },
        ...(({ w, h }) => ({ width: w, height: h }))(
          axisTitleBox(
            {
              w: (metric.w * nameSize * koTitle) / EXAM_STYLE.label,
              h: (metric.h * nameSize * koTitle) / EXAM_STYLE.label,
            },
            axisTitleOrientation(obj, which),
            nameSize * koTitle,
            verticalAxisLines(text).length,
          ),
        ),
        gap: nameSize * 0.55,
        tickClearance:
          obj.showTickLabels || obj.tickLabelMode === 'text'
            ? Math.max(numSize + tickGap, descriptionXTickDepth) + nameSize * 0.55
            : 0,
      })
    }
    let px = pos ? obj.x + pos.fx * obj.w : (auto?.x ?? lx) + (off.dx || 0)
    let py = pos ? obj.y + pos.fy * obj.h : (auto?.y ?? ly) + (off.dy || 0)
    // 돌림(11-29): 세로축 이름의 괄호 꼬리가 축선에 닿지 않게 조금 더 왼쪽으로
    if (!pos && !auto && which === 'y' && axisTitleOrientation(obj, which) === 'rotate') px -= nameSize * 0.35
    // 11-14 지적 21: 원본에서 잰 자리(분율)에 둔 복원 그래프 축 이름이 여기 그린 눈금 숫자와 겹치면 숫자 바깥으로 비켜 놓는다(크기·글자는 그대로).
    // 11-20 GRAPHFIX: 사용자가 손으로 옮긴 축 이름(pos.manual)은 비키지 않는다 — 끄는 동안 「금지 구역」에 막혀 튀던 원인.
    if (pos && !pos.manual && obj.reconstruction && text) {
      const orient = axisTitleOrientation(obj, which),
        vertical = orient === 'vertical',
        s0 = nameSize * koTitle
      const m = measureGraphLabel(text, EXAM_STYLE.label, true, obj.labelWeight ?? 400, true, {
        parenthesesAreUnits: false,
      })
      const mw = (m.w * s0) / EXAM_STYLE.label,
        mh = (m.h * s0) / EXAM_STYLE.label
      // 돌림이면 가로·세로 크기가 바뀐다
      const w = vertical ? s0 * 1.05 : orient === 'rotate' ? mh : mw,
        h = vertical ? s0 * 1.05 * verticalAxisLines(text).length : orient === 'rotate' ? mw : mh,
        gap = s0 * 0.35
      if (which === 'y' && finite(yTickLeft) && px < worldX0 && px + w / 2 > yTickLeft - gap)
        px = yTickLeft - gap - w / 2
      if (which === 'x' && finite(xTickBottom) && py > worldY0 && py - h / 2 < xTickBottom + gap)
        py = xTickBottom + gap + h / 2
    }
    // 분율 위치는 라벨 '중심'을 그 점에 맞춘다(모달 드래그가 중심 분율을 저장하므로 튐 없음).
    const requestedAnchor = which === 'x' ? obj.labelXAnchor : obj.labelYAnchor
    const anc =
      requestedAnchor && ['start', 'middle', 'end'].includes(requestedAnchor)
        ? requestedAnchor
        : pos
          ? 'middle'
          : (auto?.anchor ?? anchor)
    const bl = pos || auto ? 'middle' : baseline
    // 11-11: 한글 축 이름은 같은 크기여도 수식 글자보다 작아 보여 1.3배로(설명·복원 그래프, 사용자 「축 라벨 더 키워야」).
    const titleSize = nameSize * koTitle * (auto?.sizeScale ?? 1)
    let el = null
    if (rich)
      el = renderGraphLabel(text, {
        x: px,
        y: py,
        size: titleSize,
        color,
        anchor: anc,
        vAlign: baselineToVAlign(bl),
        unit: obj.graphStyle?.descriptionLayout ? obj.reconstruction?.axes?.[which]?.unit : undefined,
        orientation: axisTitleOrientation(obj, which),
        halo: true,
        haloRatio: obj.haloRatio,
        weight: obj.labelWeight,
      })
    else {
      el = svg('text')
      el.setAttribute('x', String(px))
      el.setAttribute('y', String(py))
      el.setAttribute('font-size', String(titleSize))
      applyObjectLabelFont(el, obj.labelType)
      if (obj.reconstruction) el.setAttribute('font-style', 'normal')
      el.setAttribute('fill', color)
      el.setAttribute('font-weight', String(obj.labelWeight ?? 400))
      el.setAttribute('text-anchor', anc)
      el.setAttribute('dominant-baseline', bl)
      fillTextWithRomanRuns(el, text)
    }
    if (el) {
      el.setAttribute('data-axisname', which)
      g.appendChild(el)
    }
  }
  const showX = obj.showAxisLabels !== false && obj.showAxisLabelX !== false // 라벨별 on/off
  const showY = obj.showAxisLabels !== false && obj.showAxisLabelY !== false
  if (obj.showAxisLines) {
    const Lshape = variant === 'quadrant' || variant === 'halfcross'
    if (obj.reconstruction?.preserveAxes) {
      if (xAxisVisible && showX) addAxisName('x', obj.labelX, right, worldY0 + nameSize, 'end', 'hanging')
      if (hasYArm && yAxisVisible && showY)
        addAxisName('y', obj.labelY, worldX0 - nameSize * 0.4, top - nameSize * 0.3, 'end', 'auto')
    } else if (Lshape) {
      // ㄴ/ㅏ(사진 기준): x이름 = 화살표의 '아래쪽 오른편', 눈금 숫자와 같은 줄에 나란히
      // (t₀·2t₀… 와 같은 높이, 화살표 오른쪽). y이름 = y축 화살표 '왼쪽 위'.
      const numBaseY = worldY0 + tickGap + numSize * 0.78
      if (xAxisVisible && showX)
        addAxisName('x', obj.labelX, right - nameSize * 0.35, numBaseY, 'start', 'alphabetic')
      if (hasYArm && yAxisVisible && showY)
        addAxisName('y', obj.labelY, worldX0 - nameSize * 0.32, top + nameSize * 0.85, 'end', 'auto')
    } else {
      // 십자/직선: x이름=화살표 위, y이름=y축 오른쪽 위.
      if (xAxisVisible && showX) addAxisName('x', obj.labelX, right, worldY0 - nameSize * 0.5, 'end', 'auto')
      if (hasYArm && yAxisVisible && showY)
        addAxisName('y', obj.labelY, worldX0 + nameSize * 0.6, top, 'start', 'hanging')
    }
  }
  // 원점 라벨: ㅏ자(halfcross)는 원점 "좌측"(요구 12), 그 외는 좌하단.
  if (obj.showOrigin && xAxisVisible && yAxisVisible) {
    const oText = obj.labelOrigin ?? 'O'
    // 원점 라벨: 기본 크기 살짝 작게(nameSize*0.82) + 원점에 더 가까이(오프셋 축소).
    const oSize = finite(obj.originLabelSize) && obj.originLabelSize > 0 ? obj.originLabelSize : nameSize * 0.82
    const origin =
      variant === 'halfcross'
        ? addName(oText, worldX0 - oSize * 0.35, worldY0, 'end', 'middle', oSize)
        : addName(oText, worldX0 - oSize * 0.22, worldY0 + oSize * 0.08, 'end', 'hanging', oSize)
    origin?.setAttribute('data-axisname', 'origin')
  }

  // ----- 오른쪽 세로축(y2): 좌우 이중 y축 -----
  // 생명과학 자료해석 문항의 정형 형식 — 왼쪽 축과 오른쪽 축의 '이름·눈금'이 서로 다르고,
  // 계열마다 어느 축을 읽는지가 정해진다. 판(box)은 하나이므로 오른쪽 축은 판의 오른쪽
  // 끝(right)에 세우고, 눈금은 데이터 반대쪽(바깥)으로 뻗는다.
  // ★ 격자는 왼쪽 축 기준으로만 그린다(위 GRID 블록) — 두 축 모두 그리면 격자가 두 겹이 된다.
  // ★ 기출 관례상 눈금 '숫자'가 아예 없는 경우가 많다 → showTickY2를 꺼도 축선·축 이름은 나온다.
  const y2c = obj.y2
  if (y2c && y2c.enabled && hasYArm && obj.showAxisLines) {
    const r2 = y2RangeOf(obj)
    // 축선 + 화살촉: 왼쪽 세로축과 같은 모양·같은 높이 범위(판의 아래끝~위끝).
    addLine(
      right,
      boxFrame || y2c.scale === 'log' ? bottom : yAxisBottom,
      right,
      top + (arrowOn('axisArrowY2') ? shaftGap : 0),
      color,
      sw,
    )
    if (arrowOn('axisArrowY2')) axisHead(right, top, 0, -1)
    const step2 = finite(y2c.gridStepY2) && y2c.gridStepY2 > 0 ? y2c.gridStepY2 : 1
    const lblStep2 = finite(y2c.tickStepY2) && y2c.tickStepY2 > 0 ? y2c.tickStepY2 : step2
    const texts2 = Array.isArray(y2c.tickTextY2) && y2c.tickTextY2.length ? y2c.tickTextY2 : null
    const showNum2 = y2c.showTickY2 === true || !!texts2
    // 눈금 칸 인덱스는 왼쪽 축(ky)의 것을 그대로 쓴다 — 판이 하나뿐이라 두 축의 눈금 개수가
    // 같아야 하고, 왼쪽에서 화살표 여백으로 잘라 둔 마지막 칸을 오른쪽만 더 그리면 안 된다
    // (tickRange로 y2 범위를 따로 훑으면 여백 안쪽에 눈금이 하나 더 생긴다).
    const lo2 = Math.min(r2.min, r2.max),
      hi2 = Math.max(r2.min, r2.max)
    let ord2 = 0
    if (y2c.scale !== 'log' && !Array.isArray(y2c.explicitTicks) && ky.kEnd - ky.kStart <= GRID_MAX_LINES) {
      for (let k = ky.kStart; k <= ky.kEnd; k++) {
        const v2 = k * step2
        if (k === 0 || (!yBoth && k < 0) || skipTickY(k * ky.step)) continue
        if (v2 < lo2 - 1e-6 || v2 > hi2 + 1e-6) continue
        const vy = worldYFromMathY2(obj, v2)
        // 눈금 표시선도 showTickY2를 따라간다 — 끄면 '축선 + 축 이름'만 남는다(기출 관례).
        if (obj.showTicks && showNum2)
          addLine(right, vy, right + (boxFrame ? -tIn : tIn), vy, tickColor, tickSw) // 바깥(오른쪽)으로
        if (showNum2) {
          const txt = texts2 ? String(texts2[ord2] ?? '') : fmtTick(k * lblStep2)
          if (txt)
            addNumber(txt, right + tIn + tickGap, vy, 'start', 'middle', null)?.setAttribute(
              'data-y2-tick',
              String(ord2),
            )
        }
        ord2++
      }
    }
    if (y2c.scale === 'log' && !Array.isArray(y2c.explicitTicks))
      coordinateTicks(planeAsY2(obj), 'y', 1)
        .slice(0, GRID_MAX_LINES)
        .forEach((value, index) => {
          const y = worldYFromMathY2(obj, value)
          if (obj.showTicks && showNum2)
            addLine(right, y, right + (boxFrame ? -tIn : tIn), y, tickColor, tickSw)
          if (showNum2)
            addNumber(
              rich ? `10^{${Math.round(Math.log10(value))}}` : `10^${Math.round(Math.log10(value))}`,
              right + tIn + tickGap,
              y,
              'start',
              'middle',
              null,
            )?.setAttribute('data-y2-tick', String(index))
        })
      // 축 이름: 오른쪽 바깥에 세로쓰기(아래→위로 읽는 방향, -90° 회전).
    ;(y2c.explicitTicks || []).forEach((tick, index) => {
      if (tick.value < lo2 || tick.value > hi2) return
      const vy = worldYFromMathY2(obj, tick.value)
      if (obj.showTicks && showNum2) addLine(right, vy, right + (boxFrame ? -tIn : tIn), vy, tickColor, tickSw)
      if (showNum2 && tick.label)
        addNumber(tick.label, right + tIn + tickGap, vy, 'start', 'middle', null)?.setAttribute(
          'data-y2-tick',
          String(index),
        )
    })
    if (y2c.labelY2) {
      const lx = right + tIn + (showNum2 ? numSize * 1.9 : numSize * 0.5) + nameSize * 0.65
      const ly = (top + bottom) / 2
      const wrap = svg('g')
      const orientation = obj.reconstruction?.axes?.y2?.orientation || 'rotate'
      if (orientation === 'rotate') wrap.setAttribute('transform', `rotate(-90 ${lx} ${ly})`)
      let el2 = null
      if (rich) {
        el2 = renderGraphLabel(y2c.labelY2, {
          orientation: orientation === 'vertical' ? 'vertical' : 'horizontal',
          unit: obj.graphStyle?.descriptionLayout ? obj.reconstruction?.axes?.y2?.unit : undefined,
          x: lx,
          y: ly,
          size: nameSize,
          color,
          anchor: 'middle',
          vAlign: 'middle',
          halo: true,
          haloRatio: obj.haloRatio,
          weight: obj.labelWeight,
        })
      } else {
        el2 = svg('text')
        el2.setAttribute('x', String(lx))
        el2.setAttribute('y', String(ly))
        el2.setAttribute('font-size', String(nameSize))
        applyObjectLabelFont(el2, obj.labelType)
        if (obj.reconstruction) el2.setAttribute('font-style', 'normal')
        el2.setAttribute('fill', color)
        el2.setAttribute('text-anchor', 'middle')
        el2.setAttribute('dominant-baseline', 'middle')
        fillTextWithRomanRuns(el2, y2c.labelY2)
      }
      if (el2) {
        el2.setAttribute('data-axisname', 'y2')
        wrap.appendChild(el2)
        g.appendChild(wrap)
      }
    }
  }
  return nameSize
}
