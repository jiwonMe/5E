import * as Effect from 'effect/Effect'
import { attempt, request, run } from './effect'
import { DraftConflict, nextDraft, persistable, recoverDraft } from '../domain/draft'
import type { Draft, DraftQuestion, PendingEdits, Sheet } from '../domain/draft'

export interface SchoolForm { readonly id: string, readonly bytes: Uint8Array }
export interface Standard { readonly id: string }
export interface DraftModel {
  format: string
  migrate: (value: Draft) => Sheet
  validate: (value: unknown) => Sheet
  isBlank: (question: DraftQuestion) => boolean
  migrateForms: (forms: SchoolForm[]) => SchoolForm[]
  migrateStandards: (standards: Standard[]) => Standard[]
  validateStandard: (value: Standard) => boolean
}

export interface DraftRepository {
  open(): Promise<void>
  readDraft(): Promise<Draft | undefined>
  readLegacy(): Promise<Draft | undefined>
  readFile(): Promise<{ data: Draft, storedRevision: number } | undefined>
  takePending(): PendingEdits | undefined
  writePending(edits: PendingEdits): void
  readExamples(): Promise<unknown>
  backup(raw: Draft): Promise<void>
  readForms(): Promise<SchoolForm[]>
  readStandards(): Promise<Standard[]>
  writeForms(forms: SchoolForm[]): Promise<void>
  writeStandards(standards: Standard[]): Promise<void>
  commit(build: (stored: number) => Sheet & { _revision: number }): Promise<number>
  writeFile?: (data: Sheet, revision: number) => Promise<void>
}

export interface DraftSession {
  data: () => Sheet
  currentId: () => string | undefined
  saving: () => void
  saved: () => void
  failed: (error: Error) => void
  warn: (message: string, error: Error) => void
  now: () => number
  schedule: (delay: number, callback: () => void) => () => void
}

// 보조 설정 일부를 읽지 못해도 문항 원본은 복구한다. 원본 오류는 호출자에게 전달한다.
export const restoreSheet = (store: DraftRepository, model: DraftModel, demo: boolean, warn: DraftSession['warn']) =>
  Effect.gen(function* () {
    yield* request(store.open)
    const standards = yield* request(store.readStandards).pipe(
      Effect.flatMap(values => attempt(() => model.migrateStandards(values.filter(value => {
        try { return model.validateStandard(value) } catch { return false }
      })))),
      Effect.orElseSucceed(() => []),
    )
    const forms = yield* request(store.readForms).pipe(
      Effect.flatMap(values => attempt(() => model.migrateForms(values.filter(f => f?.id && f.bytes)))),
      Effect.orElseSucceed(() => []),
    )
    const draft = yield* request(store.readDraft)
    const legacy = !draft && !demo ? yield* request(store.readLegacy) : undefined
    const file = demo ? undefined : yield* request(store.readFile).pipe(
      Effect.tapError(error => Effect.sync(() => warn('[5E_exam] 파일 자동 저장을 읽지 못했습니다', error))),
      Effect.orElseSucceed(() => undefined),
    )
    const edits = demo ? undefined : yield* attempt(store.takePending).pipe(Effect.orElseSucceed(() => undefined))
    const { raw, revision, fromFile, imported, resumed } = yield* attempt(() =>
      recoverDraft(draft ?? legacy, !!legacy, file, edits))
    const backedUp = !!raw && (imported || raw.format !== model.format)
    const data = raw ? yield* attempt(() => model.migrate(raw))
      : demo ? yield* request(store.readExamples).pipe(Effect.flatMap(value => attempt(() => model.validate(value))))
      : undefined
    if (raw && backedUp) yield* request(() => store.backup(raw))
    return {
      data, standards, forms, revision, fromFile, backedUp, loaded: !!raw,
      needsSave: resumed || fromFile || backedUp || (!raw && demo),
    }
  })

export function draftSession(store: DraftRepository, model: DraftModel, ui: DraftSession, demo: boolean) {
  let revision = 0
  let blocked = false
  let stamp = 0
  let queue = Promise.resolve()
  let cancelSave: (() => void) | undefined
  let cancelFile: (() => void) | undefined
  const dirtyIds = new Set<string>()
  let dirtyAll = false
  const snapshot = () => persistable(ui.data(), ui.currentId(), model.isBlank)
  const block = () => { blocked = true }

  const writeFile = () => {
    cancelFile = undefined
    const save = store.writeFile
    if (!save || demo || blocked) return
    void run(request(() => save(snapshot(), revision))).catch(error => ui.warn('[5E_exam] 파일 자동 저장 실패', error))
  }

  const flush = (immediate: boolean) => {
    cancelSave = undefined
    const ticket = ++stamp
    const save = Effect.gen(function* () {
      if (ticket !== stamp) return
      if (blocked) return yield* Effect.fail(new Error('자동 저장을 사용할 수 없습니다. 엑셀로 내려받아 보관하세요.'))
      revision = yield* request(() => store.commit(stored => nextDraft(snapshot(), revision, stored)))
      if (ticket === stamp && !cancelSave) {
        dirtyAll = false
        dirtyIds.clear()
      }
      if (!demo && store.writeFile) {
        cancelFile?.()
        cancelFile = ui.schedule(2000, writeFile)
      }
      if (ticket === stamp) ui.saved()
    }).pipe(Effect.tapError(error => Effect.sync(() => {
      if (error instanceof DraftConflict) block()
      ui.failed(error)
    })))
    const commit = () => run(save)
    // pagehide에서는 다음 마이크로태스크를 기다리지 않고 바로 트랜잭션을 연다.
    if (immediate) {
      const direct = commit()
      queue = queue.then(() => direct, () => direct)
    } else queue = queue.then(commit, commit)
    void queue.catch(() => {})
  }

  function remember({ validated = false } = {}) {
    if (!validated) {
      const result = Effect.runSync(Effect.either(attempt(() => model.validate(ui.data()))))
      if (result._tag === 'Left') { ui.failed(result.left); return }
    }
    ui.saving()
    cancelSave?.()
    cancelSave = ui.schedule(300, () => flush(false))
  }

  function pagehide() {
    if (cancelFile) { cancelFile(); writeFile() }
    if (!cancelSave) return
    cancelSave()
    if (!demo && !blocked) {
      const base = revision, at = ui.now(), data = ui.data()
      // 창이 사라지기 전 동기 저장. 브라우저가 거부해도 IndexedDB 쓰기는 시도한다.
      Effect.runSync(Effect.ignore(attempt(() => store.writePending(dirtyAll
        ? { base, at, all: data }
        : { base, at, questions: data.questions.filter(q => dirtyIds.has(q.id)) }))))
    }
    flush(true)
  }

  return {
    block, remember, pagehide,
    markDirty: (only?: DraftQuestion | null) => { if (only) dirtyIds.add(only.id); else dirtyAll = true },
    whenSaved: () => queue,
    restore: () => run(restoreSheet(store, model, demo, ui.warn).pipe(
      Effect.tap(state => Effect.sync(() => { revision = state.revision })),
      Effect.tapError(() => Effect.sync(block)),
    )),
    saveForms: (list: SchoolForm[]) => run(request(() => store.writeForms(list)).pipe(Effect.as(list))),
    saveStandards: (list: Standard[]) => run(Effect.gen(function* () {
      const values = list.filter(s => s.id !== 'kice')
      yield* attempt(() => values.forEach(model.validateStandard))
      yield* request(() => store.writeStandards(values))
      return values
    })),
  }
}
