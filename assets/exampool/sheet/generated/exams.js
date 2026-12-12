// 자동 생성 파일입니다. src/를 수정하고 npm run build:editor를 실행하세요.

// src/sheet/domain/exams.ts
var EXAM_STATUS = { drafting: "출제 중", done: "출제 완료", ended: "시험 종료" };
var POOLS = { drafting: "출제 중", done: "출제 완료", inexam: "시험지에 담김" };
var TRASH_DAYS = 14;
var examById = ({ exams }, id) => exams.find((exam) => exam.id === id) ?? null;
var examOf = ({ exams }, id) => exams.find((exam) => exam.items.includes(id)) ?? null;
function libraryQuestions(data) {
  const used = new Set(data.exams.flatMap((exam) => exam.items));
  return data.questions.filter((q) => !used.has(q.id));
}
function poolQuestions(data, pool) {
  const used = new Set(data.exams.flatMap((exam) => exam.items));
  return data.questions.filter((q) => used.has(q.id) ? pool === "inexam" : pool !== "inexam" && q.workflow === "complete" === (pool === "done"));
}
var poolOf = (data, question) => examOf(data, question.id) ? "inexam" : question.workflow === "complete" ? "done" : "drafting";
function dropBeforeIndex(items, id, beforeId) {
  const from = items.indexOf(id);
  const before = items.indexOf(beforeId);
  if (from < 0 || before < 0) return -1;
  return from < before ? before - 1 : before;
}
function inserted(items, id, position = items.length) {
  const at = Math.min(items.length, Math.max(0, position));
  return [...items.slice(0, at), id, ...items.slice(at)];
}
function orderChanges(data, action) {
  const { id } = action;
  if (action.type === "move") {
    const exam = examById(data, action.examId);
    if (!exam) return [];
    const from = exam.items.indexOf(id);
    const to = Math.max(0, Math.min(action.to, exam.items.length - 1));
    if (from === -1 || from === to) return [];
    return [{ examId: exam.id, items: inserted(exam.items.filter((item) => item !== id), id, to) }];
  }
  if (action.type === "assign" && !examById(data, action.examId)) throw Error("시험지를 찾지 못했습니다.");
  return data.exams.flatMap((exam) => {
    const items = exam.items.filter((item) => item !== id);
    if (action.type === "assign" && exam.id === action.examId) {
      return [{ examId: exam.id, items: inserted(items, id, action.at) }];
    }
    return items.length === exam.items.length ? [] : [{ examId: exam.id, items }];
  });
}
function availableNumber(data, q) {
  const used = new Set(libraryQuestions(data).filter((other) => other.id !== q.id).map((other) => String(other.number)));
  if (!used.has(String(q.number))) return q.number;
  let number = 1;
  while (used.has(String(number))) number++;
  return String(number);
}
var limits = { nObj: 200, nEssay: 200, total: 1e3, time: 600 };
function validFrame({ frame, goal }) {
  if (frame !== void 0 && !["basic", "kice", "sheet", "form"].includes(frame)) return false;
  if (goal === void 0) return true;
  if (!goal || typeof goal !== "object" || Array.isArray(goal)) return false;
  if (goal.subject !== void 0 && !(typeof goal.subject === "string" && goal.subject.length <= 40)) return false;
  const values = goal.range;
  if (values !== void 0 && !(Array.isArray(values) && values.length <= 40 && values.every((value) => typeof value === "string" && value.length <= 80))) return false;
  for (const [key, max] of Object.entries(limits)) {
    const value = goal[key];
    if (value != null && !(typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max)) return false;
  }
  return ["points", "diff", "rule", "edited"].every((key) => goal[key] === void 0 || typeof goal[key] === "boolean");
}
function createExam(id, title, time) {
  return { id, title, status: "drafting", items: [], createdAt: time, updatedAt: time };
}
function normalizeCollections(data, time, legacyId) {
  const cutoff = time - TRASH_DAYS * 864e5;
  const retained = (items) => {
    if (!Array.isArray(items)) return [];
    const expired = (item) => Date.parse(item.at) < cutoff;
    return items.some(expired) ? items.filter((item) => !expired(item)) : items;
  };
  const legacy = data.examSet;
  const exams = Array.isArray(data.exams) ? data.exams : legacy?.items && legacyId ? [{ ...createExam(legacyId, legacy.title || "출제 중인 시험지 1", new Date(time).toISOString()), items: [...legacy.items] }] : [];
  const trash = data.trash;
  const questions = retained(trash?.questions);
  const deletedExams = retained(trash?.exams);
  return {
    exams,
    ideas: Array.isArray(data.ideas) ? data.ideas : [],
    trash: trash && questions === trash.questions && deletedExams === trash.exams ? trash : { ...trash, questions, exams: deletedExams }
  };
}
function questionNumbers(data, examId) {
  const items = examById(data, examId)?.items ?? [];
  return new Map(items.map((id, index) => [id, String(index + 1)]));
}
function validateExams({ questions, exams }) {
  if (!Array.isArray(exams) || exams.length > 200) throw Error("시험지 목록을 확인하세요.");
  const available = new Set(questions.map((q) => q.id));
  const ids = /* @__PURE__ */ new Set();
  for (const exam of exams) {
    if (!exam || typeof exam.id !== "string" || ids.has(exam.id) || typeof exam.title !== "string" || exam.title.length > 200 || !Object.hasOwn(EXAM_STATUS, exam.status) || !Array.isArray(exam.items) || exam.items.length > 200) throw Error("시험지 정보를 확인하세요.");
    const { after, breaks, formId } = exam;
    if (formId !== void 0 && (typeof formId !== "string" || formId.length > 80)) throw Error("시험지 양식 표시를 확인하세요.");
    if (after !== void 0 && (!after || typeof after !== "object" || Object.values(after).some((n) => !(Number(n) >= 0 && Number(n) <= 200)))) throw Error("시험지 문항 여백을 확인하세요.");
    if (breaks !== void 0 && (!breaks || typeof breaks !== "object" || Object.values(breaks).some((v) => v !== true))) throw Error("시험지 단 나누기 표시를 확인하세요.");
    if (!validFrame(exam)) throw Error("시험지 틀·속성을 확인하세요.");
    ids.add(exam.id);
    for (const id of exam.items) {
      if (!available.delete(id)) throw Error("시험지 구성의 문항 목록을 확인하세요.");
    }
  }
}
export {
  EXAM_STATUS,
  POOLS,
  TRASH_DAYS,
  availableNumber,
  createExam,
  dropBeforeIndex,
  examById,
  examOf,
  libraryQuestions,
  normalizeCollections,
  orderChanges,
  poolOf,
  poolQuestions,
  questionNumbers,
  validFrame,
  validateExams
};
