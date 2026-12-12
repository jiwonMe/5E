import { useContext } from 'react'
import { Results } from './results'
import { ChatLog } from './chat'

function ConversationCaption() {
  return (
    <div className="ai-conversation-caption">
      <strong data-ai-conversation-caption="">그림 설정</strong>
    </div>
  )
}

function CompactSettings() {
  return (
    <section className="ai-compact-settings" data-ai-compact-settings="" aria-label="변환 설정">
      <div className="ai-setting-row ai-source-kind-row" data-ai-source-kind-row="" hidden>
        <span>출처</span>
        <div className="ai-setting-pair" data-ai-setting-key="kind" role="group" aria-label="그림 출처">
          <button type="button" data-ai-setting-value="general" aria-pressed="false">
            교과서·사진
          </button>
          <button type="button" data-ai-setting-value="exam" aria-pressed="false">
            기출
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="출처 도움말"
          aria-expanded="false"
          data-ai-help-title="그림 출처"
          data-ai-setting-help="라이브러리 기출·학평, 5E_hwp 시험지 그림은 기출로, 라이브러리 교과서는 교과서로 자동으로 정합니다. 기출은 그림을 다시 그리지 않고 원본 그대로 두며 보이는 글자를 모두 편집 라벨로 살립니다. 교과서는 평가원 스타일로 새로 그리고, 물체 말고는 글자·제목 딱지·배경 띠·안내 화살표·말풍선·캐릭터를 지웁니다. 파일·붙여넣기·캡처로 넣은 그림은 여기서 골라 주세요."
        >
          ?
        </button>
      </div>
      <div className="ai-setting-row" hidden>
        <span>변환 모델</span>
        <div className="ai-setting-pair" data-ai-setting-key="model" role="group" aria-label="변환 모델">
          <button type="button" data-ai-model-choice="sol" aria-pressed="false">
            Sol 6.1
          </button>
          <button type="button" data-ai-model-choice="luna" aria-pressed="false">
            Luna 6
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="변환 모델 도움말"
          aria-expanded="false"
          data-ai-help-title="변환 모델"
          data-ai-setting-help="그림 변환에 사용할 모델입니다. 라벨 복원은 선택한 모델과 관계없이 Luna 6 · 보통으로 진행합니다."
        >
          ?
        </button>
      </div>
      <div className="ai-setting-row" data-ai-label-row="">
        <span>라벨 복원</span>
        <div className="ai-setting-pair" data-ai-setting-key="labels" role="group" aria-label="라벨 복원">
          <button type="button" data-ai-setting-value="remove" aria-pressed="false">
            끄기
          </button>
          <button type="button" data-ai-setting-value="restore-editable" aria-pressed="false">
            켜기
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="라벨 복원 도움말"
          aria-expanded="false"
          data-ai-help-title="라벨 복원"
          data-ai-setting-help="켜면 원본 라벨을 편집 가능한 글자와 지시선으로 복원합니다. 원본에 없는 라벨은 만들지 않습니다. 결과의 위치와 연결 대상을 확인해 주세요."
        >
          ?
        </button>
      </div>
      <div className="ai-setting-row" data-ai-verification-row="" hidden>
        <span>라벨 검수</span>
        <div
          className="ai-setting-pair"
          data-ai-setting-key="verification"
          role="group"
          aria-label="라벨 검수 방식"
        >
          <button type="button" data-ai-setting-value="draft-first" aria-pressed="false">
            초안 먼저
          </button>
          <button type="button" data-ai-setting-value="full" aria-pressed="false">
            자동 검수
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="라벨 검수 도움말"
          aria-expanded="false"
          data-ai-help-title="라벨 검수"
          data-ai-setting-help="초안 먼저는 일반 그림의 편집 라벨을 로컬 배치로 먼저 제공합니다. 위치·문구·연결을 확인하고 필요하면 결과 카드에서 추가 검수하세요. 기출 제거가 보류되면 원본 옆에 라벨 목록을 제공합니다. 초안을 자동 승인하지 않습니다."
        >
          ?
        </button>
      </div>
      <div className="ai-settings-divider" />
      <div className="ai-settings-caption" hidden>
        이미지 처리
      </div>
      <div className="ai-setting-row">
        <span>배경 제거</span>
        <div className="ai-setting-pair" data-ai-setting-key="background" role="group" aria-label="배경 제거">
          <button type="button" data-ai-setting-value="preserve" aria-pressed="false">
            끄기
          </button>
          <button type="button" data-ai-setting-value="connected" aria-pressed="false">
            켜기
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="배경 제거 도움말"
          aria-expanded="false"
          data-ai-help-title="배경 제거"
          data-ai-setting-help="켜면 그림 바깥의 흰 배경을 투명하게 처리합니다. 그림 내부의 흰색과 채움은 유지합니다. 객체 분리 중에는 바깥 배경 제거가 함께 적용됩니다."
        >
          ?
        </button>
      </div>
      <div className="ai-setting-row">
        <span>객체 분리</span>
        <div className="ai-setting-pair" data-ai-setting-key="objects" role="group" aria-label="객체 분리">
          <button type="button" data-ai-setting-value="off" aria-pressed="false">
            끄기
          </button>
          <button type="button" data-ai-setting-value="auto" aria-pressed="false">
            켜기
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="객체 분리 도움말"
          aria-expanded="false"
          data-ai-help-title="객체 분리"
          data-ai-setting-help="켜면 떨어져 있는 객체를 자동 감지해 각각 사용할 수 있게 분리합니다. 맞닿거나 겹친 구조는 함께 처리될 수 있습니다. 켜는 동안 배경 제거도 함께 적용됩니다."
        >
          ?
        </button>
      </div>
      <div className="ai-setting-row ai-fast-replace-row" data-ai-fast-replace-row="">
        <span title="글자 바꾸기 빠르게">글자 빠르게</span>
        <div
          className="ai-setting-pair"
          data-ai-fast-replace-group=""
          role="group"
          aria-label="글자 바꾸기 빠르게"
          title="다시 그리지 않고 5E 글꼴로 바꿈"
        >
          <button type="button" data-ai-fast-replace="0" aria-pressed="true" className="is-on">
            끄기
          </button>
          <button type="button" data-ai-fast-replace="1" aria-pressed="false">
            켜기
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="글자 바꾸기 빠르게 도움말"
          aria-expanded="false"
          data-ai-help-title="글자 바꾸기 빠르게"
          data-ai-setting-help="글자만 바꾸는 고침을 그림을 다시 그리지 않고 몇 초 만에 합니다. 새 글자는 5E 글꼴로 들어갑니다."
        >
          ?
        </button>
      </div>
      <div className="ai-separation-note" data-ai-separation-note="" hidden>
        <span data-ai-separation-text="" />
        <button type="button" className="ai-text-link" data-ai-separation-manual="">
          직접 나누기
        </button>
      </div>
      <div className="ai-setting-row" hidden>
        <span>화살표 제거</span>
        <div className="ai-setting-pair" data-ai-setting-key="arrows" role="group" aria-label="화살표 제거">
          <button type="button" data-ai-setting-value="keep" aria-pressed="false">
            끄기
          </button>
          <button type="button" data-ai-setting-value="remove" aria-pressed="false">
            켜기
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="화살표 제거 도움말"
          aria-expanded="false"
          data-ai-help-title="화살표 제거"
          data-ai-setting-help="켜면 힘·이동 방향 등 과학적 의미의 화살표도 제거합니다. 의미가 필요하면 끄세요. 라벨 소속 지시선과 끝점은 라벨 처리에 따라 함께 제거하거나 편집 객체로 복원합니다."
        >
          ?
        </button>
      </div>
      <div className="ai-setting-row" hidden>
        <span>보조선 제거</span>
        <div className="ai-setting-pair" data-ai-setting-key="guides" role="group" aria-label="보조선 제거">
          <button type="button" data-ai-setting-value="keep" aria-pressed="false">
            끄기
          </button>
          <button type="button" data-ai-setting-value="remove" aria-pressed="false">
            켜기
          </button>
        </div>
        <button
          type="button"
          className="ai-setting-help"
          aria-label="보조선 제거 도움말"
          aria-expanded="false"
          data-ai-help-title="보조선 제거"
          data-ai-setting-help="켜면 설명용 보조선·확대 연결선·강조틀을 제거합니다. 실제 관·도선·윤곽선·계기 눈금은 유지합니다. 라벨 소속 지시선은 이 설정과 별도로 처리합니다."
        >
          ?
        </button>
      </div>
      <p className="ai-settings-summary" data-ai-settings-summary="">
        라벨 없이 그림만 변환
      </p>
      <p data-ai-output-processing-status="" role="status" aria-live="polite">
        원본 PNG를 그대로 사용합니다.
      </p>
      <details className="ai-source-treatment">
        <summary>원본 처리 방식</summary>
        <label className="ai-review-toggle">
          <input type="checkbox" data-ai-precise-restore="" data-ai-input-mutator="" />
          {' 결과를 원본과 대조해 추가 보정'}
        </label>
      </details>
    </section>
  )
}

function WorkflowSettings() {
  return (
    <div className="ai-settings-native-controls" hidden>
      <div className="ai-source-label-control">
        <label className="ai-output-processing-row">
          <span>원본 종류</span>
          <select data-ai-image-kind="" data-ai-input-mutator="" aria-label="그림 출처" defaultValue="">
            <option value="">출처를 골라 주세요</option>
            <option value="exam">기출 · 원본 그대로</option>
            <option value="general">교과서 · 평가원 스타일로 새로</option>
          </select>
        </label>
        <label className="ai-output-processing-row">
          <span>라벨 처리</span>
          <select
            data-ai-label-result=""
            data-ai-input-mutator=""
            aria-label="라벨 처리"
            defaultValue="restore-editable"
          >
            <option value="">선택해 주세요</option>
            <option value="remove">라벨 삭제</option>
            <option value="restore-editable">편집 라벨 복원</option>
          </select>
        </label>
        <label className="ai-output-processing-row">
          <span>라벨 검수</span>
          <select
            data-ai-label-verification=""
            data-ai-input-mutator=""
            aria-label="라벨 검수 방식"
            defaultValue="draft-first"
          >
            <option value="draft-first">편집 초안 먼저 · 검수 선택</option>
            <option value="full">자동 검수 후 제공</option>
          </select>
        </label>
        <label hidden>
          <input
            type="checkbox"
            data-ai-preserve-source-labels=""
            data-ai-input-mutator=""
            aria-describedby="ai-source-label-note"
          />
          {' 편집 라벨 복원'}
        </label>
        <p id="ai-source-label-note" className="ai-mark-policy-note" data-ai-source-label-note="">
          라벨의 글자·지시선·끝점을 함께 제거합니다. 기출은 필요한 영역만 처리하며, 편집 복원은 기존 라벨을 수정
          가능한 객체로 만듭니다.
        </p>
      </div>
      <section className="ai-output-processing" data-ai-output-processing="" aria-label="생성 결과 처리">
        <label className="ai-output-processing-row ai-output-option-background">
          <span>배경</span>
          <select data-ai-background-policy="" aria-label="생성 결과 배경 처리">
            <option value="preserve">원본 유지</option>
            <option value="connected">외부 배경 제거</option>
          </select>
        </label>
        <label className="ai-output-processing-row ai-output-option-palette">
          <span>색상</span>
          <select data-ai-exam-palette="" aria-label="생성 결과 색상 처리">
            <option value="false">원본 색상</option>
            <option value="true">무채색</option>
          </select>
        </label>
        <label className="ai-output-processing-row ai-output-option-thickness">
          <span>선 굵기</span>
          <select data-ai-line-thickness="" aria-label="생성 결과 선 굵기">
            <option value="0">원본</option>
            <option value="1">+1px</option>
            <option value="2">+2px</option>
          </select>
        </label>
        <label className="ai-output-processing-row ai-output-option-separation-detail">
          <span>객체 분리</span>
          <select data-ai-separation-mode="" aria-label="생성 결과 객체 분리 방식">
            <option value="off">사용 안 함</option>
            <option value="auto">자동 감지</option>
            <option value="grid">격자 기준</option>
            <option value="manual">직접 지정</option>
          </select>
        </label>
        <p className="ai-output-processing-note ai-output-processing-note-pro">
          생성된 이미지도 이 패널 안에서 객체 분리 방식을 바꿀 수 있습니다.
        </p>
        <p className="ai-output-processing-note ai-output-processing-note-lite">
          분리는 떨어진 물체를 중심으로 작동합니다. 맞닿거나 겹친 물체는 함께 처리될 수 있습니다.
        </p>
      </section>
    </div>
  )
}

function ConversationBody() {
  const { chat } = useContext(Results)
  return (
    <div className="ai-side-content">
      <section className="ai-comments-panel" data-ai-comments-panel="" aria-label="위치별 코멘트">
        <section
          className="ai-legacy-result-settings"
          data-ai-legacy-result-settings=""
          hidden
          aria-label="저장된 그림 처리"
        >
          <strong>저장된 그림 처리</strong>
          <p>추가 AI 요청 없이 이 기기에서 처리합니다. 생성 원본은 유지됩니다.</p>
          <div className="ai-setting-row">
            <span>배경</span>
            <div
              className="ai-setting-pair"
              data-ai-setting-key="background"
              role="group"
              aria-label="저장된 그림 배경 처리"
            >
              <button type="button" data-ai-setting-value="preserve" aria-pressed="false">
                원본 유지
              </button>
              <button type="button" data-ai-setting-value="connected" aria-pressed="false">
                외부 흰색 제거
              </button>
              <button
                type="button"
                data-ai-setting-value="all-near-white"
                data-ai-legacy-pro-choice=""
                aria-pressed="false"
                title="물체 내부의 흰색도 제거합니다"
              >
                내부 흰색도 제거
              </button>
            </div>
          </div>
          <div className="ai-setting-row">
            <span>객체 분리</span>
            <div
              className="ai-setting-pair"
              data-ai-setting-key="objects"
              role="group"
              aria-label="저장된 그림 객체 분리"
            >
              <button type="button" data-ai-setting-value="off" aria-pressed="false">
                한 장
              </button>
              <button type="button" data-ai-setting-value="auto" aria-pressed="false">
                자동 분리
              </button>
              <button type="button" data-ai-setting-value="grid" data-ai-legacy-pro-choice="" aria-pressed="false">
                격자 분리
              </button>
              <button
                type="button"
                data-ai-setting-value="manual"
                data-ai-legacy-pro-choice=""
                aria-pressed="false"
              >
                직접 지정
              </button>
            </div>
          </div>
          <small data-ai-legacy-background-lock="" hidden>
            분리 중에는 외부 배경 제거가 함께 적용됩니다.
          </small>
        </section>
        <section className="ai-preparation" aria-label="이미지 요청과 기본 설정" hidden>
          <header>
            <strong data-ai-request-title="">첫 변환</strong>
            <span data-ai-request-hint="">고정된 평가원식 규칙으로 변환합니다.</span>
          </header>
          <p className="ai-request-note" data-ai-request-note="">
            먼저 평가원식 흑백 선화로 변환합니다.
            <br />
            결과에 수정 위치를 표시하세요.
          </p>
          <textarea
            data-ai-input=""
            aria-label="이미지 수정 요청"
            placeholder="예: 숫자와 단위를 지우고 평가원식 흑백 선화로 정리해 주세요."
          />
          <details className="ai-conversion-options" hidden>
            <summary>
              {'변환 옵션 '}
              <span data-ai-conversion-summary="">교과서 선화 · 그림형</span>
            </summary>
            <div className="ai-conversion-options-body">
              <div className="ai-mode-row" role="group" aria-label="출력 방식">
                <span>출력</span>
                <button
                  type="button"
                  className="is-on"
                  data-ai-output-engine="raster"
                  title="그림형 선택 시 흰 배경 PNG를 후처리 없이 생성합니다"
                >
                  교과서 선화
                </button>
                <button
                  type="button"
                  data-ai-output-engine="asset"
                  title="지원되는 장치를 편집 가능한 5E 오브젝트로 생성합니다"
                  hidden
                >
                  5E 에셋
                </button>
              </div>
              <div className="ai-mode-row" role="group" aria-label="라벨 포함 여부">
                <span>라벨</span>
                <button type="button" className="is-on" data-ai-mode="diagram" title="문자 없이 구조만 생성합니다">
                  그림형
                </button>
                <button
                  type="button"
                  data-ai-mode="complete"
                  title="요청한 라벨과 부가 표시까지 포함합니다"
                  hidden
                >
                  완성형
                </button>
              </div>
              <p data-ai-white-png-note="">기본: 평가원식 · 흰 배경 · 무채색 · 과학적 구조 보존</p>
              <section className="ai-mark-policy" data-ai-mark-policy="" aria-label="표시선 처리">
                <p className="ai-mark-policy-note">물체 윤곽·관·도선·실제 눈금선은 보존. 숫자·단위는 제거.</p>
                <div className="ai-mark-policy-fields">
                  <label htmlFor="ai-mark-arrows">
                    화살표
                    <select id="ai-mark-arrows" data-ai-mark-arrows="" defaultValue="keep">
                      <option value="structural">구조 표시만 유지</option>
                      <option value="keep">모두 유지</option>
                      <option value="remove">모두 제거</option>
                    </select>
                  </label>
                  <label htmlFor="ai-mark-trends">
                    추세선
                    <select id="ai-mark-trends" data-ai-mark-trends="" defaultValue="keep">
                      <option value="keep">유지</option>
                      <option value="remove">제거</option>
                    </select>
                  </label>
                  <label htmlFor="ai-mark-leaders">
                    보조선·지시선
                    <select id="ai-mark-leaders" data-ai-mark-leaders="" defaultValue="keep">
                      <option value="keep">유지</option>
                      <option value="remove">제거</option>
                    </select>
                  </label>
                </div>
              </section>
            </div>
          </details>
        </section>
      </section>
      <section className="ai-chat-panel" data-ai-chat-panel="" aria-label="Codex와 대화">
        <header className="ai-chat-heading" hidden>
          <strong>전체 그림에 관해 물어보기</strong>
          <p>대화 답변은 그림을 만들지 않습니다. 정리한 내용을 수정 요청으로 가져온 뒤 변환을 실행하세요.</p>
        </header>
        <div className="ai-log" data-ai-log="" role="log" aria-label="Codex 대화와 진행 기록">
          <ChatLog history={chat} />
        </div>
        <div className="ai-dock">
          <section className="ai-input" aria-label="Codex 대화 입력">
            <div className="ai-chat-composer">
              <textarea
                data-ai-chat-input=""
                aria-label="Codex 대화 입력"
                placeholder="전체 그림에 관해 질문하거나 요구사항을 정리하세요."
              />
              <button
                type="button"
                data-ai-chat-send=""
                title="대화 보내기 · 이미지 생성은 별도"
                aria-label="대화 보내기"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m4 4 17 8-17 8 3-8z" />
                  <path d="M7 12h14" />
                </svg>
              </button>
            </div>
            <div className="ai-chat-actions" hidden>
              <p className="ai-chat-send-note">보내기는 대화만</p>
              <button type="button" data-ai-chat-apply="">
                수정 요청으로 가져오기
              </button>
            </div>
          </section>
          <button type="button" className="modal-btn modal-btn-primary" data-ai-send="" data-ai-comments-apply="">
            변환하기
          </button>
          <div className="ai-output-actions">
            <button type="button" data-ai-save-selected="" disabled>
              PNG 저장
            </button>
            <button type="button" data-ai-insert-selected="" disabled>
              캔버스 삽입
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

function AdvancedSettings() {
  return (
    <details className="ai-advanced-settings">
      <summary title="계정 연결 및 모델 목록">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" />
          <circle cx="7" cy="5" r="2" />
          <circle cx="13" cy="10" r="2" />
          <circle cx="8" cy="15" r="2" />
        </svg>
        연결 정보
      </summary>
      <div className="ai-mode-row ai-quality-row" hidden role="group" aria-label="그림 복잡도">
        <span>복잡도</span>
        <button
          type="button"
          data-ai-quality="simple"
          title="물체 1~2개, 연결이 거의 없는 그림 · 형태 보존 고품질 1회 AI 변환"
        >
          단순<small>정밀 1회</small>
        </button>
        <button
          type="button"
          className="is-on"
          data-ai-quality="standard"
          title="여러 부품이 연결된 일반 실험 장치 · 약 1~2분"
        >
          보통<small>권장</small>
        </button>
        <button type="button" data-ai-quality="complex" title="해부도, 혈관, 복합 회로·배관 · 약 2~4분">
          복잡<small>검수 포함</small>
        </button>
      </div>
      <div className="ai-actions" aria-label="AI 연결 및 생성 설정">
        <div className="ai-account-summary" aria-label="로그인 계정과 사용량">
          <strong data-ai-account="">계정 확인 중…</strong>
          <span data-ai-limit="">잔여 한도 확인 중…</span>
          <span data-ai-account-tokens="">누적 토큰 확인 중…</span>
        </div>
        <button type="button" data-ai-login="">
          GPT 로그인
        </button>
        <div className="ai-codex-install" data-ai-codex-install="" hidden role="status" aria-live="polite">
          <strong>이 컴퓨터에서 Codex 프로그램을 찾지 못했습니다</strong>
          <p>
            AI 기능은 Codex 프로그램으로 연결됩니다. 아래 중 하나로 설치한 뒤 「다시 찾기」를 누르면 멈춘 요청을
            이어서 합니다.
          </p>
          <p className="ai-codex-install-cmd">
            <span>윈도우(PowerShell)</span>
            <code>powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"</code>
          </p>
          <p className="ai-codex-install-cmd">
            <span>맥(터미널)</span>
            <code>curl -fsSL https://chatgpt.com/codex/install.sh | sh</code>
          </p>
          <p className="ai-codex-install-note" data-ai-codex-install-note="" />
          <div className="ai-codex-install-actions">
            <button type="button" data-ai-codex-locate="">
              다시 찾기
            </button>
            <button type="button" data-ai-open-error-log="">
              오류 기록 열기
            </button>
          </div>
        </div>
        <p data-ai-fixed-model="" hidden>
          그래프 복원 · Sol 6.1 / medium 고정
        </p>
        <label className="ai-setting-label" hidden>
          생성 모델
          <select data-ai-model="" aria-label="AI 모델 선택">
            <option value="">불러오는 중…</option>
          </select>
        </label>
        <span className="ai-model-warning" data-ai-model-warning="" role="status" aria-live="polite" hidden>
          선택한 모델의 지원 설정을 확인해 주세요.
        </span>
        <label className="ai-setting-label" hidden>
          추론
          <select data-ai-effort="" aria-label="추론 수준 선택">
            <option value="">불러오는 중…</option>
          </select>
        </label>
        <label className="ai-setting-label" hidden>
          속도
          <select data-ai-speed="" aria-label="응답 속도 선택">
            <option value="priority">빠르게 · 고정</option>
          </select>
        </label>
        <button type="button" data-ai-new="">
          현재 작업 초기화
        </button>
      </div>
    </details>
  )
}

function WorkbenchActions() {
  return (
    <footer className="ai-workbench-actions">
      <label className="ai-setting-label" data-ai-scoped-prompt-row="" hidden>
        수정 방식
        <select
          data-ai-scoped-prompt-mode=""
          data-ai-input-mutator=""
          aria-label="박스 수정 방식"
          title="짧은 명세는 비교 검증 중인 후보이며 기본 방식은 바뀌지 않습니다."
          defaultValue="legacy"
        >
          <option value="legacy">기존 방식</option>
          <option value="compact">짧은 명세 · 실험</option>
          <option value="compact-tight">짧은 명세 · 좁은 문맥</option>
          <option value="verified">수치 명세 · 실험</option>
          <option value="verified-tight">수치 명세 · 좁은 문맥</option>
        </select>
      </label>
      <button type="button" className="modal-btn modal-btn-primary" data-ai-comments-apply="" disabled>
        코멘트 반영하기
      </button>
      <div className="ai-conversation-actions">
        <button type="button" data-ai-interrupt="" title="현재 진행 중인 AI 요청을 취소합니다" hidden>
          작업 취소
        </button>
      </div>
    </footer>
  )
}

export function Conversation() {
  return (
    <section className="ai-conversation" aria-label="코멘트와 Codex 대화">
      <ConversationCaption />
      <CompactSettings />
      <WorkflowSettings />
      <ConversationBody />
      <AdvancedSettings />
      <WorkbenchActions />
    </section>
  )
}
