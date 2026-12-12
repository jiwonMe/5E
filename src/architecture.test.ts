import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'

// 조립 진입점과 테스트만 화면 및 저장소를 함께 다룰 수 있다.
const allowed = {
  domain: ['domain'],
  application: ['application', 'domain'],
  infrastructure: ['infrastructure', 'application', 'domain'],
  presentation: ['presentation', 'application', 'domain'],
}
const root = resolve('src')
const parts = (file: string) => relative(root, file).split(sep)
const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter(file => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
  .map(file => join(root, file))

test('도메인은 외부 라이브러리와 독립적이고 응용 계층은 화면·저장소 구현에 의존하지 않는다', () => {
  for (const file of files) {
    const [area, layer] = parts(file)
    const source = readFileSync(file, 'utf8')
    for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
      const message = relative(root, file) + ' → ' + fileName
      if (!fileName.startsWith('.')) {
        if (area === 'workspace' || layer === 'domain') assert.fail(message)
        if (layer === 'application') assert.match(fileName, /^effect\//, message)
        continue
      }
      if (!Object.hasOwn(allowed, layer)) continue
      const [, target] = parts(resolve(dirname(file), fileName))
      assert.ok(allowed[layer as keyof typeof allowed].includes(target), message)
    }
  }
})
