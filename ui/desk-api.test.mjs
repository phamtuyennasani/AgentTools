// node --test ui/desk-api.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ROOT, agentForCodex } from '../pipeline/tools/sync-codex.mjs';
import { AGENTS } from './office-model.mjs';

const source = id => id === 'orchestrator' ? 'AGENTS.md' : `.claude/agents/${id}.md`;

function copyOffice(t) {
  const base = path.resolve(os.tmpdir());
  const root = fs.mkdtempSync(path.join(base, 'agent-desk-api-'));
  t.after(() => {
    assert.equal(path.dirname(root), base);
    assert.match(path.basename(root), /^agent-desk-api-/);
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  for (const rel of [
    'ui/server.mjs', 'ui/office-model.mjs', 'ui/agent-records.mjs', 'ui/prompt-store.mjs', 'ui/dispatch.mjs',
    'ui/model-settings.mjs', 'pipeline/tools/codex-models.mjs',
    'pipeline/tools/lib.mjs', 'pipeline/tools/page-lock.mjs', 'pipeline/tools/sync-codex.mjs',
    'pipeline/tools/node_modules/pngjs/package.json', 'pipeline/tools/node_modules/pngjs/lib',
    ...AGENTS.map(({ id }) => source(id)),
  ]) fs.cpSync(path.join(ROOT, rel), path.join(root, rel), { recursive: true });
  // Tách khỏi tài khoản Codex thật, kể cả trên máy có sẵn CLI.
  fs.writeFileSync(path.join(root, 'ui/codex-models.mjs'),
    'export async function listCodexModels(){return [{id:"gpt-a",label:"A",efforts:["low","high"]},{id:"gpt-b",label:"B",efforts:["medium","xhigh"]}]}');
  return root;
}

async function serve(root) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const port = randomInt(20000, 48000);
    const origin = 'http://127.0.0.1:' + port;
    // Không kế thừa đường dẫn dự án, sự kiện hay CLI của phiên thật.
    const child = spawn(process.execPath, ['ui/server.mjs'], {
      cwd: root, windowsHide: true, timeout: 30000, env: { UI_PORT: String(port), PATH: root },
    });
    let out = '', err = '';
    child.stderr.setEncoding('utf8').on('data', data => { err += data; });
    const closed = once(child, 'close');
    // Chỉ dùng cặp cổng chính tiến trình này đã mở thành công.
    const ready = new Promise(resolve => {
      child.stdout.setEncoding('utf8').on('data', data => {
        out += data;
        if (out.includes(origin) && out.includes('http://127.0.0.1:' + (port + 1))) resolve(true);
      });
    });
    if (await Promise.race([ready, closed.then(() => false)])) {
      return { origin, stop: async () => { child.kill(); await closed; } };
    }
    if (!err.includes('Cổng đang bị dùng')) throw new Error(err || 'Máy chủ dừng trước khi sẵn sàng');
  }
  throw new Error('Không tìm được hai cổng trống liền nhau');
}

test('API bàn làm việc trên bản sao văn phòng', async t => {
  const root = copyOffice(t);
  const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
  const { origin, stop } = await serve(root);
  async function request(route, body, status = 200, from = origin) {
    const response = await fetch(origin + '/api/' + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { origin: from, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    const data = await response.json();
    assert.equal(response.status, status, `${route} trả về ${response.status} ${data.error ?? ''}`);
    if (status >= 400) assert.ok(data.error);
    return data;
  }
  const dossier = (id, status) => request('agent?id=' + encodeURIComponent(id), undefined, status);

  try {
    await t.test('đọc đủ mười hồ sơ, không có lịch sử hoặc bản lưu giả', async () => {
      assert.equal(new Set(AGENTS.map(a => a.id)).size, 10);
      for (const { id, label } of AGENTS) {
        const profile = await dossier(id);
        assert.equal(profile.id, id);
        assert.equal(profile.label, label);
        assert.equal(profile.source, source(id));
        assert.ok(profile.skills.length && profile.permissions.length && profile.description);
        assert.ok(profile.prompt.trim() && profile.revision);
        assert.deepEqual(profile.history, []);
        assert.equal(profile.canRestore, false);
        assert.equal(profile.backupAt, null);
      }
    });

    await t.test('từ chối ID không hợp lệ và yêu cầu ghi khác nguồn', async () => {
      const id = 'design-analyst';
      const before = await dossier(id);
      const edit = { id, revision: before.revision, prompt: 'Nội dung thử' };
      await dossier('../AGENTS', 404);
      for (const route of ['agent/prompt', 'agent/restore']) {
        await request(route, { ...edit, id: '__proto__' }, 404);
        await request(route, edit, 403, 'https://example.org');
      }
      await request('agent/prompt', { id, prompt: edit.prompt }, 400);
      await request('agent/restore', edit, 404);
      assert.deepEqual(await dossier(id), before);
    });

    for (const id of ['html-builder', 'orchestrator']) {
      await t.test(`${id} lưu, chặn phiên bản cũ và khôi phục đúng nội dung`, async () => {
        const before = await dossier(id);
        const original = read(source(id));
        const edit = { id, revision: before.revision, prompt: 'Nội dung kiểm thử tiếng Việt.\n' };
        const saved = await request('agent/prompt', edit);
        assert.notEqual(saved.revision, before.revision);
        assert.ok(saved.canRestore && Date.parse(saved.backupAt));
        await request('agent/prompt', { ...edit, prompt: 'Không ghi đè' }, 409);
        await request('agent/restore', { id, revision: before.revision }, 409);
        async function check(view, prompt) {
          assert.equal(view.prompt, prompt);
          const current = await dossier(id);
          assert.equal(current.prompt, prompt);
          assert.equal(current.revision, view.revision);
          const toml = `.codex/agents/${id}.toml`;
          if (id === 'orchestrator') {
            assert.equal(read(source(id)).replace(/^\uFEFF/, '').replaceAll('\r\n', '\n'), prompt);
            assert.equal(fs.existsSync(path.join(root, toml)), false);
          } else {
            const doc = agentForCodex(source(id), read(source(id)));
            assert.equal(doc.body, prompt);
            assert.equal(read(toml), doc.toml);
          }
        }
        await check(saved, edit.prompt);
        const restored = await request('agent/restore', { id, revision: saved.revision });
        await check(restored, before.prompt);
        assert.equal(read(source(id)), original);
      });
    }

    await t.test('giao việc trống và huỷ lượt không tồn tại đều không tạo việc', async () => {
      assert.deepEqual(await request('dispatch'), { tasks: [] });
      await request('dispatch', { message: '  ' }, 400);
      await request('dispatch/cancel', { id: 'unknown' }, 404);
      assert.deepEqual(await request('dispatch'), { tasks: [] });
      assert.deepEqual((await dossier('orchestrator')).history, []);
    });

    await t.test('chọn riêng Codex và Claude, không làm thay đổi prompt, tương thích bản cũ', async () => {
      const id = 'html-builder';
      const pathToml = '.codex/agents/' + id + '.toml';
      const before = read(source(id));
      const old = await request('config');
      const codexModels = { orchestrator: 'gpt-a', [id]: 'gpt-b' };
      const catalog = await request('codex-models');
      assert.deepEqual(catalog.models.map(m => m.id), ['gpt-a','gpt-b']);
      const saved = await request('config', { ...old.config, models: { [id]: 'opus' }, codexModels });
      assert.deepEqual(saved.codexModels, codexModels);
      assert.equal(saved.models[id], 'opus');
      assert.equal((await dossier(id)).codexModel, 'gpt-b');
      assert.equal((await dossier('orchestrator')).codexModel, 'gpt-a');
      assert.match(read(pathToml), /^model = "gpt-b"$/m);
      assert.match(read(source(id)), /^model: opus$/m);
      assert.equal(agentForCodex(source(id), read(source(id))).body, agentForCodex(source(id), before).body);
      assert.ok(!fs.existsSync(path.join(root,'.codex/agents/orchestrator.toml')));
      const { threshold, maxRounds, parallelBlocks } = old.config;
      await request('config', { threshold, maxRounds, parallelBlocks, models: old.models });
      assert.deepEqual((await request('config')).codexModels, codexModels);
      assert.equal(read(source(id)), before);
      assert.match(read(pathToml), /^model = "gpt-b"$/m);
      const cleared = await request('config', { codexModels: { [id]: 'inherit', orchestrator: 'inherit' } });
      assert.deepEqual(cleared.codexModels, {});
      assert.equal(read(pathToml), agentForCodex(source(id), before).toml);
    });

    await t.test('mức suy luận theo từng model, giữ khi lưu prompt và bỏ khi quay về mặc định', async () => {
      const id = 'html-builder';
      const target = '.codex/agents/' + id + '.toml';
      const previous = await request('config');
      const codexModels = { orchestrator: 'gpt-a', [id]: 'gpt-b' };
      const codexEfforts = { orchestrator: 'low', [id]: 'xhigh' };
      const result = await request('config', { codexModels, codexEfforts });
      assert.deepEqual(result.codexEfforts, codexEfforts);
      assert.deepEqual((await request('config')).codexEfforts, codexEfforts);
      assert.equal((await dossier('orchestrator')).codexEffort, 'low');
      const info = await dossier(id);
      assert.equal(info.codexEffort, 'xhigh');
      const edit = await request('agent/prompt', { id, revision: info.revision, prompt: 'Thử mức suy luận.' });
      assert.match(read(target), /^model_reasoning_effort = "xhigh"$/m);
      await request('agent/restore', { id, revision: edit.revision });
      assert.match(read(target), /^model_reasoning_effort = "xhigh"$/m);
      const onlyEffort = await request('config', { codexEfforts: { ...codexEfforts, orchestrator: 'high' } });
      assert.deepEqual(onlyEffort.changedAgents, ['orchestrator']);
      assert.equal((await request('config', { threshold: 3 })).codexEfforts[id], 'xhigh');
      const switched = await request('config', { codexModels: { ...codexModels, [id]: 'gpt-a' } });
      assert.deepEqual(switched.codexEfforts, { orchestrator: 'high' });
      assert.doesNotMatch(read(target), /^model_reasoning_effort = /m);
      const cleared = await request('config', { ...previous.config, codexEfforts: { orchestrator: 'inherit' } });
      assert.deepEqual(cleared.codexEfforts, {});
    });

    await t.test('từ chối effort không thuộc model và không lưu dở cấu hình', async () => {
      const id = 'design-analyst', file = 'pipeline/config.json', target = '.codex/agents/' + id + '.toml';
      const initial = read(file), toml = read(target);
      for (const codexEfforts of [{ [id]:'ultra' }, { [id]:'medium' }, { [id]:'--high' }, { [id]:false },
        { orchestrator:'low' }, { unknown:'high' }, []]) {
        await request('config', { codexModels: { [id]:'gpt-a' }, codexEfforts, threshold: 6 }, 400);
      }
      assert.equal(read(file), initial);
      assert.equal(read(target), toml);
    });

    await t.test('từ chối model lạ hoặc không hợp lệ trước khi ghi bất kỳ tệp nào', async () => {
      const file = 'pipeline/config.json';
      const before = read(file), prompt = read(source('block-fixer'));
      for (const codexModels of [[], {unknown:'gpt-a'}, {'block-fixer':'opus'}, {orchestrator:'gpt-x'}, {orchestrator:'--help'}]) {
        await request('config', { codexModels, threshold: 3, models: { 'block-fixer':'sonnet' } }, 400);
      }
      assert.equal(read(file), before);
      assert.equal(read(source('block-fixer')), prompt);
    });
  } finally {
    await stop();
  }
});
