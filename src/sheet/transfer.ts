import * as Effect from 'effect/Effect'
import { applyImport, openProject, registerForms, saveProject } from './application/transfer'
import type { ImportModel, ImportOptions, ProjectCodec, ProjectSource, Typesetting } from './application/transfer'
import { run } from './application/effect'
import type { Exam, Library, Pending } from './domain/transfer'
import { browserProjectFiles, type Download } from './infrastructure/transfer'

export { renderImportPreview } from './presentation/transfer'

interface TransferSettings extends Typesetting {
  library(): Library
  download: Download
  model: Omit<ImportModel, 'now'>
  codec: ProjectCodec
}

export function createSheetTransfer(settings: TransferSettings) {
  const { library, codec } = settings
  const files = browserProjectFiles(window, settings.download)
  const model = { ...settings.model, now: () => new Date().toISOString() }
  return {
    open: (source: ProjectSource) => run(openProject(source, files, codec, library)),
    save: (exam: Exam | null) => run(saveProject(library(), exam, settings.catalog(), files, codec)),
    registerForms: (pending: Pending) => run(registerForms(pending, settings)),
    // 기존 편집기는 mutate 안에서 검증과 되돌리기 기록을 동기적으로 처리한다.
    merge(pending: Pending, options: ImportOptions) {
      const result = Effect.runSync(Effect.either(applyImport(library(), pending, options, model)))
      if (result._tag === 'Left') throw result.left
      return result.right
    },
  }
}
