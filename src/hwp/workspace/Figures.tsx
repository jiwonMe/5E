import * as Effect from 'effect/Effect'
import { memo, useLayoutEffect, useState } from 'react'

export type Kind = 'image' | 'graph'
export type WorkState = 'busy' | 'completed' | 'failed'
export type Figure = {
  id: string
  name: string
  linked: boolean
  draft: boolean
  kind: Kind
  job?: WorkState
  queued: boolean
  confirmed: boolean
  thumbnail?: string
  loadThumbnail?: () => string | undefined
}
export type FigureCommands = {
  select: (id: string) => void
  edit: (id: string) => void
  compare: (id: string) => void
  convert: (ids: string[]) => void
  setKind: (id: string, kind: Kind) => void
}

const nextFrame = Effect.async<void>(resume => {
  const frame = requestAnimationFrame(() => resume(Effect.void))
  return Effect.sync(() => cancelAnimationFrame(frame))
})

// 처음 보이는 8장은 엔진이 즉시 제공한다. 이후 6장씩 읽으며 문서나 목록이 바뀌면 이전 작업을 중단한다.
function useThumbnails(figures: readonly Figure[]) {
  // 문서를 닫은 뒤 이전 그림과 바이트 추출 함수를 보관하지 않는다.
  const [loaded, setLoaded] = useState(() => new WeakMap<Figure, string>())
  useLayoutEffect(() => {
    const pending = figures.filter(figure => figure.loadThumbnail)
    if (!pending.length) return
    const cancel = Effect.runCallback(Effect.gen(function* () {
      const urls = new Map<Figure, string>()
      for (let i = 0; i < pending.length; i += 6) {
        yield* nextFrame
        for (const figure of pending.slice(i, i + 6)) {
          const url = yield* Effect.try(() => figure.loadThumbnail?.()).pipe(Effect.orElseSucceed(() => undefined))
          if (url) urls.set(figure, url)
        }
        setLoaded(new WeakMap(urls))
      }
    }))
    return () => cancel()
  }, [figures])
  return loaded
}

type PaneProps = {
  figures: readonly Figure[]
  selected?: string
  disabled: boolean
  commands: FigureCommands
}

function BatchBar({ figures, disabled, commands }: PaneProps) {
  const remaining = figures.filter(figure => !figure.confirmed)
  const options = [['all', '✦ 전체 변환'], ['graph', '그래프만'], ['image', '그림만']] as const
  return <div className="exam-fig-batch">
    {options.map(([kind, label]) => {
      const ids = remaining.filter(figure => kind === 'all' || figure.kind === kind).map(figure => figure.id)
      return <button type="button" key={kind} className={kind === 'all' ? 'pri' : undefined}
        data-fb={kind} disabled={disabled || !ids.length} onClick={() => commands.convert(ids)}>
        {label} ({ids.length})
      </button>
    })}
  </div>
}

type CardProps = Pick<PaneProps, 'commands' | 'disabled'> & {
  figure: Figure
  current: boolean
  thumbnail?: string
}

const FigureCard = memo(function FigureCard({ figure, commands, current, disabled, thumbnail }: CardProps) {
  const { id, name, kind, draft, linked, job } = figure
  const quick = job === 'busy' || figure.queued ? 'run'
    : job === 'completed' ? 'check' : figure.confirmed ? 'ok' : ''
  const badge = quick === 'run' ? (job === 'busy' ? '… 변환 중' : '대기')
    : quick === 'check' ? '✦ 확인' : '✓ 편집 가능'
  const label = name + (linked ? ' · 편집 탭에 연결됨' : '') + (draft ? ' · 미반영 수정' : '')
  return <div className="exam-figure-cell" data-quick={quick}>
    {quick && <span className="exam-figure-badge" data-state={quick}>{badge}</span>}
    <button type="button" className="exam-figure" data-figure-id={id} disabled={disabled}
      data-connection={linked ? 'linked' : 'unlinked'} aria-label={label} aria-current={current}
      title={name + ' · 선택 / 더블클릭하여 라벨 편집'} onClick={() => commands.select(id)}
      onDoubleClick={() => quick === 'check' ? commands.compare(id) : commands.edit(id)}>
      <img alt="" className="exam-figure-thumbnail" loading="lazy" decoding="async" src={thumbnail}/>
      <div className="exam-figure-text">
        <strong>{name}</strong>
        <span className="exam-figure-draft" hidden={!draft}>
          {draft && <><i/><em className="exam-sr">미반영 </em>수정</>}
        </span>
      </div>
    </button>
    <div className="exam-fig-krow">
      <span className="exam-fig-kseg">
        {(['image', 'graph'] as const).map(value =>
          <button type="button" key={value} aria-pressed={kind === value} disabled={disabled}
            onClick={event => { event.stopPropagation(); commands.setKind(id, value) }}>
            {value === 'image' ? '그림' : '그래프'}
          </button>)}
      </span>
      <button type="button" className="exam-figure-convert" data-quick-for={id}
        hidden={quick === 'run'} disabled={disabled}
        title={quick === 'check' ? '원본과 비교해 고르기 (AI 창 작은 창)' : '지정한 종류(그림/그래프)로 바로 변환'}
        onClick={event => {
          event.stopPropagation()
          if (quick === 'check') commands.compare(id)
          else commands.convert([id])
        }}>
        {quick === 'check' ? '고르기' : quick === 'ok' ? '✦ 다시' : '✦'}
      </button>
    </div>
  </div>
})

export const FigurePane = memo(function FigurePane(props: PaneProps) {
  const { figures, selected, disabled, commands } = props
  const loaded = useThumbnails(figures)
  const graphCount = figures.filter(figure => figure.kind === 'graph').length
  return <>
    <h2 className="el-h">문서의 그림 <em>
      {figures.length ? figures.length + '개 · 그림 ' + (figures.length - graphCount) + ' · 그래프 ' + graphCount : '5E에서 보낸 것'}
    </em></h2>
    <p className="exam-hint" hidden>더블클릭: 라벨 · 원본 편집: 전체 그림</p>
    {figures.length > 1 && <BatchBar {...props}/>}
    <div id="exam-figures">
      {figures.map(figure => <FigureCard key={figure.id} figure={figure} current={figure.id === selected}
        disabled={disabled} commands={commands} thumbnail={figure.thumbnail ?? loaded.get(figure)}/>)}
      {!figures.length && <p className="exam-empty">한글 파일을 열거나 5E에서 그림을 보내세요.</p>}
    </div>
  </>
})
