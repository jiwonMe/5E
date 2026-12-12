import { finite, type Plane } from './model'
import type { GraphContext } from './marks'
// Grid lines are deliberately light + thin (grayscale project); a hard cap keeps a
// tiny step over a wide range from spraying hundreds of lines.
const GRID_LEVEL = 0 // 요구: 다른 시험지 확인 결과 점선은 그냥 검정
const TICK_LEVEL = 0 // 요구: 눈금 표시선도 그냥 검정
export const GRID_MAX_LINES = 160 // per axis; beyond this the grid is skipped
/* ----- integer k range so that k*step covers [lo,hi] without float drift ----- */
function tickRange(lo: number, hi: number, step: number) {
  const s = Math.abs(step) > 1e-9 ? Math.abs(step) : 1
  return { kStart: Math.ceil(lo / s - 1e-9), kEnd: Math.floor(hi / s + 1e-9), step: s }
}

// 축 교점·눈금 위치·표시 범위는 좌표평면 전체에서 한 번만 계산한다.
export function projectPlane(context: GraphContext, raw: Plane) {
  const { svg, grayHex, worldXFromMathX, worldYFromMathY, examPlaneStyle, graphLabelRenderer } = context
  const obj = examPlaneStyle(raw)
  const renderGraphLabel = graphLabelRenderer(obj)
  const g = svg('g')
  if (obj.id) g.dataset.id = obj.id

  // Whole-bbox transparent body → the plane is ONE solid click/drag target from
  // anywhere inside (same trick as renderAxes), not just on a drawn line.
  const body = svg('rect', { x: obj.x, y: obj.y, width: obj.w, height: obj.h, fill: 'transparent' })
  g.appendChild(body)

  const color = grayHex(obj.strokeLevel)
  const gridColor = grayHex(GRID_LEVEL)
  const tickColor = grayHex(TICK_LEVEL) // 눈금 표시선 전용 회색(축선 색과 분리)
  const sw = obj.strokeWidth || 0.2

  const xMin = obj.xMin,
    xMax = obj.xMax,
    yMin = obj.yMin,
    yMax = obj.yMax
  const left = obj.x,
    right = obj.x + obj.w,
    top = obj.y,
    bottom = obj.y + obj.h

  const addLine = (x1: number, y1: number, x2: number, y2: number, stroke: string, w: number) => {
    const l = svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': w })
    g.appendChild(l)
  }

  // Origin in world; each axis is on-screen only if 0 lies within its range.
  const fractionX =
    obj.axisPlacement?.y?.mode === 'fraction' && finite(obj.axisPlacement.y.value)
      ? Math.max(0, Math.min(1, obj.axisPlacement.y.value))
      : null
  const fractionY =
    obj.axisPlacement?.x?.mode === 'fraction' && finite(obj.axisPlacement.x.value)
      ? Math.max(0, Math.min(1, obj.axisPlacement.x.value))
      : null
  const boxFrame = obj.axisVariant === 'box',
    logX = obj.xScale === 'log',
    logY = obj.yScale === 'log'
  const worldX0 =
    boxFrame && fractionX !== null
      ? left + obj.w * fractionX
      : boxFrame || logX || logY
        ? left
        : fractionX !== null
          ? left + obj.w * fractionX
          : worldXFromMathX(obj, obj.reconstruction?.preserveAxes ? Math.max(xMin, Math.min(xMax, 0)) : 0)
  const worldY0 =
    boxFrame && fractionY !== null
      ? top + obj.h * (1 - fractionY)
      : boxFrame || logX || logY
        ? bottom
        : fractionY !== null
          ? top + obj.h * (1 - fractionY)
          : worldYFromMathY(obj, obj.reconstruction?.preserveAxes ? Math.max(yMin, Math.min(yMax, 0)) : 0)
  const xAxisVisible =
    boxFrame ||
    logX ||
    logY ||
    fractionY !== null ||
    obj.reconstruction?.preserveAxes ||
    (yMin <= 0 && 0 <= yMax) // horizontal axis at y=0 crosses the box?
  const yAxisVisible =
    boxFrame ||
    logX ||
    logY ||
    fractionX !== null ||
    obj.reconstruction?.preserveAxes ||
    (xMin <= 0 && 0 <= xMax) // vertical axis at x=0 crosses the box?

  // A box has its own frame/tick rails, independent of observed interior axes.
  // Guides still terminate at worldX0/worldY0 (the actual axis intersection).
  const interiorBoxAxes = boxFrame && (worldX0 !== left || worldY0 !== bottom)
  const tickAxisX = boxFrame ? left : worldX0
  const tickAxisY = boxFrame ? bottom : worldY0

  // ----- axis variant (형태): 십자(cross) / ㄴ자(quadrant) / ㅏ자(halfcross) / 직선(single) -----
  //   cross     : x·y 양방향 (십자, 공간좌표)
  //   quadrant  : x·y 모두 0부터 (ㄴ자, 1사분면)
  //   halfcross : x는 0부터, y는 양방향 (ㅏ자 — 시간축은 음수 없고 물리량만 ±)
  //   single    : x축만 (직선)
  const variant = obj.axisVariant || 'cross'
  const hasYArm = variant !== 'single' // 세로축을 그리나?
  // 음의 방향 축 팔은 범위가 실제로 음수까지 갈 때만 그린다(비대칭 범위 지원 — variant 대신
  // xMin/yMin으로 판정). 기존 3모양(ㄴ자·ㅏ자·십자)에선 결과가 동일하다.
  const xBoth = xMin < -1e-9 // x축 음의 방향도 그리나?
  const yBoth = hasYArm && yMin < -1e-9 // y축 음의 방향도?
  const rich = !!obj.richLabels // 혼합 라벨러(한글정자+영문이탤릭+수식) 사용
  const fullReconstructionGrid = !!obj.reconstruction && !!obj.gridToData && !obj.gridBounds
  const gridToData = !!obj.gridToData // 격자를 데이터 사각형 끝까지(꼬리 없이)
  // Positive-only forms start each axis at the origin; fall back to the box edge
  // when 0 is outside the perpendicular range so the line never begins off-canvas.
  const xAxisLeft = fractionX !== null || xBoth ? left : yAxisVisible ? worldX0 : left
  const yAxisBottom = fractionY !== null || yBoth ? bottom : xAxisVisible ? worldY0 : bottom

  // Grid/ticks/numbers at the exact box edge read as a terminal "bar" ⊢ and crowd
  // the arrow; skip them so the GRID stops one cell short of the range (평가원:
  // 범위 [-5,5] → 격자 [-4,4]) and the axis ends cleanly with just the arrow.
  const atEdgeX = (v: number) => Math.abs(v - xMin) < 1e-6 || Math.abs(v - xMax) < 1e-6
  const atEdgeY = (v: number) => Math.abs(v - yMin) < 1e-6 || Math.abs(v - yMax) < 1e-6

  // 눈금/격자의 '데이터 칸' k 범위. graph 도구가 gridCountX/Y(양의 칸 수)를 주면 마지막
  // 눈금을 ±gridCount로 캡한다(그러면 xMax/yMax의 남는 여백은 순수 화살표 마진 — 사진3의
  // "한 칸+α"). gridOver = 격자를 마지막 눈금 밖으로 더 뻗는 칸(사진4의 "반 칸"). 둘 다
  // 없으면(구 좌표평면) 기존처럼 xMin..xMax 정수배수.
  const stepX = obj.gridStepX || 1,
    stepY = obj.gridStepY || 1
  // 격자·눈금 칸 수: 방향별(pos/neg) 우선, 없으면 대칭 gridCountX/Y로 폴백(구파일 호환).
  const gcXpos = finite(obj.gridCountXPos) ? obj.gridCountXPos : finite(obj.gridCountX) ? obj.gridCountX : null
  const gcYpos = finite(obj.gridCountYPos) ? obj.gridCountYPos : finite(obj.gridCountY) ? obj.gridCountY : null
  const gcXneg = finite(obj.gridCountXNeg)
    ? obj.gridCountXNeg
    : finite(obj.gridCountX)
      ? obj.gridCountX
      : gcXpos
  const gcYneg = finite(obj.gridCountYNeg)
    ? obj.gridCountYNeg
    : finite(obj.gridCountY)
      ? obj.gridCountY
      : gcYpos
  const gridOver = finite(obj.gridOver) ? obj.gridOver : 0
  // 점선 격자 튀어나옴(고급): 네 끝 각각. 없으면 단일 gridOver로 폴백(구파일 호환).
  const goXP = finite(obj.gridOverXPos) ? obj.gridOverXPos : gridOver
  const goXN = finite(obj.gridOverXNeg) ? obj.gridOverXNeg : gridOver
  const goYP = finite(obj.gridOverYPos) ? obj.gridOverYPos : gridOver
  const goYN = finite(obj.gridOverYNeg) ? obj.gridOverYNeg : gridOver
  const kx =
    gcXpos != null
      ? { kStart: xBoth ? -(gcXneg ?? 0) : 0, kEnd: gcXpos, step: stepX }
      : tickRange(xMin, xMax, stepX)
  const ky =
    gcYpos != null
      ? { kStart: yBoth ? -(gcYneg ?? 0) : 0, kEnd: gcYpos, step: stepY }
      : tickRange(yMin, yMax, stepY)
  // 눈금/라벨 스킵 판정: gridCount·gridToData 경로에선 데이터 범위를 이미 정확히 캡했으니
  // 박스-끝 트리밍(atEdge)을 걸지 않는다. 구 좌표평면(둘 다 없음)에서만 atEdge로 다듬는다.
  const legacyTrim = gcXpos == null && !gridToData
  const skipTickX = (v: number) => legacyTrim && atEdgeX(v)
  const skipTickY = (v: number) => gcYpos == null && !gridToData && atEdgeY(v)

  const applyGridStyle = (l: Element) => {
    const style = obj.gridStyle
    if (style) {
      if (finite(style.strokeWidth) && style.strokeWidth > 0)
        l.setAttribute('stroke-width', String(style.strokeWidth))
      if (finite(style.strokeLevel)) l.setAttribute('stroke', grayHex(style.strokeLevel))
      if (style.dashLength === 0 || style.dashGap === 0) {
        l.removeAttribute('stroke-dasharray')
        l.setAttribute('stroke-linecap', 'butt')
      } else if (
        finite(style.dashLength) &&
        finite(style.dashGap) &&
        style.dashLength > 0 &&
        style.dashGap > 0
      ) {
        l.setAttribute('stroke-dasharray', `${style.dashLength} ${style.dashGap}`)
        l.setAttribute('stroke-linecap', 'butt')
      }
    }
  }
  return {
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
    worldX0,
    worldY0,
    xAxisVisible,
    yAxisVisible,
    interiorBoxAxes,
    tickAxisX,
    tickAxisY,
    variant,
    hasYArm,
    xBoth,
    yBoth,
    rich,
    fullReconstructionGrid,
    xAxisLeft,
    yAxisBottom,
    atEdgeX,
    atEdgeY,
    stepX,
    stepY,
    goXP,
    goXN,
    goYP,
    goYN,
    kx,
    ky,
    legacyTrim,
    skipTickX,
    skipTickY,
    applyGridStyle,
  }
}
export type Frame = ReturnType<typeof projectPlane>
export function drawGrid(context: GraphContext, frame: Frame) {
  const { svg, worldXFromMathX, worldYFromMathY } = context
  const {
    obj,
    g,
    gridColor,
    sw,
    left,
    right,
    top,
    bottom,
    boxFrame,
    logX,
    logY,
    worldX0,
    worldY0,
    xAxisVisible,
    yAxisVisible,
    interiorBoxAxes,
    hasYArm,
    xBoth,
    yBoth,
    fullReconstructionGrid,
    atEdgeX,
    atEdgeY,
    stepX,
    stepY,
    goXP,
    goXN,
    goYP,
    goYN,
    kx,
    ky,
    legacyTrim,
    skipTickX,
    skipTickY,
    applyGridStyle,
  } = frame
  // ----- GRID (light, dashed — 평가원 style) -----
  // Every grid line spans the SAME grid rectangle so the ends line up cleanly
  // (no dashes poking into the one-cell axis margin, #3). The rectangle is bounded
  // by the outermost drawn grid lines; the origin sides (L자/직선) are the axes.
  if (obj.showGrid && !logX && !logY) {
    // 격자 스타일: 대시를 더 짧게(점에 가깝게) + 간격을 넓혀 성기게(요구: 스타일 변경).
    const gdash = Math.max(sw * 1.8, 0.4)
    const addGrid = (x1: number, y1: number, x2: number, y2: number) => {
      const l = svg('line', {
        x1,
        y1,
        x2,
        y2,
        stroke: gridColor,
        'stroke-width': sw * 0.5,
        'stroke-linecap': 'round',
        'stroke-dasharray': `${gdash} ${gdash * 1.35}`,
      })
      applyGridStyle(l)
      g.appendChild(l)
    }
    // 격자선이 놓이는 정수 k 범위. gridCount·gridToData면 데이터 끝(마지막 눈금)까지;
    // 구경로면 박스-끝 한 칸 트리밍.
    let xLoK, xHiK, yLoK, yHiK
    if (obj.gridBounds) {
      xLoK = Math.ceil(obj.gridBounds.xMin / stepX)
      xHiK = Math.floor(obj.gridBounds.xMax / stepX)
      yLoK = Math.ceil(obj.gridBounds.yMin / stepY)
      yHiK = Math.floor(obj.gridBounds.yMax / stepY)
    } else if (!legacyTrim) {
      xLoK = xBoth ? kx.kStart : Math.max(0, kx.kStart)
      xHiK = kx.kEnd
      yLoK = yBoth ? ky.kStart : Math.max(0, ky.kStart)
      yHiK = ky.kEnd
    } else {
      let gXhi = kx.kEnd * kx.step
      if (atEdgeX(gXhi)) gXhi -= kx.step
      let gXlo = kx.kStart * kx.step
      if (atEdgeX(gXlo)) gXlo += kx.step
      let gYhi = ky.kEnd * ky.step
      if (atEdgeY(gYhi)) gYhi -= ky.step
      let gYlo = ky.kStart * ky.step
      if (atEdgeY(gYlo)) gYlo += ky.step
      xLoK = Math.round(gXlo / kx.step)
      xHiK = Math.round(gXhi / kx.step)
      yLoK = Math.round(gYlo / ky.step)
      yHiK = Math.round(gYhi / ky.step)
    }
    // 격자 사각형 경계 = 마지막 눈금 + gridOver 칸(사진4: 데이터 밖으로 반 칸 더).
    let rectLeft =
      interiorBoxAxes || fullReconstructionGrid
        ? left
        : xBoth
          ? worldXFromMathX(obj, (obj.gridBounds?.xMin ?? xLoK * kx.step) - goXN * kx.step)
          : worldX0
    let rectRight = fullReconstructionGrid
      ? right
      : worldXFromMathX(obj, (obj.gridBounds?.xMax ?? xHiK * kx.step) + goXP * kx.step)
    let rectTop = fullReconstructionGrid
      ? top
      : worldYFromMathY(obj, (obj.gridBounds?.yMax ?? yHiK * ky.step) + goYP * ky.step)
    let rectBot =
      interiorBoxAxes || fullReconstructionGrid
        ? bottom
        : yBoth
          ? worldYFromMathY(obj, (obj.gridBounds?.yMin ?? yLoK * ky.step) - goYN * ky.step)
          : worldY0
    // 11-11: 박스형은 격자 점선이 박스 테두리까지만(넘치지 않고, 모자라지도 않게).
    if (boxFrame) {
      rectLeft = Math.max(rectLeft, left)
      rectRight = Math.min(rectRight, right)
      rectTop = Math.max(rectTop, top)
      rectBot = Math.min(rectBot, bottom)
    }
    if (obj.showGridX !== false && kx.kEnd - kx.kStart <= GRID_MAX_LINES) {
      for (let k = xLoK; k <= xHiK; k++) {
        if ((!xBoth && k < 0) || skipTickX(k * kx.step)) continue
        const vx = worldXFromMathX(obj, k * kx.step)
        if (
          fullReconstructionGrid &&
          obj.showAxisLines &&
          boxFrame &&
          (Math.abs(vx - left) < 1e-6 || Math.abs(vx - right) < 1e-6)
        )
          continue
        if (yAxisVisible && (obj.showAxisLines || !fullReconstructionGrid) && Math.abs(vx - worldX0) < 1e-6)
          continue // axis draws this one
        addGrid(vx, rectTop, vx, rectBot)
      }
    }
    if (obj.showGridY !== false && hasYArm && ky.kEnd - ky.kStart <= GRID_MAX_LINES) {
      // 직선이면 가로 격자 없음
      for (let k = yLoK; k <= yHiK; k++) {
        if ((!yBoth && k < 0) || skipTickY(k * ky.step)) continue
        const vy = worldYFromMathY(obj, k * ky.step)
        if (
          fullReconstructionGrid &&
          obj.showAxisLines &&
          boxFrame &&
          (Math.abs(vy - top) < 1e-6 || Math.abs(vy - bottom) < 1e-6)
        )
          continue
        if (xAxisVisible && (obj.showAxisLines || !fullReconstructionGrid) && Math.abs(vy - worldY0) < 1e-6)
          continue
        addGrid(rectLeft, vy, rectRight, vy)
      }
    }
  }
}
export function drawAxes(context: GraphContext, frame: Frame) {
  const { makeArrowHead, smoothArrowHead, appendArrow } = context
  const {
    obj,
    g,
    color,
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
    hasYArm,
    xAxisLeft,
    yAxisBottom,
  } = frame
  // ----- AXIS LINES + arrowheads (scaled 1.5× like renderAxes) -----
  // 축선은 화살표 notch(가운데 파인 지점)까지만 그어 촉과 깔끔히 이어지게 한다.
  const headSw = sw * 1.5
  const examHead = obj.axisArrowShape === 'exam'
  const customHead = !examHead && (finite(obj.axisArrowLength) || finite(obj.axisArrowWidth))
  const headLength =
    obj.axisArrowLength !== undefined && obj.axisArrowLength > 0 ? obj.axisArrowLength : headSw * 6
  const headWidth =
    obj.axisArrowWidth !== undefined && obj.axisArrowWidth > 0 ? obj.axisArrowWidth : headSw * 3.6
  // Text-created graphs have reserved outer padding. Extend only the axis
  // artwork beyond the data rectangle so an endpoint tick cannot touch a head.
  const overhang = obj.graphStyle?.descriptionLayout && !boxFrame ? headLength * 1.4 : 0
  const tipRight = right + overhang,
    tipTop = top - overhang
  const shaftGap = examHead ? headLength / 1.1551 : customHead ? headLength * 0.7 : headSw * 3.6
  const arrowOn = (key: 'axisArrowX' | 'axisArrowY' | 'axisArrowY2') =>
    typeof obj[key] === 'boolean' ? obj[key] : !boxFrame
  const axisHead = (x: number, y: number, dx: number, dy: number) => {
    if (examHead) {
      const head = smoothArrowHead(x, y, dx, dy, headLength / (1.1551 * 6), color, obj.axisArrowWidthScale || 1)
      head.setAttribute('data-axis-arrow', '')
      g.appendChild(head)
    } else if (customHead)
      g.appendChild(
        makeArrowHead(x, y, dx, dy, headLength, color, { lenMul: 1, widthMul: headWidth / (2 * headLength) }),
      )
    else appendArrow(g, x, y, dx, dy, headSw, color)
  }
  if (obj.showAxisLines) {
    if (xAxisVisible) {
      addLine(
        boxFrame ? left : xAxisLeft,
        worldY0,
        tipRight - (arrowOn('axisArrowX') ? shaftGap : 0),
        worldY0,
        color,
        sw,
      )
      if (arrowOn('axisArrowX')) axisHead(tipRight, worldY0, 1, 0)
    }
    if (hasYArm && yAxisVisible) {
      addLine(
        worldX0,
        boxFrame ? bottom : yAxisBottom,
        worldX0,
        tipTop + (arrowOn('axisArrowY') ? shaftGap : 0),
        color,
        sw,
      )
      if (arrowOn('axisArrowY')) axisHead(worldX0, tipTop, 0, -1)
    }
    if (boxFrame) {
      // Bottom/left axes normally supply these borders. Interior axes must not
      // replace them; avoid duplicate strokes in the default edge-axis case.
      if (worldY0 !== bottom) addLine(left, bottom, right, bottom, color, sw)
      if (worldX0 !== left) addLine(left, bottom, left, top, color, sw)
      if (worldY0 !== top) addLine(left, top, right, top, color, sw)
      if (!obj.y2?.enabled && worldX0 !== right) addLine(right, bottom, right, top, color, sw)
    }
  }
  return { tipRight, tipTop, shaftGap, arrowOn, axisHead }
}
export type Axes = ReturnType<typeof drawAxes>
