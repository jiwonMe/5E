// 다른 모듈이 초기 DOM에 편집 엔진을 연결하기 전에 같은 요소에 React를 연결한다.
import { hydrateEditors } from './generated/editors.js?v=1.7.0-four-session-integration';
export const imageEditor = hydrateEditors(document);
