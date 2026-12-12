import { useState, type KeyboardEvent } from 'react'

type Header = { title: string; subject: string; grade: string }
type Action<T> = (value: T) => void

export type Form = {
  kind: 'header' | 'box' | 'stem' | 'paper' | 'combo' | 'pick' | 'pagenum' | 'lines' | 'spacing'
  header: Partial<Header>
  boxes: readonly string[]
  tables: readonly string[]
  stems: readonly string[]
  combos: readonly (readonly string[])[]
  styles: Record<string, string>
  actions: {
    header: Action<Header>
    stem: Action<string>
    box: Action<string>
    table: Action<string>
    paper: Action<string>
    combo: Action<number>
    pick: Action<string>
    pageNumber: Action<string>
    runningHeader: Action<string>
    lines: Action<number>
    spacing: Action<number>
  }
}

function onEnter(submit: () => void) {
  return (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }
}

function ExamHeader({ header, actions }: Form) {
  const [form, setForm] = useState({
    title: header.title || '2026학년도 1학기 중간고사',
    subject: header.subject || '',
    grade: header.grade || '',
  })
  const fields = [['title', '시험 이름', undefined], ['subject', '과목', '예: 통합과학'], ['grade', '학년', '예: 1']] as const
  const submit = () => actions.header(form)
  return <>
    <div className="exam-pop-head">시험지 머리 <small>문서 맨 앞에 넣음 · 다음에도 기억</small></div>
    {fields.map(([key, label, placeholder]) =>
      <label className="exam-field" key={key}><span>{label}</span><input data-exam-form={key} value={form[key]}
        placeholder={placeholder} inputMode={key === 'grade' ? 'numeric' : undefined}
        onChange={e => setForm({ ...form, [key]: e.currentTarget.value })} onKeyDown={onEnter(submit)} /></label>)}
    <div className="exam-form-actions"><button type="button" data-exam-form-submit="" onClick={submit}>넣기</button></div>
  </>
}

function PageNumber({ header, styles, actions }: Form) {
  const [value, setValue] = useState([header.title, header.subject].filter(Boolean).join(' '))
  const submit = () => actions.runningHeader(value)
  return <>
    <div className="exam-pop-head">쪽 번호 <small>모든 쪽 아래 가운데</small></div>
    <div className="exam-morelist exam-three">
      {Object.entries(styles).map(([key, name]) =>
        <button type="button" key={key} data-exam-pagenum={key} onClick={() => actions.pageNumber(key)}>{name}</button>)}
    </div>
    <div className="exam-pop-head exam-pop-sub">머리말 <small>모든 쪽 위 가운데 한 줄(시험 이름 등) · 비우면 지움</small></div>
    <label className="exam-field"><span>머리말</span><input data-exam-runhead="" value={value}
      onChange={e => setValue(e.currentTarget.value)} onKeyDown={onEnter(submit)} /></label>
    <div className="exam-form-actions"><button type="button" data-exam-runhead-submit="" onClick={submit}>머리말 넣기</button></div>
  </>
}

function PickQuestions({ actions }: Form) {
  const [value, setValue] = useState('')
  const submit = () => actions.pick(value)
  return <>
    <div className="exam-pop-head">고른 문항만 새 파일로 <small>오답·보충 학습지 · 지금 문서는 그대로</small></div>
    <label className="exam-field"><span>문항 번호</span><input data-exam-pick="" placeholder="예: 3, 5, 7-9"
      inputMode="numeric" autoComplete="off" value={value} onChange={e => setValue(e.currentTarget.value)} onKeyDown={onEnter(submit)} /></label>
    <div className="exam-form-actions"><button type="button" data-exam-pick-submit="" onClick={submit}>내려받기</button></div>
  </>
}

export function ExamForm(props: Form) {
  const { kind, boxes, tables, stems, combos, actions } = props
  switch (kind) {
    case 'header': return <ExamHeader {...props} />
    case 'pick': return <PickQuestions {...props} />
    case 'pagenum': return <PageNumber {...props} />
    case 'box': return <>
      <div className="exam-pop-head">상자 <small>커서 문단 뒤에 넣음</small></div>
      <div className="exam-morelist">
        {boxes.map(title => <button type="button" key={title} data-exam-box={title} onClick={() => actions.box(title)}>{title}</button>)}
      </div>
      <div className="exam-pop-head exam-pop-sub">표 틀 <small>머리 줄 음영 · 커서 문단 뒤</small></div>
      <div className="exam-morelist">
        {tables.map(name => <button type="button" key={name} data-exam-tpreset={name} onClick={() => actions.table(name)}>{name}</button>)}
      </div>
    </>
    case 'stem': return <>
      <div className="exam-pop-head">자주 쓰는 발문 <small>누르면 커서 자리에 넣음</small></div>
      <div className="exam-stemlist">
        {stems.map((text, i) => <button type="button" key={i} data-exam-stem={i} onClick={() => actions.stem(text)}>{text}</button>)}
      </div>
    </>
    case 'paper': return <>
      <div className="exam-pop-head">용지 <small>여백·방향은 그대로</small></div>
      <div className="exam-morelist exam-three">
        {['A4', 'B4', 'A3'].map(name => <button key={name} type="button" data-exam-paper={name} onClick={() => actions.paper(name)}>{name}</button>)}
      </div>
    </>
    case 'combo': return <>
      <div className="exam-pop-head">조합 선지 <small>커서 줄 뒤에 5열로</small></div>
      <div className="exam-stemlist">
        {combos.map((list, i) => <button type="button" key={i} data-exam-combo={i} onClick={() => actions.combo(i)}>
          {list.map((text, k) => '①②③④⑤'[k] + ' ' + text).join('\u00a0\u00a0')}
        </button>)}
      </div>
    </>
    case 'lines': return <>
      <div className="exam-pop-head">서술형 답란 <small>줄 수</small></div>
      <div className="exam-morelist exam-three">
        {[3, 5, 8].map(n => <button type="button" key={n} data-exam-lines={n} onClick={() => actions.lines(n)}>{n}줄</button>)}
      </div>
    </>
    case 'spacing': return <>
      <div className="exam-pop-head">문항 간격 <small>두 번째 문항부터 문항 위 간격</small></div>
      <div className="exam-morelist">
        {[6, 10, 14, 20, 28].map(pt => <button type="button" key={pt} data-exam-spacing={pt} onClick={() => actions.spacing(pt)}>{pt}pt</button>)}
      </div>
    </>
  }
}
