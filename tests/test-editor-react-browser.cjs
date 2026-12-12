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
