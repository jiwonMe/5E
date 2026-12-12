import { Fragment } from 'react'
import { Button, CommandContext, Field, type Command, type Item, type Profile } from './common'
import { mountTemporary } from './Dock'
import { display, labels } from './labels'

type Pair = [string, Item]
type SymbolEntry = { label: string; text: string; group: string }
type Photo = {
  id: string; asset: string; extension: string; label: string; folder: string
  widthMm?: number; physicalSize?: { widthMm?: number }; width: number
}
type Tool = { key: string; name: string; hint: string; hidden?: boolean }
type ManagerState = {
  category: string
  categories: string[]
  filter: string
  subcat: string
  selected: string | null
  undo: boolean
  redo: boolean
  pairs: Pair[]
  preview: string
  symbols: SymbolEntry[]
  symbolLimit: number
  symbolGroup: string
  photos: Photo[]
  assets: Record<string, string>
  tools: Tool[]
  profile: string
  profiles: Record<string, Profile>
  pieces: { kind: string; preview: string }[]
  scan: number
}
type Events = {
  dispatch: Command
  filter: (text: string) => void
  subcat: (name: string) => void
  group: (name: string) => void
  select: (id: string) => void
  use: (cat: string, item: Item) => void
  profile: (name: string) => void
  symbol: (text: string) => void
  addSymbol: (text: string) => void
  tool: (tool: Tool) => void
  photo: (id: string) => void
  size: (id: string, width: number) => void
  removePhoto: (id: string) => void
  raiseFolder: (folder: string) => void
  removeFolder: (folder: string) => void
  focusPiece: (index: number) => void
}
type Props = { state: ManagerState; events: Events }

function SymbolPane({ state, events }: Props) {
  const { symbols, symbolLimit, symbolGroup } = state
  const query = state.filter.toLowerCase()
  const visible = symbols.filter(s => (!symbolGroup || symbolGroup === s.group) &&
    (!query || [s.label, s.text, s.group].join(' ').toLowerCase().includes(query)))
  return <div className="palette-symbol-pane">
    <label className="palette-field"><span>기호 분류</span>
      <select data-symbol-group="" value={symbolGroup} onChange={e => events.group(e.currentTarget.value)}>
        <option value="">모든 기호</option>
        {[...new Set(symbols.map(s => s.group))].map(g => <option key={g}>{g}</option>)}
      </select>
    </label>
    <div className="palette-symbol-grid">
      {visible.slice(0, symbolLimit).map(s => <button key={s.label} type="button" data-symbol={s.label}
        title={'\\' + s.label + '\\ · ' + s.group} onClick={() => events.symbol(s.text)}
        onContextMenu={e => { e.preventDefault(); events.addSymbol(s.text) }}>
        <span>{s.text}</span><small>{s.label}</small>
      </button>)}
    </div>
    {visible.length > symbolLimit && <Button action="symbols-more">기호 더 보기</Button>}
    <p>기호를 누르면 현재 커서에 넣습니다. 우클릭하면 팔레트에 추가합니다.</p>
  </div>
}

function Photos({ state, events }: Props) {
  const { photos, assets, filter } = state
  return <div className="palette-photo-pane">
    <div className="palette-choice-list"><Button action="photo-folder">사진 폴더 연결</Button><Button action="photo-files">그림 파일 추가</Button></div>
    <p className="palette-description">같은 그림 이름은 먼저 연결한 폴더에서 찾습니다. 파일은 이 브라우저에 저장되며 폴더 변경 후 다시 연결하여 갱신합니다.</p>
    <div className="palette-photo-folders">
      {[...new Set(photos.map(p => p.folder))].map((folder, i) => <div key={folder}>
        {i + 1}. {folder || '그림 파일'} <button type="button" data-folder-up={folder} disabled={!i} onClick={() => events.raiseFolder(folder)}>우선순위 올리기</button>
        <button type="button" data-folder-delete={folder} onClick={() => events.removeFolder(folder)}>연결 해제</button>
      </div>)}
    </div>
    <div className="palette-photo-list">
      {photos.filter(photo => !filter || photo.label.toLowerCase().includes(filter.toLowerCase())).map(photo => {
        const width = Math.round((photo.widthMm || photo.physicalSize?.widthMm || photo.width * 25.4 / 96) * 10) / 10
        const url = 'data:image/' + (photo.extension === 'jpg' ? 'jpeg' : photo.extension) + ';base64,' + (assets[photo.asset] || '')
        return <div key={photo.id}>
          <button type="button" data-photo={photo.id} onClick={() => events.photo(photo.id)}>
            <img src={url} alt="" /><span>{photo.label}</span><small>{photo.folder || '그림 파일'}</small>
          </button>
          <button type="button" data-photo-size={photo.id} onClick={() => events.size(photo.id, width)}>삽입 너비 {width} mm</button>
          <button type="button" data-photo-delete={photo.id} aria-label={photo.label + ' 삭제'} onClick={() => events.removePhoto(photo.id)}>삭제</button>
        </div>
      })}
    </div>
  </div>
}

function ToolList({ state, events }: Props) {
  return <>
    <div className="palette-library-list">
      {state.tools.filter(t => !t.hidden).map(t =>
        <button type="button" key={t.key} data-tool={t.key} draggable onClick={() => events.tool(t)}><strong>{t.name}</strong><span>{t.hint}</span></button>)}
    </div>
    <p>도구를 누르면 현재 팔레트에 추가합니다. 설정 도구는 위의 물감 종류에서 열 수 있습니다.</p>
    <div className="palette-choice-list" aria-label="각주·미주 편집">
      <Button action="note-insert">각주 넣기</Button><Button action="endnote-insert">미주 넣기</Button><Button action="note-delete">각주·미주 삭제</Button>
    </div>
    <p className="palette-description">본문 커서에 각주·미주를 넣습니다. 지울 때는 해당 각주·미주 안에 커서를 놓으세요.</p>
  </>
}

function Profiles({ state, events }: Props) {
  const { profile, profiles } = state
  return <div className="palette-profile-pane">
    <label className="palette-field"><span>조판 프리셋</span>
      <select data-profile="" value={profile} onChange={e => events.profile(e.currentTarget.value)}>
        {Object.keys(profiles).map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    <div className="palette-choice-list">
      <Button action="profile-edit">설정 수정</Button><Button action="profile-delete">설정 삭제</Button>
      <Button action="profile-copy">설정 복제</Button><Button action="profile-export">설정 보내기</Button><Button action="profile-import">설정 가져오기</Button>
    </div>
    <dl>
      {Object.entries(profiles[profile]).map(([group, value]) => <Fragment key={group}>
        <dt>{labels[group] || group}</dt>
        <dd>{typeof value === 'object' ? Object.entries(value).map(([key, raw]) => {
          const formatted = display(key, raw)
          return (labels[key] || key) + ': ' + (formatted === true ? '적용' : formatted === false ? '해제' : formatted)
        }).join(' · ') : value || '원본 유지'}</dd>
      </Fragment>)}
    </dl>
  </div>
}

function Pieces({ state, events }: Props) {
  return <div className="palette-decompose-pane">
    <p className="palette-description">표 안 문단은 표에 포함됩니다. 문서에서 빈칸을 넣은 뒤 조각을 저장하면 문항 틀로 다시 사용할 수 있습니다.</p>
    <div className="palette-choice-list">
      <Button action="scan">다시 훑기</Button><Button action="slot">커서에 빈칸 넣기</Button>
      <Button action="take-each">고른 조각 각각 담기</Button><Button action="take-bundle">잇닿은 조각 묶어 담기</Button>
    </div>
    <Field label="저장할 하위 분류" name="decompose-subcat" value={state.subcat} />
    <div className="palette-decompose-list" key={state.scan}>
      {state.pieces.map((p, i) => <label key={i}>
        <input type="checkbox" data-piece={i} />
        <button type="button" data-piece-focus={i} onClick={() => events.focusPiece(i)}>{p.kind} · {p.preview}</button>
      </label>)}
    </div>
  </div>
}

function ItemInspector({ pair, preview }: { pair?: Pair; preview: string }) {
  if (!pair) return <p className="palette-description">물감을 선택하면 내용과 빈칸을 볼 수 있습니다.</p>
  const [category, item] = pair
  const document = category === '템플릿' || category === '양식'
  return <>
    <h3>{item.name}</h3>
    <p className="palette-description">{item.slot_count ? item.slot_count + '개 빈칸 · ' : ''}{item.from_chip || item.subcat || category}</p>
    <pre>{preview}</pre>
    <div className="palette-item-actions">
      <Button action="item-block">팔레트에 추가</Button><Button action="item-use">바로 사용</Button><Button action="item-edit">정보 수정</Button>
      {document && !item.mix && <Button action="item-content">꺼내서 고치기</Button>}
      {category === '템플릿' && <Button action="mix">꾸러미 만들기</Button>}
      {document && <Button action="prompt">AI 프롬프트 복사</Button>}
      <Button action="item-export">물감 보내기</Button><Button action="item-delete">삭제</Button>
    </div>
  </>
}

function ManagerContent({ state, events }: Props) {
  const { pairs, category, selected } = state
  switch (category) {
    case '특수기호': return <SymbolPane state={state} events={events} />
    case '사진': return <Photos state={state} events={events} />
    case '도구': return <ToolList state={state} events={events} />
    case '조판 설정': return <Profiles state={state} events={events} />
    case '문서 해체': return <Pieces state={state} events={events} />
    default: return <>
      <div className="palette-library-list">
        {pairs.length ? pairs.map(([cat, item]) =>
          <button key={item.id} type="button" className="palette-library-item" data-item={item.id} data-category={cat}
            draggable aria-pressed={item.id === selected} onClick={() => events.select(item.id)} onDoubleClick={() => events.use(cat, item)}>
            <strong>{item.name}</strong><span>{cat} · {'\\' + item.label + '\\'}</span>
            <small>{item.subcat || ''}{item.tags?.length ? ' · ' + item.tags.join(' ') : ''}</small>
          </button>) : <p className="palette-description">등록된 물감이 없습니다. 물감 등록으로 기호·서식·한글 조각을 저장하세요.</p>}
      </div>
      <div className="palette-item-inspector"><ItemInspector pair={pairs.find(([, item]) => item.id === selected)} preview={state.preview} /></div>
    </>
  }
}

export function PaletteManager({ state, events }: Props) {
  const { category, categories, filter, subcat, pairs } = state
  const tabs = ['전체', ...categories, '특수기호', '사진', '도구', '조판 설정', '문서 해체']
  return <CommandContext.Provider value={events.dispatch}>
    <header className="palette-manager-head"><h2>팔레트와 물감</h2><Button action="manager-close">닫기</Button></header>
    <div className="palette-manager-toolbar">
      <Button action="new-tab">새 팔레트</Button><Button action="tab-settings">팔레트 설정</Button>
      <Button action="settings-undo" disabled={!state.undo}>설정 되돌리기</Button><Button action="settings-redo" disabled={!state.redo}>다시 실행</Button>
      <Button action="chip-import">칩 가져오기</Button><Button action="chip-export">팔레트 보내기</Button>
      <Button action="legacy-import">기존 설정 가져오기</Button><Button action="backup">전체 설정 백업</Button><Button action="recover">이전 저장 복구</Button>
    </div>
    <nav className="palette-categories" aria-label="물감 종류">
      {tabs.map(c => <Button key={c} action="category" data-category={c} aria-pressed={c === category}>{c}</Button>)}
    </nav>
    <div className="palette-find">
      <label><span className="palette-visually-hidden">물감 검색</span>
        <input data-palette-search="" type="search" value={filter} onChange={e => events.filter(e.currentTarget.value)} placeholder="이름·라벨·태그로 찾기" />
      </label>
      <label><span className="palette-visually-hidden">하위 분류</span>
        <select data-subcat="" value={subcat} onChange={e => events.subcat(e.currentTarget.value)}>
          <option value="">모든 분류</option>
          {[...new Set(pairs.map(([, it]) => it.subcat).filter(Boolean))].map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      {categories.includes(category) && <><Button action="item-add">물감 등록</Button><Button action="organize">분류·태그 수정</Button></>}
    </div>
    <div className="palette-manager-content"><ManagerContent state={state} events={events} /></div>
    <p className="palette-manager-hint">물감을 왼쪽 팔레트에 끌어 놓으세요. 블럭을 클릭하면 실행하고, 우클릭하면 이름·색·크기를 고칩니다. 다른 블럭 위에 놓으면 겹치기가 됩니다.</p>
  </CommandContext.Provider>
}

export function mountPaletteManager(host: HTMLElement, events: Events) {
  return mountTemporary<ManagerState>(host, state => <PaletteManager state={state} events={events} />)
}
