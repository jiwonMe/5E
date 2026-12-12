import * as Effect from 'effect/Effect'
import { createRef, useImperativeHandle, useLayoutEffect, useState, type Ref } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

const modeKey = '5e.hwp.toolMode'
const options = [
  ['basic', '기본', '한글 리본 그대로(모든 기능)'],
  ['focus', '집중', '시험지·학습지에 필요한 도구 + 팔레트'],
  ['none', '없음', '도구 없이 종이만'],
] as const

type Mode = typeof options[number][0]
type Events = {
  panel: HTMLElement
  body: HTMLElement
  inspector: HTMLElement
  tools: HTMLElement
  keyLabel: (key: number) => string
  marks: boolean
  onMode: (mode: Mode) => void
  onMarks: () => void
}
type Controls = {
  mode: Mode
  marks: boolean
  setMode: (mode: Mode) => void
  setMarks: (marks: boolean) => void
}

const isMode = (value: unknown): value is Mode => options.some(([key]) => key === value)
const readMode = Effect.try(() => localStorage.getItem(modeKey)).pipe(
  Effect.orElseSucceed(() => null),
  Effect.map((value): Mode => isMode(value) ? value : 'focus'),
)

function Drawer({ panel }: { panel: HTMLElement }) {
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    panel.classList.toggle('insp-open', open)
    return () => panel.classList.remove('insp-open')
  }, [open, panel])
  return <button type="button" className="exam-insp-toggle" title="인스펙터(글자·문단·표·그림·쪽) 열기·닫기"
    aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? '닫기' : '도구'}</button>
}

function Modes({ events, ref }: { events: Events; ref: Ref<Controls> }) {
  const { panel, body, tools, inspector, onMode, onMarks, keyLabel } = events
  const [mode, setMode] = useState(() => Effect.runSync(readMode))
  const [marks, setMarks] = useState(events.marks)
  useImperativeHandle(ref, () => ({ mode, marks, setMode, setMarks }), [mode, marks])
  useLayoutEffect(() => {
    panel.dataset.toolMode = mode
    inspector.hidden = tools.hidden = mode !== 'focus'
    Effect.runSync(Effect.try(() => localStorage.setItem(modeKey, mode)).pipe(Effect.ignore))
  }, [mode, panel, inspector, tools])
  return <>
    <span className="exam-modes" role="group" aria-label="도구 모드">
      {options.map(([id, name, tip], i) => <button key={id} type="button" data-exam-mode={id}
        aria-pressed={mode === id} title={tip + ' (' + keyLabel(i + 4) + ')'} onClick={() => onMode(id)}>{name}</button>)}
    </span>
    <button type="button" className="exam-marks-top" data-exam-marks="" aria-pressed={marks}
      onClick={onMarks} title="조판 보조 표시 켜기·끄기 (⌥⌘8) — 고정 띄어쓰기(빨간 V)·내어쓰기 기준선(초록 선)·투명 표 테두리">조판 부호</button>
    {createPortal(<>
      <Drawer panel={panel} />
      <button type="button" className="exam-peek" hidden={mode !== 'none'} title={'집중 모드로 돌아가기 (' + keyLabel(5) + ')'}
        onClick={() => onMode('focus')}>☰ 도구 보기</button>
    </>, body)}
  </>
}

// 바깥 단축키와 한글 iframe 모두 같은 모드 상태를 쓴다. 새 배치로 리사이즈하기 전에 React 반영을 끝낸다.
export function mountHwpModes(host: HTMLElement, events: Events) {
  const root = createRoot(host)
  const ref = createRef<Controls>()
  flushSync(() => root.render(<Modes ref={ref} events={events} />))
  return {
    get mode() { return ref.current!.mode },
    get marks() { return ref.current!.marks },
    select(value: unknown) {
      if (!isMode(value)) return false
      flushSync(() => ref.current!.setMode(value))
      return true
    },
    setMarks(on: boolean) { flushSync(() => ref.current!.setMarks(on)) },
  }
}
