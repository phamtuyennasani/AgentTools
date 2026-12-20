// node --test ui/desk-ui.test.mjs – Chrome ngoại tuyến, chỉ đọc tài nguyên giao diện.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ROOMS } from './public/office-layout.js';

const { chromium } = createRequire(new URL('../pipeline/tools/package.json', import.meta.url))('playwright-core');
const origin = 'http://desk.test';
const time = '2026-01-01T10:30:00Z';

async function mockOffice(page) {
  const errors = [], edits = [], messages = [], tasks = [];
  const agents = Object.entries(ROOMS).map(([id, room]) => ({
    id, label: room.name, role: room.title, status: 'idle', tasks: [], running: 0, via: [],
  }));
  const profiles = new Map(agents.map(agent => [agent.id, {
    ...agent, skills: ['Kỹ năng ' + agent.id], permissions: ['Quyền ' + agent.id],
    history: [{ time, label: 'Đã nhận việc', detail: 'Lịch sử <' + agent.id + '>' }],
    prompt: 'Hướng dẫn ' + agent.id, revision: 'v1', canRestore: false,
    source: agent.id === 'orchestrator' ? 'AGENTS.md' : `.claude/agents/${agent.id}.md`,
  }]));
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.context().route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const reject = () => {
      errors.push('Yêu cầu ngoài dự kiến ' + req.method() + ' ' + url);
      return route.abort();
    };
    if (url.origin !== origin) return reject();
    const json = (json, status = 200) => route.fulfill({ json, status });
    switch (req.method() + ' ' + path) {
      case 'GET /api/overview': return json({ projects: [{ name: 'demo' }] });
      case 'GET /api/office':
        return json({ agents, waiting: [], tickets: [], dispatching: tasks.some(t => t.status === 'running') });
      case 'GET /api/agent':
        return json(profiles.get(url.searchParams.get('id')));
      case 'POST /api/agent/prompt':
      case 'POST /api/agent/restore': {
        const data = req.postDataJSON();
        edits.push({ path, ...data });
        const profile = profiles.get(data.id);
        const prompt = path.endsWith('/restore') ? profile.backup : data.prompt;
        profile.backup = profile.prompt;
        const next = { prompt, revision: 'v' + (edits.length + 1), canRestore: true, backupAt: time };
        Object.assign(profile, next);
        return json(next);
      }
      case 'GET /api/dispatch': return json({ tasks });
      case 'POST /api/dispatch': {
        const data = req.postDataJSON();
        messages.push(data);
        const task = { ...data, id: 'job-' + messages.length, createdAt: time,
          status: 'running', output: 'Đang xử lý…', sessionId: null };
        tasks.unshift(task);
        return json({ task }, 202);
      }
    }
    if (path.startsWith('/api/') || req.method() !== 'GET') return reject();
    const file = path.startsWith('/vendor/three/') ? path.replace('/vendor/', './node_modules/') :
      path.startsWith('/vendor/font/') ? path.replace('/vendor/font/', './node_modules/@fontsource/be-vietnam-pro/') :
      './public' + (path === '/' ? '/index.html' : path);
    return route.fulfill({ path: fileURLToPath(new URL(file, import.meta.url)) });
  });
  return { errors, agents, edits, messages, tasks };
}

test('Hồ sơ từng cung, sửa prompt qua vòng đồng bộ và trao đổi với điều phối', async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce',
    serviceWorkers: 'block', offline: true });
  const { errors, agents, edits, messages, tasks } = await mockOffice(page);
  await page.goto(origin + '/#/office');
  await page.locator('#office-canvas canvas').first().waitFor({ timeout: 60000 });
  await page.locator('#office-loading').waitFor({ state: 'hidden' });
  const drawer = page.locator('#office-drawer');
  const desk = page.locator('#palace-desk');
  const close = desk.locator('[data-exit]');
  await page.locator('#office-project').selectOption('demo');
  await page.locator('#dept-trigger').click();
  await page.locator('#room-list [data-room=orchestrator]').click();
  for (const [id, room] of Object.entries(ROOMS)) {
    if (id !== 'orchestrator') await drawer.locator('[data-step="1"]').click();
    assert.equal(await drawer.locator('h2').textContent(), room.title);
    assert.equal(await drawer.locator('[data-assign]').isVisible(), id === 'orchestrator');
    await drawer.locator('[data-dossier=profile]').click();
    await desk.getByText('Kỹ năng ' + id, { exact: true }).waitFor();
    assert.equal(await desk.getByText('Quyền ' + id, { exact: true }).isVisible(), true);
    assert.equal(await desk.locator('h2').textContent(), room.title);
    await desk.locator('[data-pane=history]').click();
    assert.equal(await desk.locator('.desk-log p').innerText(), 'Lịch sử <' + id + '>');
    await desk.locator('[data-pane=prompt]').click();
    const field = desk.locator('#agent-prompt');
    const original = 'Hướng dẫn ' + id;
    assert.equal(await field.inputValue(), original);
    if (id === 'html-builder') {
      const prompt = 'Bản nháp <HTML>\nChưa lưu';
      const save = desk.locator('[data-save]');
      const restore = desk.locator('[data-restore]');
      assert.equal(await save.isDisabled(), true);
      assert.equal(await restore.isHidden(), true);
      await field.fill(prompt);
      // Chờ chính vòng đồng bộ làm thay đổi nội dung ngăn cung phía sau hộp thoại.
      Object.assign(agents.find(a => a.id === id), { status: 'working', running: 1, via: ['codex'] });
      await drawer.locator('.agent-state[data-status=working]').waitFor();
      assert.equal(await field.inputValue(), prompt);
      assert.equal(await field.evaluate(el => el === document.activeElement), true);
      await save.click();
      await restore.waitFor();
      assert.equal(await save.isDisabled(), true);
      page.once('dialog', dialog => dialog.accept());
      await restore.click();
      await desk.getByText('Đã khôi phục prompt.').waitFor();
      assert.equal(await field.inputValue(), original);
      assert.deepEqual(edits, [
        { path: '/api/agent/prompt', id, revision: 'v1', prompt },
        { path: '/api/agent/restore', id, revision: 'v2', prompt },
      ]);
    }
    await close.click();
  }

  await page.setViewportSize({ width: 360, height: 780 });
  const trigger = page.locator('#assign-trigger');
  const button = await trigger.boundingBox();
  assert.ok(button.x >= 0 && button.x + button.width <= 360);
  await trigger.click();
  const project = desk.locator('#task-project');
  const message = desk.locator('#task-message');
  const submit = desk.locator('[type=submit]');
  const reply = desk.locator('[data-reply]');
  const response = desk.locator('.desk-detail [role="status"]');
  assert.equal(await project.inputValue(), 'demo');
  assert.equal(await submit.isDisabled(), true);
  assert.ok(await desk.locator('.ledger-body').evaluate(el => el.scrollWidth <= el.clientWidth));
  const first = 'Tổng hợp tiến độ';
  await message.fill(first);
  await submit.click();
  await desk.locator('[data-stop]').waitFor();
  assert.equal(await response.innerText(), 'Đang xử lý…');
  assert.equal(await reply.isHidden(), true);
  assert.deepEqual(messages, [{ message: first, project: 'demo', replyTo: null }]);
  Object.assign(tasks[0], { status: 'done', sessionId: 'session-1', output: 'Đã kiểm tra <demo>.' });
  await reply.waitFor();
  assert.equal(await response.innerText(), 'Đã kiểm tra <demo>.');
  await reply.click();
  assert.equal(await project.isDisabled(), true);
  assert.equal(await project.inputValue(), 'demo');
  const second = 'Còn trang nào cần duyệt?';
  await message.fill(second);
  await submit.click();
  await desk.locator('[data-stop]').waitFor();
  assert.equal(await desk.locator('.desk-message').innerText(), second);
  assert.deepEqual(messages[1], { message: second, project: 'demo', replyTo: 'job-1' });
  const html = '<img src=x alt="Minh họa">';
  Object.assign(tasks[0], {
    status: 'done', sessionId: 'session-1',
    output: 'Cần duyệt **TH-6721**\nXem `spec.md`\n' + html,
  });
  await reply.waitFor();
  assert.equal(await response.innerText(), 'Cần duyệt TH-6721\nXem spec.md\n' + html);
  const ticket = response.locator('strong');
  assert.deepEqual(await ticket.allInnerTexts(), ['TH-6721']);
  assert.ok(await ticket.evaluate(el => Number(getComputedStyle(el).fontWeight) > Number(getComputedStyle(el.parentElement).fontWeight)));
  assert.deepEqual(await response.locator('code').allInnerTexts(), ['spec.md']);
  assert.equal(await response.locator('img').count(), 0);
  await desk.locator('[data-back]').click();
  assert.equal(await desk.locator('[data-job]').count(), 2);
  await close.click();
  const nav = await page.locator('.mast nav').boundingBox();
  const scene = await page.locator('#office').boundingBox();
  assert.ok(nav.y + nav.height <= scene.y, `Thanh điều hướng chồng lên cảnh ${nav.y + nav.height - scene.y}px`);
  assert.deepEqual(errors, []);
});
