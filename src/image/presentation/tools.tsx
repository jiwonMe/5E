import { useChooser } from './chooser'
import { LiteActions } from './lite'
import { useEditor, useImageValue } from './session'
import { useToolSection } from './view'
import { DrawingIcon, OptionIcon, toolTitles } from './icons'
import { PanelHeading } from './panels'
function DrawingTools() {
  const { collapsed, toggle, section } = useToolSection('', false)
  const ports = useEditor()
  const tool = useImageValue((s) => s.activeTool, '')
  const { active, trigger, menu } = useChooser(tool)
  return (
    <div className={collapsed ? 'tool-section is-collapsed' : 'tool-section'} ref={section}>
      <div className="tool-section-header" onClick={toggle}>
        {'공통 도구 '}
        <span className="toggle-icon">▾</span>
      </div>
      <div className="tool-section-body">
        <button
          className={active === 'V' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="V"
          data-lite-label="선택"
          title={toolTitles['V']}
          onClick={() => ports?.selectTool('V')}
        >
          <kbd>
            <DrawingIcon name="V" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'rotate' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="rotate"
          data-lite-label="회전"
          title={toolTitles['rotate']}
          onClick={() => ports?.selectTool('rotate')}
        >
          <kbd>
            <DrawingIcon name="rotate" tool={tool} />
          </kbd>
        </button>
        <button
          {...trigger('cut')}
          type="button"
          id="tool-cut-merged"
          data-lite-label="자르기"
          aria-haspopup="true"
          title={toolTitles['tool-cut-merged']}
          aria-label="자르기, 지연 자르기, 지우개 선택"
        >
          <kbd>
            <DrawingIcon name="tool-cut-merged" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'O' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="O"
          title={toolTitles['O']}
          onClick={() => ports?.selectTool('O')}
        >
          <kbd>
            <DrawingIcon name="O" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'Y' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="Y"
          title={toolTitles['Y']}
          onClick={() => ports?.selectTool('Y')}
        >
          <kbd>
            <DrawingIcon name="Y" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'RECT' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="RECT"
          title={toolTitles['RECT']}
          onClick={() => ports?.selectTool('RECT')}
        >
          <kbd>
            <DrawingIcon name="RECT" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'L' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="L"
          data-lite-label="선"
          title={toolTitles['L']}
          onClick={() => ports?.selectTool('L')}
        >
          <kbd>
            <DrawingIcon name="L" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'P' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="P"
          data-lite-label="꺾은선"
          title={toolTitles['P']}
          aria-label="꺾은선 (P)"
          onClick={() => ports?.selectTool('P')}
        >
          <kbd>
            <DrawingIcon name="P" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'C' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="C"
          title={toolTitles['C']}
          onClick={() => ports?.selectTool('C')}
        >
          <kbd>
            <DrawingIcon name="C" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'F' ? 'tool-btn is-active' : 'tool-btn'}
          type="button"
          data-tool="F"
          title={toolTitles['F']}
          onClick={() => ports?.selectTool('F')}
        >
          <kbd>
            <DrawingIcon name="F" tool={tool} />
          </kbd>
        </button>
        <button
          {...trigger('text')}
          type="button"
          id="tool-text-merged"
          aria-haspopup="true"
          title={toolTitles['tool-text-merged']}
          aria-label="텍스트 / 라벨러"
        >
          <kbd>
            <DrawingIcon name="tool-text-merged" tool={tool} />
          </kbd>
        </button>
        <button
          className={active === 'T' ? 'tool-btn lite-tool-direct is-active' : 'tool-btn lite-tool-direct'}
          type="button"
          data-tool="T"
          data-lite-label="텍스트"
          title={toolTitles['T']}
          aria-label="텍스트 (T)"
          onClick={() => ports?.selectTool('T')}
        >
          <kbd>
            <DrawingIcon name="T" tool={tool} />
          </kbd>
        </button>
        <button
          className="tool-btn lite-tool-direct"
          type="button"
          data-symbol="labeler"
          data-lite-label="지시선 라벨"
          title={toolTitles['labeler']}
          aria-label="지시선 라벨 (Shift+T)"
        >
          <kbd>
            <DrawingIcon name="labeler" tool={tool} />
          </kbd>
        </button>
        <button
          {...trigger('angle')}
          type="button"
          id="tool-angle-merged"
          aria-haspopup="true"
          title={toolTitles['tool-angle-merged']}
          aria-label="각도 / 직각"
        >
          <kbd>
            <DrawingIcon name="tool-angle-merged" tool={tool} />
          </kbd>
        </button>
        <button
          className="tool-btn"
          type="button"
          data-symbol="node"
          title={toolTitles['node']}
          aria-label="점 (N)"
        >
          <kbd>
            <DrawingIcon name="node" tool={tool} />
          </kbd>
        </button>
        <div
          className="tool-chooser"
          id="chooser-text"
          {...menu('text')}
          role="menu"
          aria-label="텍스트 / 지시선 라벨 선택"
        >
          <button
            className={tool === 'T' ? 'tool-chooser-opt is-active' : 'tool-chooser-opt'}
            type="button"
            data-tool="T"
            onClick={() => ports?.selectTool('T')}
            role="menuitem"
          >
            <span className="chooser-ico">
              <OptionIcon name="T" />
            </span>
            <span className="chooser-txt">
              <b>텍스트</b>
            </span>
          </button>
          <button className="tool-chooser-opt" type="button" data-symbol="labeler" role="menuitem">
            <span className="chooser-ico">
              <OptionIcon name="LABELER" />
            </span>
            <span className="chooser-txt">
              <b>지시선 라벨</b>
            </span>
          </button>
        </div>
        <div
          className="tool-chooser"
          id="chooser-angle"
          {...menu('angle')}
          role="menu"
          aria-label="각도 / 직각 선택"
        >
          <button className="tool-chooser-opt" type="button" data-symbol="anglearc" role="menuitem">
            <span className="chooser-ico">
              <OptionIcon name="ARC" />
            </span>
            <span className="chooser-txt">
              <b>각도</b>
            </span>
          </button>
          <button className="tool-chooser-opt" type="button" data-symbol="rightangle" role="menuitem">
            <span className="chooser-ico">
              <OptionIcon name="RIGHTANGLE" />
            </span>
            <span className="chooser-txt">
              <b>직각</b>
            </span>
          </button>
        </div>
        <div
          className="tool-chooser"
          id="chooser-cut"
          {...menu('cut')}
          role="menu"
          aria-label="자르기 / 지연 자르기 / 지우개 선택"
        >
          <button
            className={tool === 'CROP' ? 'tool-chooser-opt is-active' : 'tool-chooser-opt'}
            type="button"
            data-tool="CROP"
            onClick={() => ports?.selectTool('CROP')}
            role="menuitem"
          >
            <span className="chooser-ico">
              <OptionIcon name="CROP" />
            </span>
            <span className="chooser-txt">
              <b>자르기</b>
              <small>E</small>
            </span>
          </button>
          <button
            className={tool === 'DELAYED_CUT' ? 'tool-chooser-opt is-active' : 'tool-chooser-opt'}
            type="button"
            data-tool="DELAYED_CUT"
            onClick={() => ports?.selectTool('DELAYED_CUT')}
            role="menuitem"
          >
            <span className="chooser-ico">
              <OptionIcon name="DELAYED_CUT" />
            </span>
            <span className="chooser-txt">
              <b>지연 자르기</b>
              <small>Ctrl+E</small>
            </span>
          </button>
          <button
            className={tool === 'ERASE' ? 'tool-chooser-opt is-active' : 'tool-chooser-opt'}
            type="button"
            data-tool="ERASE"
            onClick={() => ports?.selectTool('ERASE')}
            role="menuitem"
          >
            <span className="chooser-ico">
              <OptionIcon name="ERASE" />
            </span>
            <span className="chooser-txt">
              <b>지우개</b>
              <small>Shift+E</small>
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

function Subjects() {
  const { collapsed, toggle, section } = useToolSection('subject-section', true)
  return (
    <div className={collapsed ? 'tool-section is-collapsed' : 'tool-section'} id="subject-section" ref={section}>
      <div className="tool-section-header" onClick={toggle}>
        {'오브젝트 '}
        <span className="toggle-icon">▾</span>
      </div>
      <div className="tool-section-body tool-section-body-wide">
        <div className="subject-switch" id="subject-switch" role="tablist" aria-label="오브젝트 과목" />
        <button
          className="object-panel-search"
          type="button"
          id="object-search-trigger"
          title="검색 (Ctrl+F)"
          aria-label="검색 (Ctrl+F)"
          aria-keyshortcuts="Control+F Meta+F"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="8.5" cy="8.5" r="5.5" />
            <line x1="12.8" y1="12.8" x2="17" y2="17" />
          </svg>
          <span>검색</span>
        </button>
        <div id="object-quick-access" />
        <div id="subject-parts" />
      </div>
    </div>
  )
}

function PersonalObjects() {
  const { collapsed, toggle, section } = useToolSection('personal-section', true)
  return (
    <div className={collapsed ? 'tool-section is-collapsed' : 'tool-section'} id="personal-section" ref={section}>
      <div className="tool-section-header" onClick={toggle}>
        {'내 오브젝트 '}
        <span className="toggle-icon">▾</span>
      </div>
      <div className="tool-section-body tool-section-body-wide">
        <div id="personal-parts">
          <p className="subject-part-empty">저장된 오브젝트가 없습니다.</p>
        </div>
      </div>
    </div>
  )
}

function Assets() {
  const { collapsed, toggle, section } = useToolSection('asset-library-section', true)
  return (
    <div
      className={collapsed ? 'tool-section is-collapsed' : 'tool-section'}
      id="asset-library-section"
      ref={section}
    >
      <div className="tool-section-header" onClick={toggle}>
        {'에셋 라이브러리 '}
        <span className="toggle-icon">▾</span>
      </div>
      <div className="tool-section-body tool-section-body-wide">
        <div
          className="subject-switch asset-library-tabs"
          id="asset-library-tabs"
          role="tablist"
          aria-label="에셋 과목"
        />
        <input
          id="asset-library-query"
          className="asset-library-query"
          type="search"
          autoComplete="off"
          placeholder="이름·검색어: 학생 / 추 / 도플러"
          aria-label="에셋 검색"
        />
        <p id="asset-library-status" className="asset-library-status" role="status" />
        <div id="asset-library-grid" className="asset-library-grid" />
      </div>
    </div>
  )
}

function AdvancedTools() {
  const { collapsed, toggle, section } = useToolSection('advanced-section', false)
  return (
    <div className={collapsed ? 'tool-section is-collapsed' : 'tool-section'} id="advanced-section" ref={section}>
      <div className="tool-section-header" onClick={toggle}>
        {'작업 도구 '}
        <span className="toggle-icon">▾</span>
      </div>
      <div className="tool-section-body tool-section-body-wide">
        <button id="personal-object-save" className="advanced-tool-btn" type="button">
          오브젝트 저장
        </button>
        <button id="image-objectify-open" className="advanced-tool-btn" type="button" title="이미지 객체화">
          이미지 객체화
        </button>
      </div>
    </div>
  )
}

export function ToolPanel() {
  return (
    <aside className="panel panel-left" id="panel-left">
      <PanelHeading side="left" />
      <div className="tool-list" id="tool-list">
        <DrawingTools />
        <LiteActions />
        <Subjects />
        <PersonalObjects />
        <Assets />
        <AdvancedTools />
      </div>
    </aside>
  )
}
