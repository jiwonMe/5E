import { createRoot, type Root } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { previewImport } from '../domain/transfer'

type Preview = ReturnType<typeof previewImport>

const previews = new WeakMap<Element, Root>()

export function ImportTable({ questions }: Pick<Preview, 'questions'>) {
  return <table>
    <thead><tr><th>번호</th><th>답안형</th><th>구성</th><th>발문</th></tr></thead>
    <tbody>{questions.map(q =>
      <tr key={q.id}><td>{q.number}</td><td>{q.type}</td><td>{q.blocks.length}개</td><td>{q.ask}</td></tr>
    )}</tbody>
  </table>
}

// 기존 확인 창이 포커스를 잡고 크기를 재기 전에 표를 완성한다.
export function renderImportPreview(element: Element, preview: Preview) {
  const root = previews.get(element) ?? createRoot(element)
  previews.set(element, root)
  flushSync(() => root.render(<ImportTable questions={preview.questions} />))
  const { count, documents, exams, forms, matches, warnings } = preview
  return `${count}문항 · ${documents}자료` +
    (exams ? ` · 시험지 ${exams}개(시험지로 등록 — 문항은 그 시험지 안에)` : '') +
    (forms ? ` · 학교 양식 ${forms}개` : '') +
    ` · 기존 문항과 일치 ${matches}개` + (warnings.length ? ' · ' + warnings.join(' ') : '')
}
