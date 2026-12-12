// 출제 시트의 기존 소독기를 미리보기와 인쇄에서 함께 사용한다.
declare module '*/exampool/sheet/svg-safe.js' {
  export function safeSvg(svg: string): string
}
