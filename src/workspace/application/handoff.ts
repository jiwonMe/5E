// 문항 내용과 조판 형식 검사는 한글 편집기에 맡긴다. 전달 중에는 원본을 복제하거나 변환하지 않는다.
type QuestionPacket = {
  readonly format: '5e-question-sheet-v2'
  readonly question: unknown
} & (
  | { readonly version: 1 }
  | { readonly version: 2, readonly typeset: unknown }
)

export type HandoffRequest =
  | { readonly action: 'handoff', readonly requestId: string, readonly packet: QuestionPacket }
  | {
    readonly action: 'exam-handoff'
    readonly requestId: string
    readonly qid: string
    readonly bytes: Uint8Array | ArrayBuffer
    readonly title: string
    readonly wholeCode?: string
  }

export type HandoffReply =
  | { readonly action: 'handoff-ready', readonly requestId: string, readonly warnings: readonly string[] }
  | { readonly action: 'exam-handoff-ready', readonly requestId: string }

export interface HandoffPorts {
  editor: {
    receiveStructuredQuestion(packet: QuestionPacket): Promise<{ warnings: readonly string[] }>
    receiveExamDocument(bytes: Uint8Array | ArrayBuffer, title: string, options: { wholeCode: string }): Promise<void>
  }
  send(reply: HandoffReply): void
  closeSheet(): void
  hideProgress(): void
}

export function isHandoffAction(action: unknown): action is HandoffRequest['action'] {
  return action === 'handoff' || action === 'exam-handoff'
}

// 완료 응답을 보낸 뒤에만 출제 창을 닫는다. 오류는 공통 통신 경계로 돌려보낸다.
export async function deliverHandoff(request: HandoffRequest, ports: HandoffPorts): Promise<void> {
  const { requestId } = request
  if (request.action === 'handoff') {
    const { warnings } = await ports.editor.receiveStructuredQuestion(request.packet)
    ports.send({ action: 'handoff-ready', requestId, warnings })
    ports.closeSheet()
    return
  }

  try {
    await ports.editor.receiveExamDocument(request.bytes, request.title, { wholeCode: request.wholeCode || '' })
    ports.send({ action: 'exam-handoff-ready', requestId })
    ports.closeSheet()
  } finally {
    ports.hideProgress()
  }
}
