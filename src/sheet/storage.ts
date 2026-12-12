import { draftSession, type DraftModel, type DraftSession } from './application/draft'
import { browserDraftRepository, type DraftSources } from './infrastructure/draft'

// 기존 편집기의 자료와 표시 함수를 한 번만 연결한다. 저장 규칙은 화면 요소를 참조하지 않는다.
export function createSheetStorage(
  sources: DraftSources,
  model: DraftModel,
  events: Omit<DraftSession, 'now' | 'schedule' | 'warn'>,
) {
  const store = browserDraftRepository(sources, {
    get indexedDB() { return window.indexedDB },
    temporary: () => window.localStorage,
    persist: () => navigator.storage?.persist?.(),
  })
  return draftSession(store, model, {
    ...events,
    now: Date.now,
    warn: (message, error) => console.warn(message, error),
    schedule(delay, run) {
      const timer = window.setTimeout(run, delay)
      return () => window.clearTimeout(timer)
    },
  }, sources.demo)
}
