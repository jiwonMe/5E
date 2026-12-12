export const toolTitles = {
  V: '선택 (V)',
  rotate: '회전 (R)',
  'tool-cut-merged': '자르기 도구',
  O: '타원 (O)',
  Y: '직각삼각형 (Y)',
  RECT: '사각형 (S)',
  L: '직선 (L)',
  P: '꺾은선 (P)',
  C: '곡선 (C)',
  F: '자유 그리기 (D)',
  'tool-text-merged': '텍스트 / 라벨러',
  T: '텍스트 (T)',
  labeler: '지시선 라벨 (Shift+T)',
  'tool-angle-merged': '각도 / 직각',
  node: '점 (N)',
} as const
export type ToolName = keyof typeof toolTitles

export function OptionIcon({ name, merged = false }: { name: string; merged?: boolean }) {
  switch (name) {
    case 'T':
      return (
        <svg
          className={merged ? 'tool-ico' : undefined}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="4" y1="5" x2="16" y2="5" />
          <line x1="10" y1="5" x2="10" y2="16" />
        </svg>
      )
    case 'LABELER':
      return (
        <svg className={merged ? 'tool-ico' : undefined} viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 17 L10 8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="3" cy="17" r="1.4" fill="currentColor" />
          <text
            x="13.5"
            y="8.5"
            fontSize="9"
            fontFamily="serif"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="currentColor"
          >
            ㉠
          </text>
        </svg>
      )
    case 'ARC':
      return (
        <svg className={merged ? 'tool-ico' : undefined} viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 16 L4 5 M4 16 L15 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 16 A4 4 0 0 0 4 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <text x="8.8" y="12.8" fontSize="6" fontFamily="serif" fill="currentColor">
            θ
          </text>
        </svg>
      )
    case 'RIGHTANGLE':
      return (
        <svg className={merged ? 'tool-ico' : undefined} viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M5 4 L5 15 L16 15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 11 L9 11 L9 15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'CROP':
      return (
        <svg
          className={merged ? 'tool-ico' : undefined}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="5" cy="14" r="2.2" />
          <circle cx="5" cy="6" r="2.2" />
          <line x1="6.9" y1="12.8" x2="17" y2="5" />
          <line x1="6.9" y1="7.2" x2="17" y2="15" />
        </svg>
      )
    case 'DELAYED_CUT':
      return (
        <svg
          className={merged ? 'tool-ico' : undefined}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="5" cy="14" r="2.2" />
          <circle cx="5" cy="6" r="2.2" />
          <line x1="6.9" y1="12.8" x2="17" y2="5" />
          <line x1="6.9" y1="7.2" x2="17" y2="15" />
          <circle cx="14.8" cy="14.2" r="3.1" fill="var(--bg-panel, #fff)" />
          <path d="M14.8 12.7v1.7l1.1.7" />
        </svg>
      )
    case 'ERASE':
      return (
        <svg
          className={merged ? 'tool-ico' : undefined}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M8.2 15.5 L3.5 10.8 L10.8 3.5 L15.5 8.2 Z" />
          <line x1="7" y1="15.5" x2="16.5" y2="15.5" />
          <line x1="6.2" y1="8.1" x2="10.9" y2="12.8" />
        </svg>
      )
    default:
      return null
  }
}

export function DrawingIcon({ name, tool }: { name: ToolName; tool: string }) {
  switch (name) {
    case 'V':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 3 L4 15.5 L7.5 12 L9.8 16.5 L11.7 15.6 L9.4 11.2 L14.5 11 Z" />
        </svg>
      )
    case 'rotate':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 5.5 A6.5 6.5 0 1 0 16.5 10" />
          <polyline points="14,3 16.5,5.5 14,8" />
        </svg>
      )
    case 'tool-cut-merged':
      return ['CROP', 'DELAYED_CUT', 'ERASE'].includes(tool) ? (
        <OptionIcon name={tool} merged />
      ) : (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="5" cy="14" r="2.2" />
          <circle cx="5" cy="6" r="2.2" />
          <line x1="6.9" y1="12.8" x2="17" y2="5" />
          <line x1="6.9" y1="7.2" x2="17" y2="15" />
        </svg>
      )
    case 'O':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <ellipse cx="10" cy="10" rx="7" ry="5" />
        </svg>
      )
    case 'Y':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4.5 4 L4.5 15.5 L16 15.5 Z" />
        </svg>
      )
    case 'RECT':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3.5" y="5.5" width="13" height="9" />
        </svg>
      )
    case 'L':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="4.5" y1="15.5" x2="15.5" y2="4.5" />
          <circle cx="4.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="4.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'P':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="3.5,14 7.5,6.5 12,12.5 16.5,5.5" />
        </svg>
      )
    case 'C':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3.5,14 C5,4 9,4 10,10 S15,16 16.5,6" />
        </svg>
      )
    case 'F':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3.5 13 C5 7 7 6 8.5 9.5 S11.5 15.5 13.5 11 C14.5 8.8 16 9 16.5 11" />
        </svg>
      )
    case 'tool-text-merged':
      return ['T', 'LABELER'].includes(tool) ? (
        <OptionIcon name={tool} merged />
      ) : (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="4" y1="5" x2="16" y2="5" />
          <line x1="10" y1="5" x2="10" y2="16" />
        </svg>
      )
    case 'T':
      return (
        <svg
          className="tool-ico"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="4" y1="5" x2="16" y2="5" />
          <line x1="10" y1="5" x2="10" y2="16" />
        </svg>
      )
    case 'labeler':
      return (
        <svg className="tool-ico" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 17 L10 8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="3" cy="17" r="1.4" fill="currentColor" />
          <text
            x="13.5"
            y="8.5"
            fontSize="9"
            fontFamily="serif"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="currentColor"
          >
            ㉠
          </text>
        </svg>
      )
    case 'tool-angle-merged':
      return ['ARC', 'RIGHTANGLE'].includes(tool) ? (
        <OptionIcon name={tool} merged />
      ) : (
        <svg className="tool-ico" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 16 L4 5 M4 16 L15 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 16 A4 4 0 0 0 4 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <text x="8.8" y="12.8" fontSize="6" fontFamily="serif" fill="currentColor">
            θ
          </text>
        </svg>
      )
    case 'node':
      return (
        <svg className="tool-ico" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="3" fill="currentColor" stroke="none" />
        </svg>
      )
  }
}
