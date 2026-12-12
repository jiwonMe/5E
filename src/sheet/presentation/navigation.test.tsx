import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Navigation, navigationProps } from "./navigation";

const data = {
  questions: [
    { id: "draft" }, { id: "review", workflow: "review" },
    { id: "done", workflow: "complete" }, { id: "used", workflow: "complete" },
  ],
  exams: [
    { id: "a", status: "drafting", items: ["used"] },
    { id: "b", status: "done", items: [] },
    { id: "c", status: "ended", items: [] },
  ],
  ideas: [{}],
  trash: { questions: [{}, {}], exams: [{}] },
} as const;

function markup(view: Parameters<typeof navigationProps>[1]) {
  return renderToStaticMarkup(<Navigation {...navigationProps(data, view, "⇧⌘V")} />);
}

test("문항 보관함은 시험지에 담은 문항을 빼고 초안과 검토 중을 함께 센다", () => {
  const nav = navigationProps(data, { name: "library" }, "");
  assert.equal(nav.drafting, 2);
  assert.equal(nav.done, 1);
  assert.equal(nav.selectedPool, "drafting");
  assert.equal(nav.ideas, 1);
  assert.equal(nav.deletedQuestions, 2);
  assert.equal(nav.deletedExams, 1);
  assert.deepEqual([nav.draftingExams, nav.doneExams, nav.endedExams], [1, 1, 1]);
});

test("예전 문서에서 아이디어·휴지통이 빠져도 개수는 0으로 표시한다", () => {
  const nav = navigationProps({ questions: [], exams: [] }, { name: "ideas" }, "");
  assert.deepEqual([nav.ideas, nav.deletedQuestions, nav.deletedExams], [0, 0, 0]);
  assert.equal(nav.ideasOpen, true);
});

test("화면에 따라 문항·시험지·휴지통에서 현재 위치 하나만 표시한다", () => {
  assert.match(markup({ name: "library", lib: { pool: "done" } }), /data-pool="done" aria-current="true"/);
  assert.match(markup({ name: "exams" }), /data-status="drafting" aria-current="true"/);
  const exam = markup({ name: "exam", examId: "c" });
  assert.match(exam, /data-status="ended" aria-current="true"/);
  assert.match(exam, /data-nav="new-exam" title="새 시험지" aria-label="새 시험지"/);
  assert.equal(exam.match(/aria-current="true"/g)?.length, 1);
  assert.doesNotMatch(exam, /data-pool="inexam"/);
  assert.doesNotMatch(markup({ name: "exam", examId: "missing" }), /aria-current="true"/);
  assert.match(markup({ name: "trash", kind: "q" }), /data-trash="q" aria-current="true"/);
  assert.match(markup({ name: "trash", kind: "e" }), /data-trash="e" aria-current="true"/);
});

test("카드 안팎에서 라이브러리·지금 작업으로·클립보드 단추의 상태를 유지한다", () => {
  const list = markup({ name: "library", benchBusy: true });
  assert.match(list, /data-nav="lib"[^>]*disabled="" aria-disabled="true"/);
  assert.match(list, /data-nav="bench"/);
  assert.match(list, /<span>클립보드<\/span><\/button>/);
  const card = markup({ name: "card", benchBusy: true, libOn: true, drawerOn: true, clipCount: 2 });
  assert.match(card, /data-nav="lib" aria-pressed="true" title="라이브러리 끄기"/);
  assert.match(card, /class="nav-led"/);
  assert.doesNotMatch(card, /data-nav="bench"/);
  assert.match(card, /data-nav="drawer" aria-pressed="true" title="[^"]*⇧⌘V/);
  assert.match(card, /<span>클립보드<\/span><b>2<\/b>/);
});
