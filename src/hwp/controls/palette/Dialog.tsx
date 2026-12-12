import { useState } from 'react'
import * as Effect from 'effect/Effect'
import { Button, Field, type Block, type Format } from './common'
import { mountTemporary } from './Dock'
import { ExcelFields, FormatFields, MixFields, ProfileFields, type Catalog, type Excel, type Mix, type ProfileForm } from './Forms'
import { Help } from './Help'

type Registration = {
  kind: 'register'
  category: string
  name: string
  label: string
  tags: string
  subcat: string
  text: string
  slots: string[]
  count: number
  catalog: Catalog
  actions: Format[]
  capture: () => Format[]
}

type Content = Excel | Mix | ProfileForm | Registration
  | { kind: 'help' | 'new-block' }
  | { kind: 'number'; number: number; auto: boolean }
  | { kind: 'stack'; names: string[]; select: (index: number) => void }
  | { kind: 'fill'; names: string[] }
  | { kind: 'markdown'; value: string }
  | { kind: 'choose'; capture: boolean; pick: (choice: 'file' | 'capture') => void }
  | { kind: 'block'; block: Block; name: string; catalog: Catalog; duplicate: () => void; remove: () => void; unstack: () => void }
  | { kind: 'tab'; name: string; cols: number; add: boolean; onAction: (action: string) => void }
  | { kind: 'size'; width: number }
  | { kind: 'organize'; subcat: string }
  | { kind: 'chip'; name: string; note: string; tab: boolean; items: { category: string; name: string }[]
      report: { added: number; reused: number; renamed: unknown[]; lost: number } }

function RegistrationFields(c: Registration) {
  return <>
    <Field label="이름" name="name" value={c.name} />
    <Field label="마크다운 라벨" name="label" value={c.label} />
    <Field label="태그 (쉼표로 구분)" name="tags" value={c.tags} />
    <Field label="하위 분류" name="subcat" value={c.subcat} />
    {c.category === '문자' ? <Field label="기호·문구" name="text" type="textarea" value={c.text} />
      : c.category === '서식' ? <FormatFields initial={c.actions} capture={c.capture} catalog={c.catalog} />
        : <>
          <Field label="빈칸 이름 (한 줄에 하나)" name="slots" type="textarea"
            value={c.slots.map((n, i) => n || '빈칸 ' + (i + 1)).join('\n')} />
          <p>{c.count}개 빈칸 · 표·병합·글자 모양을 함께 저장합니다.</p>
        </>}
  </>
}

export function DialogBody(content: Content) {
  switch (content.kind) {
    case 'stack': return <div className="palette-stack-list">
      {content.names.map((name, i) => <Button key={i} action="stack-use" data-index={i} onClick={() => content.select(i)}>{name}</Button>)}
    </div>
    case 'fill': return <>
      <p className="palette-description">비워 둔 칸은 빈칸으로 남습니다. 여러 줄·서식 명령·사진 라벨을 넣을 수 있습니다.</p>
      <div className="palette-slot-fields">{content.names.map((name, i) =>
        <Field key={i} label={name || '빈칸 ' + (i + 1)} name={'slot-' + i} type="textarea" />)}</div>
    </>
    case 'markdown': return <>
      <p className="palette-description">문항 문법 또는 물감 라벨로 작성한 내용을 현재 위치에 넣습니다. 선택한 원문은 결과로 바뀝니다.</p>
      <Field label="변환할 내용" name="markdown" value={content.value} type="textarea" />
    </>
    case 'number': return <>
      <Field label="다음 번호" name="number" value={content.number} type="number" />
      <label className="palette-check"><input name="use-number" type="checkbox" defaultChecked={content.auto} />문항 번호 자동 넣기</label>
    </>
    case 'choose': return <>
      <p>현재 선택한 문서 영역을 저장하거나 한글 파일을 등록합니다.</p>
      <div className="palette-choice-list">
        {content.capture && <Button action="capture" onClick={() => content.pick('capture')}>선택 영역 캡처</Button>}
        <Button action="file" onClick={() => content.pick('file')}>한글 파일 가져오기</Button>
      </div>
    </>
    case 'register': return <RegistrationFields {...content} />
    case 'block': {
      const { block } = content
      return <>
        <Field label="표시 이름" name="name" value={content.name} />
        <Field label="가로 칸" name="span" value={block.span} type="number" /><Field label="세로 칸" name="rows" value={block.rows} type="number" />
        <Field label="행 (0부터)" name="row" value={block.row} type="number" /><Field label="열 (0부터)" name="col" value={block.col} type="number" />
        <Field label="색" name="color" value={block.color || '#e6edf5'} type="color" />
        {block.type === 'char' && !block.ref && <Field label="삽입할 기호·문구" name="value" value={block.value} type="textarea" />}
        {block.type === 'function' && !block.ref && <FormatFields initial={block.actions || []} catalog={content.catalog} />}
        <div className="palette-choice-list">
          <Button action="duplicate" onClick={content.duplicate}>복제</Button><Button action="delete" onClick={content.remove}>삭제</Button>
          {block.type === 'stack' && <Button action="unstack" onClick={content.unstack}>겹친 물감 풀기</Button>}
        </div>
      </>
    }
    case 'tab': return <>
      <Field label="팔레트 이름" name="name" value={content.name} />
      <Field label="가로 칸 (8~32)" name="cols" value={content.cols} type="number" />
      <div className="palette-choice-list">
        {!content.add && [['tab-up', '앞으로'], ['tab-down', '뒤로'], ['tab-copy', '팔레트 복제'], ['tab-delete', '팔레트 삭제']].map(([key, label]) =>
          <Button key={key} action={key} onClick={() => content.onAction(key)}>{label}</Button>)}
      </div>
    </>
    case 'size': return <Field label="너비 (mm)" name="width" value={content.width} type="number" />
    case 'chip': return <>
      <h3>{content.name}</h3><p>{content.note}</p>
      <p>{content.report.added}개 추가 · {content.report.reused}개 기존 물감 재사용{content.tab ? ' · 팔레트 포함' : ''}</p>
      <ul>{content.items.map((item, i) => <li key={i}>{item.category} · {item.name}</li>)}</ul>
      {content.report.renamed.length > 0 && <p>겹치는 이름과 라벨에는 번호를 붙입니다.</p>}
      {!!content.report.lost && <p>{content.report.lost}개 연결이 빠져 있습니다. 원본 칩의 조각 파일을 확인해주세요.</p>}
    </>
    case 'mix': return <MixFields {...content} />
    case 'organize': return <>
      <p>현재 물감 종류에 속한 항목을 함께 수정합니다. 비워 두면 이름표를 지웁니다.</p>
      <Field label="바꿀 하위 분류" name="old-subcat" value={content.subcat} /><Field label="새 하위 분류" name="new-subcat" value={content.subcat} />
      <Field label="바꿀 태그" name="old-tag" /><Field label="새 태그" name="new-tag" />
    </>
    case 'profile': return <ProfileFields {...content} />
    case 'excel': return <ExcelFields {...content} />
    case 'help': return <Help />
    case 'new-block': return <label className="palette-field"><span>종류</span><select name="kind">
      <option value="문자">문자·문구</option><option value="서식">서식 조합</option><option value="템플릿">템플릿</option><option value="양식">양식</option>
    </select></label>
  }
}

type Options = { submit?: (box: HTMLDialogElement) => unknown; label?: string; wide?: boolean }

function DialogForm({ box, title, content, options }: { box: HTMLDialogElement; title: string; content: Content; options: Options }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { label = '저장', submit } = options
  function save() {
    if (busy || !submit) return
    setBusy(true)
    void Effect.runPromise(Effect.tryPromise({
      try: async () => submit(box),
      catch: err => err instanceof Error ? err.message : String(err),
    }).pipe(Effect.match({
      onSuccess: () => box.close(),
      onFailure: message => { setError(message); setBusy(false) },
    })))
  }
  return <form onSubmit={e => { e.preventDefault(); save() }}>
    <header><h2>{title}</h2><button type="button" data-close="" aria-label="닫기" disabled={busy} onClick={() => box.close()}>닫기</button></header>
    <div className="palette-dialog-body" inert={busy}><DialogBody {...content} /></div>
    <footer><span data-dialog-status="" role="status">{error}</span>
      {submit && <button className="exam-primary" type="submit" disabled={busy}>{label}</button>}
    </footer>
  </form>
}

export function openPaletteDialog(title: string, content: Content, options: Options = {}) {
  const box = document.createElement('dialog')
  box.className = options.wide ? 'palette-dialog palette-dialog-wide' : 'palette-dialog'
  box.setAttribute('aria-label', title)
  document.body.append(box)
  const view = mountTemporary<void>(box, () => <DialogForm box={box} title={title} content={content} options={options} />)
  view.render()
  box.addEventListener('close', view.dispose, { once: true })
  box.showModal()
  return box
}
