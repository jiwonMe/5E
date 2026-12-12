import { nativeCall, runSync } from '../../shared/application/effect'
import * as Effect from 'effect/Effect'
import { safeSvg } from '../../../assets/exampool/sheet/svg-safe.js'

// rhwp에서 빌린 편집 중 문서와 HWPX로 연 임시 문서의 소유권을 구분한다.
interface Renderable {
  renderPageSvg(page: number): string
}

interface PageDocument extends Renderable {
  pageCount(): number
  getPageDef(section: number): string | { width: number; height: number }
}

interface SheetDocument extends PageDocument {
  free(): void
}

export interface LayoutDocument extends PageDocument {
  getPageInfo(page: number): string | { sectionIndex?: number }
}

export interface Metrics {
  withPortableMetrics?(draw: () => string): string
}

export interface PrintEngine extends Metrics {
  borrowDocumentHandle(): LayoutDocument
}

declare const sanitized: unique symbol
export type PageSvg = string & { readonly [sanitized]: true }

export interface SheetPages {
  readonly widthMm: number
  readonly heightMm: number
  readonly pages: readonly PageSvg[]
}

// 보조 측정이 켜진 편집기에서도 SVG를 그리는 동안만 이식 가능한 글자 폭을 쓴다.
// 클립과 참조를 함께 바꿔 같은 문서의 다른 쪽이나 옆 문항의 정의를 가리키지 않게 한다.
function renderPage(
  metrics: Metrics,
  doc: Renderable,
  page: number,
  prefix: string,
  fitPaper: boolean,
): PageSvg {
  const draw = () => doc.renderPageSvg(page)
  const raw = metrics.withPortableMetrics ? metrics.withPortableMetrics(draw) : draw()
  const svg = safeSvg(raw)
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${prefix}${id})`)
    .replace(/(xlink:href|href)="#([^"]+)"/g, (_, attr, id) => `${attr}="#${prefix}${id}"`)
  // 한글 편집기에서만 종이의 CSS 크기를 사용한다. 카드와 시트는 원래 치수가 필요하다.
  return (
    fitPaper
      ? svg
          .replace(/<svg\b([^>]*)\swidth="[^"]*"/, '<svg$1')
          .replace(/<svg\b([^>]*)\sheight="[^"]*"/, '<svg$1')
      : svg
  ) as PageSvg
}

let sheetSequence = 0

export function sheetPageSvg(metrics: Metrics, doc: Renderable, page: number, questionPart?: number) {
  const prefix = questionPart == null ? `u${++sheetSequence}-` : `q${questionPart}-`
  return renderPage(metrics, doc, page, prefix, false)
}

export function nativePageSvg(engine: PrintEngine, doc: LayoutDocument, page: number) {
  return renderPage(engine, doc, page, `p${page + 1}-`, true)
}

export function paperSize(doc: PageDocument, section: number) {
  const raw = doc.getPageDef(section)
  const size = typeof raw === 'string' ? (JSON.parse(raw) as { width: number; height: number }) : raw
  if (!(size?.width > 0 && size.height > 0)) throw new Error('용지 크기를 읽지 못했습니다.')
  return size
}

// 학교 양식 견본과 최종 시험지는 같은 문서 읽기·쪽 그리기·해제 순서를 따른다.
// 미리보기 호출자가 rhwp 오류를 직접 분류하므로 원래 예외를 그대로 전달한다.
export function renderSheetPages(metrics: Metrics, open: () => SheetDocument): SheetPages {
  const job = Effect.acquireUseRelease(
    nativeCall(open),
    (doc) =>
      nativeCall(() => {
        const { width, height } = paperSize(doc, 0)
        const pages = Array.from({ length: doc.pageCount() }, (_, i) => sheetPageSvg(metrics, doc, i))
        return { pages, widthMm: width / (7200 / 25.4), heightMm: height / (7200 / 25.4) }
      }),
    (doc) => Effect.sync(() => doc.free()),
  )
  return runSync(job)
}
