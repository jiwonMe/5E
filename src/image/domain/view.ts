export type Page = {
  id: string
  name: string
  meta?: { examLink?: unknown; examRevisionId?: string }
}
export type PageTab = Pick<Page, 'id' | 'name'> & { linked: boolean }

export const tabFor = ({ id, name, meta }: Page): PageTab => ({
  id,
  name,
  linked: Boolean(meta?.examLink && meta?.examRevisionId),
})

// 저장소는 제자리에서 바뀐다. 장면 안의 물체가 움직일 때는 같은 탭 목록을 돌려준다.
export function pageSelector() {
  let previous: readonly PageTab[] = []
  return ({ pages = [] }: { pages?: Page[] }) => {
    if (
      previous.length !== pages.length ||
      pages.some(({ id, name, meta }, index) => {
        const tab = previous[index]
        return id !== tab.id || name !== tab.name || Boolean(meta?.examLink && meta?.examRevisionId) !== tab.linked
      })
    )
      previous = pages.map(tabFor)
    return previous
  }
}

export type LockMode = 'free' | 'coordinate' | 'current'
export const lockLabels = { free: '자유 이동', current: '현재 위치 고정', coordinate: '기준 좌표 고정' }
export const gridInterval = (input: number) => Math.max(1, input || 10)
export const zoomShortcut = (key: string, mac: boolean) =>
  (mac
    ? key.replace('Shift+', '⇧').replace('Mod+', '⌘').replace('=', '+')
    : key.replace('Mod+', 'Ctrl+').replace('+=', '++')
  ).replace(/-$/, '−')
