import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { run } from './application/effect'
import { applyImport, openProject, registerForms, saveProject } from './application/transfer'
import type { ImportModel, ProjectCodec } from './application/transfer'
import { libraryBundle } from './domain/transfer'
import type { Catalog, Exam, Library, Pending, Question } from './domain/transfer'
import { browserProjectFiles } from './infrastructure/transfer'
import { ImportTable } from './presentation/transfer'

const question = (id: string): Question => ({
  id, number: '1', ask: '<발문>', type: '객관식', blocks: [{ figure: { data: '사진' } }],
  references: [{ documentId: 'd' }],
})
const exam: Exam = { id: 'e', title: '시험', status: 'done', items: ['q1'], formId: 'form' }
const library: Library = {
  format: '5e-question-sheet-v2', documents: [{ id: 'd' }, { id: 'same' }],
  questions: [{ ...question('q1'), workflow: 'complete' }], exams: [exam],
}
const incoming: Pending = {
  fileName: '시험.5e', documents: [{ id: 'd', data: '새 자료' }, { id: 'same' }],
  questions: [question('q1'), { ...question('q2'), createdAt: 'earlier' }],
  exams: [{
    ...exam, items: ['q2', 'q1'], after: { q1: 4, other: 8 }, breaks: { q2: true },
    frame: 'form', goal: { total: 80 }, sentAt: 'sent',
  }],
}
const catalog: Catalog = {
  forms: [
    { id: 'form', bytes: Uint8Array.of(1), standardId: 'standard' },
    { id: 'extra', bytes: Uint8Array.of(2), standardId: 'other' },
  ],
  standards: [{ id: 'standard' }, { id: 'other' }],
}
function model(): ImportModel {
  let n = 0
  return {
    now: () => 'now', uid: () => 'id-' + ++n,
    newExam: title => ({ id: 'new', title, status: 'drafting', items: [] }),
    duplicateQuestion: q => ({ ...structuredClone(q), id: 'copy-' + q.id }),
    keepAppOnly: (q, current) => ({ ...q, workflow: current.workflow }),
  }
}
const codec: ProjectCodec = {
  limitMB: 20, fileName: title => title + '.5e',
  read: async () => ({ kind: 'sheet', pending: incoming }),
  examBundle: (data, value) => ({ ...data, exams: [value], scope: 'exam' }),
  build: () => new Blob(['5E']),
}
const append = { update: false, noExam: false }

test('복사본에서는 문항·자료 ID와 시험지 순서, 아래 여백, 단 나누기를 함께 옮긴다', async () => {
  const original = structuredClone([library, incoming])
  const { changes, current } = await run(applyImport(library, incoming, append, model()))
  assert.deepEqual(changes.documents, [...library.documents, { id: 'id-1', data: '새 자료' }])
  assert.equal(current, changes.questions[2])
  assert.equal(current?.references[0].documentId, 'id-1')
  assert.equal(current?.createdAt, 'earlier')
  assert.deepEqual(current?.blocks, incoming.questions[1].blocks)
  assert.equal(changes.questions[1].createdAt, 'now')
  assert.deepEqual(current?.origin, { kind: 'import', file: '시험.5e', at: 'now', batch: 'id-2' })
  assert.deepEqual(changes.exams, [exam, {
    ...incoming.exams![0], id: 'new', items: ['copy-q2', 'copy-q1'],
    after: { 'copy-q1': 4 }, breaks: { 'copy-q2': true },
  }])
  assert.deepEqual([library, incoming], original)
})

test('갱신 시 기존 문항의 앱 설정을 지키고, 시험지에 한 번만 담는다', async () => {
  const data = { ...library, exams: [{ ...exam, id: 'old' }, { ...exam, items: [], notes: '유지' }] }
  const { changes } = await run(applyImport(data, incoming, { update: true, noExam: false }, model()))
  assert.equal(changes.questions.length, 2)
  assert.equal(changes.questions[0].workflow, 'complete')
  assert.equal(changes.questions[0].origin, undefined)
  assert.deepEqual(changes.exams.map(e => e.items), [[], ['q2', 'q1']])
  assert.equal(changes.exams[1].notes, '유지')
  assert.equal(changes.exams[1].updatedAt, 'now')
  const onlyQuestions = await run(applyImport(data, incoming, { update: true, noExam: true }, model()))
  assert.equal(onlyQuestions.changes.exams, data.exams)
})

test('문항 또는 자료 한도를 넘으면 원본을 건드리지 않고 실패한다', async () => {
  for (const data of [
    { ...library, questions: Array.from({ length: 500 }, (_, i) => question(String(i))) },
    { ...library, documents: Array.from({ length: 40 }, (_, i) => ({ id: String(i) })) },
  ]) {
    const before = structuredClone(data)
    await assert.rejects(run(applyImport(data, incoming, append, model())), /문항 500개 또는 자료 40개/)
    assert.deepEqual(data, before)
  }
})

test('보관함은 사용 중인 학교 양식과 그 기준만 포함하고, 등록은 기존 설정을 덮지 않는다', async () => {
  const data = { ...library, trash: { questions: [question('deleted')] } }
  const bundle = libraryBundle(data, catalog)
  assert.deepEqual(bundle, {
    ...library, scope: 'library', forms: [catalog.forms[0]], standards: [catalog.standards[0]],
  })
  const writes: string[][] = []
  const count = await run(registerForms({
    ...incoming, ...catalog, standards: [...catalog.standards, { id: 'kice' }],
  }, {
    catalog: () => ({ forms: [catalog.forms[0]], standards: [catalog.standards[0]] }),
    saveForms: async values => writes.push(values.map(f => f.id)),
    saveStandards: async values => writes.push(values.map(s => s.id)),
  }))
  assert.deepEqual(writes, [['standard', 'other'], ['form', 'extra']])
  assert.equal(count, 1)
})

test('크기는 읽기 전에 확인하고, 미리보기 20개와 전체 일치 수를 구분한다', async () => {
  const files = browserProjectFiles({} as Window, async () => assert.fail())
  const large = { name: '큰 파일', size: 21 * 1024 * 1024, arrayBuffer: async () => assert.fail() }
  await assert.rejects(run(openProject(large, files, codec, () => library)), /20 MB/)
  const pending = { ...incoming, questions: [...Array.from({ length: 20 }, (_, i) => question(String(i))), question('q1')] }
  const result = await run(openProject(new File(['x'], '파일'), files, {
    ...codec, read: async (name, bytes) => {
      assert.equal(name, '파일')
      assert.deepEqual(bytes, new TextEncoder().encode('x'))
      return { kind: 'sheet', pending }
    },
  }, () => library))
  assert.equal(result?.preview.matches, 1)
  assert.equal(result?.preview.count, 21)
  const html = renderToStaticMarkup(createElement(ImportTable, { questions: result!.preview.questions }))
  assert.equal(html.match(/&lt;발문&gt;/g)?.length, 20)
  assert.ok(html.startsWith('<table><thead><tr><th>번호</th><th>답안형</th><th>구성</th><th>발문</th>'))
})

test('다른 종류의 프로젝트는 원본 바이트 그대로 부모 창으로 넘긴다', async () => {
  const source = { name: '프로젝트.5e', bytes: Uint8Array.of(10) }
  const events: CustomEvent[] = []
  const parent = { CustomEvent, dispatchEvent: (event: CustomEvent) => events.push(event) }
  const files = browserProjectFiles({ parent } as unknown as Window, async () => assert.fail())
  const result = await run(openProject(source, files, {
    ...codec, read: async () => ({ kind: 'project' }),
  }, () => library))
  assert.equal(result, null)
  assert.equal(events[0].type, '5e:project-open')
  assert.equal(events[0].detail.bytes, source.bytes)
  assert.equal(events[0].detail.name, source.name)
})

test('시험지 저장은 클릭과 같은 시점에 저장 창을 먼저 열고, 쓴 다음 닫는다', async () => {
  const events: string[] = []
  const parent = {
    async showSaveFilePicker({ suggestedName }: { suggestedName: string }) {
      events.push(suggestedName)
      return { name: '선택.5e', createWritable: async () => ({
        async write(blob: Blob) { events.push(await blob.text()) },
        async close() { events.push('닫기') },
      }) }
    },
  }
  const files = browserProjectFiles({ parent } as unknown as Window, async () => assert.fail())
  const task = run(saveProject(library, exam, catalog, files, {
    ...codec, build: bundle => { events.push(bundle.scope); return new Blob(['쓰기']) },
  }))
  assert.deepEqual(events, ['시험.5e', 'exam'])
  assert.deepEqual((await task).saved, { desktop: false, picked: true, name: '선택.5e' })
  assert.deepEqual(events, ['시험.5e', 'exam', '쓰기', '닫기'])
})

test('저장 취소와 저장 창을 제공하지 않는 경우를 구별한다', async () => {
  const parent = { showSaveFilePicker: async () => { throw { name: 'AbortError', message: '취소' } } }
  const cancelled = browserProjectFiles({ parent } as unknown as Window, async () => assert.fail())
  await assert.rejects(run(saveProject(library, null, catalog, cancelled, codec)), { name: 'AbortError', message: '취소' })
  const files = browserProjectFiles({} as Window, async (bytes, name, mime) => {
    assert.equal(mime, 'application/zip')
    assert.equal(new TextDecoder().decode(bytes), '5E')
    return { name, desktop: false }
  })
  const result = await run(saveProject(library, null, catalog, files, codec))
  assert.deepEqual(result.saved, { desktop: false, name: '5E_exam 보관함.5e' })
})
