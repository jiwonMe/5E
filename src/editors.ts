// 페이지를 열 때 한 번만 적재한다. 한글 편집기는 창이 열릴 때 각 영역을 마운트한다.
export * from './hwp/workspace'
export * from './hwp/controls'
export * from './image/inspector'
export * from './image/presentation/composer'
export { hydrateEditors, mountWorkbench, workbenchView } from './image/presentation/mount'
import './image/presentation/pages.css'

export { createTaskContextMenu } from './image/presentation/task-menu'

// 그림과 한글, 출제 시트가 같은 빌드의 조판·출력 함수를 사용한다.
export * from './hwp/print'
export * from './hwp/layout'
export { createSceneRenderer } from './image/svg/scene'
export * from './image/svg/core'
export * from './image/svg/shapes'
export * from './image/svg/labels'
export * from './image/svg/formula'
export * from './image/svg/graph'
export * from './image/svg/output'
