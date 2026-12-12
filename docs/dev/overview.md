# 5E 개요: 세 프로그램과 저장소 지도

5E는 과학 교사가 문항·그림·시험지를 만드는 출제 프로그램입니다. 웹(GitHub Pages)과 설치판(Electron, 맥·윈도우)이 같은 코드를 씁니다. 웹과 설치판 모두 저장소의 정적 파일을 바로 실행합니다. TypeScript·React·vanilla-extract 원본을 고칠 때는 배포 파일도 다시 만듭니다.

## 1. 세 프로그램 (맨 위 막대에서 전환)

| 이름 | 하는 일 | 주요 코드 |
|---|---|---|
| 5E_image | 과학 그림 편집, AI 이미지/그래프(변환·생성·복원), 좌표·함수 그래프, 에셋·과학 오브젝트 | `js/` (`ai-*`, `graph/`, `render/`, `inspector/`) |
| 5E_exam (옛 ExamPool) | 문항 카드, 엑셀과 한글 실시간 반영, 문항 보관함(기출 + 내 문항), 근거·성취기준, 기출 「변형」, 조판 설정, 시험지 만들기 | `src/sheet/`, `assets/exampool/sheet/`, `assets/exampool/convert/` |
| 5E_hwp | 한글 문서 편집(rhwp), 양쪽 인스펙터, 점검·정답·배점 등 인쇄 전 조판 | `js/rhwp-exam-*`, `js/hwp-palette/` |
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

`src/sheet/index.ts`는 시트에 필요한 함수를 내보냅니다. 기존 카드·표·조판 화면과 원본 객체 연결은 `assets/exampool/sheet/app.js`에 남아 있습니다. `js/app-switch.js`·`js/app-lock.js`·`js/exampool-sheet-workspace.js`는 브라우저 이벤트와 창을 연결합니다. 그림 캔버스, 한글 편집기와 인쇄 엔진은 기존 구현을 사용합니다.

### TypeScript를 고칠 때

1. 저장소 루트에서 `.nvmrc`에 맞는 Node.js를 선택하고 `npm ci`로 의존성을 설치합니다.
2. `src/`를 수정한 뒤 `npm run build:editor`로 `assets/exampool/sheet/generated/`의 `sheet.js`·`sheet.css`·`exams.js`와 `js/generated/workspace.js`를 만듭니다. 시험지 규칙은 시트와 기존 모델이 같은 모듈에서 읽습니다.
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
| `src/` | 출제 시트·앱 전환 TypeScript 원본과 단위 검사 |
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
