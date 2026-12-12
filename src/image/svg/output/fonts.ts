import * as Effect from 'effect/Effect'
import { request } from '../../../shared/application/effect'

export type ExportFont = { family: string; style: string; url: string }

async function base64(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw Object.assign(new Error('내보내기 글꼴을 받지 못했습니다.'), { status: response.status })
  const bytes = new Uint8Array(await response.arrayBuffer())
  let data = ''
  // 큰 글꼴을 한 번에 펼치면 브라우저의 함수 인자 수 한도를 넘는다.
  for (let i = 0; i < bytes.length; i += 0x8000) data += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(data)
}

// 독립된 SVG 파일에서도 편집기와 같은 폭으로 수식과 물리량을 그린다.
export function createFontCache(fonts: readonly ExportFont[]) {
  const encoded = new Map<string, Promise<string | null>>()
  let current = ''
  let pending: Promise<string> | undefined

  function get(url: string) {
    const cached = encoded.get(url)
    if (cached) return cached
    const task = request(() => base64(url)).pipe(Effect.catchAll(error => Effect.sync(() => {
      // 없는 글꼴은 건너뛰고 중단된 요청은 다음 내보내기 때 다시 받는다.
      if (!('status' in error && error.status === 404)) encoded.delete(url)
      return null
    })))
    const result = Effect.runPromise(task)
    encoded.set(url, result)
    return result
  }

  async function collect() {
    const parts: string[] = []
    let retry = false
    for (const { url, family, style } of fonts) {
      const data = await get(url)
      if (data) parts.push(`@font-face{font-family:"${family}";font-style:${style};font-weight:normal;src:url(data:font/woff2;base64,${data}) format("woff2");}`)
      else if (!encoded.has(url)) retry = true
    }
    current = parts.join('\n')
    if (retry) pending = undefined
    return current
  }

  // WebKit에서 시트로 이동할 때 큰 수식 글꼴 전송이 끊기므로 본문만 미리 받는다.
  for (const font of fonts) if (font.family === 'Latin Modern Roman') void get(font.url)
  return { css: () => current, ensureEmbeddedFonts: () => pending ??= collect() }
}
