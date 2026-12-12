import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import { draftSession, type DraftModel } from './application/draft'
import { request, run } from './application/effect'
import { DraftConflict, nextDraft, persistable, recoverDraft, type Sheet } from './domain/draft'
import { browserDraftRepository, type DraftSources } from './infrastructure/draft'

function sheet(ask = '발문'): Sheet {
  return { format: '5e-question-sheet-v2', questions: [{ id: 'q1', ask }, { id: 'q2', ask: '유지' }], exams: [] }
}

const model: DraftModel = {
  format: sheet().format,
  migrate: value => ({ ...value, format: sheet().format, exams: [] }),
  validate: value => value as Sheet,
  isBlank: q => q.ask === '',
  migrateForms: forms => forms,
  migrateStandards: standards => standards,
  validateStandard: s => { if (!s.id) throw new Error('기준 오류'); return true },
}

function fixture(options: Partial<DraftSources> = {}) {
  const indexedDB = new IDBFactory()
  const memory = new Map<string, string>()
  const config: DraftSources = {
    channel: '', demo: false, desktop: null,
    readLegacyPool: async () => undefined,
    examples: new URL('data:application/json,' + encodeURIComponent(JSON.stringify(sheet('예제')))),
    ...options,
  }
  const store = browserDraftRepository(config, {
    indexedDB, persist: () => undefined,
    temporary: () => ({
      setItem: (k, v) => { memory.set(k, v) },
      getItem: k => memory.get(k) ?? null,
      removeItem: k => { memory.delete(k) },
    }),
  })
  function editor(live: Sheet, input: DraftModel = model) {
    const events: string[] = []
    const timers = new Map<number, () => void>()
    const session = draftSession(store, input, {
      data: () => live, currentId: () => 'q1', now: () => 5,
      saved: () => events.push('완료'), saving: () => events.push('시작'),
      failed: error => events.push(error.message), warn: text => events.push(text),
      schedule(ms, callback) {
        timers.set(ms, () => { timers.delete(ms); callback() })
        return () => { timers.delete(ms) }
      },
    }, config.demo)
    return { session, events, timers }
  }
  return { store, indexedDB, memory, editor }
}

function seedDraft(indexedDB: IDBFactory, name: string, draft: Sheet) {
  return new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(name, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('state').put(draft, 'draft')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => { open.result.close(); resolve() }
  })
}

test('빈 문항 중 현재 카드와 시험지에 담긴 문항만 보존한다', () => {
  const data = {
    ...sheet(), exams: [{ items: ['b'] }],
    questions: ['a', 'b', 'c', 'd'].map(id => ({ id, ask: id === 'c' ? '내용' : '' })),
  }
  const filtered = persistable(data, 'a', model.isBlank)
  assert.deepEqual(filtered.questions.map(q => q.id), ['a', 'b', 'c'])
  assert.equal(data.questions.length, 4)
  assert.equal(filtered.exams, data.exams)
})

test('임시본의 판 번호가 같은 경우에만 바뀐 문항을 합치고, 옛 저장소에서 옮긴 내용은 보존한다', () => {
  const original = { ...sheet(), _revision: 3 }
  const edits = { base: 3, at: 5, questions: [{ id: 'q1', ask: '수정' }] }
  const recovered = recoverDraft(original, false, undefined, edits)
  assert.deepEqual(recovered.raw?.questions, sheet('수정').questions)
  assert.equal(recovered.resumed, true)
  assert.equal(recoverDraft(original, false, undefined, { ...edits, base: 2 }).raw, original)
  assert.equal(recoverDraft(original, true, undefined, edits).raw, original)
  assert.equal(recoverDraft(undefined, false, undefined, { base: 0, at: 0, all: sheet() }).resumed, true)
})

test('입력은 300 ms 뒤 한 번 저장하며 pagehide는 마지막 수정 문항을 동기 보관한다', async () => {
  const { store, editor, memory } = fixture({ channel: '5e.preview:' })
  const { session, events, timers } = editor(sheet())
  await session.restore()
  session.markDirty(null)
  session.remember()
  session.remember()
  assert.deepEqual([...timers.keys()], [300])
  timers.get(300)!()
  await session.whenSaved()
  assert.deepEqual(events, ['시작', '시작', '완료'])
  session.markDirty({ id: 'q1' })
  session.remember()
  session.pagehide()
  assert.deepEqual(JSON.parse(memory.get('5e.preview:5e-exampool-unload')!), {
    base: 1, at: 5, questions: [sheet().questions[0]],
  })
  await session.whenSaved()
  assert.equal((await store.readDraft())?._revision, 2)
})

test('같은 판을 읽은 두 창 중 늦은 쓰기는 거절한다. 트랜잭션이 중단되면 판 번호도 유지한다', async () => {
  const { store, editor } = fixture()
  const first = editor(sheet('첫 창')), second = editor(sheet('둘째 창'))
  await first.session.restore()
  await second.session.restore()
  first.session.remember()
  first.timers.get(300)!()
  await first.session.whenSaved()
  second.session.remember()
  second.timers.get(300)!()
  await assert.rejects(second.session.whenSaved(), DraftConflict)
  assert.equal((await store.readDraft())?.questions[0]?.ask, '첫 창')
  second.session.remember()
  second.timers.get(300)!()
  await assert.rejects(second.session.whenSaved(), /자동 저장을 사용할 수 없습니다/)
  assert.equal(await store.commit(rev => nextDraft(sheet('다음'), 1, rev)), 2)
})

test('더 새 설치판 파일에서 복구해도 다음 쓰기는 브라우저 판 번호를 기준으로 한다', async () => {
  const saved: string[] = []
  const { editor, store } = fixture({ desktop: {
    readLatest: async () => ({ text: JSON.stringify({ ...sheet('복구'), _revision: 19 }) }),
    autosave: async text => saved.push(text),
  } })
  const { session, timers } = editor(sheet('복구'))
  const state = await session.restore()
  assert.equal(state.fromFile, true)
  assert.equal(state.data?.questions[0]?.ask, '복구')
  session.remember()
  timers.get(300)!()
  await session.whenSaved()
  assert.equal((await store.readDraft())?._revision, 1)
  assert.deepEqual([...timers.keys()], [2000])
  session.pagehide()
  assert.equal(JSON.parse(saved[0]!)._revision, 1)
})

test('rev 키가 없는 기존 저장소에서 파일을 복구하면 원본에 적힌 판을 이어 쓴다', async () => {
  const { indexedDB, store, editor } = fixture({ desktop: {
    readLatest: async () => ({ text: JSON.stringify({ ...sheet('복구'), _revision: 9 }) }),
    autosave: async () => undefined,
  } })
  await seedDraft(indexedDB, '5e-exampool-structure', { ...sheet(), _revision: 5 })
  const { session, timers } = editor(sheet('복구'))
  const state = await session.restore()
  assert.equal(state.fromFile, true)
  session.remember()
  timers.get(300)!()
  await session.whenSaved()
  assert.equal((await store.readDraft())?._revision, 6)
})

test('옛 문항 저장소를 처음 옮길 때 원본을 별도 보관하고 새 판을 시작한다', async () => {
  const { indexedDB, editor } = fixture()
  const old = { ...sheet('원본'), _revision: 6 }
  await seedDraft(indexedDB, '5e-exampool-sheet-concept', old)
  const state = await editor(sheet()).session.restore()
  assert.equal(state.revision, 0)
  assert.equal(state.backedUp, true)
  assert.equal(state.needsSave, true)
  const backup = await new Promise<unknown>((resolve, reject) => {
    const open = indexedDB.open('5e-exampool-structure')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const read = open.result.transaction('backups').objectStore('backups').get('before-structure-v2')
      read.onsuccess = () => resolve(read.result)
      read.onerror = () => reject(read.error)
      open.result.close()
    }
  })
  assert.deepEqual(backup, old)
})

test('연습 예제는 실제 자료의 닫기 직전 임시본과 설치판 파일을 건드리지 않는다', async () => {
  const { indexedDB, editor, memory } = fixture({ demo: true, desktop: {
    readLatest: async () => { throw new Error('설치판 읽기') },
    autosave: async () => { throw new Error('설치판 쓰기') },
  } })
  memory.set('5e-exampool-unload', '기존 임시본')
  const { session, timers, events } = editor(sheet('예제'))
  const state = await session.restore()
  assert.equal(state.data?.questions[0]?.ask, '예제')
  session.markDirty()
  session.remember()
  session.pagehide()
  await session.whenSaved()
  assert.deepEqual(events, ['시작', '완료'])
  assert.equal(timers.size, 0)
  assert.equal(memory.get('5e-exampool-unload'), '기존 임시본')
  assert.deepEqual((await indexedDB.databases()).map(db => db.name), ['5e-exampool-structure-demo'])
})

test('학교 양식과 사용자 조판 기준을 다시 읽고 수능 기준과 잘못된 값은 저장하지 않는다', async () => {
  const { editor } = fixture()
  const { session } = editor(sheet())
  await session.restore()
  const form = { id: 'form', bytes: new Uint8Array([1, 2, 3]) }
  await session.saveForms([form])
  await session.saveStandards([{ id: 'kice' }, { id: 'user' }])
  await assert.rejects(session.saveStandards([{ id: '' }]), /기준 오류/)
  const state = await editor(sheet()).session.restore()
  assert.deepEqual(state.standards, [{ id: 'user' }])
  assert.deepEqual(state.forms, [form])
})

test('복구할 수 없는 입력이 있으면 빈 시트로 덮어쓰지 않는다', async () => {
  const { store, editor } = fixture()
  await store.open()
  await store.commit(rev => nextDraft(sheet('보존'), 0, rev))
  const { session, timers } = editor(sheet(), { ...model, migrate() { throw new Error('원본 오류') } })
  await assert.rejects(session.restore(), /원본 오류/)
  session.remember()
  timers.get(300)!()
  await assert.rejects(session.whenSaved(), /자동 저장을 사용할 수 없습니다/)
  assert.equal((await store.readDraft())?.questions[0]?.ask, '보존')
})

test('다른 창의 저장 취소 예외도 이름과 메시지를 유지한다', async () => {
  const error = { name: 'AbortError', message: '취소' }
  await assert.rejects(run(request(() => Promise.reject(error))), error)
})
