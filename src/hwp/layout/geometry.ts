import { parse, type LayoutDocument, type Column } from './native'

export const HWP_PER_MM = 7200 / 25.4

export const mmUnits = (mm: number) => Math.round((mm * 7200) / 25.4)

// 지금 구역의 한 단 폭(HWPUNIT). 표·그림이 넘는지 볼 때와 표를 맞출 때 쓴다.
export function columnWidth(doc: Pick<LayoutDocument, 'getPageDef' | 'getColumnDef'>, section = 0) {
  const page = parse(doc.getPageDef(section)),
    columns = parse(doc.getColumnDef(section)) || {}
  const count = Math.max(1, columns.columnCount || 1),
    gap = columns.spacing || 0
  return Math.floor(
    (page.width - page.marginLeft - page.marginRight - (page.marginGutter || 0) - (count - 1) * gap) / count,
  )
}

// 단 오른쪽에서 4px까지는 같은 단의 글자·그림으로 취급한다.
export function columnAt(columns: readonly Column[]) {
  return (x: number) => {
    const i = columns.findIndex((c) => x < c.x + c.width + 4)
    return i < 0 ? columns.length - 1 : i
  }
}
