import * as Effect from 'effect/Effect'
import { request } from '../../../shared/application/effect'

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let crc = n
  for (let k = 0; k < 8; k++) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : crc >>> 1
  return crc >>> 0
})

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

// PNG 서명 8바이트와 IHDR 25바이트 뒤에 해상도(pHYs)를 넣어 한글에서도 실제 크기로 열린다.
const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
export function insertPngPhys(buffer: ArrayBuffer, dpi: number) {
  const src = new Uint8Array(buffer)
  const offset = 33
  if (src.length < offset || !signature.every((byte, i) => src[i] === byte)) return buffer
  const pixelsPerMetre = Math.round(dpi / 0.0254)
  const chunk = new Uint8Array(21)
  const data = new DataView(chunk.buffer)
  data.setUint32(0, 9)
  chunk.set([0x70, 0x48, 0x59, 0x73], 4)
  data.setUint32(8, pixelsPerMetre)
  data.setUint32(12, pixelsPerMetre)
  chunk[16] = 1
  data.setUint32(17, crc32(chunk.subarray(4, 17)))
  const out = new Uint8Array(src.length + chunk.length)
  out.set(src.subarray(0, offset))
  out.set(chunk, offset)
  out.set(src.subarray(offset), offset + chunk.length)
  return out.buffer
}

export function pngBlobWithDpi(blob: Blob, dpi: number) {
  return Effect.runPromise(request(async () => {
    const bytes = insertPngPhys(await blob.arrayBuffer(), dpi)
    return new Blob([bytes], { type: 'image/png' })
  }).pipe(Effect.orElseSucceed(() => blob)))
}
