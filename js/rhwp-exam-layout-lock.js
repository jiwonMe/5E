// 기존 한글 편집기와 출제 시트의 공개 경로. 원본은 src/hwp/layout/lock.ts에 둔다.
export {
  STRUCTURE_LOCK_MESSAGE,
  LAYOUT_LOCK_MESSAGE,
  isLayoutCommand,
  LAYOUT_OPERATIONS,
  isStructureCommand,
  STRUCTURE_OPERATIONS,
  setTableLayoutLocked,
} from './generated/editors.js?v=1.7.0-four-session-integration';
