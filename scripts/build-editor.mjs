// 웹 배포는 커밋의 정적 파일만 복사하고 Electron도 같은 파일을 싣는다.
// 두 환경과 빌드 도구 없는 로컬 서버가 동일한 코드를 사용하도록 산출물도 검증한다.
import { build } from 'esbuild';
import { vanillaExtractPlugin } from '@vanilla-extract/esbuild-plugin';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const check = process.argv.includes('--check');
const folder = 'assets/exampool/sheet/generated';
// 설치판에는 npm 개발 패키지를 싣지 않으므로 실행 코드와 저작권 고지를 함께 배포한다.
const licenses = await Promise.all(['react', 'effect'].map(async name => {
  const license = await readFile(resolve(root, 'node_modules', name, 'LICENSE'), 'utf8');
  const packages = name === 'react' ? 'React, React DOM, Scheduler' : 'Effect';
  return "/*! " + packages + "\n" + license.trim().replaceAll("\r\n", "\n") + "\n*/";
}));
const options = {
  absWorkingDir: root,
  target: ['es2022', 'safari16'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  write: false,
  charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof',
  banner: { js: '// 자동 생성 파일입니다. src/를 수정하고 npm run build:editor를 실행하세요.' },
};
const results = await Promise.all([
  build({
    ...options,
    entryPoints: { editors: 'src/editors.ts' },
    outdir: 'js/generated',
    minify: true,
    footer: { js: licenses.join("\n") },
    plugins: [vanillaExtractPlugin({ identifiers: 'short' })],
  }),
  build({ ...options, entryPoints: ['src/sheet/domain/exams.ts'], outdir: folder }),
  build({
    ...options,
    entryPoints: { sheet: 'src/sheet/index.ts' },
    outdir: folder,
    minify: true,
    footer: { js: licenses.join("\n") },
    plugins: [
      // 시험지 규칙은 기존 모델과 React 양쪽에서 같은 모듈을 사용한다.
      {
        name: 'exam-domain',
        setup(context) {
          context.onResolve({ filter: /\/domain\/exams$/ }, args => {
            if (resolve(args.resolveDir, args.path) === resolve(root, 'src/sheet/domain/exams')) {
              return { path: './exams.js', external: true };
            }
          });
        }
      },
      vanillaExtractPlugin({ identifiers: 'short' })
    ],
  }),
  build({ ...options, entryPoints: { workspace: 'src/workspace/index.ts' }, outdir: 'js/generated' }),
]);
for (const result of results) {
  for (const file of result.outputFiles) {
    const name = relative(root, file.path);
    if (check) {
      const saved = await readFile(file.path, 'utf8').catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
      if (saved !== file.text) {
        console.error(name, '내용이 다릅니다. npm run build:editor를 실행하세요.');
        process.exitCode = 1;
      }
    } else {
      await mkdir(dirname(file.path), { recursive: true });
      await writeFile(file.path, file.contents);
    }
    console.log(name, file.contents.byteLength, '바이트');
  }
}

// 앱을 열자마자 터치 입력과 데스크톱 셸이 찾는 요소를 먼저 제공한다.
// 브라우저도 같은 TSX를 사용하므로 첫 화면과 실행 중의 컴포넌트가 어긋나지 않는다.
async function renderIndex() {
  const { tsImport } = await import('tsx/esm/api');
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { ImageEditor } = await tsImport('../src/image/presentation/editor.tsx', import.meta.url);
  const { ImageWorkbench } = await tsImport('../src/image/presentation/workbench.tsx', import.meta.url);
  const path = resolve(root, 'index.html');
  const original = await readFile(path, 'utf8');
  let next = original;
  for (const [start, end, component] of [
    ['<div class="app">', '<!-- ===== FOOTER:', ImageEditor],
    ['<div id="ai-image-panel"', '<script type="module" src="/js/image-editor.js', ImageWorkbench],
  ]) {
    const host = next.indexOf(start);
    const left = next.indexOf('>', host) + 1;
    const marker = next.indexOf(end, left);
    const right = next.lastIndexOf('</div>', marker);
    if (host < 0 || marker < 0 || left <= host || right < left) throw new Error('편집기 영역 누락 ' + start);
    next = next.slice(0, left) + renderToString(createElement(component)) + next.slice(right);
  }
  if (original === next) return;
  if (check) {
    console.error('index.html에 편집기 변경이 빠졌습니다. npm run build:editor를 실행하세요.');
    process.exitCode = 1;
  } else await writeFile(path, next);
}
await renderIndex();
