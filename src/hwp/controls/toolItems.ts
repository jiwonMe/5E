import type { IconName } from './Icon'

type Tile = readonly [action: string, label: string, title: string, icon: IconName]
export const MODES = [['item', '문항', '문항 모드 — 시험 문항을 쓰고 다듬기'], ['sheet', '학습지', '학습지 모드 — 상자·답란·평가 기준표 넣기'], ['layout', '판짜기', '판짜기 모드 — 쪽·단에 문항 배치']] as const
export const MODE_TOOLS = { item: '문항 쓰기', sheet: '학습지 도구', layout: '판짜기 도구' } as const

export type ToolMode = keyof typeof MODE_TOOLS

export const INSERT = [
  ['md', '마크다운', '고른 마크다운을 한글 문서로 (팔레트)', 'md'],
  ['excel', '문항 엑셀', '엑셀 표에 채워 문항 만들기 (팔레트)', 'grid'],
  ['form', '양식 채우기', '양식 빈칸을 채워 새 문서로 (팔레트)', 'form'],
  ['photo', '사진', '그림 파일을 커서 자리에 (팔레트 사진)', 'photo'],
  ['clip', '클립보드', '5E 클립보드에서 골라 커서 자리에 넣기 (⌥V)', 'clip'],
] as const satisfies readonly Tile[]

export const AUTOMATE = [
  ['fit', '자간 맞춤', '줄 끝에서 단어가 잘리지 않게 — 넘친 한두 글자를 자간으로 줄 안에 (팔레트 자간 맞춤)', 'fit'],
  ['oneline', '한 줄에 맞추기', '고른 문단을 한 줄에 들어가게 자간으로 (팔레트 한 줄 맞춤)', 'oneline'],
  ['chem', '화학식 첨자', 'H2O → H₂O 숫자를 아래 첨자로(문서 전체)', 'sub'],
  ['renum', '문항 번호', '문항 번호를 1부터 순서대로 다시 매기기', 'num'],
] as const satisfies readonly Tile[]
