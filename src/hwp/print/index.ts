import * as Effect from 'effect/Effect'
import { run } from '../../shared/application/effect'
import type { PrintEngine, SheetPages } from './pages'
import { nativePlan, sheetPlan } from './plan'
import { printJob } from './PrintDocument'

export { renderSheetPages, sheetPageSvg } from './pages'

export function printNativePages(
  bridge: { wasm: PrintEngine },
  ctx: { message: (text: string) => void },
  pdf: boolean,
) {
  return Effect.runPromise(printJob(() => nativePlan(bridge.wasm, pdf)).pipe(Effect.match({
    onFailure: error => ctx.message(`인쇄 창을 열지 못했습니다: ${error.message}`),
    onSuccess: text => ctx.message(text),
  })))
}

export function printExamPages(drawn: SheetPages, title: string, fit: 'A4' | null = null) {
  return run(printJob(() => sheetPlan(drawn, title, fit)))
}
