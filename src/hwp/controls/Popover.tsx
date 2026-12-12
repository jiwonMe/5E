import { ExamForm, type Form } from './Forms'
import { mountView } from './shared'

type SymbolMenu = {
  kind: 'symbols'
  row: readonly string[]
  recent: readonly string[]
  grid: readonly { s: string; rare?: boolean }[]
  tabs: readonly string[]
  tab: string
  onTab: (tab: string) => void
  onInsert: (symbol: string) => void
  onMore: () => void
}
type Item = readonly [readonly [label: string, tip: string, ...unknown[]], number]
type MoreMenu = {
  kind: 'more'
  title: string
  old: readonly Item[]
  items: readonly Item[]
  onOld: (index: number, anchor: HTMLButtonElement) => void
  onMore: (index: number) => void
}

const fixes = [
  [/머리 틀과 본문 글자가 겹/, 'fixoverlap', '겹친 본문 바로 내리기'],
  [/단 폭보다 넓습니다/, 'fixwide', '넓은 그림·표 모두 단 폭에 맞추기'],
  [/경계에서 나뉩니다/, 'keepwhole', '나뉜 문항 다음 단으로 넘기기'],
  [/글꼴이 다릅니다/, 'fixfont', '문항 글꼴 맞추기'],
  [/수식 \d+개의 크기가/, 'fixeq', '수식 크기 맞추기'],
  [/단위 사이 띄어쓰기가 빠진/, 'fixunit', '숫자·단위 띄어 쓰기'],
  [/부정 표현 .*밑줄이 없습니다/, 'fixneg', '부정 표현에 밑줄'],
] as const

type CheckMenu = {
  kind: 'check'
  issues: readonly { text: string; at?: unknown }[]
  summary: string
  onJump: (index: number) => void
  onFix: (key: typeof fixes[number][1]) => void
}
type Exam = { id: string; title: string; count: number; missing?: number; mixed?: boolean }
type PoolMenu = { kind: 'exampool'; exams: readonly Exam[]; onPick: (exam: Exam) => void }
type IndentMenu = { kind: 'indent'; onRelease: (scope: 'para' | 'question') => void }
type PopoverState = SymbolMenu | MoreMenu | CheckMenu | PoolMenu | IndentMenu | Form

function Symbols({ row, recent, tabs, tab, grid, onTab, onInsert, onMore }: SymbolMenu) {
  const cell = (s: string, index: number, cls = '') =>
    <button key={index} type="button" className={'exam-sym ' + cls} data-exam-sym={s} title={s} onClick={() => onInsert(s)}>
      {s.startsWith('위첨자') ? s.slice(-1) + 'ˢᵘᵖ' : s}
    </button>
  return <>
    <div className="exam-pop-head">특수기호 <small>기출 3년 많이 쓴 순 · 누르면 커서 자리에 넣음</small></div>
    <div className="exam-symrow">{row.map((s, i) => cell(s, i, s.length > 1 ? 'wide' : ''))}</div>
    {recent.length > 0 && <div className="exam-symrecent"><span>최근</span>{recent.map((s, i) => cell(s, i))}</div>}
    <div className="exam-symtabs" role="tablist">
      {tabs.map(name => <button key={name} type="button" role="tab" data-exam-symtab={name}
        aria-selected={name === tab} onClick={() => onTab(name)}>{name}</button>)}
      <button type="button" data-exam-symmore="" title="예전 hwpPalette의 기호 425개·이름으로 찾기" onClick={onMore}>전체 기호…</button>
    </div>
    <div className="exam-symgrid">{grid.map(({ s, rare }, i) => cell(s, i, tab === '조각' ? 'chunk' : rare ? 'rare' : ''))}</div>
    <div className="exam-pop-foot">흐린 기호 = 3년 기출엔 드물지만 수업 자료용 · ＝～＋－는 평가원식 전각 · Esc로 닫기</div>
  </>
}

function CommandLabel({ label }: { label: string }) {
  if (/^(자간|형광펜|문단[↑↓])[−+×]$/.test(label)) return <>{label.slice(0, -1)}<span className="t">{label.slice(-1)}</span></>
  return <>{label}</>
}

function More({ title, old, items, onOld, onMore }: MoreMenu) {
  return <>
    <div className="exam-pop-head">더 보기 <small>{title}</small></div>
    <div className="exam-morelist">
      {old.map(([[label, tip], i]) =>
        <button type="button" key={i} data-exam-old={i} title={tip} onClick={e => onOld(i, e.currentTarget)}>
          <CommandLabel label={label} />
        </button>)}
      {items.map(([[label, tip], i]) =>
        <button type="button" key={i} data-exam-more={i} title={tip} onClick={() => onMore(i)}>{label}</button>)}
    </div>
    <div className="exam-pop-foot">모든 기능은 「기본」 모드의 한글 리본에도 있습니다 · Esc로 닫기</div>
  </>
}

function Check({ summary, issues, onJump, onFix }: CheckMenu) {
  const applicable = fixes.filter(([re]) => issues.some(issue => re.test(issue.text)))
  return <>
    <div className="exam-pop-head">조판 점검 <small>{issues.length ? issues.length + '곳 · 누르면 그 자리로' : '고칠 곳이 없습니다'}</small></div>
    {summary && <p className="exam-check-summary">{summary}</p>}
    {issues.length ? <ol className="exam-checklist">
      {issues.map((issue, i) => <li key={i}><button type="button" data-exam-jump={i}
        disabled={!issue.at} onClick={() => onJump(i)}>{issue.text}</button></li>)}
    </ol> : <p className="exam-pop-empty">넓은 그림·표, 흐린 그림, 채우지 않은 빈칸, 문항 번호 빠짐·겹침을 살폈습니다.</p>}
    {applicable.length > 0 && <div className="exam-form-actions">
      {applicable.map(([, id, label]) =>
        <button key={id} type="button" {...{ ['data-exam-' + id]: '' }} onClick={() => onFix(id)}>{label}</button>)}
    </div>}
    <div className="exam-pop-foot">Esc로 닫기</div>
  </>
}

function Pool({ exams, onPick }: PoolMenu) {
  return <>
    <div className="exam-pop-head">ExamPool 시험지 열기 <small>{exams.length ? '고르면 지금 문서를 자동 저장한 뒤 엽니다' : ''}</small></div>
    {exams.length ? <div className="exam-stemlist">
      {exams.map(exam => <button type="button" key={exam.id} data-exam-pool={exam.id}
        aria-disabled={exam.missing || exam.mixed ? true : undefined} onClick={() => onPick(exam)}>
        <b>{exam.title}</b> · {exam.count}문항{exam.missing ? ' · 조판 저장 안 한 문항 ' + exam.missing + '개(ExamPool에서 먼저 저장)' : exam.mixed ? ' · 용지가 섞임' : ''}
      </button>)}
    </div> : <p className="exam-pop-empty">ExamPool에 문항을 넣은 시험지가 없습니다. 맨 위 「exam」에서 시험지를 만든 뒤 다시 여세요.</p>}
    <div className="exam-pop-foot">Esc로 닫기</div>
  </>
}

export function Popover(props: PopoverState) {
  switch (props.kind) {
    case 'symbols': return <Symbols {...props} />
    case 'more': return <More {...props} />
    case 'check': return <Check {...props} />
    case 'exampool': return <Pool {...props} />
    case 'indent': return <>
      <div className="exam-pop-head">내어쓰기</div>
      <button type="button" data-indent-release="para" onClick={() => props.onRelease('para')}>들여쓰기 해제<small>이 문단만</small></button>
      <button type="button" data-indent-release="question" onClick={() => props.onRelease('question')}>이 문항 전체 해제<small>이 문항의 모든 문단·표 칸</small></button>
    </>
    default: return <ExamForm {...props} />
  }
}

export function mountHwpPopover(host: HTMLElement) {
  return mountView<PopoverState | null>(host, state => state && <Popover key={state.kind} {...state} />)
}
