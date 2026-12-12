export const SVG_NS = 'http://www.w3.org/2000/svg'

// 장면과 내보내기는 같은 독립 SVG 노드를 즉시 받아야 한다. 곡선은 기호를 놓기 전에
// 실제 경로의 길이도 잰다. 문서는 도형을 그리는 시점에만 사용한다.
export function elementFactory(owner: () => Document) {
  return function svg<Tag extends keyof SVGElementTagNameMap>(
    tag: Tag,
    attrs?: Record<string, number | string | undefined>,
  ): SVGElementTagNameMap[Tag] {
    const el = owner().createElementNS(SVG_NS, tag)
    if (attrs) for (const key in attrs) el.setAttribute(key, String(attrs[key]))
    return el
  }
}

export type ElementFactory = ReturnType<typeof elementFactory>
export const svg = elementFactory(() => document)
