# 5E 개요: 세 프로그램과 저장소 지도

5E는 과학 교사가 문항·그림·시험지를 만드는 출제 프로그램입니다. 웹(GitHub Pages)과 설치판(Electron, 맥·윈도우)이 같은 코드를 씁니다. 웹과 설치판 모두 저장소의 정적 파일을 바로 실행합니다. TypeScript·React·vanilla-extract 원본을 고칠 때는 배포 파일도 다시 만듭니다.

## 1. 세 프로그램 (맨 위 막대에서 전환)

| 이름 | 하는 일 | 주요 코드 |
|---|---|---|
| 5E_image | 과학 그림 편집, AI 이미지/그래프(변환·생성·복원), 좌표·함수 그래프, 에셋·과학 오브젝트 | `src/image/`, `js/` (`ai-*`, `graph/`, `render/`, `inspector/`) |
| 5E_exam (옛 ExamPool) | 문항 카드, 엑셀과 한글 실시간 반영, 문항 보관함(기출 + 내 문항), 근거·성취기준, 기출 「변형」, 조판 설정, 시험지 만들기 | `src/sheet/`, `assets/exampool/sheet/`, `assets/exampool/convert/` |
| 5E_hwp | 한글 문서 편집(rhwp), 양쪽 인스펙터, 점검·정답·배점 등 인쇄 전 조판 | `src/hwp/`, `js/rhwp-exam-*`, `js/hwp-palette/` |
| 공통 | 세 앱 전환(`src/workspace/`·`js/app-switch.js`), 맨 위 막대, 디자인 토큰(`css/design-tokens.css`, 저장소 루트 `DESIGN.md`) | |

세 프로그램은 서로 다른 프로그램입니다. Esc로 넘어가지 않고, 전환할 때는 새 프로그램을 먼저 열고 다 나타난 뒤 옛 것을 닫습니다(등장 0.18초·퇴장 0.16초). 이 규칙은 `tests/test-app-switch-browser.cjs`가 지킵니다.

### 역할 결정 (10-20)

| 프로그램 | 맡은 것 | 맡지 않는 것 |
|---|---|---|
| 5E_exam | **내용**: 무엇을 묻는가. 문항 만들기, 성취기준, 출제의도, 정답, 근거, 해설, 보관함 | 시험지 전체 모양 |
| 5E_hwp | **인쇄 전 최종 조판**: 어떻게 찍히는가. 용지·단·여백, 문항 배치, 점검, 인쇄 | 문항 내용을 새로 쓰는 일 |
| 5E_image | 그림·그래프 | |

- 문항을 새로 더하려면 5E_exam에서 만들어 보냅니다(5E_hwp에서 새로 쓰지 않음). 역할이 겹치는 부분(글자 고치기)은 받아들입니다.
- 시험지를 열 때 「내 컴퓨터의 파일」 또는 「5E_exam 시험지」를 고릅니다.
- 5E_hwp 기능 목록과 상태: [hwp/features.md](hwp/features.md). 이 역할 결정에 어긋나는 5E_hwp 교사용 기능(정답·배점·분류표·학생용 사본·선지 섞기·QR 등)은 1.7.1에서 덜어내는 후보입니다([roadmap.md](roadmap.md)).

### 출제 시트와 앱 전환의 코드 경계

출제 시트는 브라우저와 설치판 안에서 편집하고 저장합니다. 문항 원본은 기기에 남습니다. 웹에서는 IndexedDB를 쓰고, 설치판에서는 파일 자동 저장도 함께 씁니다. 이 경로는 별도 서버에 접속하지 않아도 동작합니다.

| 경로 | 맡은 일 | 변경할 때 지킬 점 |
|---|---|---|
| `src/sheet/domain/` | 문항 소속, 시험지 순서, 편집 기록, 복구본 선택, 파일 병합 | 자료를 받아 결과를 계산합니다. DOM·저장소·현재 시각을 직접 읽지 않습니다. |
| `src/sheet/application/` | 편집 검증과 복구, 저장 순서, 파일 읽기·쓰기 | Effect로 성공·실패 흐름을 구성합니다. 저장·화면·시계는 함수나 인터페이스로 받습니다. |
| `src/sheet/infrastructure/` | IndexedDB 트랜잭션, 종료 직전 임시 저장, 설치판 파일, 브라우저 파일 선택 | 응용 계층의 인터페이스를 구현합니다. |
| `src/sheet/presentation/` | React 왼쪽 메뉴·가져오기 표·알림, 상태 줄, vanilla-extract 스타일 | React가 관리하는 요소 내부를 다른 코드에서 덮어쓰지 않습니다. |
| `src/workspace/` | 활성 화면과 잠금 판단, 전환 순서, 문항·시험지의 조판 전달 | 그림 화면에서도 읽으므로 공용 모듈은 외부 라이브러리 없이 유지합니다. |

입력 예로 카드의 발문을 고치면 `assets/exampool/sheet/app.js`가 `createSheetEditor`의 `mutate`를 호출합니다. 같은 입력칸의 연속 입력은 한 번에 되돌릴 수 있습니다. 검사에 실패하면 선택과 편집 기록을 복구합니다. 성공하면 저장을 예약하고, 마지막 변경에서 300ms가 지나면 한 트랜잭션 안에서 판 번호를 비교한 뒤 원본과 새 번호를 씁니다. 다른 창이 먼저 썼다면 덮어쓰기를 중단합니다.

`src/sheet/index.ts`는 시트에 필요한 함수를 내보냅니다. 기존 카드·표·조판 화면과 원본 객체 연결은 `assets/exampool/sheet/app.js`에 남아 있습니다. `js/app-switch.js`·`js/app-lock.js`·`js/exampool-sheet-workspace.js`는 브라우저 이벤트와 창을 연결합니다.

### 그림과 한글 편집기의 화면 경계

두 편집기는 `src/editors.ts`에서 필요한 화면을 내보내고 같은 React 실행 코드를 사용합니다. 그림을 그리거나 한글 문서를 고칠 때 서버와 통신할 필요가 없습니다. 화면을 바꿀 때는 아래 표의 왼쪽에서 시작하고, 저장 결과나 실제 문서 편집이 달라졌다면 오른쪽의 연결을 따라갑니다.

| 작업 | React 원본 | 명령과 데이터 |
|---|---|---|
| 그림 시작 화면·도구·확대·페이지 | `src/image/presentation/`의 `editor.tsx`, `tools.tsx`, `header.tsx`, `pages.tsx` | `js/main.js`에서 편집 명령을 주입합니다. `js/pages.js`가 페이지별 원본과 실행 취소 기록을 교체합니다. |
| 그림 선택과 속성 | `src/image/inspector/`의 `panel.tsx`, `model.ts`, `actions.ts` | `js/inspector.js`와 `js/inspector/`가 도형별 입력 규칙과 기존 이력을 연결합니다. |
| AI 작업실 | `src/image/presentation/`의 `workbench.tsx`, `tasks.tsx`, `task-menu.tsx`, `chat.tsx`, `composer.tsx`, `results.tsx` | `js/ai-task-workspaces.js`는 작업 소유권과 복원을, `js/ai-workbench.js`는 미리보기 배치와 비교를, `js/ai-panel.js`는 생성 요청과 대화 명령을 관리합니다. |
| 한글 작업 공간·문서의 그림·초안 | `src/hwp/workspace/`의 `Workspace.tsx`, `Figures.tsx`, `Overlays.tsx` | `js/rhwp-exam-workspace.js`가 파일과 문서 상태를 연결합니다. `js/rhwp-exam-bridge.js`가 한글 엔진 명령과 실행 취소 범위를 관리합니다. |
| 한글 모드·양쪽 도구·그림 설정 | `src/hwp/controls/`의 `Modes.tsx`, `Tools.tsx`, `Inspector.tsx`, `Picture.tsx` | `js/rhwp-exam-modes.js`, `js/rhwp-exam-inspector.js`, `js/rhwp-exam-picture-controls.js`에서 명령 결과를 읽습니다. |
| 조판 팔레트와 문서 안에서 그림 고치기 | `src/hwp/controls/palette/`, `src/hwp/workspace/InlineEditor.tsx`, `InlineCrop.tsx`, `QuickConvert.tsx` | `js/hwp-palette/ui.js`가 조판 명령을 실행하고 `js/rhwp-exam-inline-editor.js`가 그림 좌표와 라벨 편집을 연결합니다. |

**그림 한 점이 바뀔 때**

`js/store.js`는 같은 상태 객체를 수정하고 구독자에게 곧바로 알립니다. `src/image/presentation/scene.ts`는 SVG의 크기를 먼저 재고 장면을 그린 뒤 좌표 범위를 반영합니다. 그리기 오류가 원래 호출자에게 전달돼야 파일을 열다 실패했을 때 이전 문서를 복구할 수 있습니다. React는 `useSyncExternalStore`로 화면에 필요한 값만 구독합니다. 예를 들어 페이지 탭은 이름·순서·문서 연결 여부가 그대로면 이전 목록을 재사용합니다. 저장소 객체 자체를 화면의 변경 기준으로 쓰면 수정이 누락됩니다.

선과 좌표의 입력 칸은 `line-fields.tsx`와 `geometry-fields.tsx`에서 그립니다. 선 굵기처럼 드래그하는 동안 바뀌는 값과 드래그를 끝낼 때 한 번 기록하는 실행 취소는 구분합니다. 이미지를 골랐을 때 투명도와 잠금은 ‘이미지 관리’ 한 곳에서 바꿉니다. 가로·세로 비율을 지키며 크기를 바꾸는 명령은 `js/inspector/section-geometry.js`에서 처리합니다.

**편집 중 유지해야 하는 요소**

`index.html`에는 빌드 때 만든 그림 화면과 AI 작업실이 들어갑니다. `js/image-editor.js`가 먼저 같은 요소에 React를 연결하므로 터치 입력이 참조한 SVG가 유지됩니다. 추가 AI 작업실은 독립된 React 루트와 결과 상태를 만들고 닫을 때 구독을 해제합니다. 한글 문서는 별도 프레임에서 rhwp가 편집합니다. 화면을 갱신할 때 프레임을 새로 만들면 커서·한글 조합·실행 취소 기록을 잃을 수 있습니다.

**AI 작업을 바꿀 때**

작업 목록에는 각 작업의 ID와 제목·진행 상태·선택 여부를 전달합니다. 카드의 원본은 작업을 소유한 창에 남습니다. 대화 기록은 `chatHistory`에서 읽으며 비교 안내나 작업 시간 표시, 응답을 기다리는 문구는 저장하지 않습니다. 복원할 때는 한 작업의 기록을 모아 한 번만 화면에 반영합니다. 한글을 입력하는 동안 도구가 바뀌어도 기존 입력칸과 커서가 유지되도록 도구만 별도로 갱신합니다.

### SVG 장면과 한글 조판·인쇄

그림 파일을 열 때는 저장소 갱신이 끝나면 곧바로 화면의 글자 크기를 재거나 이전 문서로 되돌릴 수 있어야 합니다. 한글의 문단·표·그림도 한 번의 명령으로 고친 내용을 한 번에 취소해야 합니다. 두 경로에서 `src/shared/application/effect.ts`의 `nativeCall`과 `runSync`가 원래 오류를 동기적으로 돌려줍니다. 파일·글꼴 읽기와 인쇄 준비처럼 기다려야 하는 작업에는 비동기 Effect를 씁니다.

| 고칠 대상 | 먼저 읽을 곳 | 유지할 동작 |
|---|---|---|
| 장면과 종이 | `src/image/svg/scene.ts`, `Paper.tsx` | React로 그린 종이와 격자는 설정이 바뀔 때 갱신합니다. 도형과 함께 한 번에 교체하고 선택 표시를 붙입니다. 한글 입력 조합 중에는 본문을 다시 그리지 않습니다. |
| 도형과 라벨 | `src/image/svg/` 아래 `core/`, `shapes/`, `labels/`, `formula/`, `graph/` | 편집과 내보내기는 같은 도형 함수를 사용합니다. 진자·회로·화학 기구 등 개별 과학 도형은 `js/render/scene.js`에서 해당 모듈을 연결합니다. |
| 선택과 회전 | `geometry.ts`, `selection.ts`, `handles.ts`, `hit.ts` | 글자 크기는 한 번 그릴 때 한 번만 잽니다. 선을 쉽게 잡도록 넓힌 투명 영역은 편집 화면에만 둡니다. |
| SVG·PNG 저장 | `src/image/svg/output/`, `js/svg-export.js` | 종이와 영역의 크기는 mm 단위입니다. SVG에는 원본 그림과 글꼴을 넣고 PNG에는 해상도를 기록합니다. 임시 주소가 파일로 나가면 창을 닫았을 때 그림이 사라집니다. |
| 문항 조판 | `src/hwp/layout/` 아래 `questions.ts`, `pagination.ts`, `figures.ts`, `worksheet.ts` | 명령은 한글 편집기의 실행 취소 범위 안에서 동작합니다. 문단 끝 개체까지 포함한 위치에서 줄을 나눌 수 없을 때만 글자 끝으로 한 번 더 시도합니다. |
| 인쇄와 PDF | `src/hwp/print/` 아래 `pages.ts`, `plan.ts`, `PrintDocument.tsx` | 한글 문서는 각 쪽이 속한 구역의 용지 크기를 씁니다. 쪽마다 SVG의 이름과 참조를 함께 바꿔 그림이 다른 쪽의 영역에 잘리지 않게 합니다. |

`vendor/rhwp-studio/`에는 외부 rhwp 편집기와 컴파일된 WebAssembly가 들어 있습니다. 문서 해석, 글꼴 측정, 줄바꿈, 각 쪽의 SVG 생성은 이 엔진이 담당합니다. 5E는 문항·단·표를 배치하고 검사한 다음, 글자 폭을 인쇄용으로 맞춘 SVG를 받아 소독하고 React로 인쇄 문서를 만듭니다. 편집기에서 빌린 문서는 계속 열어 두고, 미리보기용으로 연 사본은 실패해도 해제합니다. 실제 출력과 PDF 저장은 브라우저 인쇄 창에서 진행됩니다.

**검사 경로**

첫 화면과 React 연결은 `test-editor-react-browser.cjs`, 그림의 페이지 복제·삭제·되돌리기는 `test-page-context-anchor-browser.cjs`, 캔버스와 AI 작업실 전달은 `test-canvas-handoff-race-browser.cjs`, 대화·작업 전환은 `test-ai-create-chat-split-browser.cjs`와 `test-ai-workspace-lifecycle-browser.cjs`, 한글 편집과 그림 설정은 `test-rhwp-exam-workspace-browser.cjs`와 `test-rhwp-exam-picture-controls-browser.cjs`로 확인합니다. 저장소 루트에서 `npm run test:browser -- --only test-page-context-anchor-browser.cjs`처럼 한 묶음씩 실행합니다.

그림의 오류 복구와 편집 표시 제외는 `test-editor-react-browser.cjs`, 확대경과 글자 측정은 `test-render-perf-browser.cjs`에서 확인합니다. 인쇄는 `src/hwp/print/print.test.tsx`와 브라우저 검사에서 용지별 크기·쪽별 참조·임시 문서 해제를 확인합니다.

### TypeScript를 고칠 때

1. 저장소 루트에서 `.nvmrc`에 맞는 Node.js를 선택하고 `npm ci`로 의존성을 설치합니다.
2. `src/`를 수정한 뒤 `npm run build:editor`를 실행합니다. 출제 시트는 `assets/exampool/sheet/generated/`, 앱 전환은 `js/generated/workspace.js`, 그림·한글은 `js/generated/editors.js`와 `js/generated/editors.css`로 생성합니다. 이때 `index.html`의 그림과 AI 작업실 본문도 갱신합니다. 바깥 문서, 바닥글과 스크립트는 유지됩니다.
3. `npm run check:editor`로 타입과 생성물 일치를 확인하고 `npm run test:editor`로 편집기만 검사합니다. `npm run test:unit`에는 두 검사와 기존 단위 검사가 모두 포함됩니다.
4. `npm run exam`으로 로컬 서버를 열어 변경 경로를 확인합니다. 웹과 설치판이 같은 파일을 복사하므로 원본과 생성물을 함께 관리합니다. 생성물은 직접 수정하지 않습니다.

## 2. 기능 영역별 문서

| 영역 | 문서 |
|---|---|
| 5E_exam 카드·보관함·새 문항 | [exam/cards-library.md](exam/cards-library.md), [exam/new-question.md](exam/new-question.md) |
| 기출 한글 복원(「변형」) | [exam/kice-convert.md](exam/kice-convert.md) |
| 조판 기준 | [typeset/standard.md](typeset/standard.md), [typeset/school-forms.md](typeset/school-forms.md) |
| 5E_hwp | [hwp/features.md](hwp/features.md), [hwp/symbol-palette.md](hwp/symbol-palette.md) |
| 확정 결정 | [decisions.md](decisions.md) |
| 일정·범위 | [roadmap.md](roadmap.md) |
| 검사 | [quality/testing.md](quality/testing.md) |
| 저장 형식 | [data-model/file-format.md](data-model/file-format.md) |

## 3. 저장소 폴더 지도

| 폴더 | 내용 |
|---|---|
| `index.html`, `404.html`, `manifest.json` | 웹 입구 |
| `src/` | 그림·한글·출제 시트와 앱 전환의 TypeScript 원본 및 단위 검사 |
| `js/` (약 300파일 + 하위 `eq/`·`function-graph/`·`graph/`·`hwp-palette/`·`inspector/`·`library/`·`loading/`·`pdf-library/`·`render/`·`tools/`) | 5E_image 본체, AI 작업대(`ai-*`), 5E_hwp(`rhwp-exam-*`), 공통 |
| `css/`, `fonts/` | 스타일, 글꼴 |
| `assets/exampool/` | 5E_exam 본체: `sheet/`(카드·시트·시험지), `convert/`(기출 변환 엔진), `authoring/`, `forms/`, `answers/`, `standards.json` |
| `assets/` 나머지 | 아이콘, `asset-library/`, `exam-library/`·`pdf-library/`·`parts-library/`(큰 그림 묶음), `hwp-palette/`, `svg_object/` |
| `vendor/` | 외부 라이브러리: `rhwp-studio`·`rhwp-editor`(조판 엔진), `pdfjs`, `opencv`, `ocr`, `mathlive`, `fflate` |
| `desktop/` | Electron 설치판(`main.cjs`, `preload.cjs`, 파일·AI 연결·PDF 서비스)과 단위 검사(`*.test.cjs`) |
| `tests/` | 브라우저 검사·고정 자료·`known-failures.json` |
| `scripts/` | 배포·검사 보조 스크립트, 로컬 서버 |
| `tools/` | 보고서·그림 점검 도구, `kice-convert`, `mcp-5e` 등 |
| `exam-pdf/` | 기출 PDF Worker 설정, 미리 변환 |
| `bug/`, `visitor/` | 문제 신고 게시판, 방문자 집계(Worker + D1) |
| `print/`, `examlibrary/` | 5E 하위 프로그램 입구(교재 도구, 기출 탐색기) |
| `memo/`, `hub/`, `ourdocs/`, `docfinder/` | 다른 사이트의 입구(1.7.1에서 개인 사이트 저장소로 이전) |
| `experiments/web-codex-auth/` | 이름은 실험이지만 웹 5E AI 연결의 실제 코드(`editor-bridge.js`) |
| `preview/` | 옛 사본(1.7.1에서 없어짐) |
| `docs/` | 사용자 문서(`README.md`, `USER_GUIDE.md`, 릴리즈 노트, 단축키), `docs/dev/`는 개발 기록 |
| `.github/workflows/` | 검사·배포 워크플로(`test.yml`, `web-release.yml`, `windows-release.yml`, 사이트별 `*-route.yml` 등) |

### 1.7.1 구조 정리 방향 (진행 중)

`cloudflare/`(Worker 설정·소스)·`data/`(자료 재생성 스크립트)·`apps/`(하위 프로그램 입구) 폴더가 새로 생기고 `preview/`는 없어지며, `memo/`·`hub/`·`ourdocs/`·`docfinder/`는 개인 사이트 저장소로 옮겨 갑니다. 큰 그림 묶음 세 개(`assets/exam-library/images`, `assets/pdf-library/previews`, `assets/parts-library/svg`)는 Cloudflare Worker로 빠집니다. 폴더 이름은 확정이 아닙니다.

## 4. 바깥 서비스

| 서비스 | 하는 일 |
|---|---|
| GitHub Pages | 웹 배포(`5e.ai.kr`). 사이트 한도 1GB 근처라 1.7.1에서 Cloudflare 이전을 기획 중 |
| Cloudflare Worker | 평가원 PDF·목록, 학평, 방문자 집계(D1), 문제 신고, 드라이브 공유 폴더 연결 |
| 별도 실행 서버 | 웹에서 ChatGPT 로그인·AI 요청을 대신 보내는 서버(저장소 밖) |

원칙: 장기적으로 자료는 저장소와 Cloudflare 두 곳에만 둡니다.
