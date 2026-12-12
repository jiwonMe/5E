import { finite, type Point, type Handle } from './model'
// 불연속(점근선/극점)에서 sampler가 run을 끊어 두면 flat points[]에 큰 점프가 남는다.
// 그 점프를 그대로 이으면 존재하지 않는 가짜 세로선이 그려지므로, 인접 점 간 거리가
// (중앙값의 8배 이상으로) 크게 튀는 지점에서 서브패스를 분리해 개별 M으로 그린다.
// ----- Centripetal Catmull-Rom → 한 구간(p1→p2)의 큐빅 베지어 제어점 -----
// 지정한 점을 '정확히' 지나가는 보간 곡선(요구: 내가 찍은 점을 정확히 통과). 균일 방식은
// 점 간격이 들쭉날쭉하거나 급히 꺾이면 곡선이 출렁이거나 고리를 만든다(overshoot). 중심
// 매개변수(centripetal, α=0.5)는 그런 출렁임·꼬임 없이 매끄럽다(d3 curveCatmullRom 방식).
// 곡률 t: 제어점을 앵커에서 t배만큼 밀어 볼록함 조절(1=표준). 앵커는 그대로라 통과 보장.
export function crBezierCP(p0: Point, p1: Point, p2: Point, p3: Point, t?: number) {
  const EPS = 1e-12
  const d01 = Math.hypot(p1.x - p0.x, p1.y - p0.y)
  const d12 = Math.hypot(p2.x - p1.x, p2.y - p1.y)
  const d23 = Math.hypot(p3.x - p2.x, p3.y - p2.y)
  const l01a = Math.sqrt(d01),
    l12a = Math.sqrt(d12),
    l23a = Math.sqrt(d23)
  let c1x = p1.x,
    c1y = p1.y,
    c2x = p2.x,
    c2y = p2.y
  if (l01a > EPS) {
    const a = 2 * d01 + 3 * l01a * l12a + d12,
      n = 3 * l01a * (l01a + l12a)
    c1x = (p1.x * a - p0.x * d12 + p2.x * d01) / n
    c1y = (p1.y * a - p0.y * d12 + p2.y * d01) / n
  }
  if (l23a > EPS) {
    const b = 2 * d23 + 3 * l23a * l12a + d12,
      m = 3 * l23a * (l23a + l12a)
    c2x = (p2.x * b + p1.x * d23 - p3.x * d12) / m
    c2y = (p2.y * b + p1.y * d23 - p3.y * d12) / m
  }
  const s = finite(t) ? t : 1 // 곡률: 제어점을 앵커 기준 s배로 스케일
  if (s !== 1) {
    c1x = p1.x + (c1x - p1.x) * s
    c1y = p1.y + (c1y - p1.y) * s
    c2x = p2.x + (c2x - p2.x) * s
    c2y = p2.y + (c2y - p2.y) * s
  }
  return { c1x, c1y, c2x, c2y }
}
function catmullRomPathT(pts: readonly Point[], t: number) {
  if (!pts || pts.length < 2) return ''
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`
  const n = pts.length
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(i + 2, n - 1)]
    const { c1x, c1y, c2x, c2y } = crBezierCP(p0, p1, p2, p3, t)
    d += ` C ${c1x} ${c1y} ${c2x} ${c2y} ${p2.x} ${p2.y}`
  }
  return d
}
// 곡선(스무딩) 렌더와 동일한 기하로 폴리라인을 촘촘한 점으로 편다(표시점/수선/화살표가
// '그려진 곡선 위'에 정확히 앉게 하는 용도). 렌더와 같은 centripetal 제어점을 써야 어긋나지 않는다.
export function smoothSamplePts(pts: readonly Point[], t?: number, segs = 12) {
  if (!pts || pts.length < 3) return pts || []
  const n = pts.length
  const out = [{ x: pts[0].x, y: pts[0].y }]
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(i + 2, n - 1)]
    const { c1x, c1y, c2x, c2y } = crBezierCP(p0, p1, p2, p3, t)
    for (let j = 1; j <= segs; j++) {
      const u = j / segs,
        v = 1 - u
      out.push({
        x: v * v * v * p1.x + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * p2.x,
        y: v * v * v * p1.y + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * p2.y,
      })
    }
  }
  return out
}
// ----- 베지어 핸들(편집 가능한 접선) -----
// centripetal Catmull-Rom이 각 앵커에서 자동으로 잡는 접선을, 사용자가 잡아끌 수 있는
// 핸들로 노출한다(잉크스케이프 노드 편집). catmullRomHandles: 각 앵커의 in/out 핸들을
// '앵커 기준 오프셋'으로 반환(저장·앵커 이동에 안정적). 렌더/샘플은 절대 제어점을 받는다.
export function catmullRomHandles(pts: readonly Point[], t?: number) {
  const n = pts.length
  const h = pts.map(() => ({ ix: 0, iy: 0, ox: 0, oy: 0 }))
  if (n < 2) return h
  if (n === 2) {
    // 두 점 = 직선. 핸들을 1/3 지점에 둬 직선 유지.
    const dx = (pts[1].x - pts[0].x) / 3,
      dy = (pts[1].y - pts[0].y) / 3
    h[0].ox = dx
    h[0].oy = dy
    h[1].ix = -dx
    h[1].iy = -dy
    return h
  }
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(i + 2, n - 1)]
    const { c1x, c1y, c2x, c2y } = crBezierCP(p0, p1, p2, p3, t)
    h[i].ox = c1x - p1.x
    h[i].oy = c1y - p1.y // p1의 out 핸들
    h[i + 1].ix = c2x - p2.x
    h[i + 1].iy = c2y - p2.y // p2의 in 핸들
  }
  return h
}
// 절대 제어점(handles[i] = {inX,inY,outX,outY}, pts와 평행)으로 3차 베지어 path를 만든다.
export function bezierPathD(
  pts: readonly Point[],
  handles: readonly Handle[],
  segmentModes: readonly string[] = [],
) {
  if (!pts || pts.length < 2 || !handles || handles.length !== pts.length) return ''
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    if (segmentModes[i] === 'line') {
      d += ` L ${pts[i + 1].x} ${pts[i + 1].y}`
      continue
    }
    const o = handles[i],
      nx = handles[i + 1]
    d += ` C ${o.outX} ${o.outY} ${nx.inX} ${nx.inY} ${pts[i + 1].x} ${pts[i + 1].y}`
  }
  return d
}
// 핸들 베지어를 촘촘한 점으로 편다(표시점/수선/스냅이 곡선 위에 앉게).
export function bezierSamplePts(
  pts: readonly Point[],
  handles: readonly Handle[],
  segs = 16,
  segmentModes: readonly string[] = [],
) {
  if (!pts || pts.length < 2 || !handles || handles.length !== pts.length) return pts || []
  const out = [{ x: pts[0].x, y: pts[0].y }]
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i],
      p2 = pts[i + 1]
    if (segmentModes[i] === 'line') {
      out.push({ ...p2 })
      continue
    }
    const c1x = handles[i].outX,
      c1y = handles[i].outY
    const c2x = handles[i + 1].inX,
      c2y = handles[i + 1].inY
    for (let j = 1; j <= segs; j++) {
      const u = j / segs,
        v = 1 - u
      out.push({
        x: v * v * v * p1.x + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * p2.x,
        y: v * v * v * p1.y + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * p2.y,
      })
    }
  }
  return out
}
// 명시적 경계(breaks = 샘플러가 준 '새 run 시작 인덱스')로만 점 배열을 run으로 나눈다.
// 경계가 없으면 한 덩어리. 사용자가 찍은 꺾은선의 긴 구간이 임의로 끊기지 않게, 직선 계열은
// 이것만 쓴다(거리 추정 없음).
export function splitByBreaks(pts: Point[], breaks?: readonly number[]) {
  if (!breaks || !breaks.length) return [pts]
  const set = new Set(breaks)
  const runs: Point[][] = []
  let run: Point[] = []
  for (let i = 0; i < pts.length; i++) {
    if (set.has(i) && run.length) {
      runs.push(run)
      run = []
    }
    run.push(pts[i])
  }
  if (run.length) runs.push(run)
  return runs
}
// 구파일(breaks 없이 저장된 함수식) 호환용: 이웃 점 간 거리가 튀는 곳에서 끊는다. 정확하진
// 않지만 없는 것보다 낫다. breaks가 있으면 그쪽이 우선(정확).
function distanceSplitRuns(pts: Point[]) {
  const dists = []
  for (let i = 1; i < pts.length; i++) dists.push(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  const sorted = [...dists].sort((a, b) => a - b)
  const med = sorted[Math.floor(sorted.length / 2)] || 0
  const thresh = med * 8
  let run = [pts[0]]
  const parts = []
  for (let i = 1; i < pts.length; i++) {
    if (med > 0 && dists[i - 1] > thresh) {
      parts.push(run)
      run = [pts[i]]
    } else run.push(pts[i])
  }
  parts.push(run)
  return parts
}
export function funcgraphPathD(pts: Point[], curvature = 1, breaks?: readonly number[]) {
  if (!pts || pts.length < 2) return catmullRomPathT(pts || [], curvature)
  // breaks가 배열이면(빈 배열 포함) sampler가 준 정확한 경계 = 신뢰한다. 빈 배열 = 끊김 없는
  // 완전 연속 곡선 = 한 덩어리. breaks가 아예 없을 때(구파일)만 거리 휴리스틱으로 폴백한다.
  // ★ 예전엔 빈 배열도 휴리스틱으로 넘어가, 고주파 함수의 가파른 구간을 '끊김'으로 오판해
  //   연속 곡선을 여러 조각으로 쪼개고 큰 틈을 냈다(사진2·3 버그). Array.isArray로 해결.
  const runs = Array.isArray(breaks) ? splitByBreaks(pts, breaks) : distanceSplitRuns(pts)
  return runs
    .map((r) => catmullRomPathT(r, curvature))
    .filter(Boolean)
    .join(' ')
    .trim()
}

// 직선/꺾은선 계열(사용자가 클릭으로 찍은 점): 점 사이를 곡선이 아니라 그냥 직선으로 잇는다.
// breaks가 있으면(직선 모양 함수식) 그 경계에서만 끊고, 없으면 통째로 잇는다(종전과 동일).
export function straightPathD(pts: Point[], breaks?: readonly number[]) {
  if (!pts || pts.length < 2) return ''
  return splitByBreaks(pts, breaks)
    .map((r) =>
      r.length < 2
        ? ''
        : `M ${r[0].x} ${r[0].y} ` +
          r
            .slice(1)
            .map((p) => `L ${p.x} ${p.y}`)
            .join(' '),
    )
    .filter(Boolean)
    .join(' ')
    .trim()
}

function pointAtWorldX(a: Point, b: Point, x: number) {
  const span = b.x - a.x
  if (Math.abs(span) < 1e-12) return { x, y: a.y }
  const t = (x - a.x) / span
  return { x, y: a.y + (b.y - a.y) * t }
}

export function clipRunByWorldX(run: readonly Point[], xMin: number, xMax: number) {
  const clipped: Point[] = []
  for (let i = 0; i < run.length - 1; i++) {
    const a = run[i],
      b = run[i + 1]
    const segMin = Math.max(Math.min(a.x, b.x), xMin)
    const segMax = Math.min(Math.max(a.x, b.x), xMax)
    if (segMax < segMin) continue
    const first = pointAtWorldX(a, b, a.x <= b.x ? segMin : segMax)
    const last = pointAtWorldX(a, b, a.x <= b.x ? segMax : segMin)
    if (
      !clipped.length ||
      Math.hypot(clipped[clipped.length - 1].x - first.x, clipped[clipped.length - 1].y - first.y) > 1e-9
    )
      clipped.push(first)
    if (
      !clipped.length ||
      Math.hypot(clipped[clipped.length - 1].x - last.x, clipped[clipped.length - 1].y - last.y) > 1e-9
    )
      clipped.push(last)
  }
  return clipped
}

// 막대 무늬 <pattern> id 일련번호 — 모달 미리보기처럼 obj.id가 없는 렌더에서 충돌을 막는다.
