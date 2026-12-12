// 이전 호출부가 잡고 있는 시험지와 items 배열의 참조를 유지한다.
// 순서·소속·번호 규칙과 자료 검사는 src/sheet/domain/exams.ts에 있다.
import { createExam, normalizeCollections, questionNumbers, examById, availableNumber, orderChanges } from './generated/exams.js';
export { TRASH_DAYS, POOLS, EXAM_STATUS, validateExams, examById, examOf,
  libraryQuestions, poolOf, poolQuestions, dropBeforeIndex } from './generated/exams.js';

const now = () => new Date().toISOString();
export function newExam(title = '새 시험지') {
  return createExam(crypto.randomUUID(), title, now());
}

export function normalizeExams(data) {
  const migrate = !Array.isArray(data.exams) && data.examSet?.items;
  Object.assign(data, normalizeCollections(data, Date.now(), migrate ? crypto.randomUUID() : undefined));
  delete data.examSet;
  return data;
}

function applyOrder(data, action) {
  const changes = orderChanges(data, action);
  for (const change of changes) {
    const exam = examById(data, change.examId);
    exam.items.splice(0, exam.items.length, ...change.items);
    exam.updatedAt = now();
  }
  return changes.length > 0;
}
export function addToExam(data, examId, id, at) {
  applyOrder(data, { type: 'assign', examId, id, at });
}
export function removeFromExam(data, id) {
  applyOrder(data, { type: 'remove', id });
  const q = data.questions.find(item => item.id === id);
  if (q) q.number = availableNumber(data, q);
}
export function moveInExam(data, examId, id, to) {
  return applyOrder(data, { type: 'move', examId, id, to });
}
// 시험지 순서대로 문항 번호(1, 2, …)를 매긴다.
export function renumberExam(data, examId) {
  const numbers = questionNumbers(data, examId);
  for (const question of data.questions) {
    if (numbers.has(question.id)) question.number = numbers.get(question.id);
  }
}
