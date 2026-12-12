// 화면·출제 시트에서 사용하는 동기 API. 조판 규칙은 src/hwp/layout에 둔다.
import { createWorksheetTools } from './generated/editors.js?v=1.7.0-four-session-integration';
import { insertTable } from './hwp-palette/native.js?v=1.7.0-four-session-integration';
import { unitGapIssues } from './rhwp-exam-science-text.js?v=1.7.0-four-session-integration';

export const {
  STEMS,
  shadeHeaderRow,
  insertExamHeader,
  setQuestionSpacing,
  unifyQuestionFonts,
  equationSizeIssues,
  fitEquationSizes,
  negativeWordIssues,
  underlineNegativeWords,
  examSummary,
  extraChecks,
  BOX_PRESETS,
  insertBox,
  insertAnswerLines,
  insertRubric,
  TABLE_PRESETS,
  insertTablePreset,
  setColumns,
  PAPERS,
  setPaper,
  PAGE_NUMBER_STYLES,
  insertPageNumbers,
  insertRunningHeader,
  parseNumberList,
  pickQuestionsCopy,
} = createWorksheetTools(insertTable, unitGapIssues);
