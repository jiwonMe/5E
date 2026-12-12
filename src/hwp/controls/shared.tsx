import * as Effect from 'effect/Effect'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

// 엔진은 창을 연 직후 높이를 재고 그 안의 입력 칸에 초점을 준다.
export function mountView<T>(host: HTMLElement, view: (state: T) => ReactNode) {
  const root = createRoot(host)
  return (state: T) => flushSync(() => root.render(view(state)))
}

export const SIMPLE_KEY = '5e.hwp.simpleMode'
const readSimpleMode = Effect.try(() => localStorage.getItem(SIMPLE_KEY) !== '0')
  .pipe(Effect.orElseSucceed(() => true))

export const simpleOn = () => Effect.runSync(readSimpleMode)

export function setSimpleMode(on: boolean) {
  Effect.runSync(Effect.try(() => localStorage.setItem(SIMPLE_KEY, on ? '1' : '0')).pipe(
    Effect.ignore,
    Effect.andThen(Effect.sync(() => window.dispatchEvent(new CustomEvent('5e:hwp-simple', { detail: { on } })))),
  ))
}

export function SimpleSwitch({ simple }: { simple: boolean }) {
  return <div className="ei-mini-seg" role="group" aria-label="간단 · 전체 (⌥0)">
    <button type="button" data-ei-simple="1" aria-pressed={simple} onClick={() => setSimpleMode(true)} title="간단 — 자주 쓰는 것만 (⌥0)">간단</button>
    <button type="button" data-ei-simple="0" aria-pressed={!simple} onClick={() => setSimpleMode(false)} title="전체 — 모든 기능 (⌥0)">전체</button>
  </div>
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <div className="ei-sec"><h4>{title}{hint && <em>{hint}</em>}</h4>{children}</div>
}
