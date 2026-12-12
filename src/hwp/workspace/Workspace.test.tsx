import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { FigurePane, type Figure } from './Figures'
import { Header } from './Header'
import { DraftDialog, JobLayer, JobToast } from './Overlays'
import { RegionFields, SourceToolbar } from './Source'

const noop = () => {}
const figureCommands = { select: noop, edit: noop, setKind: noop, compare: noop, convert: noop }
const sample: Figure = {
  id: 'image', name: '그림 <1>', linked: true, draft: true, kind: 'image', queued: false, confirmed: false,
}

test('바쁠 때는 파일 작업만 잠그고 다른 프로그램으로 전환할 수 있다', () => {
  const html = renderToStaticMarkup(<Header apps={[['exam', '출제'], ['image', '그림'], ['hwp', '조판']]}
    logoPath="" disabled editing={false} collapsed locked separate menuOpen canRestore={false} onCollapse={noop} commands={{ action: noop, menu: noop }}/>)
  assert.doesNotMatch(html, /data-app-switch="hwp"|data-app-switch="[^"]+"[^>]*disabled/)
  assert.equal(html.match(/data-app-switch=/g)?.length, 2)
  assert.match(html, /data-exam-panel=""[^>]*aria-pressed="false"[^>]*왼쪽 칸 펴기/)
  assert.match(html, /data-exam-menu="file"[^>]*aria-expanded="true"[^>]*disabled/)
  assert.match(html, /data-exam-action="restore"[^>]*hidden/)
  assert.match(html, /data-exam-action="open-png"[^>]*hidden/)
  assert.match(html, /data-exam-action="structure-lock"[^>]*aria-pressed="true"/)
})

test('그림 목록에서 변환을 확정한 그림은 개수에 포함하고 일괄 변환 대상에서 제외한다', () => {
  const figures: Figure[] = [
    sample,
    { ...sample, id: 'graph', kind: 'graph', draft: false, confirmed: true },
    { ...sample, id: 'check', job: 'completed' },
  ]
  const html = renderToStaticMarkup(<FigurePane figures={figures} selected="check"
    disabled={false} commands={figureCommands}/>)
  assert.match(html, /3개 · 그림 2 · 그래프 1/)
  assert.match(html, /✦ 전체 변환 \(2\)/)
  assert.match(html, /data-fb="graph" disabled="">그래프만 \(0\)/)
  assert.match(html, /data-quick="ok"/)
  assert.match(html, /data-quick="check"/)
  assert.match(html, /aria-label="그림 &lt;1&gt; · 편집 탭에 연결됨 · 미반영 수정"/)
  assert.equal(html.match(/aria-current="true"/g)?.length, 1)
  assert.match(html, /data-figure-id="check"[^>]*aria-current="true"/)
})

test('그림이 하나이면 일괄 변환을 숨기고 대기·변환 중에는 중복 변환을 막는다', () => {
  const render = (figures: Figure[]) => renderToStaticMarkup(<FigurePane
    figures={figures} disabled={false} commands={figureCommands}/>)
  assert.match(render([]), /5E에서 그림을 보내세요/)
  const pending = render([{ ...sample, queued: true }])
  assert.doesNotMatch(pending, /exam-fig-batch/)
  assert.match(pending, /data-state="run">대기/)
  assert.match(pending, /data-quick-for="image" hidden/)
  assert.match(render([{ ...sample, job: 'busy' }]), /… 변환 중/)
})

test('초안·알림에서 문서 이름과 그림 이름을 텍스트로만 표시한다', () => {
  const dialog = renderToStaticMarkup(<DraftDialog rows={[{ projectId: 'a', name: '<b>문서</b>', updatedAt: 1 }]}
    commands={{ dismiss: noop, restore: noop }}/>)
  assert.match(dialog, /&lt;b&gt;문서&lt;\/b&gt;/)
  const toast = renderToStaticMarkup(<JobToast toast={{ id: 'a', kind: 'image', state: 'failed', label: '<img>' }}
    commands={{ open: noop, hide: noop }}/>)
  assert.match(toast, /&lt;img&gt; — AI 이미지 변환에 실패했습니다/)
})

test('AI 상태는 그림과 현재 문서 화면이 겹칠 때만 표시한다', () => {
  const viewport = { x: 0, y: 10, w: 80, h: 20 }
  const html = renderToStaticMarkup(<JobLayer jobs={[
    { id: 'a', kind: 'image', state: 'completed', startedAt: 0, viewport, box: viewport },
    { id: 'b', kind: 'graph', state: 'busy', startedAt: 0, viewport, box: { ...viewport, x: 80 } },
  ]} commands={{ open: noop, hide: noop }}/>)
  assert.match(html, /data-ai-job="a"[^>]*style="left:-3px;top:7px;width:86px;height:26px"/)
  assert.match(html, /data-ai-job="b"[^>]*hidden/)
  assert.match(html, /변환 끝 · 눌러서 보기/)
})

test('원본 영역과 여백은 구분하며 바탕 선택과 실행 취소 상태를 보존한다', () => {
  const commands = { apply: noop, back: noop, undo: noop, recrop: noop, settings: noop, toggleChecker: noop }
  const region = {
    bounds: { x: 1, y: 2, w: 3, h: 4 }, padding: { left: 1, right: 2, top: 3, bottom: 4 },
    canUndo: true, canRedo: false,
  }
  const html = renderToStaticMarkup(<RegionFields region={region} busy={false} commands={commands}/>)
  assert.equal(html.match(/data-source-region=/g)?.length, 4)
  assert.equal(html.match(/data-source-padding=/g)?.length, 4)
  assert.doesNotMatch(html, /data-region-undo="" disabled/)
  assert.match(html, /data-region-redo="" disabled/)
  const toolbar = renderToStaticMarkup(<SourceToolbar checker busy={false} commands={commands}/>)
  assert.match(toolbar, /data-edit-bg="checker"[^>]*aria-pressed="true"/)
})
