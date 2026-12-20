import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../pipeline/tools/sync-codex.mjs';
import { AGENTS } from './office-model.mjs';
import { createPromptStore } from './prompt-store.mjs';

const id = 'html-builder';
const source = '.claude/agents/html-builder.md';
const generated = '.codex/agents/html-builder.toml';
const backup = 'ui/.local/prompts/html-builder.json';
const header = '\uFEFF---\r\nname: html-builder\r\ndescription: "Vẽ HTML"\r\nmodel: opus\r\n---\r\n\r\n';
const body = 'Nội dung cũ.\r\n';
const fails = (statusCode, fn) => assert.throws(fn, { statusCode });

function fixture(t) {
  const base = path.resolve(os.tmpdir());
  const root = fs.mkdtempSync(path.join(base, 'agent-prompts-'));
  t.after(() => {
    assert.equal(path.dirname(root), base);
    assert.match(path.basename(root), /^agent-prompts-/);
    fs.rmSync(root, { recursive: true, force: true });
  });
  const file = (rel) => path.join(root, rel);
  const read = (rel) => fs.readFileSync(file(rel), 'utf8');
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(file(rel)), { recursive: true });
    fs.writeFileSync(file(rel), text);
  };
  write('AGENTS.md', '# Điều phối\n');
  write(source, header + body);
  const copy = (rel) => write(rel, fs.readFileSync(path.join(ROOT, rel)));
  const copyCli = () => {
    for (const rel of ['pipeline/tools/sync-codex.mjs', 'pipeline/tools/codex-models.mjs', 'pipeline/tools/codex.mjs', 'CLAUDE.md', '.codex/hooks.json']) copy(rel);
  };
  return { root, file, read, write, copy, copyCli, store: createPromptStore(root) };
}

test('đọc, sửa và khôi phục cả văn phòng trên bản sao, đồng bộ khớp CLI', async (t) => {
  const { root, file, copy, copyCli, store } = fixture(t);
  copyCli();
  const cli = await import(pathToFileURL(file('pipeline/tools/sync-codex.mjs')).href);
  assert.equal(cli.ROOT, root);
  for (const { id } of AGENTS) {
    const rel = id === 'orchestrator' ? 'AGENTS.md' : '.claude/agents/' + id + '.md';
    copy(rel);
    const old = store.read(id);
    assert.equal(old.source, rel);
    assert.ok(old.description);
    assert.equal(old.canRestore, false);
    assert.equal(old.backupAt, null);
    assert.ok(old.prompt.trim());
    const prompt = old.prompt + '\nNội dung thử 🧪\n';
    const next = store.save({ id, revision: old.revision, prompt });
    assert.equal(next.prompt, prompt);
    assert.notEqual(next.revision, old.revision);
    assert.ok(next.canRestore);
    assert.ok(Date.parse(next.backupAt));
    assert.deepEqual(createPromptStore(root).read(id), next);
    assert.deepEqual(store.save({ id, revision: next.revision, prompt }), next);
  }
  assert.deepEqual(cli.syncCodex({ check: true }).changes, []);
  for (const { id } of AGENTS) {
    const { revision } = store.read(id);
    const restored = createPromptStore(root).restore({ id, revision });
    assert.deepEqual(fs.readFileSync(file(restored.source)), fs.readFileSync(path.join(ROOT, restored.source)));
  }
  assert.deepEqual(cli.syncCodex({ check: true }).changes, []);
});

test('giữ model và mức suy luận Codex của từng agent khi lưu và khôi phục, độc lập với Claude', async (t) => {
  const { root, file, read, write, copy, copyCli, store } = fixture(t);
  copyCli();
  copy('.claude/agents/html-reviewer.md');
  const cli = await import(pathToFileURL(file('pipeline/tools/sync-codex.mjs')).href);
  assert.equal(cli.ROOT, root);
  const configure = (model, effort) => write('pipeline/config.json', JSON.stringify({
    models: { [id]: 'opus' }, codexModels: { [id]: model, orchestrator: 'other-model' },
    codexEfforts: { [id]: effort, 'html-reviewer': 'high', orchestrator: 'medium' },
  }));
  configure('gpt-5.4');
  cli.syncCodex();
  assert.match(read(generated), /^model = "gpt-5\.4"$/m);
  assert.doesNotMatch(read(generated), /^model_reasoning_effort\s*=/m);
  assert.doesNotMatch(read('.codex/agents/html-reviewer.toml'), /^model(?:_reasoning_effort)?\s*=/m);
  configure('gpt-5.4', 'low');
  const next = store.save({ id, revision: store.read(id).revision, prompt: 'Mới' });
  assert.match(read(generated), /^model = "gpt-5\.4"$/m);
  assert.match(read(generated), /^model_reasoning_effort = "low"$/m);
  assert.equal(read(source), header + 'Mới');
  assert.deepEqual(cli.syncCodex({ check: true }).changes, []);
  configure('gpt-5.4-mini', 'high');
  const restored = store.restore({ id, revision: next.revision });
  assert.equal(read(source), header + body);
  assert.match(read(generated), /^model = "gpt-5\.4-mini"$/m);
  assert.match(read(generated), /^model_reasoning_effort = "high"$/m);
  assert.deepEqual(cli.syncCodex({ check: true }).changes, []);
  configure('inherit', 'high');
  store.save({ id, revision: restored.revision, prompt: restored.prompt });
  assert.doesNotMatch(read(generated), /^model(?:_reasoning_effort)?\s*=/m);
  assert.deepEqual(cli.syncCodex({ check: true }).changes, []);
});

test('trình mở chỉ dùng model và mức suy luận điều phối cho phiên mới, ưu tiên tham số, bỏ giá trị không an toàn', (t) => {
  const { root, file, write, copyCli } = fixture(t);
  copyCli();
  const configure = (orchestrator, effort) => write('pipeline/config.json', JSON.stringify({
    codexModels: { orchestrator }, codexEfforts: { orchestrator: effort },
  }));
  const preview = (...args) => execFileSync(process.execPath, [file('pipeline/tools/codex.mjs'), '--dry-run', ...args],
    { cwd: root, encoding: 'utf8', windowsHide: true }).trim().split(/\r?\n/).at(-1).split(': ').at(-1);
  assert.equal(preview(), 'codex');
  configure('gpt-5.4');
  assert.equal(preview(), 'codex --model gpt-5.4');
  configure('gpt-5.4', 'high');
  assert.equal(preview(), 'codex --model gpt-5.4 -c model_reasoning_effort=high');
  assert.equal(preview('exec', 'test'), 'codex exec --model gpt-5.4 -c model_reasoning_effort=high test');
  for (const args of [['-c', 'model_reasoning_effort=low'], ['--config=model_reasoning_effort=low'], ['-cmodel_reasoning_effort=low']]) {
    assert.equal(preview(...args), 'codex --model gpt-5.4 ' + args.join(' '));
  }
  for (const args of [['resume', '--last'], ['exec', 'resume', '--last'], ['fork'], ['doctor'], ['-m', 'mine'], ['--model', 'mine'], ['--model=mine'], ['-c', 'model=mine']]) {
    assert.equal(preview(...args), 'codex ' + args.join(' '));
  }
  configure('gpt-5.4', 'high & echo unsafe');
  assert.equal(preview(), 'codex --model gpt-5.4');
  configure('inherit', 'high');
  assert.equal(preview(), 'codex');
  configure('model & echo unsafe', 'low');
  assert.equal(preview(), 'codex');
  assert.equal(fs.existsSync(file(generated)), false);
});

test('giữ nguyên BOM, phần đầu và CRLF, không sửa hay dọn tệp của agent khác', (t) => {
  const { read, write, store } = fixture(t);
  write('.claude/agents/block-coder.md', 'Tệp không hợp lệ của agent khác');
  write('.codex/agents/old.toml', '# TỰ SINH');
  const old = store.read(id);
  assert.equal(old.description, 'Vẽ HTML');
  assert.equal(old.prompt, 'Nội dung cũ.\n');
  const prompt = "Hướng dẫn '''\n---\nmodel: khác\n---\n";
  const next = store.save({ id, prompt, revision: old.revision });
  assert.equal(read(source), header + prompt.replaceAll('\n', '\r\n'));
  assert.ok(read(generated).includes('developer_instructions = ' + JSON.stringify(prompt)));
  assert.equal(read('.codex/agents/old.toml'), '# TỰ SINH');
  assert.equal(JSON.parse(read(backup)).prompt, body);
  write(source, read(source).replace('model: opus', 'model: sonnet'));
  fails(409, () => store.restore({ id, revision: next.revision }));
  const restored = store.restore({ id, revision: store.read(id).revision });
  assert.equal(read(source), header.replace('model: opus', 'model: sonnet') + body);
  assert.equal(restored.prompt, old.prompt);
  assert.equal(store.restore({ id, revision: restored.revision }).prompt, prompt);
});

test('phát hiện phiên bản cũ, không ghi đè chỉnh sửa bên ngoài', (t) => {
  const { read, write, store } = fixture(t);
  const { revision } = store.read(id);
  const saved = store.save({ id, revision, prompt: 'Bản mới' });
  fails(409, () => store.save({ id, revision, prompt: 'Bản cũ' }));
  const originalBackup = read(backup);
  write(source, header + 'Đã sửa ngoài giao diện');
  fails(409, () => store.restore({ id, revision: saved.revision }));
  assert.equal(read(source), header + 'Đã sửa ngoài giao diện');
  assert.equal(read(backup), originalBackup);
});

test('chặn tên ngoài danh sách, dữ liệu sai định dạng, trống, quá giới hạn và thiếu phiên bản', (t) => {
  const { file, read, write, store } = fixture(t);
  const { revision } = store.read(id);
  for (const key of ['../AGENTS', '..\\html-builder', 'constructor', '__proto__', 'unknown']) {
    fails(404, () => store.read(key));
    fails(404, () => store.save({ id: key, revision, prompt: 'X' }));
  }
  fails(400, () => store.save(null));
  fails(400, () => store.read([id]));
  fails(400, () => store.save({ id, prompt: 'X' }));
  fails(404, () => store.read('block-tester'));
  fails(404, () => store.restore({ id, revision }));
  for (const prompt of ['', ' \r\n', 4, null, [], '\0A', 'x\udfff', 'à'.repeat(32 * 1024) + 'a']) {
    fails(400, () => store.save({ id, revision, prompt }));
  }
  assert.equal(read(source), header + body);
  assert.equal(fs.existsSync(file(backup)), false);
  assert.equal(fs.existsSync(file(generated)), false);
  write(source, header.replace('html-builder', 'sai-ten') + body);
  fails(500, () => store.read(id));
  write(source, header + body);
  write(backup, '{');
  fails(500, () => store.restore({ id, revision }));
  assert.equal(read(source), header + body);
});

test('điều phối giữ BOM và CRLF, giới hạn đúng 32 KiB tính theo byte lưu trên đĩa', (t) => {
  const { read, write, file, store } = fixture(t);
  const id = 'orchestrator';
  write('AGENTS.md', '\uFEFFĐiều phối\r\n');
  const { revision, prompt } = store.read(id);
  assert.equal(prompt, 'Điều phối\n');
  const exact = 'á'.repeat(16381) + 'a\n';
  fails(400, () => store.save({ id, revision, prompt: exact + 'x' }));
  const saved = store.save({ id, revision, prompt: exact });
  assert.equal(Buffer.byteLength(read('AGENTS.md')), 32768);
  assert.equal(fs.existsSync(file('.codex')), false);
  store.restore({ id, revision: saved.revision });
  assert.equal(read('AGENTS.md'), '\uFEFFĐiều phối\r\n');
  const single = store.save({ id, revision: store.read(id).revision, prompt: 'Một dòng' });
  store.restore({ id, revision: single.revision });
  assert.equal(read('AGENTS.md'), '\uFEFFĐiều phối\r\n');
});

test('lưu lại cùng nội dung sửa TOML thiếu nhưng không thay bản dự phòng', (t) => {
  const { read, file, store } = fixture(t);
  const next = store.save({ id, revision: store.read(id).revision, prompt: 'Hướng dẫn' });
  const saved = read(backup);
  const toml = read(generated);
  fs.unlinkSync(file(generated));
  assert.deepEqual(store.save({ id, revision: next.revision, prompt: next.prompt }), next);
  assert.equal(read(backup), saved);
  assert.equal(read(generated), toml);
});

test('chặn junction ở nguồn, đích và thư mục dự phòng, kể cả liên kết cứng tới tệp nguồn', (t) => {
  const { file, read, write, store } = fixture(t);
  const { revision } = store.read(id);
  const update = () => store.save({ id, revision, prompt: 'Bản mới' });
  fs.mkdirSync(file('outside'));
  fs.mkdirSync(file('ui'));
  for (const rel of ['.codex', 'ui/.local']) {
    fs.symlinkSync(file('outside'), file(rel), 'junction');
    fails(400, update);
    fs.unlinkSync(file(rel));
  }
  assert.equal(read(source), header + body);
  assert.deepEqual(fs.readdirSync(file('outside')), []);
  write('outside/copy.md', header + body);
  fs.unlinkSync(file(source));
  fs.linkSync(file('outside/copy.md'), file(source));
  fails(400, () => store.read(id));
  fs.renameSync(file('.claude/agents'), file('.claude/original'));
  fs.symlinkSync(file('outside'), file('.claude/agents'), 'junction');
  fails(400, () => store.read(id));
});

test('lỗi khi thay TOML hoàn tác phần thân, bản Codex và bản dự phòng, dọn tệp tạm', (t) => {
  const { file, read, root, store } = fixture(t);
  const saved = store.save({ id, revision: store.read(id).revision, prompt: 'Bản đã lưu' });
  const files = [source, generated, backup];
  const before = files.map(read);
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === file(generated)) throw new Error('Giả lập lỗi ghi TOML');
    rename(from, to);
  });
  fails(500, () => store.restore({ id, revision: saved.revision }));
  assert.deepEqual(files.map(read), before);
  assert.deepEqual(store.read(id), saved);
  assert.ok(fs.readdirSync(root, { recursive: true }).every((f) => !f.endsWith('.tmp')));
});
