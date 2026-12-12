import * as Effect from 'effect/Effect'
import { checkpoint, completedContent, emptyHistory, needsReview, step } from '../domain/editing'
import type { Direction, EditableSheet, Question } from '../domain/editing'
import { attempt } from './effect'

interface EditorPorts {
  read(): EditableSheet
  selected(): Question | null
  replace(sheet: EditableSheet, selectedId?: string): void
  activeExam(): { status: string, title: string } | null
  copy(sheet: EditableSheet): EditableSheet
  clone(question: Question): Question
  validate(sheet: EditableSheet, options: { only: Question | null }): void
  now(): string
  markDirty(only: Question | null): void
  remember(options?: { validated: true }): void
  render(): void
  sync(): void
  syncAuthoring(): void
  buttons(undo: boolean, redo: boolean): void
  failed(message: string): void
  demoted(count: number): void
}
interface EditOptions { render?: boolean, key?: string, record?: boolean }

// 카드에서 이어 쓰는 동안에는 문항 하나만 복사한다. 다른 편집은 전체 사본을 실행 취소와 공유한다.
function backup(io: EditorPorts, sheet: EditableSheet, only: Question | null) {
  if (!only) {
    const copy = io.copy(sheet)
    return { copy, restore: () => copy }
  }
  const index = sheet.questions.indexOf(only)
  const previous = io.clone(only)
  return { copy: null, restore: () => {
    sheet.questions[index] = previous
    return sheet
  } }
}

export function createSheetEditor(io: EditorPorts) {
  let history = emptyHistory()
  let allowLocked = false
  const endGroup = () => { history = { ...history, key: '' } }
  const syncButtons = () => io.buttons(!!history.undo.length, !!history.redo.length)
  const inSheet = (q: Question | null) => q && io.read().questions.includes(q) ? q : null
  function withLocked<A>(run: () => A) {
    const previous = allowLocked
    allowLocked = true
    try { return run() } finally { allowLocked = previous }
  }

  // 기존 카드·표 편집기는 선택한 객체를 직접 수정한다. 검증 전에는 같은 참조를 유지하고
  // 실패하면 편집 직전의 자료, 선택, 실행 취소 및 다시 실행 기록을 함께 복구한다.
  function mutate(edit: () => void, { render = true, key = '', record = true }: EditOptions = {}) {
    const exam = io.activeExam()
    if (exam?.status === 'ended' && !allowLocked && render) {
      io.failed(`「${exam.title}」은(는) 시험이 끝난 시험지라 고칠 수 없습니다 — 위 띠에서 「출제 중으로 되돌리기」나 「시험지 복제」를 누르세요.`)
      return false
    }
    const previous = history
    const selectedId = io.selected()?.id
    const card = key.startsWith('card:') ? inSheet(io.selected()) : null
    const add = record && (!key || key !== history.key)
    const transaction = Effect.gen(function* () {
      const before = yield* attempt(() => backup(io, io.read(), add ? null : card))
      return yield* attempt(() => {
        if (record && before.copy) history = checkpoint(history, key, before.copy)
        const completed = completedContent(card ? [card] : io.read().questions)
        edit()
        const only = inSheet(card)
        const touched = only ?? inSheet(io.selected())
        if (touched) touched.updatedAt = io.now()
        const changes = needsReview(only ? [only] : io.read().questions, completed)
        for (const question of changes) question.workflow = 'review'
        io.validate(io.read(), { only })
        io.markDirty(only)
        syncButtons()
        if (render) io.render()
        else io.sync()
        io.remember({ validated: true })
        io.syncAuthoring()
        return changes.length
      }).pipe(Effect.tapError(() => Effect.sync(() => io.replace(before.restore(), selectedId))))
    })
    return Effect.runSync(transaction.pipe(Effect.match({
      onSuccess: count => {
        if (count) io.demoted(count)
        return true
      },
      onFailure: error => {
        history = { ...previous, key: '' }
        syncButtons()
        if (render) io.render()
        io.failed(error.message)
        return false
      },
    })))
  }

  function replay(direction: Direction) {
    if (!history[direction].length) return
    const sheet = io.read()
    const next = step(history, direction, io.copy(sheet))
    if (!next) return
    history = next.history
    // 아이디어 판은 별도 기록으로 되돌리므로 현재 판을 유지한다.
    if (sheet.ideas) next.target.ideas = sheet.ideas
    io.replace(next.target, io.selected()?.id)
    io.render()
    io.markDirty(null)
    io.remember()
  }

  return { mutate, withLocked, endGroup, syncButtons, replay }
}
