import * as Effect from 'effect/Effect'
import { documentsToAdd, libraryBundle, mergeImport, previewImport } from '../domain/transfer'
import type { Bundle, Catalog, Exam, Library, Pending, Question } from '../domain/transfer'
import { attempt, request } from './effect'

export type ProjectSource =
  | { readonly name: string, readonly bytes: Uint8Array }
  | { readonly name: string, readonly size: number, arrayBuffer(): Promise<ArrayBuffer> }

export type SavedFile =
  | { desktop: false, picked?: boolean, name: string }
  | { desktop: true, path: string, name: string, opened: boolean }

export interface ProjectFiles {
  forward(name: string, bytes: Uint8Array): void
  save(name: string, build: () => Blob): Promise<SavedFile>
}

export interface ProjectCodec {
  limitMB: number
  read(name: string, bytes: Uint8Array): Promise<{ kind: 'sheet', pending: Pending } | { kind: 'project' }>
  fileName(title: string): string
  examBundle(data: Library, exam: Exam, catalog: Catalog): Bundle
  build(bundle: Bundle, title: string): Blob
}

export interface ImportModel {
  uid(): string
  now(): string
  newExam(title: string): Exam
  duplicateQuestion(question: Question): Question
  keepAppOnly(question: Question, current: Question): Question
}

export interface Typesetting {
  catalog(): Catalog
  saveStandards(standards: Catalog['standards']): Promise<unknown>
  saveForms(forms: Catalog['forms']): Promise<unknown>
}

export function openProject(source: ProjectSource, files: ProjectFiles, codec: ProjectCodec, library: () => Library) {
  return Effect.gen(function* () {
    if ('size' in source && source.size > codec.limitMB * 1024 * 1024) {
      return yield* Effect.fail(new Error(`${codec.limitMB} MB 이하의 문항 파일을 선택하세요.`))
    }
    // File에도 bytes() 메서드가 있다. 바이트 배열을 직접 보낸 경우와 구별한다.
    const bytes = 'arrayBuffer' in source
      ? new Uint8Array(yield* request(() => source.arrayBuffer()))
      : source.bytes
    const result = yield* request(() => codec.read(source.name, bytes))
    if (result.kind === 'project') {
      yield* attempt(() => files.forward(source.name, bytes))
      return null
    }
    return { pending: result.pending, preview: previewImport(library(), result.pending) }
  })
}

export type ImportOptions = { update: boolean, noExam: boolean }

export function applyImport(library: Library, incoming: Pending, options: ImportOptions, model: ImportModel) {
  return attempt(() => {
    const documents = documentsToAdd(library, incoming).map(({ doc, conflict }) => ({
      sourceId: doc.id,
      value: { ...structuredClone(doc), id: conflict ? model.uid() : doc.id },
    }))
    const batch = model.uid()
    const at = model.now()
    const questions = incoming.questions.map(q => {
      if (!options.update) return { sourceId: q.id, value: model.duplicateQuestion(q) }
      const existing = library.questions.find(item => item.id === q.id)
      const copy = structuredClone(q)
      return { sourceId: q.id, value: existing ? model.keepAppOnly(copy, existing) : copy }
    })
    const exams = options.noExam ? [] : (incoming.exams ?? []).map(source => {
      const existing = options.update ? library.exams.find(e => e.id === source.id) : undefined
      return { source, target: existing ?? model.newExam(source.title), existing: !!existing }
    })
    return mergeImport(library, { documents, questions, exams, batch, at, fileName: incoming.fileName })
  })
}

// 조판 기준이 먼저 저장돼야 양식이 이를 참조할 수 있다. 같은 ID의 기기 설정은 유지한다.
export function registerForms(incoming: Pending, store: Typesetting) {
  return Effect.gen(function* () {
    const { standards } = store.catalog()
    const additions = (incoming.standards ?? []).filter(s => s.id !== 'kice' && !standards.some(t => t.id === s.id))
    if (additions.length) yield* request(() => store.saveStandards([...standards, ...additions]))
    const { forms } = store.catalog()
    const fresh = (incoming.forms ?? []).filter(f => f.bytes instanceof Uint8Array && !forms.some(t => t.id === f.id))
    if (fresh.length) yield* request(() => store.saveForms([...forms, ...fresh.map(f => ({ ...f }))]))
    return fresh.length
  })
}

export function saveProject(library: Library, exam: Exam | null, catalog: Catalog, files: ProjectFiles, codec: ProjectCodec) {
  return Effect.gen(function* () {
    const title = exam ? exam.title : '5E_exam 보관함'
    const bundle = yield* attempt(() => exam ? codec.examBundle(library, exam, catalog) : libraryBundle(library, catalog))
    const saved = yield* request(() => files.save(codec.fileName(title), () => codec.build(bundle, title)))
    return { saved, bundle }
  })
}
