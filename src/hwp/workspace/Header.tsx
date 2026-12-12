import { Fragment, memo } from 'react'

const menuItems = [
  ['new', '새 시험지'],
  ['open-hwp', '한글 파일 열기…'],
  ['open-project', '프로젝트 열기… (.5e)'],
  ['open-exampool', 'ExamPool 시험지 열기…'],
  ['open-png', '그림 원본 열기'],
  ['save', '프로젝트 저장 (.5e)'],
  ['export-hwpx', '한글 저장 (.hwpx)'],
  ['export-hwp', '한글 저장 (.hwp)'],
  ['export-png', '선택 그림 PNG 저장'],
  ['demo', '연동 예시 열기'],
  ['restore', '자동 저장 이어서'],
] as const

type Action = typeof menuItems[number][0] | 'undo' | 'redo' | 'structure-lock' | 'close'
  | 'confirm-placement' | 'cancel-placement'
export type HeaderCommands = {
  action: (name: Action, label?: string) => void
  menu: (trigger: HTMLButtonElement, open: boolean) => void
}
type MenuProps = { menuOpen: boolean; disabled: boolean; canRestore: boolean; separate: boolean; commands: HeaderCommands }

function FileMenu({ menuOpen, disabled, canRestore, separate, commands }: MenuProps) {
  return <div className="exam-menu">
    <button type="button" data-exam-menu="file" aria-haspopup="menu" aria-expanded={menuOpen}
      aria-controls="exam-file-menu" disabled={disabled} onClick={event => commands.menu(event.currentTarget, !menuOpen)}>
      파일 <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round">
        <path d="m6 8 4 4 4-4"/>
      </svg>
    </button>
    <div id="exam-file-menu" className="exam-menu-popup" role="menu" hidden={!menuOpen}>
      {menuItems.map(([action, label]) => <Fragment key={action}>
        {(action === 'save' || action === 'demo') && <div className="exam-menu-divider" role="separator"/>}
        <button type="button" role="menuitem" data-exam-action={action} disabled={disabled} onClick={() => commands.action(action, label)}
          hidden={(action === 'restore' && !canRestore) || (action === 'open-png' && separate)}>
          {label}
        </button>
      </Fragment>)}
    </div>
  </div>
}

type ButtonProps = Pick<MenuProps, 'disabled' | 'commands'>

function History({ disabled, commands, redo = false }: ButtonProps & { redo?: boolean }) {
  const action = redo ? 'redo' : 'undo'
  return <button type="button" className="exam-history" disabled={disabled}
    data-exam-action={action} onClick={() => commands.action(action)} title={redo ? '다시 실행 (⇧⌘Z)' : '실행 취소 (⌘Z)'}
    aria-label={redo ? '다시 실행' : '실행 취소'}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={redo ? 'm15 14 5-5-5-5' : 'M9 14 4 9l5-5'}/>
      <path d={redo ? 'M20 9H9a5 5 0 0 0 0 10h3' : 'M4 9h11a5 5 0 0 1 0 10h-3'}/>
    </svg>
  </button>
}

function StructureLock({ disabled, locked, commands }: ButtonProps & { locked: boolean }) {
  return <button type="button" className="structure-lock" data-exam-action="structure-lock" disabled={disabled}
    onClick={() => commands.action('structure-lock')}
    aria-pressed={locked} title="구조 잠금 · 켜면 글만 고치고, 끄면 표·그림의 크기와 틀도 고칩니다">
    {['lock-on', 'lock-off'].map(icon =>
      <svg key={icon} className={icon} viewBox="0 0 16 16" width="14" height="14" fill="none"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.5" y="7" width="9" height="6.5" rx="1.2"/>
        <path d={icon === 'lock-on' ? 'M5.5 7V5a2.5 2.5 0 0 1 5 0v2' : 'M5.5 7V5a2.5 2.5 0 0 1 4.8-1'}/>
      </svg>
    )}구조 잠금
  </button>
}

export type Brand = { logoPath: string; apps: readonly (readonly [string, string])[]; separate: boolean }
type HeaderProps = MenuProps & Brand & {
  editing: boolean
  locked: boolean
  collapsed: boolean
  onCollapse: (collapsed: boolean) => void
}

export const Header = memo(function Header({
  logoPath, apps, editing, locked, collapsed, onCollapse, ...menu
}: HeaderProps) {
  const toggle = collapsed ? '왼쪽 칸 펴기' : '왼쪽 칸 접기'
  const { disabled } = menu
  return <div className="exam-topbar">
    <div className="exam-top-cell">
      <button type="button" className="exam-panel-toggle" data-exam-panel=""
        disabled={disabled} aria-pressed={!collapsed} aria-label={toggle} title={toggle}
        onClick={() => onCollapse(!collapsed)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
          strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2"/>
          <path className="exam-panel-fill" d="M3.8 4.8h5.2v14.4H3.8z"/>
          <path d="M9 4v16"/>
        </svg>
      </button>
      <span className="exam-brand app-brand" title="5E_hwp · 조판">
        <b className="app-brand-mark">
          <svg className="logo5e" viewBox="11.8 20.9 163.2 104.7" aria-hidden="true"
            style={{ display: 'inline-block', width: '1.36em', height: '.8725em', verticalAlign: '-.18em',
              fill: 'currentColor', overflow: 'visible' }}>
            <path d={logoPath}/>
          </svg>
        </b>
        <span className="app-brand-name">_hwp</span>
      </span>
    </div>
    <div className="exam-heading">
      <nav className="app-switch" aria-label="5E 프로그램">
        {apps.filter(([key]) => key !== 'hwp').map(([key, title]) =>
          <button key={key} type="button" className="app-switch-btn" data-app-switch={key}
            disabled={editing} title={title}>{key}</button>)}
      </nav>
      <span className="exam-top-sep" aria-hidden="true"/>
      <History disabled={disabled} commands={menu.commands}/>
      <History disabled={disabled} commands={menu.commands} redo/>
      <span className="exam-top-sep" aria-hidden="true"/>
      <span className="exam-top-sep exam-modes-sep" aria-hidden="true"/>
      <span className="exam-mode-host"/>
      <nav className="exam-actions" aria-label="시험지 작업">
        <FileMenu {...menu}/>
        <StructureLock disabled={disabled} locked={locked} commands={menu.commands}/>
        <a className="exam-bug" href="https://5e.ai.kr/bug/" target="_blank" rel="noopener noreferrer"
          title="5E CS Center · 버그 신고 (새 탭)" aria-label="5E CS Center · 버그 신고 (새 탭)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true">
            <path d="M9 7V5a3 3 0 0 1 6 0v2M8 7h8v8a4 4 0 0 1-8 0zM12 8v11M5 9h3M16 9h3M4 14h4M16 14h4M6 20l3-3M15 17l3 3M6 4l3 3M15 7l3-3"/>
          </svg>
        </a>
        {/* escape-layers가 편집기 자체의 Esc 동작을 가로채지 않도록 프로그램 이름까지 붙인다. */}
        <button type="button" className="exam-close" data-exam-action="close" disabled={disabled}
          onClick={() => menu.commands.action('close')}
          title="닫기 · 그림 편집기로 돌아가기 (Esc)" aria-label="5E_hwp 닫기">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
            strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18"/>
          </svg>
        </button>
      </nav>
    </div>
  </div>
})
