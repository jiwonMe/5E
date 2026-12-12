import type { CSSProperties } from 'react'
import { runSync } from 'effect/Effect'
import type { Actions } from './actions'
import type { Arrangement } from './model'
import { show } from './sections'

const buttons = [
  { key: 'left', label: '왼쪽 맞춤', text: '왼쪽 맞춤', order: 1,
    icon: <><line x1="3.5" y1="3" x2="3.5" y2="17"/><rect x="6" y="5" width="10" height="3.5" rx=".6"/><rect x="6" y="11.5" width="6" height="3.5" rx=".6"/></> },
  { key: 'hcenter', label: '가로 가운데 맞춤', text: '가로 가운데', order: 3,
    icon: <><line x1="10" y1="2.5" x2="10" y2="17.5"/><rect x="4" y="5" width="12" height="3.5" rx=".6"/><rect x="6.5" y="11.5" width="7" height="3.5" rx=".6"/></> },
  { key: 'right', label: '오른쪽 맞춤', text: '오른쪽 맞춤', order: 5,
    icon: <><line x1="16.5" y1="3" x2="16.5" y2="17"/><rect x="4" y="5" width="10" height="3.5" rx=".6"/><rect x="8" y="11.5" width="6" height="3.5" rx=".6"/></> },
  { key: 'top', label: '위 맞춤', text: '위 맞춤', order: 2,
    icon: <><line x1="3" y1="3.5" x2="17" y2="3.5"/><rect x="5" y="6" width="3.5" height="10" rx=".6"/><rect x="11.5" y="6" width="3.5" height="6" rx=".6"/></> },
  { key: 'vcenter', label: '세로 가운데 맞춤', text: '세로 가운데', order: 4,
    icon: <><line x1="2.5" y1="10" x2="17.5" y2="10"/><rect x="5" y="4" width="3.5" height="12" rx=".6"/><rect x="11.5" y="6.5" width="3.5" height="7" rx=".6"/></> },
  { key: 'bottom', label: '아래 맞춤', text: '아래 맞춤', order: 6,
    icon: <><line x1="3" y1="16.5" x2="17" y2="16.5"/><rect x="5" y="4" width="3.5" height="10" rx=".6"/><rect x="11.5" y="8" width="3.5" height="6" rx=".6"/></> },
  { key: 'h', label: '가로 간격 같게', text: '가로 간격 같게', order: 7,
    icon: <><line x1="2.5" y1="3" x2="2.5" y2="17"/><line x1="17.5" y1="3" x2="17.5" y2="17"/><rect x="8" y="6" width="4" height="8" rx=".6"/></> },
  { key: 'v', label: '세로 간격 같게', text: '세로 간격 같게', order: 7,
    icon: <><line x1="3" y1="2.5" x2="17" y2="2.5"/><line x1="3" y1="17.5" x2="17" y2="17.5"/><rect x="6" y="8" width="8" height="4" rx=".6"/></> },
] as const

export function Arrange({ selection, actions }: { selection: Arrangement, actions: Actions }) {
  const { units, total, text } = selection
  const single = units === 1
  return <details open className="insp-section insp-section-arrange" data-insp-arrange="" style={show(units > 0)}>
    <summary className="insp-summary">{single ? '종이에 맞춤' : '정렬'}</summary>
    <div className="insp-body insp-arrange">
      <p className="insp-arrange-count" data-arrange-count="" style={show(total > 1)}>
        <b>{total}개</b>{text.slice(String(total).length + 1)}
      </p>
      <div className="insp-arrange-bar" role="group" aria-label="정렬">
        {buttons.map(button => {
          const { key, order } = button
          const spacing = key === 'h' || key === 'v'
          const center = key === 'hcenter' || key === 'vcenter'
          const title = single && center ? '종이 ' + button.text + '로' : button.label
          const visible = spacing ? units >= 3 : !single || center
          return <button type="button" key={key} className="insp-arrange-btn"
            data-align={spacing ? undefined : key} data-distribute={spacing ? key : undefined}
            data-arrange-spacing={spacing ? '' : undefined} title={title} aria-label={title}
            style={{ ...show(visible), '--detail-order': order } as CSSProperties}
            onClick={() => runSync(actions.arrange(key, spacing))}>
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"
              strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">{button.icon}</svg>
            <span className="insp-arrange-text">{button.text}</span><kbd className="insp-key" hidden />
          </button>
        })}
      </div>
    </div>
  </details>
}
