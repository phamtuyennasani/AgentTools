// node --test ui/config-ui.test.mjs – Chrome ngoại tuyến, cấu hình chỉ tồn tại trong bộ nhớ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { AGENTS } from './office-model.mjs';

const { chromium } = createRequire(new URL('../pipeline/tools/package.json', import.meta.url))('playwright-core');
const origin = 'http://config.test';
const available = [
  { id: 'codex-a', label: 'Model A', efforts: ['low', 'medium', 'high', 'xhigh'], defaultEffort: 'medium' },
  { id: 'codex-b', label: 'Model B', efforts: ['low', 'medium'], defaultEffort: 'low' },
  { id: 'codex-c', label: 'Model C', efforts: [], defaultEffort: null },
];
const legacy = 'codex-da-luu-khong-con-trong-danh-sach';
const savedEfforts = { orchestrator: 'high', 'html-builder': 'medium', 'block-tester': 'high' };
const workers = AGENTS.filter(a => a.id !== 'orchestrator');
const explicit = models => Object.fromEntries(Object.entries(models).filter(([, model]) => model !== 'inherit'));

async function openConfig(t, { warning = '' } = {}) {
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  page.setDefaultTimeout(15000);
  const errors = [], writes = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  t.after(() => assert.deepEqual(errors, []));

  const defaults = { threshold: 1, maxRounds: 3, parallelBlocks: 3, models: {} };
  const models = Object.fromEntries(workers.map(({ id }) => [id, 'inherit']));
  models['html-builder'] = 'sonnet';
  const data = {
    agents: AGENTS, defaults, models, modelChoices: ['inherit', 'haiku', 'sonnet', 'opus', 'fable'],
    config: { ...defaults, models: explicit(models) },
    codexModels: { orchestrator: 'codex-a', 'html-builder': 'codex-b', 'block-tester': legacy },
    codexEfforts: savedEfforts,
  };
  await page.context().route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    const reject = () => {
      errors.push('Yêu cầu ngoài dự kiến ' + req.method() + ' ' + url);
      return route.abort();
    };
    if (url.origin !== origin) return reject();
    switch (req.method() + ' ' + url.pathname) {
      case 'GET /api/office': return route.fulfill({ json: { waiting: [] } });
      case 'GET /api/config': return route.fulfill({ json: data });
      case 'GET /api/codex-models':
        if (warning && url.searchParams.get('refresh') !== '1') return route.fulfill({ json: { models: [], warning } });
        return route.fulfill({ json: { models: available } });
      case 'POST /api/config': {
        const payload = req.postDataJSON();
        writes.push(payload);
        const { threshold, maxRounds, parallelBlocks, models, codexModels, codexEfforts } = payload;
        data.models = models;
        data.codexModels = explicit(codexModels);
        data.codexEfforts = explicit(codexEfforts ?? {});
        data.config = { threshold, maxRounds, parallelBlocks, models: explicit(models) };
        return route.fulfill({ json: { ...data, changedAgents: [] } });
      }
    }
    if (url.pathname.startsWith('/api/') || req.method() !== 'GET') return reject();
    const asset = url.pathname.startsWith('/vendor/font/')
      ? url.pathname.replace('/vendor/font/', './node_modules/@fontsource/be-vietnam-pro/')
      : './public' + (url.pathname === '/' ? '/index.html' : url.pathname);
    return route.fulfill({ path: fileURLToPath(new URL(asset, import.meta.url)) });
  });

  await page.goto(origin + '/#/config');
  const codex = id => page.locator(`select[name="codexModel:${id}"]`);
  const effort = id => page.locator(`select[name="codexEffort:${id}"]`);
  const claude = id => page.locator(`select[name="model:${id}"]`);
  const loaded = () => codex('html-builder').locator('option[value="codex-a"]').waitFor({ state: 'attached' });
  async function save() {
    const saved = page.waitForResponse(r => r.url() === origin + '/api/config' && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Lưu cấu hình' }).click();
    await saved;
    await page.locator('#toast').waitFor();
    return writes.at(-1);
  }
  return { page, codex, effort, claude, loaded, save, writes };
}

test('Model Codex và Claude độc lập, giữ model cũ khi lưu và cho phép trở về theo phiên', async t => {
  const { page, codex, effort, claude, loaded, save, writes } = await openConfig(t);
  await loaded();
  assert.equal(await page.locator('select[name^="codexModel:"]').count(), 10);
  assert.equal(await page.locator('select[name^="model:"]').count(), 9);
  assert.equal(await claude('orchestrator').count(), 0);
  const expected = { orchestrator: 'codex-a', 'html-builder': 'codex-b', 'block-tester': legacy };
  for (const { id } of AGENTS) {
    assert.equal(await codex(id).inputValue(), expected[id] ?? 'inherit', id);
    if (id !== 'orchestrator') assert.equal(await claude(id).inputValue(), id === 'html-builder' ? 'sonnet' : 'inherit', id);
  }
  await codex('html-builder').selectOption('codex-a');
  assert.equal(await claude('html-builder').inputValue(), 'sonnet');
  await claude('html-builder').selectOption('opus');
  assert.equal(await codex('html-builder').inputValue(), 'codex-a');
  await codex('orchestrator').selectOption('codex-b');
  await page.locator('[name="threshold"]').fill('2.5');
  const first = await save();
  assert.deepEqual(Object.keys(first.codexModels).sort(), AGENTS.map(a => a.id).sort());
  assert.deepEqual(Object.keys(first.models).sort(), workers.map(a => a.id).sort());
  assert.deepEqual(explicit(first.models), { 'html-builder': 'opus' });
  assert.deepEqual(explicit(first.codexModels), {
    orchestrator: 'codex-b', 'html-builder': 'codex-a', 'block-tester': legacy,
  });
  assert.deepEqual([first.threshold, first.maxRounds, first.parallelBlocks].map(Number), [2.5, 3, 3]);
  await page.reload();
  await loaded();
  assert.equal(await codex('block-tester').inputValue(), legacy);
  assert.equal(await codex('orchestrator').inputValue(), 'codex-b');
  assert.equal(await claude('html-builder').inputValue(), 'opus');

  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(origin + '/#/config/html-builder');
  await page.locator('#model-html-builder').waitFor();
  await page.locator('select[name="codexModel:html-builder"]:focus').waitFor();
  await page.evaluate(() => document.fonts.ready);
  const rect = await codex('html-builder').boundingBox();
  assert.ok(rect.y >= 0 && rect.y + rect.height <= 780);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const select of [codex('block-tester'), codex('html-builder'), effort('html-builder'), claude('html-builder')]) {
    const box = await select.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 360);
  }
  await codex('html-builder').selectOption('inherit');
  await codex('orchestrator').selectOption('inherit');
  assert.ok(await effort('html-builder').isDisabled());
  assert.ok(await effort('orchestrator').isDisabled());
  const second = await save();
  assert.equal(second.codexModels['html-builder'], 'inherit');
  assert.equal(second.codexModels.orchestrator, 'inherit');
  assert.deepEqual(explicit(second.codexModels), { 'block-tester': legacy });
  assert.deepEqual(explicit(second.codexEfforts), { 'block-tester': 'high' });
  assert.deepEqual(explicit(second.models), { 'html-builder': 'opus' });
  await page.reload();
  await loaded();
  assert.equal(await codex('html-builder').inputValue(), 'inherit');
  assert.equal(await codex('orchestrator').inputValue(), 'inherit');
  assert.equal(writes.length, 2);
});

test('Mức suy luận theo từng model, lưu hai mức riêng và bỏ mức không tương thích khi đổi model', async t => {
  const { page, codex, effort, loaded, save } = await openConfig(t);
  await loaded();
  assert.equal(await page.locator('select[name^="codexEffort:"]').count(), 10);
  for (const { id } of AGENTS) {
    assert.equal(await effort(id).inputValue(), savedEfforts[id] ?? 'inherit', id);
    if (!savedEfforts[id]) assert.ok(await effort(id).isDisabled(), id);
  }
  const options = id => effort(id).locator('option').evaluateAll(items => items.map(el => el.value));
  assert.deepEqual(await options('orchestrator'), ['inherit', 'low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(await options('html-builder'), ['inherit', 'low', 'medium']);
  // Không đặt mức riêng có thể kế thừa phiên hiện tại, khác với mức mặc định của model.
  for (const id of ['orchestrator', 'html-builder']) {
    assert.equal(await effort(id).locator('option[value=inherit]').textContent(), 'Theo Codex');
  }
  await effort('orchestrator').selectOption('xhigh');
  await effort('html-builder').selectOption('low');
  const first = await save();
  assert.deepEqual(explicit(first.codexEfforts), { orchestrator: 'xhigh', 'html-builder': 'low', 'block-tester': 'high' });
  await page.reload();
  await loaded();
  assert.equal(await effort('orchestrator').inputValue(), 'xhigh');
  assert.equal(await effort('html-builder').inputValue(), 'low');
  await codex('orchestrator').selectOption('codex-b');
  assert.deepEqual(await options('orchestrator'), ['inherit', 'low', 'medium']);
  assert.equal(await effort('orchestrator').inputValue(), 'inherit');
  await codex('html-builder').selectOption('codex-c');
  assert.ok(await effort('html-builder').isDisabled());
  const second = await save();
  assert.deepEqual(explicit(second.codexEfforts), { 'block-tester': 'high' });
});

test('Lỗi tải danh sách vẫn lưu đúng mức suy luận, thử lại vẫn giữ lựa chọn chưa lưu', async t => {
  const warning = 'Tạm thời chưa đọc được danh sách model.';
  const { page, codex, effort, claude, loaded, writes, save } = await openConfig(t, { warning });
  await page.getByText(warning).waitFor();
  assert.equal(await codex('block-tester').inputValue(), legacy);
  for (const [id, value] of Object.entries(savedEfforts)) {
    assert.equal(await effort(id).inputValue(), value);
    assert.ok(await effort(id).isDisabled());
  }
  const offline = await save();
  assert.deepEqual(explicit(offline.codexEfforts), savedEfforts);
  await codex('orchestrator').selectOption('inherit');
  await claude('html-builder').selectOption('haiku');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await loaded();
  assert.equal(await claude('html-builder').inputValue(), 'haiku');
  assert.equal(await codex('orchestrator').inputValue(), 'inherit');
  assert.ok(await effort('orchestrator').isDisabled());
  assert.equal(await codex('html-builder').inputValue(), 'codex-b');
  assert.equal(await effort('html-builder').inputValue(), 'medium');
  assert.equal(await effort('block-tester').inputValue(), 'high');
  assert.equal(await codex('block-tester').inputValue(), legacy);
  assert.equal(await page.getByText(warning).isVisible(), false);
  assert.equal(writes.length, 1);
});
