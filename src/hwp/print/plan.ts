import { nativePageSvg, paperSize, type LayoutDocument, type PageSvg, type PrintEngine, type SheetPages } from './pages'

export type PrintPlan = {
  readonly title: string
  readonly css: string
  readonly pages: readonly { svg: PageSvg; className: string }[]
  readonly message: string
}

type Paper = readonly [width: number, height: number]
const a4: Paper = [210, 297]
const mm = (n: number) => `${n.toFixed(1)}mm`
const paperText = ([w, h]: Paper) => `${mm(w)} ${mm(h)}`
const pageStyle = (paper: Paper) => `@page{size:${paperText(paper)};margin:0}html,body{margin:0}`

// getPageDef는 쪽 번호가 아닌 구역 번호를 받는다. 같은 구역은 한 번만 읽는다.
function sectionPapers(doc: LayoutDocument, count: number) {
  const sections = new Map<number, Paper | null>()
  function get(section: number) {
    if (!sections.has(section)) {
      try {
        const { width, height } = paperSize(doc, section)
        sections.set(section, [width / 7200 * 25.4, height / 7200 * 25.4])
      } catch {
        sections.set(section, null)
      }
    }
    return sections.get(section)
  }
  return Array.from({ length: count }, (_, i) => {
    let section = 0
    try {
      const data = doc.getPageInfo(i)
      const info = typeof data === 'string' ? JSON.parse(data) as { sectionIndex?: number } : data
      if (typeof info?.sectionIndex === 'number' && Number.isInteger(info.sectionIndex)) section = info.sectionIndex
    } catch { /* 쪽 정보를 못 읽으면 첫 구역의 용지로 인쇄한다. */ }
    return get(section) ?? get(0) ?? a4
  })
}

export function nativePlan(engine: PrintEngine, pdf: boolean): PrintPlan | null {
  const doc = engine.borrowDocumentHandle()
  const count = doc.pageCount()
  if (!count) return null
  const sizes = sectionPapers(doc, count)
  const kinds = new Map<string, string>()
  const rules: string[] = []
  const pages = sizes.map((size, i) => {
    const key = paperText(size)
    let name = kinds.get(key)
    if (!name) {
      name = `paper${kinds.size}`
      kinds.set(key, name)
      rules.push(`@page ${name}{size:${key};margin:0}.${name}{page:${name};width:${mm(size[0])};height:${mm(size[1])}}`)
    }
    return { svg: nativePageSvg(engine, doc, i), className: `p ${name}` }
  })
  return {
    title: '시험지', pages,
    css: pageStyle(sizes[0]) + '.p{break-after:page;overflow:hidden}' + rules.join('') + '.p svg{width:100%;height:100%;display:block}',
    message: `${count}쪽 인쇄 창을 열었습니다${pdf ? ' · 인쇄 창에서 「PDF로 저장」을 고르세요' : ''}.`,
  }
}

// 출제 시트의 A4 축소는 용지만 바꾼다. 다시 조판하면 줄바꿈·그림 위치가 달라진다.
export function sheetPlan(drawn: SheetPages, title: string, fit: 'A4' | null): PrintPlan {
  const shrink = fit === 'A4' && drawn.widthMm > 211
  const size: Paper = shrink ? a4 : [drawn.widthMm, drawn.heightMm]
  const note = shrink ? ` · A4로 ${Math.round(210 / drawn.widthMm * 100)}% 줄임` : fit === 'A4' ? ' · 이미 A4라 그대로' : ''
  return {
    title,
    pages: drawn.pages.map(svg => ({ svg, className: 'p' })),
    css: pageStyle(size) + `.p{width:${mm(size[0])};height:${mm(size[1])};page-break-after:always;overflow:hidden}.p svg{display:block;width:100%;height:100%}`,
    message: `${drawn.pages.length}쪽 인쇄 창을 열었습니다${note} · PDF는 인쇄 창에서 「PDF로 저장」을 고르세요.`,
  }
}
