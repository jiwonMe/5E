import type { ProjectFiles, SavedFile } from '../application/transfer'

interface SaveHandle {
  name: string
  createWritable(): Promise<{ write(blob: Blob): Promise<void>, close(): Promise<void> }>
}

type SaveHost = Window & {
  showSaveFilePicker?(options: {
    suggestedName: string
    startIn: 'documents'
    types: { description: string, accept: Record<string, string[]> }[]
  }): Promise<SaveHandle>
}

function savePicker(host: SaveHost) {
  try {
    const parent = host.parent as SaveHost
    if (parent?.showSaveFilePicker) return parent.showSaveFilePicker.bind(parent)
    return host.showSaveFilePicker?.bind(host)
  } catch {
    return undefined
  }
}

export type Download = (bytes: Uint8Array, name: string, mime: string) => Promise<SavedFile>

export function browserProjectFiles(host: Window, download: Download): ProjectFiles {
  return {
    forward(name, bytes) {
      if (host === host.parent) throw Error('이 파일은 5E에서 여는 프로젝트입니다.')
      const parent = host.parent as Window & typeof globalThis
      parent.dispatchEvent(new parent.CustomEvent('5e:project-open', { detail: { name, bytes } }))
    },
    async save(name, build) {
      // 사용자 동작이 유효할 때 먼저 저장 창을 연다. 인코딩 중 취소하더라도 거부가 처리된다.
      const handle = savePicker(host)?.({
        suggestedName: name, startIn: 'documents',
        types: [{ description: '5E 프로젝트 파일', accept: { 'application/zip': ['.5e'] } }],
      })
      void handle?.catch(() => {})
      const blob = build()
      if (!handle) return download(new Uint8Array(await blob.arrayBuffer()), name, 'application/zip')
      const file = await handle
      const writer = await file.createWritable()
      await writer.write(blob)
      await writer.close()
      return { desktop: false, picked: true, name: file.name }
    },
  }
}
