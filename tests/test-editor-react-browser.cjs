const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { withServer, navigate, ready } = require('./helpers/rhwp-exam.cjs');

for (const engine of [chromium, webkit]) {
  if (process.env.BROWSER_ENGINE && engine.name() !== process.env.BROWSER_ENGINE) continue;
  test(engine.name() + ' 그림 편집기 첫 화면의 입력 대상과 도구·페이지 상태를 유지한다', async () => {
    await withServer(async origin => {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(() => {
          // 터치 변환기가 모듈보다 먼저 찾은 노드를 React가 교체해서는 안 된다.
          const observer = new MutationObserver(() => {
            const canvas = document.getElementById('canvas');
            const source = document.querySelector('[data-ai-source-select]');
            if (!canvas || !source) return;
            window.firstEditorNodes = { canvas, source };
            observer.disconnect();
          });
          observer.observe(document, { subtree: true, childList: true });
        });
        await navigate(page, origin + '/?mode=pro&mobile=0');
        await ready(page);
        const tabs = page.locator('.page-tab');
        assert.equal(await tabs.count(), 1);
        await page.locator('#page-add').click();
        assert.equal(await tabs.count(), 2);
        assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
        await tabs.last().press('ArrowLeft');
        assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
        await page.locator('#tool-text-merged').click();
        const choices = page.locator('#chooser-text');
        await choices.waitFor();
        await choices.locator('[data-tool="T"]').click();
        await page.locator('#tool-text-merged.is-active').waitFor();
        await page.keyboard.press('Escape');
        await choices.waitFor({ state: 'hidden' });
        await page.locator('#drawer-left-toggle').click();
        await page.locator('.ds-rail-left [aria-label="타원 (O)"]').click();
        await page.locator('.ds-rail-left .ds-rail-btn.is-active[aria-label="타원 (O)"]').waitFor();
        assert.equal(await page.evaluate(() => {
          const { canvas, source } = window.firstEditorNodes;
          return canvas === document.getElementById('canvas') &&
            source === document.querySelector('#ai-image-panel [data-ai-source-select]');
        }), true);
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    });
  });
}

for (const engine of [chromium, webkit]) {
  if (process.env.BROWSER_ENGINE && engine.name() !== process.env.BROWSER_ENGINE) continue;
  test(engine.name() + ' 장면과 내보내기를 분리하고 그리기 실패 후 확대경과 이미지 주소를 복구한다', async () => {
    await withServer(async origin => {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await navigate(page, origin + '/?mode=pro&mobile=0');
        await ready(page);
        const result = await page.evaluate(async () => {
          const v = '?v=1.7.0-four-session-integration';
          const { render, setSnapPreview, setSmartGuides } = await import('/js/render.js' + v);
          const { registerSceneMirror, unregisterSceneMirror } = await import('/js/render/scene-mirrors.js' + v);
          const { buildExportSvg } = await import('/js/svg-export.js' + v);
          const { state } = await import('/js/state.js' + v);
          const scene = document.getElementById('scene');
          const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
          use.setAttribute('href', '#scene');
          const rect = { type:'rect', id:'paper-check', x:-10, y:-5, w:20, h:10, strokeWidth:0.2, layerId:1 };
          const sheet = {
            ...state.get(), objects:[rect], selectedIds:[rect.id], activeTool:'rotate', activeLayerId:1,
            artboard:{ w:80, h:60 }, artboardDisplay:'checkerboard',
            grid:{ visible:true, interval:5, opacity:6 }, viewBox:{ x:-50, y:-40, w:100, h:80 },
            guides:[{ id:'row', axis:'y', position:10 }, { id:'col', axis:'x', position:1 }],
          };
          registerSceneMirror(use);
          try {
            setSnapPreview({ from:{ x:1,y:0 }, to:{ x:1,y:0 } });
            setSmartGuides([{ axis:'x', position:1, from:0, to:10 }]);
            render(sheet);
            const first = scene.firstElementChild;
            const paper = scene.querySelector(':scope > rect');
            const drawing = buildExportSvg(sheet);
            const layers = {
              paper:paper.getAttribute('fill'), ticks:scene.querySelectorAll('#grid-layer line').length,
              handles:scene.querySelectorAll('#handles circle').length,
              snap:scene.querySelectorAll('#snap-preview circle').length,
              align:scene.querySelectorAll('#smart-guides line').length,
              row:scene.querySelector('[data-guide-id="row"] > line').getAttribute('x2'),
              col:scene.querySelector('[data-guide-id="col"] > line').getAttribute('y2'),
              clean:!drawing.querySelector('#handles, #grid-layer, #artboard-display-checker, [data-guide-id], [data-ui], #smart-guides, #snap-preview'),
              drawn:!!drawing.querySelector('[data-id="paper-check"]'),
            };
            render({ ...sheet, draftText:{ nativeEditor:true } }, 'native-text-input');
            const unchanged = first === scene.firstElementChild;
            const fault = new Error('도형 좌표 읽기 실패');
            let detached = false, caught = false;
            const faulty = { ...rect, get x() { detached = !use.hasAttribute('href'); throw fault; } };
            try { render({ ...sheet, objects:[faulty] }); } catch (error) { caught = error === fault; }
            const preserved = first === scene.firstElementChild;
            const c = document.createElement('canvas');
            c.width = c.height = 640;
            const src = c.toDataURL();
            const image = { ...rect, type:'image', id:'photo', src };
            const href = buildExportSvg({ ...sheet, objects:[image] }).querySelector('image')?.getAttribute('href');
            render({ ...sheet, grid:{ ...sheet.grid, visible:false }, artboardDisplay:'white' });
            return { ...layers, unchanged, detached, caught, preserved, restored:use.getAttribute('href') === '#scene',
              original:src.length > 2048 && href === src, noGrid:!scene.querySelector('#grid-layer, #artboard-display-checker') };
          } finally {
            unregisterSceneMirror(use);
            setSnapPreview(null);
            setSmartGuides([]);
            render(state.get());
          }
        });
        assert.deepEqual(result, {
          paper:'url(#artboard-display-checker)', ticks:30, handles:4, snap:1, align:1, row:'150', col:'120',
          clean:true, drawn:true, unchanged:true, detached:true, caught:true, preserved:true, restored:true, original:true, noGrid:true,
        });
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    });
  });
}
