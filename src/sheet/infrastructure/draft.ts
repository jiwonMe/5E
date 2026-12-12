import type { DraftRepository, SchoolForm, Standard } from '../application/draft'
import type { Draft, PendingEdits } from '../domain/draft'

export interface DraftEnvironment {
  indexedDB: IDBFactory
  temporary: () => Pick<Storage, 'setItem' | 'getItem' | 'removeItem'>
  persist: () => Promise<boolean> | undefined
}

export interface DraftSources {
  channel: string
  demo: boolean
  desktop: null | {
    readLatest(): Promise<{ text?: string }>
    autosave(text: string): Promise<unknown>
  }
  readLegacyPool(): Promise<Draft | undefined>
  examples: URL
}

function connect(factory: IDBFactory, name: string, version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(name, version)
    let blocked = false
    open.onupgradeneeded = () => {
      if (version !== 2) return
      for (const key of ['state', 'backups']) {
        if (!open.result.objectStoreNames.contains(key)) open.result.createObjectStore(key)
      }
    }
    open.onblocked = () => { blocked = true; reject(new Error('다른 문항 창을 닫고 다시 열어주세요.')) }
    open.onsuccess = () => blocked ? open.result.close() : resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}

function read<A>(db: IDBDatabase, key: string): Promise<A | undefined> {
  return new Promise((resolve, reject) => {
    const request = db.transaction('state').objectStore('state').get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function browserDraftRepository(sources: DraftSources, env: DraftEnvironment): DraftRepository {
  const { channel, demo, desktop } = sources
  const key = channel + '5e-exampool-unload'
  let db: IDBDatabase

  function put(name: string, value: unknown, store = 'state'): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('저장하지 못했습니다.'))
      tx.objectStore(store).put(value, name)
    })
  }

  return {
    async open() {
      db = await connect(env.indexedDB, channel + (demo ? '5e-exampool-structure-demo' : '5e-exampool-structure'), 2)
      try { void env.persist()?.catch(() => {}) } catch { /* 영구 보관을 거부해도 사용할 수 있다. */ }
    },
    readDraft: () => read<Draft>(db, 'draft'),
    readForms: async () => (await read<SchoolForm[]>(db, 'typesetForms')) ?? [],
    readStandards: async () => (await read<Standard[]>(db, 'typesetStandards')) ?? [],
    writeForms: list => put('typesetForms', list),
    writeStandards: list => put('typesetStandards', list),
    backup: raw => put('before-structure-v2', raw, 'backups'),
    readExamples: async () => (await fetch(sources.examples)).json(),
    async readLegacy() {
      const available = await env.indexedDB.databases?.() ?? []
      const name = channel + '5e-exampool-sheet-concept'
      if (available.some(item => item.name === name)) {
        const old = await connect(env.indexedDB, name)
        try {
          const entry = await read<Draft>(old, 'draft')
          if (entry) return entry
        } finally { old.close() }
      }
      if (available.some(item => item.name === channel + '5e-exampool')) return sources.readLegacyPool()
      return undefined
    },
    async readFile() {
      if (!desktop) return undefined
      const storedRevision = (await read<number>(db, 'rev')) ?? 0
      const { text } = await desktop.readLatest()
      const data: Draft | undefined = text ? JSON.parse(text) : undefined
      return data?.format && Array.isArray(data.questions) ? { data, storedRevision } : undefined
    },
    ...(desktop && {
      writeFile: async (data, revision) => {
        await desktop.autosave(JSON.stringify({ ...data, _revision: revision, _savedAt: new Date().toISOString() }))
      },
    }),
    takePending() {
      const storage = env.temporary()
      const text = storage.getItem(key)
      storage.removeItem(key)
      return text ? JSON.parse(text) as PendingEdits : undefined
    },
    writePending(edits) {
      const json = JSON.stringify(edits)
      if (json.length < 4e6) env.temporary().setItem(key, json)
    },
    // 읽기와 두 쓰기를 하나의 IDB 트랜잭션에서 수행한다. 중간에 다른 비동기 작업을 기다릴 수 없다.
    commit: build => new Promise<number>((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite')
      const store = tx.objectStore('state')
      let failure: unknown, next: number
      const write = (stored = 0) => {
        try {
          const draft = build(stored)
          next = draft._revision
          store.put(draft, 'draft')
          store.put(next, 'rev')
        } catch (error) {
          failure = error
          tx.abort()
        }
      }
      const rev = store.get('rev')
      rev.onsuccess = () => {
        if (rev.result !== undefined) { write(rev.result); return }
        // rev가 없는 옛 저장소에서는 문항 원본에 포함된 판 번호를 읽는다.
        const draft = store.get('draft')
        draft.onsuccess = () => write(draft.result?._revision)
      }
      tx.oncomplete = () => resolve(next)
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('저장 공간이 부족합니다. 엑셀로 내려받아 보관하세요.'))
    }),
  }
}
