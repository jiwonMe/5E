import type { Item, SceneState } from './model'

// Safari가 큰 data URL을 포인터가 움직일 때마다 다시 해독하지 않도록 한다.
// 편집 장면에만 쓰고 파일 저장과 내보내기에는 원래 주소를 남긴다.
function liveSources(s: SceneState) {
  const live = new Set<string>()
  const collect = (items?: Item[]) => {
    if (!Array.isArray(items)) return
    for (const item of items) {
      if (item && typeof item === 'object' && 'src' in item && typeof item.src === 'string') live.add(item.src)
    }
  }
  collect(s.objects)
  if (Array.isArray(s.pages)) {
    for (const page of s.pages) if (page?.id !== s.activePageId) collect(page?.objects)
  }
  if (s.imageEditSession?.src) live.add(s.imageEditSession.src)
  return live
}

export function imageCache() {
  const entries = new Map<string, { url: string; generation: number }>()
  let generation = 0
  let previous: SceneState['pages']
  function resolve(src: string) {
    if (typeof src !== 'string' || src.length < 2048 || !/^data:image\/[\w.+-]+;base64,/.test(src)) return src
    let entry = entries.get(src)
    if (!entry) {
      try {
        const binary = atob(src.slice(src.indexOf(',') + 1))
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        const blob = new Blob([bytes], { type: src.slice(5, src.indexOf(';')) })
        entry = { url: URL.createObjectURL(blob), generation }
        entries.set(src, entry)
      } catch {
        return src
      }
    }
    entry.generation = generation
    return entry.url
  }
  function begin(state: SceneState) {
    generation++
    const replaced = previous !== state.pages
    previous = state.pages
    if (!replaced && generation % 25 !== 0) return
    // 되돌리기를 위해 최근 50번 안에 쓰인 주소는 문서가 교체되기 전까지 유지한다.
    const crowded = entries.size > 24
    let live: Set<string> | undefined
    for (const [src, entry] of entries) {
      const stale = generation - entry.generation > 50
      if (!replaced && !stale) continue
      if (!(stale && crowded)) {
        live ??= liveSources(state)
        if (live.has(src)) continue
      }
      URL.revokeObjectURL(entry.url)
      entries.delete(src)
    }
  }
  function clear() {
    for (const entry of entries.values()) URL.revokeObjectURL(entry.url)
    entries.clear()
    previous = undefined
  }
  return { resolve, begin, clear }
}
