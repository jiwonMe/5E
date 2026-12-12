import type { EXAM_STATUS } from './exams'

// 파일에서 읽은 전체 객체를 유지하면서, 병합할 때 필요한 필드만 명시한다.
interface Entity {
  readonly id: string
  readonly [field: string]: unknown
}

export interface Question extends Entity {
  readonly number: string
  readonly type: string
  readonly ask: string
  readonly blocks: readonly unknown[]
  readonly references: readonly { readonly documentId?: string }[]
  readonly createdAt?: string
}

export interface Exam extends Entity {
  readonly title: string
  readonly items: readonly string[]
  readonly status: keyof typeof EXAM_STATUS
  readonly formId?: string
  readonly after?: Readonly<Record<string, number>>
  readonly breaks?: Readonly<Record<string, true>>
}

export interface Library {
  readonly format: string
  readonly questions: readonly Question[]
  readonly documents: readonly Entity[]
  readonly exams: readonly Exam[]
}

export interface Catalog {
  readonly forms: readonly (Entity & { readonly standardId?: string, readonly bytes: Uint8Array })[]
  readonly standards: readonly Entity[]
}

export interface Pending extends Partial<Catalog> {
  readonly fileName: string
  readonly questions: Library['questions']
  readonly documents: Library['documents']
  readonly exams?: Library['exams']
  readonly warnings?: readonly string[]
}

export interface Bundle extends Library, Partial<Catalog> {
  readonly scope: 'library' | 'exam'
}

export function libraryBundle({ format, questions, documents, exams }: Library, catalog: Catalog): Bundle {
  const formIds = new Set(exams.map(exam => exam.formId).filter(Boolean))
  const forms = catalog.forms.filter(form => formIds.has(form.id))
  const standards = new Set(forms.map(form => form.standardId).filter(Boolean))
  return {
    format, scope: 'library', questions, documents, exams,
    ...(forms.length ? { forms } : {}),
    ...(standards.size ? { standards: catalog.standards.filter(s => standards.has(s.id)) } : {}),
  }
}

export function previewImport(library: Library, incoming: Pending) {
  const ids = new Set(library.questions.map(q => q.id))
  return {
    questions: incoming.questions.slice(0, 20),
    count: incoming.questions.length,
    matches: incoming.questions.filter(q => ids.has(q.id)).length,
    documents: incoming.documents.length,
    exams: incoming.exams?.length ?? 0,
    forms: incoming.forms?.length ?? 0,
    warnings: incoming.warnings ?? [],
  }
}

export function documentsToAdd(library: Library, incoming: Pending) {
  const known = new Map(library.documents.map(d => [d.id, d]))
  return incoming.documents.flatMap(doc => {
    const current = known.get(doc.id)
    if (current && JSON.stringify(current) === JSON.stringify(doc)) return []
    return [{ doc, conflict: !!current }]
  })
}

interface ImportBatch {
  readonly at: string
  readonly batch: string
  readonly fileName: string
  readonly documents: readonly { readonly sourceId: string, readonly value: Entity }[]
  readonly questions: readonly { readonly sourceId: string, readonly value: Question }[]
  readonly exams: readonly { readonly source: Exam, readonly target: Exam, readonly existing: boolean }[]
}

// 새 ID를 발급하는 준비 단계와 문항·시험지의 참조를 다시 연결하는 계산을 분리한다.
// 기존 보관함과 확인 창의 원자료는 모두 읽기 전용이다. 검증을 통과한 결과만 적용한다.
export function mergeImport(library: Library, input: ImportBatch) {
  const documents = [...library.documents, ...input.documents.map(item => item.value)]
  const questions = [...library.questions]
  const sourceFiles = new Map(input.documents.map(item => [item.sourceId, item.value.id]))
  const questionIds = new Map(input.questions.map(item => [item.sourceId, item.value.id]))
  const origin = { kind: 'import', file: (input.fileName || '불러온 파일').slice(0, 120), at: input.at, batch: input.batch }
  let current: Question | undefined
  for (const { value } of input.questions) {
    const index = questions.findIndex(q => q.id === value.id)
    current = {
      ...value,
      ...(index < 0 ? { origin: { ...origin }, createdAt: value.createdAt || input.at } : {}),
      references: value.references.map(ref => {
        const id = ref.documentId && sourceFiles.get(ref.documentId)
        return id ? { ...ref, documentId: id } : ref
      }),
    }
    if (index < 0) questions.push(current)
    else questions[index] = current
  }
  if (questions.length > 500 || documents.length > 40) throw Error('문항 500개 또는 자료 40개를 초과합니다.')

  const remap = <T>(values: Readonly<Record<string, T>>): Record<string, T> =>
    Object.fromEntries(Object.entries(values).flatMap(([id, value]) => {
      const next = questionIds.get(id)
      return next ? [[next, value]] : []
    }))

  let exams = library.exams
  for (const { source, target, existing } of input.exams) {
    const items = source.items.flatMap(id => questionIds.get(id) ?? [])
    if (!items.length) continue
    const exam: Exam = {
      ...target, title: source.title, status: source.status || 'drafting', items,
      ...(source.formId ? { formId: source.formId } : {}),
      ...(source.frame ? { frame: source.frame } : {}),
      ...(source.goal ? { goal: source.goal } : {}),
      ...(source.after ? { after: remap(source.after) } : {}),
      ...(source.breaks ? { breaks: remap(source.breaks) } : {}),
      ...(existing ? { updatedAt: input.at } : source.sentAt ? { sentAt: source.sentAt } : {}),
    }
    // 한 문항은 한 시험지에만 속한다. 같은 ID를 갱신하면 이전 소속을 비운다.
    const moved = new Set(items)
    exams = exams.map(prev => {
      if (existing && prev.id === target.id) return exam
      if (!prev.items.some(id => moved.has(id))) return prev
      return { ...prev, items: prev.items.filter(id => !moved.has(id)) }
    })
    if (!existing) exams = [...exams, exam]
  }
  return { changes: { questions, documents, exams }, current }
}
