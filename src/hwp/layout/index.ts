import * as questions from './questions'
import * as figures from './figures'
import * as choices from './choices'
import * as pagination from './pagination'
import * as frames from './frames'
import * as format from './format'
import * as checks from './checks'
import * as templates from './templates'
import * as worksheet from './worksheet'
import { columnWidth } from './geometry'
import type { InsertTable, UnitGapIssues } from './native'

// 시트와 한글 편집기 양쪽에 같은 조판 연산을 제공한다.
// 팔레트와 과학 표기 규칙은 연결 시점에만 받는다.
export function createLayoutTools(insertTable: InsertTable) {
  return {
    ...questions,
    ...figures,
    ...choices,
    ...pagination,
    ...frames,
    columnWidth,
    releaseIndent: format.releaseIndent,
    checkLayout: checks.checkLayout,
    picturesToGrid: figures.picturesToGrid.bind(null, insertTable),
    relayoutChoices: choices.relayoutChoices.bind(null, insertTable),
    insertChoiceCombo: choices.insertChoiceCombo.bind(null, insertTable),
  }
}

export function createWorksheetTools(insertTable: InsertTable, unitGapIssues: UnitGapIssues) {
  return {
    ...worksheet,
    ...templates,
    ...checks,
    setQuestionSpacing: format.setQuestionSpacing,
    unifyQuestionFonts: format.unifyQuestionFonts,
    extraChecks: checks.extraChecks.bind(null, unitGapIssues),
    insertExamHeader: templates.insertExamHeader.bind(null, insertTable),
    insertBox: templates.insertBox.bind(null, insertTable),
    insertAnswerLines: templates.insertAnswerLines.bind(null, insertTable),
    insertRubric: templates.insertRubric.bind(null, insertTable),
    insertTablePreset: templates.insertTablePreset.bind(null, insertTable),
  }
}

export * from './picture-fit'
export * from './table'
export * from './lock'
