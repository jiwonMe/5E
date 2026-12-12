import { memo } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { examById, EXAM_STATUS, libraryQuestions, POOLS, type ExamRef, type QuestionRef } from "../domain/exams";
import { cardIcon, clipboardIcon, ExamIcon, libraryIcon, QuestionIcon, trashIcon } from "./navigation-icons";

type ExamStatus = keyof typeof EXAM_STATUS;
type Data = {
  readonly questions: readonly QuestionRef[];
  readonly exams: readonly (ExamRef & { readonly status: ExamStatus })[];
  readonly ideas?: readonly unknown[];
  readonly trash?: { questions: readonly unknown[]; exams: readonly unknown[] };
};

type View = {
  readonly name: string;
  readonly lib?: { pool?: string };
  readonly libOn?: boolean;
  readonly examId?: string | null;
  readonly status?: ExamStatus;
  readonly kind?: "q" | "e";
  readonly benchBusy?: boolean;
  readonly drawerOn?: boolean;
  readonly clipCount?: number;
};

// 카드 입력은 같은 자료 객체를 바꿀 수 있으므로 메뉴가 읽는 값만 별도로 꺼낸다.
// 문항을 보관함에서 한 번만 추려 두 단계의 개수를 구한다.
export function navigationProps(data: Data, view: View, shortcut: string) {
  const library = libraryQuestions(data);
  const done = library.filter(q => q.workflow === "complete").length;
  const examCount = (status: ExamStatus) => data.exams.filter(exam => exam.status === status).length;
  const selectedExam = view.name === "exams" ? view.status || "drafting"
    : view.name === "exam" && view.examId ? examById(data, view.examId)?.status : undefined;

  return {
    selectedExam,
    selectedPool: view.name === "library" ? view.lib?.pool || "drafting" : undefined,
    selectedTrash: view.name === "trash" ? view.kind : undefined,
    ideasOpen: view.name === "ideas",
    canToggleLibrary: view.name === "card",
    libraryOpen: !!view.libOn,
    canResume: !!view.benchBusy && view.name !== "card",
    clipboardOpen: !!view.drawerOn,
    shortcut,
    clips: view.clipCount || 0,
    ideas: data.ideas?.length ?? 0,
    drafting: library.length - done,
    done,
    draftingExams: examCount("drafting"),
    doneExams: examCount("done"),
    endedExams: examCount("ended"),
    deletedQuestions: data.trash?.questions.length ?? 0,
    deletedExams: data.trash?.exams.length ?? 0,
  };
}

type NavigationProps = ReturnType<typeof navigationProps>;

function TrashButton({ kind, current, count }: {
  kind: "q" | "e";
  current: boolean;
  count: number;
}) {
  return (
    <button type="button" className="nav nav-trash" data-nav="trash" data-trash={kind}
      aria-current={current} title="휴지통 — 14일 뒤 자동으로 비워집니다">
      {trashIcon}<span>휴지통</span><b>{count}</b>
    </button>
  );
}

// 클릭 처리는 app.js가 .side에서 위임받는다. 접기 애니메이션에 쓰는 직계 자식도 그대로 둔다.
export const Navigation = memo(function Navigation(props: NavigationProps) {
  const libraryTitle = !props.canToggleLibrary ? "문항 카드나 아이디어 판을 열면 라이브러리를 켤 수 있습니다"
    : props.libraryOpen ? "라이브러리 끄기" : "라이브러리 켜기";
  const examCounts = { drafting: props.draftingExams, done: props.doneExams, ended: props.endedExams };

  return (
    <>
      <div className="side-top" aria-hidden="true" />
      <button type="button" className="nav nav-lib" data-nav="lib" aria-pressed={props.libraryOpen}
        disabled={!props.canToggleLibrary} aria-disabled={props.canToggleLibrary ? undefined : true}
        title={libraryTitle}>
        {libraryIcon}<span>라이브러리</span>
        {props.libraryOpen && <i className="nav-led" aria-hidden="true" />}
      </button>
      <div className="side-div" />
      <p className="side-label">문항</p>
      <button type="button" className="nav nav-idea" data-nav="ideas" aria-current={props.ideasOpen} title="아이디어">
        <QuestionIcon stage="idea" /><span>아이디어</span><b>{props.ideas}</b>
      </button>
      {(["drafting", "done"] as const).map(pool => (
        <button type="button" className="nav" data-nav="library" data-pool={pool} key={pool}
          aria-current={props.selectedPool === pool} title={POOLS[pool]}>
          <QuestionIcon stage={pool === "drafting" ? "work" : pool} /><span>{POOLS[pool]}</span><b>{props[pool]}</b>
        </button>
      ))}
      <TrashButton kind="q" current={props.selectedTrash === "q"} count={props.deletedQuestions} />
      <p className="side-label">시험지<button type="button" className="side-add" data-nav="new-exam"
        title="새 시험지" aria-label="새 시험지"><ExamIcon stage="new" /></button></p>
      {(["drafting", "done", "ended"] as const).map(status => (
        <button type="button" className="nav" data-nav="exams" data-status={status} key={status}
          aria-current={props.selectedExam === status} title={EXAM_STATUS[status]}>
          <ExamIcon stage={status === "drafting" ? "work" : status} />
          <span>{EXAM_STATUS[status]}</span><b>{examCounts[status]}</b>
        </button>
      ))}
      <TrashButton kind="e" current={props.selectedTrash === "e"} count={props.deletedExams} />
      <span className="side-sp" />
      {props.canResume && (
        <button type="button" className="nav nav-bench" data-nav="bench" title="열어 둔 문항 카드·아이디어 판으로">
          {cardIcon}<span>지금 작업으로</span>
        </button>
      )}
      <button type="button" className="nav nav-drawer" data-nav="drawer" aria-pressed={props.clipboardOpen}
        title={`클립보드 — 넣어 둔 그림·객체를 꺼내 쓰기 (${props.shortcut})`}>
        {clipboardIcon}<span>클립보드</span>{props.clips > 0 && <b>{props.clips}</b>}
      </button>
    </>
  );
});

const roots = new WeakMap<HTMLElement, Root>();

export function renderNav(element: HTMLElement, data: Data, view: View): void {
  let root = roots.get(element);
  if (!root) {
    root = createRoot(element);
    roots.set(element, root);
  }
  const apple = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
  const props = navigationProps(data, view, apple ? "⇧⌘V" : "Ctrl+Shift+V");
  // 상위 문서는 첫 [data-pool]을 시트의 준비 신호로 사용한다.
  flushSync(() => root.render(<Navigation {...props} />));
}
