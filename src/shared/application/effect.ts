import * as Effect from 'effect/Effect'

// 부모 화면의 DOMException은 현재 iframe의 Error와 생성자가 다르다.
function asError(reason: unknown): Error {
  if (reason instanceof Error) return reason
  if (reason && typeof reason === 'object' && 'message' in reason && typeof reason.message === 'string') {
    const error = new Error(reason.message, { cause: reason })
    if ('name' in reason && typeof reason.name === 'string') error.name = reason.name
    return error
  }
  return new Error(String(reason))
}

export const attempt = <A>(action: () => A) => Effect.try({ try: action, catch: asError })
export const request = <A>(action: () => Promise<A>) => Effect.tryPromise({ try: action, catch: asError })

// JS 편집기의 기존 Promise 경계에서는 오류 문구와 원래 오류 타입을 유지한다.
export async function run<A>(task: Effect.Effect<A, Error>) {
  const result = await Effect.runPromise(Effect.either(task))
  if (result._tag === 'Left') throw result.left
  return result.right
}

// 동기식 편집·렌더링 중의 예외에는 문서 복구에 필요한 고유 코드가 있을 수 있다.
// 창이 달라도 원본을 그대로 돌려줘야 문서 작업의 취소와 복구가 올바르게 동작한다.
export function nativeCall<A>(call: () => A) {
  return Effect.try({ try: call, catch: (cause) => cause })
}

export function runSync<A>(task: Effect.Effect<A, unknown>) {
  const result = Effect.runSync(Effect.either(task))
  if (result._tag === 'Left') throw result.left
  return result.right
}
