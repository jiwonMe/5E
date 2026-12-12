// 시험지마다 문항 ID만 순서대로 둔다. 새 배열은 변경된 시험지에만 만든다.
export const EXAM_STATUS = { drafting: '출제 중', done: '출제 완료', ended: '시험 종료' } as const
export const POOLS = { drafting: '출제 중', done: '출제 완료', inexam: '시험지에 담김' } as const
export const TRASH_DAYS = 14

export type QuestionRef = { readonly id: string; readonly workflow?: string }
type Items = { readonly items: readonly string[] }
export type ExamRef = Items & { readonly id: string }
type Exams<T extends Items> = { readonly exams: readonly T[] }
type Library<Q extends QuestionRef> = Exams<Items> & { readonly questions: readonly Q[] }
type Pool = keyof typeof POOLS

export const examById = <E extends ExamRef>({ exams }: Exams<E>, id: string) =>
  exams.find(exam => exam.id === id) ?? null
export const examOf = <E extends Items>({ exams }: Exams<E>, id: string) =>
  exams.find(exam => exam.items.includes(id)) ?? null

export function libraryQuestions<Q extends QuestionRef>(data: Library<Q>): Q[] {
  const used = new Set(data.exams.flatMap(exam => exam.items))
  return data.questions.filter(q => !used.has(q.id))
}

export function poolQuestions<Q extends QuestionRef>(data: Library<Q>, pool: Pool): Q[] {
  const used = new Set(data.exams.flatMap(exam => exam.items))
  return data.questions.filter(q => used.has(q.id)
    ? pool === 'inexam'
    : pool !== 'inexam' && (q.workflow === 'complete') === (pool === 'done'))
}

export const poolOf = (data: Exams<Items>, question: QuestionRef): Pool =>
  examOf(data, question.id) ? 'inexam' : question.workflow === 'complete' ? 'done' : 'drafting'

export function dropBeforeIndex(items: readonly string[], id: string, beforeId: string) {
  const from = items.indexOf(id)
  const before = items.indexOf(beforeId)
  if (from < 0 || before < 0) return -1
  return from < before ? before - 1 : before
}

function inserted(items: readonly string[], id: string, position = items.length) {
  const at = Math.min(items.length, Math.max(0, position))
  return [...items.slice(0, at), id, ...items.slice(at)]
}

export type OrderChange = { readonly examId: string; readonly items: readonly string[] }
export type OrderCommand =
  | { type: 'move'; examId: string; id: string; to: number }
  | { type: 'assign'; examId: string; id: string; at?: number }
  | { type: 'remove'; id: string }

// 같은 문항을 다른 시험지에 담을 때는 원래 소속에서도 뺀다.
export function orderChanges(data: Exams<ExamRef>, action: OrderCommand): OrderChange[] {
  const { id } = action
  if (action.type === 'move') {
    const exam = examById(data, action.examId)
    if (!exam) return []
    const from = exam.items.indexOf(id)
    const to = Math.max(0, Math.min(action.to, exam.items.length - 1))
    if (from === -1 || from === to) return []
    return [{ examId: exam.id, items: inserted(exam.items.filter(item => item !== id), id, to) }]
  }
  if (action.type === 'assign' && !examById(data, action.examId)) throw Error('시험지를 찾지 못했습니다.')
  return data.exams.flatMap(exam => {
    const items = exam.items.filter(item => item !== id)
    if (action.type === 'assign' && exam.id === action.examId) {
      return [{ examId: exam.id, items: inserted(items, id, action.at) }]
    }
    return items.length === exam.items.length ? [] : [{ examId: exam.id, items }]
  })
}

export function availableNumber<Q extends QuestionRef & { number: string }>(data: Library<Q>, q: Q) {
  const used = new Set(libraryQuestions(data).filter(other => other.id !== q.id).map(other => String(other.number)))
  if (!used.has(String(q.number))) return q.number
  let number = 1
  while (used.has(String(number))) number++
  return String(number)
}

const limits = { nObj: 200, nEssay: 200, total: 1000, time: 600 }
type Frame = { frame?: string; goal?: Record<string, unknown> }

export function validFrame({ frame, goal }: Frame): boolean {
  if (frame !== undefined && !['basic', 'kice', 'sheet', 'form'].includes(frame)) return false
  if (goal === undefined) return true
  if (!goal || typeof goal !== 'object' || Array.isArray(goal)) return false
  if (goal.subject !== undefined && !(typeof goal.subject === 'string' && goal.subject.length <= 40)) return false
  const values = goal.range
  if (values !== undefined && !(Array.isArray(values) && values.length <= 40 &&
      values.every(value => typeof value === 'string' && value.length <= 80))) return false
  for (const [key, max] of Object.entries(limits)) {
    const value = goal[key]
    if (value != null && !(typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max)) return false
  }
  return ['points', 'diff', 'rule', 'edited'].every(key => goal[key] === undefined || typeof goal[key] === 'boolean')
}

type Exam = ExamRef & Frame & {
  status: keyof typeof EXAM_STATUS
  title: string
  formId?: string
  after?: Record<string, number>
  breaks?: Record<string, boolean>
}

export function createExam(id: string, title: string, time: string) {
  return { id, title, status: 'drafting' as const, items: [] as string[], createdAt: time, updatedAt: time }
}

type Removed = { readonly at: string }
type LegacySheet = {
  readonly exams?: readonly Exam[]
  readonly examSet?: Items & { readonly title?: string }
  readonly ideas?: readonly unknown[]
  readonly trash?: { readonly questions?: readonly Removed[], readonly exams?: readonly Removed[] }
}

// 예전 단일 시험지를 한 번만 이전한다. 만료된 자료가 없으면 편집기가 쥔 목록을 재사용한다.
export function normalizeCollections(data: LegacySheet, time: number, legacyId?: string) {
  const cutoff = time - TRASH_DAYS * 86400000
  const retained = (items?: readonly Removed[]): readonly Removed[] => {
    if (!Array.isArray(items)) return []
    const expired = (item: Removed) => Date.parse(item.at) < cutoff
    return items.some(expired) ? items.filter(item => !expired(item)) : items
  }
  const legacy = data.examSet
  const exams = Array.isArray(data.exams) ? data.exams : legacy?.items && legacyId
    ? [{ ...createExam(legacyId, legacy.title || '출제 중인 시험지 1', new Date(time).toISOString()), items: [...legacy.items] }]
    : []
  const trash = data.trash
  const questions = retained(trash?.questions)
  const deletedExams = retained(trash?.exams)
  return {
    exams, ideas: Array.isArray(data.ideas) ? data.ideas : [],
    trash: trash && questions === trash.questions && deletedExams === trash.exams
      ? trash : { ...trash, questions, exams: deletedExams },
  }
}

export function questionNumbers(data: Exams<ExamRef>, examId: string) {
  const items = examById(data, examId)?.items ?? []
  return new Map(items.map((id, index) => [id, String(index + 1)]))
}

export function validateExams({ questions, exams }: Exams<Exam> & { questions: readonly QuestionRef[] }) {
  if (!Array.isArray(exams) || exams.length > 200) throw Error('시험지 목록을 확인하세요.')
  const available = new Set(questions.map(q => q.id))
  const ids = new Set<string>()
  for (const exam of exams) {
    if (!exam || typeof exam.id !== 'string' || ids.has(exam.id) ||
      typeof exam.title !== 'string' || exam.title.length > 200 || !Object.hasOwn(EXAM_STATUS, exam.status) ||
      !Array.isArray(exam.items) || exam.items.length > 200) throw Error('시험지 정보를 확인하세요.')
    const { after, breaks, formId } = exam
    if (formId !== undefined && (typeof formId !== 'string' || formId.length > 80)) throw Error('시험지 양식 표시를 확인하세요.')
    if (after !== undefined && (!after || typeof after !== 'object' ||
      Object.values(after).some(n => !(Number(n) >= 0 && Number(n) <= 200)))) throw Error('시험지 문항 여백을 확인하세요.')
    if (breaks !== undefined && (!breaks || typeof breaks !== 'object' ||
      Object.values(breaks).some(v => v !== true))) throw Error('시험지 단 나누기 표시를 확인하세요.')
    if (!validFrame(exam)) throw Error('시험지 틀·속성을 확인하세요.')
    ids.add(exam.id)
    for (const id of exam.items) {
      if (!available.delete(id)) throw Error('시험지 구성의 문항 목록을 확인하세요.')
    }
  }
}
