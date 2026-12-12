export type Question = {
  readonly id: string
  workflow?: string
  updatedAt?: string
  readonly [field: string]: unknown
}
export interface EditableSheet {
  questions: Question[]
  ideas?: unknown
}
export type Direction = 'undo' | 'redo'
export type History = {
  readonly undo: readonly EditableSheet[]
  readonly redo: readonly EditableSheet[]
  readonly key: string
}

export const emptyHistory = (): History => ({ undo: [], redo: [], key: '' })

// 같은 입력칸의 연속 입력은 한 번에 되돌린다. 새 작업이 성공하면 이전 redo를 버린다.
export const checkpoint = (history: History, key: string, before: EditableSheet): History =>
  key && key === history.key ? history : { undo: [...history.undo.slice(-9), before], redo: [], key }

export function step(history: History, direction: Direction, snapshot: EditableSheet) {
  const target = history[direction].at(-1)
  if (!target) return
  const opposite = direction === 'redo' ? 'undo' : 'redo'
  return {
    target,
    history: {
      ...history, key: '',
      [direction]: history[direction].slice(0, -1),
      [opposite]: [...history[opposite], snapshot],
    },
  }
}

// 조판, 분류와 검토 메타데이터는 문항 본문 비교에서 제외한다.
function contentOf(question: Question) {
  const { typeset, references, workflow, reviews, authoring, tags, difficulty, name, ...content } = question
  return JSON.stringify(content)
}

export function completedContent(questions: readonly Question[]) {
  return new Map(questions.filter(q => q.workflow === 'complete').map(q => [q.id, contentOf(q)]))
}

export function needsReview(questions: readonly Question[], before: ReadonlyMap<string, string>) {
  return questions.filter(q => q.workflow === 'complete' && before.has(q.id) && before.get(q.id) !== contentOf(q))
}
