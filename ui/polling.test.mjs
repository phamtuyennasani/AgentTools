// node --test ui/polling.test.mjs (Chrome và playwright-core của pipeline/tools).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../pipeline/tools/package.json', import.meta.url))('playwright-core');
let browser;
test.before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
test.after(() => browser?.close());

async function openPage(t) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/' || path.endsWith('.js')) {
      return route.fulfill({ path: fileURLToPath(new URL('./public' + (path === '/' ? '/index.html' : path), import.meta.url)) });
    }
    return route.fulfill({ status: 204 });
  });
  await page.addInitScript(() => {
    window.polls = 0;
    const json = (data, status = 200) => ({ ok: status === 200, status, json: async () => data });
    window.fetch = async url => {
      const { pathname, searchParams } = new URL(url, location.href);
      if (pathname === '/api/office') return json({ waiting: [] });
      if (pathname === '/api/text') {
        const content = window.delayPlan ? await new Promise(resolve => window.releasePlan = resolve) : 'Kế hoạch';
        return { ok: true, text: async () => content };
      }
      if (pathname === '/api/page') {
        const number = ++window.polls;
        if (window.delayPage) await new Promise(resolve => window.releasePage = resolve);
        if (window.offline) return json({ error: 'Tạm ngắt' }, 503);
        return json({ threshold: 1, stages: {}, blocks: [], waiting: [], log: [], links: { plan: 'plan.md' },
          questions: searchParams.get('page') + '-' + number });
      }
      throw new Error('API ngoài dự kiến ' + url);
    };
  });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.goto('http://ui.test/#/page/demo/a');
  await page.locator('[data-doc]').waitFor();
  return page;
}

test('Đọc kế hoạch qua nhiều chu kỳ, đóng lại thì cập nhật đúng một lần mỗi 5 giây', async t => {
  const page = await openPage(t);
  const button = page.locator('[data-doc]');
  await button.click();
  await page.clock.runFor(11000);
  assert.equal(await page.locator('#plan').isVisible(), true);
  assert.equal(await page.evaluate(() => window.polls), 1);
  await button.click();
  await page.clock.runFor(10000);
  assert.equal(await page.evaluate(() => window.polls), 3);
  assert.equal(await page.getByText('a-3').isVisible(), true);
});

test('Mở kế hoạch trong lúc tải tiến độ thì phản hồi muộn không đóng tài liệu', async t => {
  const page = await openPage(t);
  await page.evaluate(() => window.delayPage = true);
  await page.clock.runFor(5000);
  await page.locator('[data-doc]').click();
  await page.evaluate(() => { window.delayPage = false; window.releasePage(); });
  await page.clock.runFor(5000);
  assert.equal(await page.locator('#plan').isVisible(), true);
  await page.locator('[data-doc]').click();
  await page.clock.runFor(5000);
  assert.equal(await page.getByText('a-3').isVisible(), true);
});

test('Đóng khi kế hoạch còn đang tải thì phản hồi muộn không mở lại', async t => {
  const page = await openPage(t);
  await page.evaluate(() => window.delayPlan = true);
  const button = page.locator('[data-doc]');
  await button.click();
  await page.clock.runFor(5000);
  assert.equal(await page.evaluate(() => window.polls), 1);
  await button.click();
  await page.evaluate(() => window.releasePlan());
  assert.equal(await page.locator('#plan').isHidden(), true);
  await page.clock.runFor(5000);
  assert.equal(await page.getByText('a-2').isVisible(), true);
});

test('Chuyển trang rồi quay lại cùng URL không nhận dữ liệu hay bộ hẹn giờ cũ', async t => {
  const page = await openPage(t);
  await page.evaluate(() => window.delayPage = true);
  await page.clock.runFor(5000);
  await page.evaluate(() => { window.delayPage = false; location.hash = '#/page/demo/b'; });
  await page.getByText('b-3').waitFor();
  await page.evaluate(() => location.hash = '#/page/demo/a');
  await page.getByText('a-4').waitFor();
  await page.evaluate(() => window.releasePage());
  assert.equal(await page.getByText('a-4').isVisible(), true);
  await page.clock.runFor(10000);
  assert.equal(await page.evaluate(() => window.polls), 6);
});

test('Đóng rồi mở lại ngay không hiển thị kế hoạch cũ trả muộn', async t => {
  const page = await openPage(t);
  const button = page.locator('[data-doc]');
  await page.evaluate(() => window.delayPlan = true);
  await button.click();
  await button.click();
  await page.evaluate(() => window.delayPlan = false);
  await button.click();
  await page.evaluate(() => window.releasePlan('Bản cũ'));
  assert.equal(await page.locator('#plan').textContent(), 'Kế hoạch');
});

test('Chuyển trang khi yêu cầu tải ban đầu còn đang chạy không làm đổi màn hình mới', async t => {
  const page = await openPage(t);
  await page.evaluate(() => new Promise(resolve => {
    window.delayPage = true;
    window.addEventListener('hashchange', () => resolve(), { once: true });
    location.hash = '#/page/demo/b';
  }));
  await page.evaluate(() => { window.delayPage = false; location.hash = '#/page/demo/c'; });
  await page.getByText('c-3').waitFor();
  await page.evaluate(() => window.releasePage());
  assert.equal(await page.getByText('c-3').isVisible(), true);
  await page.clock.runFor(10000);
  assert.equal(await page.evaluate(() => window.polls), 5);
});

test('Tạm dừng khi mở nhật ký và tự thử lại một lần mỗi chu kỳ sau lỗi máy chủ', async t => {
  const page = await openPage(t);
  await page.locator('summary').click();
  await page.clock.runFor(10000);
  assert.equal(await page.evaluate(() => window.polls), 1);
  await page.locator('summary').click();
  await page.evaluate(() => window.offline = true);
  await page.clock.runFor(5000);
  assert.equal(await page.getByText('a-1').isVisible(), true);
  await page.evaluate(() => window.offline = false);
  await page.clock.runFor(5000);
  assert.equal(await page.getByText('a-3').isVisible(), true);
});
