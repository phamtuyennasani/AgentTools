// Chạy độc lập bằng node --test pipeline/tools/locking.test.mjs.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const tools = fileURLToPath(new URL('.', import.meta.url));
const ref = 'demo/home';

function sandbox(t) {
  const tmp = path.resolve(os.tmpdir());
  const root = fs.mkdtempSync(path.join(tmp, 'agent-lock-'));
  t.after(() => {
    assert.equal(path.dirname(root), tmp);
    assert.ok(path.basename(root).startsWith('agent-lock-'));
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  const pages = path.join(root, 'demo', 'pages');
  fs.mkdirSync(pages, { recursive: true });
  fs.writeFileSync(path.join(root, 'demo', 'project.json'), '{"name":"demo"}');
  const run = (...args) => exec(process.execPath, args, {
    cwd: tools, env: { ...process.env, AGENT_TEST_PROJECTS: root },
    windowsHide: true, timeout: 20_000,
  });
  const cli = (cmd, ...args) => run('state.mjs', cmd, ref, ...args);
  const script = (body) => run('--input-type=module', '-e', `
    import fs from 'node:fs';
    import path from 'node:path';
    import assert from 'node:assert/strict';
    import { PROJECTS, withPageLock, readJson, writeJson } from './lib.mjs';
    assert.equal(PROJECTS, process.env.AGENT_TEST_PROJECTS);
    const ref = 'demo/home';
    ${body}
  `);
  return { root, pages, dir: path.join(pages, 'home'), cli, script };
}

async function parallel(tasks) {
  const results = await Promise.allSettled(tasks);
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}

test('init đồng thời chỉ tạo một trang, các lệnh set và url giữ đủ cập nhật và log', async (t) => {
  const { pages, dir, cli, script } = sandbox(t);
  await script(''); // Xác nhận PROJECTS trỏ đúng thư mục tạm trước lệnh CLI đầu tiên.
  const init = await Promise.allSettled(Array.from({ length: 6 }, () =>
    cli('init', '--figma', 'https://www.figma.com/design/Test/Home?node-id=1-2')));
  assert.equal(init.filter((r) => r.status === 'fulfilled').length, 1);
  for (const r of init) if (r.status === 'rejected') assert.match(r.reason.stderr, /đã tồn tại/);
  assert.deepEqual(fs.readdirSync(pages), ['home']);

  const blocks = Array.from({ length: 10 }, (_, i) => ({ id: 'block-' + i }));
  const spec = { viewports: [{ name: 'desktop', width: 1280 }], blocks };
  fs.writeFileSync(path.join(dir, 'spec', 'spec.json'), JSON.stringify(spec));
  await cli('sync');
  for (const stage of ['analyze', 'spec-approved', 'html-base']) await cli('stage', stage, 'done');
  const urls = Array.from({ length: 5 }, (_, i) => 'http://localhost/' + i);
  await parallel([
    ...blocks.map(({ id }) => cli('set', id, 'html', 'doing')),
    ...urls.map((url) => cli('url', url)),
  ]);
  const state = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  assert.equal(state.blocks.length, blocks.length);
  for (const b of state.blocks) assert.equal(b.html.status, 'doing', b.id);
  const log = fs.readFileSync(path.join(dir, 'log.txt'), 'utf8').trim().split(/\r?\n/);
  assert.equal(log.filter((line) => line.includes('  init ')).length, 1);
  assert.equal(log.filter((line) => line.includes('  set ')).length, blocks.length);
  const loggedUrls = log.filter((line) => line.includes('  url ')).map((line) => line.split('  url ')[1]);
  assert.equal(state.siteUrl, loggedUrls.at(-1));
  assert.deepEqual(loggedUrls.sort(), urls);
  assert.deepEqual(fs.readdirSync(pages), ['home']);
});

test('khóa riêng từng trang, nhả khi thoát mã 2, phục hồi an toàn sau SIGKILL', async (t) => {
  const { root, pages, script } = sandbox(t);
  await assert.rejects(script(`
    withPageLock(ref, () => withPageLock('demo/other', () => process.exit(2)));
  `), { code: 2 });
  assert.deepEqual(fs.readdirSync(pages), []);
  await assert.rejects(script(`
    withPageLock(ref, () => process.kill(process.pid, 'SIGKILL'));
  `));
  assert.ok(fs.readdirSync(pages).length > 0);
  await parallel(Array.from({ length: 8 }, () => script(`
    const file = path.join(PROJECTS, 'counter.json');
    withPageLock(ref, () => {
      const count = fs.existsSync(file) ? readJson(file) : 0;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30);
      writeJson(file, count + 1);
    });
  `)));
  assert.deepEqual(fs.readdirSync(pages), []);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'counter.json'), 'utf8')), 8);
});

test('đọc JSON không khóa trong lúc ghi luôn nhận đủ bản cũ hoặc bản mới', async (t) => {
  const { root, script } = sandbox(t);
  const setup = `const file = path.join(PROJECTS, 'data.json');`;
  await script(setup + `writeJson(file, 'a'.repeat(16384));`);
  await parallel([
    script(setup + `
      for (let i = 0; i < 100; i++) writeJson(file, (i % 2 ? 'a' : 'b').repeat(16384));
    `),
    script(setup + `
      const versions = new Set(['a'.repeat(16384), 'b'.repeat(16384)]);
      for (let i = 0; i < 1000; i++) assert.ok(versions.has(readJson(file)));
    `),
  ]);
  assert.deepEqual(fs.readdirSync(root).sort(), ['data.json', 'demo']);
});

test('đổi tên thất bại giữ nguyên JSON cũ và dọn file tạm', async (t) => {
  const { script } = sandbox(t);
  await script(`
    const file = path.join(PROJECTS, 'data.json');
    writeJson(file, { old: true });
    fs.renameSync = (tmp, target) => {
      assert.equal(path.dirname(tmp), PROJECTS);
      assert.equal(target, file);
      assert.deepEqual(readJson(tmp), { old: false });
      throw new Error('rename failed');
    };
    assert.throws(() => writeJson(file, { old: false }), /rename failed/);
    assert.deepEqual(readJson(file), { old: true });
    assert.deepEqual(fs.readdirSync(PROJECTS).sort(), ['data.json', 'demo']);
  `);
});
