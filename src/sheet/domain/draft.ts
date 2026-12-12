// 저장 정책이 사용하는 필드만 기술한다. 그림, 조판 정보 등 나머지 필드는 그대로 보존한다.
export interface DraftQuestion {
  readonly id: string
  readonly [field: string]: unknown
}

export interface Draft {
  readonly format?: string
  readonly questions: readonly DraftQuestion[]
  readonly _revision?: number
  readonly [field: string]: unknown
}

export interface Sheet extends Draft {
  readonly format: string
  readonly exams: readonly { readonly items: readonly string[] }[]
}

export type PendingEdits = { readonly base: number, readonly at: number } & (
  | { readonly all: Sheet }
  | { readonly questions: readonly DraftQuestion[] }
)

export function persistable(sheet: Sheet, currentId: string | undefined, isBlank: (q: DraftQuestion) => boolean): Sheet {
  const used = new Set(sheet.exams.flatMap(exam => exam.items))
  const questions = sheet.questions.filter(q => !isBlank(q) || used.has(q.id) || q.id === currentId)
  return questions.length === sheet.questions.length ? sheet : { ...sheet, questions }
}

// 설치판의 파일 판 번호는 복원할 내용을 고를 때만 쓴다. 다음 쓰기는 현 DB의 판 번호와 대조한다.
export function recoverDraft(
  local: Draft | undefined,
  copied: boolean,
  file: { readonly data: Draft, readonly storedRevision: number } | undefined,
  edits: PendingEdits | undefined,
) {
  const fromFile = !!file && (!local || (file.data._revision ?? 0) > (local._revision ?? 0))
  const original = fromFile ? file.data : local
  const imported = copied && !fromFile
  const base = original?._revision ?? 0
  // 원본을 연 뒤 다른 창이 썼을 수 있다. rev가 따로 없는 옛 저장소도 읽은 시점의 판을 우선한다.
  const revision = (copied ? undefined : local?._revision) ?? (fromFile ? file.storedRevision : 0)
  let raw = original
  // 다른 창이 먼저 저장했다면 닫기 직전의 임시본은 이미 오래된 판이다.
  if (!imported && edits?.base === base) {
    if ('all' in edits && edits.all?.format) {
      raw = { ...edits.all, _revision: base }
    } else if (original && 'questions' in edits && Array.isArray(edits.questions) && edits.questions.length) {
      const byId = new Map(edits.questions.map(q => [q.id, q]))
      raw = { ...original, questions: original.questions.map(q => byId.get(q.id) ?? q) }
    }
  }
  return { raw, revision, fromFile, imported, resumed: raw !== original }
}

export class DraftConflict extends Error {
  constructor() {
    super('다른 창에서 수정했습니다. 이 창의 입력은 엑셀로 내려받아 보관하고 다시 열어주세요.')
  }
}

export function nextDraft(data: Sheet, revision: number, storedRevision: number) {
  if (revision !== storedRevision) throw new DraftConflict()
  return { ...data, _revision: revision + 1 }
}
