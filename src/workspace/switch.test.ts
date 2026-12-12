import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createAppSwitch, type SwitchPorts } from './application/switch'
import { currentWorkspace, workspaceLocks, type Workspace } from './domain/workspace'

function fixture(initial: Workspace) {
  const state = { exam: initial === 'exam', hwp: initial === 'hwp', time: 0, lite: false, reduced: false }
  const events: string[] = []
  const record = (name: string) => { events.push(`${name}@${state.time}`) }
  const ports: SwitchPorts = {
    now: () => state.time,
    sleep: async ms => { state.time += ms },
    lite: () => state.lite,
    reducedMotion: () => state.reduced,
    shown: app => state[app],
    examEntry: () => ({
      ready: () => true,
      run() { record('open-exam'); state.exam = true },
    }),
    examReady: () => true,
    waitForHwp: async ms => { record('watch-' + ms); return true },
    requestHwp() { record('open-hwp'); state.hwp = true; return true },
    exit: app => ({
      ready: () => true,
      run() { record('close-' + app); state[app] = false },
      leaving: active => record(active ? 'leaving' : 'clear'),
    }),
    syncLock: () => record('lock'),
    focusExam: () => record('focus'),
  }
  return { state, events, ports, go: createAppSwitch(ports) }
}

test('출제 칸이 조판 위에 있으며 바닥글은 조판 모달만 잠근다', () => {
  const visible = { exam: true, hwp: true, legacyExam: false, hwpModal: true }
  assert.equal(currentWorkspace(visible), 'exam')
  assert.deepEqual(workspaceLocks(visible), { image: true, footer: true })
  const editing = { ...visible, exam: false, hwpModal: false }
  assert.deepEqual(workspaceLocks(editing), { image: false, footer: false })
  assert.deepEqual(workspaceLocks({ ...editing, legacyExam: true }), { image: true, footer: false })
  assert.deepEqual(workspaceLocks({ ...visible, hwp: false }), { image: true, footer: false })
  assert.deepEqual(workspaceLocks({ ...visible, exam: false, hwp: false }), { image: false, footer: false })
})

test('조판이 바쁘면 재시도하고 조판이 보인 뒤에만 출제 칸을 닫는다', async () => {
  const { state, events, ports, go } = fixture('exam')
  const open = ports.requestHwp
  ports.requestHwp = () => state.time >= 300 && open()
  await go('hwp')
  assert.deepEqual(events, ['watch-5000@0', 'open-hwp@300', 'leaving@490', 'close-exam@660', 'clear@660'])
  assert.equal(currentWorkspace(state), 'hwp')
})

test('조판을 끝내 열지 못하면 기존 화면을 남긴다', async () => {
  const { state, ports, go } = fixture('exam')
  ports.waitForHwp = async () => false
  ports.requestHwp = () => false
  await go('hwp')
  assert.equal(state.time, 5100)
  assert.equal(currentWorkspace(state), 'exam')
})

test('출제 입구와 시트가 준비되고 조판이 저장을 마친 뒤에 잠금과 포커스를 복구한다', async () => {
  const { state, events, ports, go } = fixture('hwp')
  const entry = ports.examEntry()
  ports.examEntry = () => ({ ...entry, ready: () => state.time >= 65 })
  ports.examReady = () => state.time >= 250
  const exit = ports.exit('hwp')
  ports.exit = () => ({ ...exit, ready: () => state.time >= 600 })
  await go('exam')
  assert.deepEqual(events, ['open-exam@100', 'close-hwp@640', 'clear@640', 'lock@640', 'focus@640'])
})

test('전환 도중 닫힌 출제 칸에는 초점을 주지 않고 그림 화면 잠금을 다시 계산한다', async () => {
  const { state, events, ports, go } = fixture('hwp')
  ports.sleep = async ms => { state.time += ms; state.exam = false }
  await go('exam')
  assert.deepEqual(events, ['open-exam@0', 'close-hwp@190', 'clear@190', 'lock@190'])
  assert.equal(currentWorkspace(state), 'image')
})

test('조판 닫기와 시트 준비가 늦어져도 대기 상한을 넘겨 무한히 기다리지 않는다', async () => {
  const { state, ports, go } = fixture('hwp')
  state.reduced = true
  ports.examReady = () => false
  const exit = ports.exit('hwp')
  ports.exit = () => ({ ...exit, ready: () => false, run() {} })
  await go('exam')
  assert.equal(state.time, 3000 + 30000 + 2000)
  assert.equal(state.hwp, true)
})

test('전환 중에는 마지막 요청 하나만 이어서 처리한다', async () => {
  const { state, events, go } = fixture('hwp')
  await Promise.all([go('exam'), go('image'), go('exam')])
  await setImmediate()
  assert.equal(currentWorkspace(state), 'exam')
  assert.equal(events.length, 5)
  const second = fixture('hwp')
  await Promise.all([second.go('exam'), second.go('exam'), second.go('image')])
  await setImmediate()
  assert.equal(currentWorkspace(second.state), 'image')
  assert.ok(second.events.includes('close-exam@360'))
})

test('Lite와 중복 누름을 걸러 내고 움직임 줄이기에서는 즉시 닫는다', async () => {
  const { state, events, go } = fixture('image')
  state.lite = true
  await go('hwp')
  await go('exam')
  assert.deepEqual(events, [])
  state.lite = false
  state.reduced = true
  await go('exam')
  state.time = 349
  await go('image')
  assert.equal(state.exam, true)
  state.time = 350
  await go('image')
  assert.deepEqual(events, ['open-exam@0', 'close-exam@350', 'clear@350'])
})
