import { createPortal } from 'react-dom'

export interface Preview {
  host: HTMLElement
  title: string
  src?: string
  loaded?(): void
  combined?: boolean
  error?: boolean
}
export interface Reference {
  card: HTMLElement
  id: string
  move(direction: 'earlier' | 'later'): void
}

// 미리보기의 배율·스크롤·주석은 이미지 엔진이 관리한다. 카드의 내용은 작업실 트리에 둔다.
export function PreviewCard({ preview }: { preview: Preview | null }) {
  if (!preview) return null
  const { host, title, src, loaded, combined, error } = preview
  return createPortal(
    <>
      <header className="ai-image-card-head">
        <strong title={combined ? '위치별 코멘트는 위 목록에서 개별 원본을 선택해 작성하세요.' : undefined}>
          {error ? '연결 미리보기를 불러오지 못했습니다. 개별 원본을 선택해 주세요.' : title}
        </strong>
      </header>
      <div className="ai-preview-stage">
        <img alt={title} src={src} onLoad={loaded} />
      </div>
    </>,
    host,
  )
}

export function ReferenceOrder({ items }: { items: readonly Reference[] }) {
  return items.map(({ card, id, move }) =>
    createPortal(
      <div className="ai-reference-order-controls" data-ai-reference-order-controls="" hidden={items.length < 2}>
        <button type="button" data-ai-reference-move="earlier" onClick={() => move('earlier')}>
          앞으로
        </button>
        <button type="button" data-ai-reference-move="later" onClick={() => move('later')}>
          뒤로
        </button>
      </div>,
      card,
      id,
    ),
  )
}
