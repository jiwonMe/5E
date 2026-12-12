import { elementFactory } from '../core/elements'
import { finite, type GraphPorts, type Plane, type Series, type LabelOptions } from './model'
// 11-11: 복원 그래프도 물리량(v₀·E₀·t₁·a)은 기울인 수식 글꼴. 숫자·단위·점 이름(A·B·C)은 렌더러·호출부가 정체로 둔다.
// 11-11(2차): 복원 그래프는 원본처럼 대부분 정체. 기울이는 것은 물리량 기호 한 개뿐 — 소문자 한 글자(a, k, t, x)나
// 아래 첨자가 붙은 글자(E_0, v_0, t_1, 2E_0, 11k). 대문자 단독(A·B·C)·화학식(OH)·단위·한글·(가)는 정체.
const isQuantityLabel = (text: string) =>
  /^\s*[0-9.]*\s*(?:[a-z]|[A-Za-z](?=_)|\\lambda|\\theta|λ|θ)(?:_\{?[0-9a-z]+\}?)?\s*$/.test(String(text ?? ''))
export const graphLabelUpright = (obj: Plane | Series, requested?: boolean, text = '') =>
  requested ?? (obj.reconstruction ? !isQuantityLabel(text) : false) // 11-11: 설명으로 만든 그래프도 같은 규칙
// 11-11: A·B·C처럼 대문자 한 글자(아래 첨자 숫자 허용)는 점·물체 이름이라 정체로 둔다.
const isNameLabel = (text: string) => /^\s*[A-Z](?:_\{?\d+\}?|[0-9₀-₉′'])?\s*$/.test(String(text ?? ''))
/* ----- 부드러운(베지어) 화살촉 — 평가원 만년필식, 사용자 제공 SVG 벡터에서 직접 추출(요구).
 * 사용자가 준 SVG(붓글씨체 화살표, θ₂ 각도 그림과 같은 계열)에서 화살촉 부분만 잘라내고
 * (막대 제외), 축(attach 중점→팁) 기준 좌우 대칭성을 실측(0.23% 오차, 거의 완전 대칭)한 뒤
 * '아래쪽 절반 기준'(사용자 선택 B안)을 반대쪽에 그대로 미러링해 완전 대칭 형태로 확정.
 * tip→원점, 진행방향→(0,-1) 정규화(L=1) 후 20점으로 다운샘플.
 * 좌우는 항상 완전 대칭(한쪽만 저장하고 반대쪽은 부호만 뒤집어 그린다 — 구조적으로 안 깨짐).
 * 렌더는 centripetal Catmull-Rom(α=0.5)으로 잇는다(점 간격이 고르지 않아도 출렁이지 않음).
 * tip=(tipX,tipY), d=(dirX,dirY) 진행방향 단위, sw=크기 배수(L=sw*mL). 채움만(테두리 없음). */
// 정규화 좌표(b, s): b=앞끝에서의 진행거리(팁 기준 축길이=1), s=중심축에서의 옆 거리.
// [0]=앞끝 … [13]=가장 넓은 지점 … [19]=축(막대) 붙는 끝.
const ARROW_TRACE: number[][] = [
  [0.0, 0.0],
  [0.0075, 0.0189],
  [0.0244, 0.0322],
  [0.0468, 0.0415],
  [0.2075, 0.0728],
  [0.368, 0.1068],
  [0.5143, 0.1427],
  [0.6639, 0.1874],
  [0.7624, 0.2195],
  [0.8599, 0.256],
  [0.9491, 0.2918],
  [1.0417, 0.3298],
  [1.0847, 0.3499],
  [1.1295, 0.3657],
  [1.1551, 0.3562],
  [1.1463, 0.2982],
  [1.1141, 0.2417],
  [1.0649, 0.1725],
  [1.0224, 0.1125],
  [1.0006, 0.0703],
]
// centripetal Catmull-Rom(α=0.5) → 큐빅 베지어 제어점, L=1(정규화) 기준으로 '모듈 로드 시
// 딱 한 번만' 계산해 둔다. ARROW_TRACE는 고정 상수라 이 결과는 절대 안 바뀐다 — 성능 실측
// 결과 매 렌더마다 이 계산을 새로 하면 화살촉 하나에 ~370µs(옛 폴리곤 대비 88배)가 들어
// 드래그 중(전체 씬이 상태 변경마다 재렌더됨) 체감될 만큼 느려졌다(요구: 버벅임 원인 해결).
// smoothArrowHead는 이 정규화 좌표를 sw*6 배로 스케일만 하고 tip/방향으로 옮기기만 한다.
const ARROW_SEGS_NORM = (() => {
  const n = ARROW_TRACE.length
  const pts = ARROW_TRACE.map(([bn, sn]) => [bn, sn])
  const dist = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5
  const vec = (a: number[], b: number[]) => [b[0] - a[0], b[1] - a[1]]
  const scl = (v: number[], k: number) => [v[0] * k, v[1] * k]
  const add = (...vs: number[][]) => vs.reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0])
  const segs = []
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(i + 2, n - 1)]
    const t0 = 0
    const t1 = t0 + (dist(p0, p1) || 1e-6)
    const t2 = t1 + (dist(p1, p2) || 1e-6)
    const t3 = t2 + (dist(p2, p3) || 1e-6)
    let m1 = add(
      scl(vec(p1, p2), 1 / (t2 - t1)),
      scl(vec(p0, p2), -1 / (t2 - t0)),
      scl(vec(p0, p1), 1 / (t1 - t0)),
    )
    m1 = scl(m1, t2 - t1)
    let m2 = add(
      scl(vec(p2, p3), 1 / (t3 - t2)),
      scl(vec(p1, p3), -1 / (t3 - t1)),
      scl(vec(p1, p2), 1 / (t2 - t1)),
    )
    m2 = scl(m2, t2 - t1)
    const c1 = add(p1, scl(m1, 1 / 3))
    const c2 = add(p2, scl(m2, -1 / 3))
    segs.push([p1, c1, c2, p2])
  }
  return { segs, notch: pts[n - 1] }
})()
// 정준(canonical) 방향(dir=(0,-1), 즉 "위쪽")·L=1 기준 'd' 문자열을 모듈 로드 시 딱 한 번만
// 만든다(P(b,s)=(s,b)로 단순화됨 — dirX=0,dirY=-1,px=1,py=0일 때 수식이 그렇게 떨어진다).
// 성능 실측: 이전엔 매 호출마다 256개 숫자를 문자열로 새로 조립했다(옛 폴리곤 8개 대비 32배) —
// 이게 Catmull-Rom 계산을 hoist한 뒤에도 여전히 옛 방식 대비 ~44배 느렸던 진짜 원인이었다.
// 이제 'd'는 상수이고, 호출마다 하는 일은 transform(translate·rotate·scale) 문자열 하나뿐이다
// — 숫자 4개로 줄어 옛 폴리곤 수준(오차 범위)까지 회복된다(실측: 아래 커밋 로그 참고).
const ARROW_D_CANON = (() => {
  const { segs, notch } = ARROW_SEGS_NORM
  const P = (b: number, s: number) => `${s} ${b}` // 정준 P(b,s) = (s, b) — 위 주석 참고
  let d = `M ${P(0, 0)} `
  segs.forEach(([, c1, c2, p1]) => {
    d += `C ${P(c1[0], c1[1])} ${P(c2[0], c2[1])} ${P(p1[0], p1[1])} `
  })
  d += `L ${P(notch[0], -notch[1])} `
  ;[...segs].reverse().forEach(([p0, c1, c2]) => {
    d += `C ${P(c2[0], -c2[1])} ${P(c1[0], -c1[1])} ${P(p0[0], -p0[1])} `
  })
  d += 'Z'
  return d
})()
/* 표시점 반지름 = 선 굵기 연동. 미리보기 고스트(graph-modal)와 실제 렌더가 같은 값을
   써야 "찍기 전 ≠ 찍은 뒤"로 어긋나지 않는다 — 상수를 양쪽에 두었다가 실제로 어긋났다. */
export function markerRadius(strokeWidth?: number) {
  const sw = finite(strokeWidth) ? strokeWidth : 0.4
  return Math.max(sw * 1.465, 0.564)
}

export function graphMarks(ports: GraphPorts, owner: () => Document) {
  const svg = elementFactory(owner)
  const { EXAM_STYLE, isExamStyle, renderBaseGraphLabel } = ports
  const graphLabelRenderer =
    (obj: Plane | Series) =>
    (text = '', options: LabelOptions = {}) => {
      const settings = {
        parenthesesAreUnits: !obj.graphStyle?.descriptionLayout,
        ...options,
        upright: graphLabelUpright(obj, options.upright ?? (isNameLabel(text) ? true : undefined), text),
        sourceHeight: options.sourceHeight ?? obj.reconstruction?.labelSizeMode === 'source-height',
      }
      if (!isExamStyle(obj)) return renderBaseGraphLabel(text, settings)
      // Measure each font at ONE canonical size. Scaling that same vector label
      // avoids size-dependent canvas glyph metrics changing relative proportions.
      const label = renderBaseGraphLabel(text, {
        ...settings,
        x: 0,
        y: 0,
        size: EXAM_STYLE.label,
        sourceHeight: true,
      })
      if (!label) return label
      const wrap = svg('g', {
        transform: `translate(${options.x || 0} ${options.y || 0}) scale(${(options.size || EXAM_STYLE.label) / EXAM_STYLE.label})`,
      })
      wrap.append(label)
      return wrap
    }
  function smoothArrowHead(
    tipX: number,
    tipY: number,
    dirX: number,
    dirY: number,
    sw: number,
    color: string,
    widthScale = 1,
  ) {
    const L = sw * 6.0 // 전체 크기 배율(비율은 ARROW_TRACE가 고정)
    // 정준 방향(0,-1) → (dirX,dirY)로 돌리는 회전각(도, SVG는 시계방향+). atan2 기준 유도.
    const rotDeg = (Math.atan2(dirY, dirX) * 180) / Math.PI + 90
    const path = svg('path', {
      d: ARROW_D_CANON,
      transform: `translate(${tipX} ${tipY}) rotate(${rotDeg}) scale(${widthScale === 1 ? L : `${L * widthScale} ${L}`})`,
      fill: color,
      stroke: color,
      'stroke-width': 0.15 / 6,
      'stroke-linejoin': 'round',
    })
    return path
  }

  // 축(x/y) 끝 화살촉: 예전엔 각진 폴리곤(appendArrow)이었다 — smoothArrowHead(요구 5, 실사진
  // 추적)로 교체. 호출부(축 렌더)는 그대로 두기 위해 같은 시그니처의 얇은 래퍼로 남긴다.
  function appendArrow(
    g: SVGGElement,
    tipX: number,
    tipY: number,
    dirX: number,
    dirY: number,
    sw: number,
    color: string,
  ) {
    g.appendChild(smoothArrowHead(tipX, tipY, dirX, dirY, sw, color))
  }
  function graphMarker(x: number, y: number, shape: string, size: number, strokeWidth: number, color: string) {
    const node = svg(
      shape === 'circle' || shape === 'open-circle' ? 'circle' : shape === 'square' ? 'rect' : 'path',
    )
    if (shape === 'circle' || shape === 'open-circle') {
      node.setAttribute('cx', String(x))
      node.setAttribute('cy', String(y))
      node.setAttribute('r', String(size))
    } else if (shape === 'square') {
      node.setAttribute('x', String(x - size))
      node.setAttribute('y', String(y - size))
      node.setAttribute('width', String(size * 2))
      node.setAttribute('height', String(size * 2))
    } else
      node.setAttribute(
        'd',
        shape === 'cross'
          ? `M ${x - size} ${y - size} L ${x + size} ${y + size} M ${x - size} ${y + size} L ${x + size} ${y - size}`
          : `M ${x - size} ${y} L ${x + size} ${y} M ${x} ${y - size} L ${x} ${y + size}`,
      )
    node.setAttribute(
      'fill',
      shape === 'open-circle' ? '#fff' : shape === 'circle' || shape === 'square' ? color : 'none',
    )
    node.setAttribute('stroke', color)
    node.setAttribute('stroke-width', String(strokeWidth))
    node.setAttribute('data-graph-marker', shape)
    return node
  }

  return { ...ports, svg, graphLabelRenderer, smoothArrowHead, appendArrow, graphMarker }
}
export type GraphContext = ReturnType<typeof graphMarks>
