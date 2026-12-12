import {
  canSwitch, currentWorkspace, switchTiming as ms,
  type Departure, type Overlay, type Workspace,
} from '../domain/workspace'

type Action = { ready(): boolean, run(): void }

export interface SwitchPorts {
  now(): number
  sleep(milliseconds: number): Promise<void>
  lite(): boolean
  reducedMotion(): boolean
  shown(app: Overlay): boolean
  examEntry(): Action
  examReady(): boolean
  waitForHwp(milliseconds: number): Promise<boolean>
  requestHwp(): boolean
  exit(app: Overlay): Action & { leaving(active: boolean): void }
  syncLock(): void
  focusExam(): void
}

export function createAppSwitch(ports: SwitchPorts) {
  async function until(ready: () => boolean, timeout: number) {
    for (let elapsed = 0; !ready() && elapsed < timeout; elapsed += ms.poll) {
      await ports.sleep(ms.poll)
    }
  }

  async function open(target: Overlay) {
    if (target === 'exam') {
      const entry = ports.examEntry()
      await until(entry.ready, ms.open)
      entry.run()
      return ports.shown('exam')
    }
    // 열기 신호를 보내기 전에 관찰을 시작해야 잠깐 나타났다가 닫힌 경우도 잡는다.
    const appeared = ports.waitForHwp(ms.open)
    for (let elapsed = 0; elapsed < ms.open; elapsed += ms.requestHwp) {
      if (ports.requestHwp()) break
      await ports.sleep(ms.requestHwp)
    }
    return appeared
  }

  async function close(from: Overlay) {
    const exit = ports.exit(from)
    try {
      // 조판은 원래 닫기 동작에서 직접 흐려진다.
      if (from === 'exam' && !ports.reducedMotion()) {
        exit.leaving(true)
        await ports.sleep(ms.leave)
      }
      // 조판이 엔진을 읽거나 저장하는 동안은 닫기를 기다린다. 확인 창이 남아도 강제로 닫지 않는다.
      if (from === 'hwp') await until(exit.ready, ms.enableHwpClose)
      exit.run()
      await until(() => !ports.shown(from), ms.close)
    } finally {
      exit.leaving(false)
    }
  }

  let switching = false
  let queued: Workspace | undefined
  let last: Departure | undefined

  async function go(target: unknown): Promise<void> {
    const now = ports.now()
    if (!canSwitch(target, ports.lite(), last, now)) return
    if (switching) {
      queued = target
      return
    }
    const from = currentWorkspace({ exam: ports.shown('exam'), hwp: ports.shown('hwp') })
    if (from === target) return
    last = { from, at: now }
    switching = true
    try {
      if (target === 'image') {
        if (from !== 'image') await close(from)
        return
      }
      // 두 칸 사이에 그림 화면이 비치지 않도록 목적지가 나타난 뒤 출발지를 닫는다.
      if (!await open(target) || from === 'image') return
      if (target === 'exam') await until(ports.examReady, ms.loadExam)
      if (!ports.reducedMotion()) await ports.sleep(ms.enter)
      await close(from)
      if (target === 'exam') {
        // 전환 도중 직접 닫힌 경우까지 반영해 잠금과 포커스를 결정한다.
        ports.syncLock()
        if (ports.shown('exam')) ports.focusExam()
      }
    } finally {
      switching = false
      const next = queued
      queued = undefined
      // 전환 중에는 마지막 요청 하나만 기억하고 완료 시점의 화면을 다시 확인한다.
      if (next) void go(next)
    }
  }

  return go
}
