import { TaskMini, TaskRail } from './tasks'
import { PreviewCards, VersionPicker, SourcePicker, ReviewIssues, ReviewOverview, useReview } from './results'
import { Conversation } from './conversation'
function WorkbenchHeader() {
  const review = useReview()
  const count = review?.issues.length ?? 0
  const reviewTitle = count ? '결과 확인 사항 ' + count + '개' : (review?.label ?? '결과 확인 사항')

  return (
    <header className="ai-head">
      <div className="ai-title-line">
        <h2 className="modal-title" id="ai-image-title">
          AI 이미지
        </h2>
        <div className="ai-workflow-switch" role="group" aria-label="AI 작업 종류">
          <button type="button" data-ai-workflow="image" aria-pressed="true">
            변환
          </button>
          <button type="button" data-ai-workflow="image-create" aria-pressed="false">
            생성
          </button>
          <button type="button" data-ai-workflow="graph" aria-pressed="false">
            복원
          </button>
          <button type="button" data-ai-workflow="graph-create" aria-pressed="false">
            대화로 만들기
          </button>
          <button type="button" data-ai-graph-direct="" title="빈 그래프 편집기에서 직접 그리기 (F)">
            직접
          </button>
        </div>
      </div>
      <div className="ai-head-status">
        <button
          type="button"
          className="ai-exam-send"
          data-ai-exam-send=""
          disabled
          title="현재 선택한 결과의 영역을 확인해 한글 문서에 넣습니다. 작업별 연결을 보존합니다."
        >
          한글에 넣기
        </button>
        <span className="ai-status" data-ai-status="" data-ai-status-quiet="">
          상태 확인 중…
        </span>
        <button
          type="button"
          className="ai-header-tool"
          data-ai-review-open=""
          aria-label={review && !count ? '결과 확인 사항 · ' + review.label : reviewTitle}
          title={reviewTitle}
          data-state={review?.state}
          aria-haspopup="dialog"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m4 6 1.5 1.5L8 4M11 6h9M4 12h3M11 12h9M4 18h3M11 18h9" />
          </svg>
          <span data-ai-review-count="" hidden={!count}>
            {review ? count : null}
          </span>
        </button>
        <button className="ai-close" type="button" data-ai-close="" aria-label="AI 이미지 닫기" title="닫기 (Esc)">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m5 5 10 10M15 5 5 15" />
          </svg>
        </button>
      </div>
    </header>
  )
}

function MediaTools() {
  return (
    <div className="ai-media-toolbar">
      <div className="ai-source-group" role="group" aria-label="원본 이미지 추가">
        <div className="ai-source-menu-shell">
          <button
            type="button"
            className="ai-source-menu-trigger ai-source-primary"
            data-ai-source-menu-trigger=""
            aria-haspopup="menu"
            aria-controls="ai-source-menu"
            aria-expanded="false"
          >
            <span className="ds-glyph-plus" aria-hidden="true">
              ＋
            </span>
            {' 소스 추가 '}
            <span className="ds-glyph-caret" aria-hidden="true">
              ▾
            </span>
          </button>
          <div id="ai-source-menu" className="ai-source-menu" role="menu" data-ai-source-menu="" hidden>
            <button type="button" role="menuitem" data-ai-source-action="file">
              파일에서 추가
            </button>
            <button type="button" role="menuitem" data-ai-source-action="clipboard">
              클립보드에서
            </button>
            <button
              type="button"
              role="menuitem"
              className="ai-search-trigger"
              data-ai-source-action="library"
              data-ai-reference-search=""
            >
              자료 라이브러리에서 찾기
            </button>
          </div>
        </div>
        <input
          id="ai-image-file-input"
          className="ai-source-file-input"
          type="file"
          accept="image/*"
          data-ai-source-file=""
          aria-label="파일에서 원본 이미지 추가"
          multiple
        />
      </div>
    </div>
  )
}

function Comparison() {
  return (
    <section className="ai-results mode-side-by-side" aria-label="원본과 생성 결과 비교">
      <header className="ai-compare-heading">
        <div className="ai-compare-controls" role="group" aria-label="보기 모드">
          <button
            type="button"
            data-ai-layout-mode="source"
            aria-pressed="false"
            title="Space로 수정본과 빠르게 비교"
          >
            원본
          </button>
          <button
            type="button"
            className="is-on"
            data-ai-layout-mode="result"
            aria-pressed="true"
            title="Space로 원본과 빠르게 비교"
          >
            수정본
          </button>
          <span className="ai-seg-div" aria-hidden="true" />
          <details className="ai-compare-menu">
            <summary data-ai-compare-menu-label="">비교 ▾</summary>
            <div className="ai-compare-menu-items">
              <button type="button" data-ai-layout-mode="side-by-side" aria-pressed="false">
                좌우 비교
              </button>
              <button type="button" data-ai-layout-mode="stacked" aria-pressed="false">
                상하 비교
              </button>
              <button type="button" data-ai-compare="" hidden aria-pressed="false">
                슬라이더 비교
              </button>
            </div>
          </details>
        </div>
        <div className="ai-pane-zoom" data-ai-pane-zoom="shared" role="group" aria-label="이미지 배율">
          <div className="ai-tool-seg">
            <button type="button" data-ai-zoom-action="out" aria-label="이미지 축소">
              −
            </button>
            <output data-ai-zoom-value="">100%</output>
            <button type="button" data-ai-zoom-action="in" aria-label="이미지 확대">
              ＋
            </button>
            <span className="ai-seg-div" aria-hidden="true" />
            <button type="button" data-ai-zoom-action="fit">
              좌우맞춤
            </button>
          </div>
          <button
            type="button"
            className="ai-zoom-help"
            aria-label="확대 및 이동 도움말"
            title={
              'Control 키 + 휠 또는 두 손가락 벌리기·오므리기: 확대·축소\n두 손가락 스크롤: 이동\n좌우맞춤: 이미지 폭에 맞춰 보기'
            }
          >
            ?
          </button>
        </div>
        <div className="ai-annotation-toolbar" role="group" aria-label="코멘트 도구">
          <div className="ai-tool-seg" role="group" aria-label="주석 도구">
            <button
              type="button"
              className="is-on"
              data-ai-comment-tool="pan"
              aria-pressed="true"
              title="그림을 이동합니다. 코멘트는 생성하지 않습니다"
            >
              이동
            </button>
            <span className="ai-seg-div" aria-hidden="true" />
            <span className="ai-comment-tools-label">코멘트</span>
            <button
              type="button"
              data-ai-comment-tool="point"
              aria-pressed="false"
              title="한 위치에 코멘트를 남깁니다"
            >
              점
            </button>
            <button
              type="button"
              data-ai-comment-tool="area"
              aria-pressed="false"
              title="사각형 영역에 코멘트를 남깁니다"
            >
              박스
            </button>
            <button
              type="button"
              data-ai-comment-tool="free"
              aria-pressed="false"
              title="자유롭게 둘러싼 영역에 코멘트를 남깁니다"
            >
              자유
            </button>
          </div>
          <div className="ai-tool-seg" role="group" aria-label="코멘트 표시">
            <button
              type="button"
              className="ai-comment-visibility"
              data-ai-comment-visibility=""
              aria-pressed="true"
              title="이미지 위의 코멘트 표시를 켜거나 끕니다"
            >
              코멘트 표시
            </button>
          </div>
        </div>
      </header>
      <div className="ai-comparison-grid">
        <section className="ai-image-pane ai-original-pane" aria-label="원본 이미지">
          <header className="ai-pane-head">
            <div className="ai-pane-head-controls">
              <div className="ai-pane-metadata">
                <strong>원본</strong>
                <SourcePicker />
                <div className="ai-source-chip" data-ai-source-decision="" hidden>
                  <button
                    type="button"
                    className="ai-source-chip-btn"
                    data-ai-source-chip=""
                    aria-haspopup="menu"
                    aria-expanded="false"
                    title="그림 출처 — 어떻게 다시 그릴지 정합니다"
                  >
                    <span className="ai-source-chip-key">출처</span>
                    <b data-ai-source-decision-text="">기출</b>
                    <span className="ai-source-auto" data-ai-source-auto="" hidden>
                      자동
                    </span>
                    <span className="ai-source-caret" aria-hidden="true">
                      ▾
                    </span>
                  </button>
                  <div
                    className="ai-source-pop"
                    data-ai-source-pop=""
                    role="menu"
                    aria-label="그림 출처"
                    data-escape-layer=""
                    hidden
                  >
                    <button type="button" role="menuitemradio" aria-checked="false" data-ai-source-choice="exam">
                      <i aria-hidden="true">✓</i>
                      <span>
                        <b>기출</b>
                        <small>글자·지시선만 지우고 나머지는 그대로 다시 그림</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked="false"
                      data-ai-source-choice="general"
                    >
                      <i aria-hidden="true">✓</i>
                      <span>
                        <b>교과서·사진</b>
                        <small>시험지 흑백 그림으로 정리 · 사진은 물체만 선화</small>
                      </span>
                    </button>
                    <button type="button" role="menuitemradio" aria-checked="false" aria-disabled="true" disabled>
                      <i aria-hidden="true" />
                      <span>
                        <b>실사 그대로</b>
                        <small>다시 그리지 않고 화질만 복구 · 1.7.4</small>
                      </span>
                    </button>
                    <p className="ai-source-why" data-ai-source-why="" />
                  </div>
                </div>
                <div className="ai-composition-toolbar" data-ai-composition-controls="" hidden>
                  <label>
                    {'배치 '}
                    <select data-ai-composition-select="" aria-label="원본 배치">
                      <option value="row1">한 줄에 1</option>
                      <option value="row2">한 줄에 2</option>
                      <option value="row3">한 줄에 3</option>
                      <option value="row4">한 줄에 4</option>
                      <option value="free">직접</option>
                    </select>
                  </label>
                </div>
                <button type="button" className="ai-replace-source" data-ai-replace-source="" hidden>
                  원본 교체
                </button>
                <input
                  className="ai-source-file-input"
                  type="file"
                  accept="image/*"
                  data-ai-replace-source-input=""
                  aria-label="선택한 원본을 파일로 교체"
                />
              </div>
            </div>
          </header>
          <details className="ai-reference-section" open>
            <summary>
              {'원본 이미지 '}
              <span data-ai-reference-count="">0</span>
            </summary>
            <div
              className="ai-composite-preview"
              data-ai-composite-preview=""
              data-orientation="horizontal"
              aria-label="연결된 원본 미리보기"
            />
            <div className="ai-reference-list" data-ai-attachment-list="">
              <p className="ai-reference-empty" data-ai-reference-empty="">
                이미지를 추가하면 원본이 여기에 표시됩니다.
              </p>
            </div>
          </details>
        </section>
        <section className="ai-image-pane ai-result-pane" aria-label="생성 결과">
          <header className="ai-pane-head">
            <div className="ai-pane-head-controls">
              <div className="ai-pane-metadata">
                <strong>수정본</strong>
                <VersionPicker />
                <div
                  className="ai-label-view"
                  data-ai-label-view=""
                  role="group"
                  aria-label="수정본 라벨 표시"
                  hidden
                >
                  <button type="button" data-ai-label-view-mode="included" aria-pressed="true">
                    라벨 포함
                  </button>
                  <button type="button" data-ai-label-view-mode="diagram" aria-pressed="false">
                    그림만
                  </button>
                </div>
              </div>
            </div>
          </header>
          <div className="ai-result-state" data-ai-result-state="" data-state="idle">
            생성 전
          </div>
          <div className="ai-previews" data-ai-previews="">
            <div className="ai-generating" data-ai-generating="" role="status" aria-live="polite" hidden>
              <div className="ai-e-loader" aria-hidden="true">
                <div className="ai-e-cloud">
                  <i>E</i>
                  <i>E</i>
                  <i>E</i>
                  <i>E</i>
                  <i>E</i>
                </div>
                <div className="ai-e-core">
                  E<span data-ai-e-count="">1</span>
                </div>
              </div>
              <strong data-ai-progress-title="">이미지 생성 준비 중</strong>
              <span data-ai-progress-detail="">런타임의 요청 수락을 기다리고 있습니다.</span>
              <div className="ai-progress-facts" aria-label="이미지 생성 진행 상태">
                <span data-ai-progress-stage="">요청 수락 대기</span>
                <time data-ai-elapsed="" dateTime="PT0S">
                  시간 알 수 없음
                </time>
              </div>
              <div className="ai-progress-track" aria-hidden="true">
                <i />
              </div>
              <small>복잡한 그림은 몇 분 정도 걸릴 수 있습니다. 창을 닫아도 작업은 계속됩니다.</small>
            </div>
            <div className="ai-empty ai-stage-empty" data-ai-empty="">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="1.5" />
                <path d="m5 17 4.5-4.5 3.2 3.2 2-2L19 18" />
              </svg>
              <strong>작업할 이미지를 추가하세요</strong>
              <span>이미지를 끌어놓거나 파일을 선택하세요.</span>
              <button className="ai-stage-add" type="button" data-ai-add-file="">
                이미지 선택
              </button>
            </div>
          </div>
        </section>
      </div>
    </section>
  )
}

function ReviewDialog() {
  return (
    <dialog
      className="ai-info-dialog"
      role="dialog"
      aria-modal="true"
      data-ai-review-dialog=""
      aria-labelledby="ai-review-dialog-title"
    >
      <header>
        <h3 id="ai-review-dialog-title">결과 확인 사항</h3>
        <button type="button" data-ai-info-close="" aria-label="결과 확인 사항 닫기">
          ×
        </button>
      </header>
      <div data-ai-review-content="">
        <ReviewOverview />
        <ReviewIssues />
      </div>
    </dialog>
  )
}

function ConnectionDialog() {
  return (
    <dialog
      className="ai-info-dialog"
      role="dialog"
      aria-modal="true"
      data-ai-connection-dialog=""
      aria-labelledby="ai-connection-dialog-title"
    >
      <header>
        <h3 id="ai-connection-dialog-title">연결 정보</h3>
        <button type="button" data-ai-info-close="" aria-label="연결 정보 닫기">
          ×
        </button>
      </header>
      <div data-ai-connection-content="" />
    </dialog>
  )
}

export function ImageWorkbench() {
  return (
    <>
      <section
        className="modal modal-ai ai-workbench"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-image-title"
      >
        <WorkbenchHeader />
        <MediaTools />
        <div className="ai-workspace">
          <Comparison />
          <TaskRail />
          <Conversation />
          <TaskMini />
        </div>
        <ConnectionDialog />
      </section>
      <ReviewDialog />
      <PreviewCards />
    </>
  )
}
