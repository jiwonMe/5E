export type Overlay = 'exam' | 'hwp'
export type Workspace = Overlay | 'image'

type Visibility = { readonly exam: boolean, readonly hwp: boolean }
type LockState = Visibility & { readonly legacyExam: boolean, readonly hwpModal: boolean }

// 두 칸이 잠시 함께 열리면 위에 보이는 출제 칸이 현재 프로그램이다.
export function currentWorkspace({ exam, hwp }: Visibility): Workspace {
  return exam ? 'exam' : hwp ? 'hwp' : 'image'
}

// 조판에서 원본 그림을 고칠 때는 창을 띄운 채로 그림을 편집한다.
// 바닥글은 조판이 모달일 때만 잠그고, 그림은 출제 칸이 가려도 잠근다.
export function workspaceLocks({ exam, legacyExam, hwp, hwpModal }: LockState) {
  const footer = hwp && hwpModal
  return { image: exam || legacyExam || footer, footer }
}

export const switchTiming = {
  poll: 50,
  open: 5000,
  requestHwp: 150,
  loadExam: 3000,
  enableHwpClose: 30000,
  close: 2000,
  enter: 190,
  leave: 170,
  doubleClick: 350,
} as const

export type Departure = { readonly from: Workspace, readonly at: number }

// 같은 위치를 두 번 누르면 두 번째 누름이 새 화면의 '돌아가기'로 바뀔 수 있다.
export function canSwitch(target: unknown, lite: boolean, last: Departure | undefined, now: number): target is Workspace {
  if (target !== 'image' && (lite || (target !== 'exam' && target !== 'hwp'))) return false
  return !last || target !== last.from || now - last.at >= switchTiming.doubleClick
}
