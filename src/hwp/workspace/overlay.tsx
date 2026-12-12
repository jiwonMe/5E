import type { ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

// 편집기 밖에서도 여는 일회성 대화상자다. 닫고 이벤트를 해제한 뒤 조판 명령에 선택값을 넘긴다.
export function openOverlay<A>(doc: Document, content: (finish: (value: A) => void) => ReactNode) {
  return new Promise<A>(resolve => {
    const root = createRoot(doc.createDocumentFragment())
    const finish = (value: A) => {
      root.unmount()
      resolve(value)
    }
    flushSync(() => root.render(createPortal(content(finish), doc.body)))
  })
}
