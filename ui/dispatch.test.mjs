// node --test ui/dispatch.test.mjs. Tất cả tiến trình Codex đều được mô phỏng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { createDispatch } from './dispatch.mjs';

function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-dispatch-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = [];
  function startProcess(command, args, options) {
    const child = new EventEmitter();
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    Object.assign(child, { command, args, options, stdin, stdout, stderr,
      kill: t.mock.fn(() => true),
      send: event => stdout.write(JSON.stringify(event) + '\r\n'),
      close: (code = 0) => child.emit('close', code),
      answer(text) {
        child.send({ type: 'item.completed', item: { type: 'agent_message', text } });
        child.send({ type: 'turn.completed' });
        child.close();
      },
    });
    calls.push(child);
    return child;
  }
  function add(name, source) {
    const dir = path.join(root, 'pipeline', 'projects', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify({ name, source }));
  }
  const open = () => createDispatch(root, { startProcess });
  function configure(model, effort) {
    fs.mkdirSync(path.join(root, 'pipeline'), { recursive: true });
    fs.writeFileSync(path.join(root, 'pipeline', 'config.json'), JSON.stringify({
      codexModels: { orchestrator: model, 'block-coder': 'unrelated' },
      codexEfforts: { orchestrator: effort, 'block-coder': 'high' },
    }));
  }
  return { root, add, calls, open, configure, api: open() };
}

test('Chỉ truyền nội dung qua stdin và chỉ thêm source của dự án đã chọn', t => {
  const { root, add, api, calls } = setup(t);
  const source = path.join(root, 'mẫu & (1)');
  fs.mkdirSync(source);
  add('demo', source);
  add('khac', os.tmpdir());
  const message = 'Nhìn thử\n"& x | %PATH% --dangerously-bypass-approvals-and-sandbox';
  const job = api.start({ message, project: 'demo', sessionId: randomUUID(), source: os.tmpdir() });
  const [child] = calls;
  assert.match(path.basename(child.command), /^codex(?:\.exe)?$/);
  assert.equal(child.options.cwd, root);
  assert.equal(child.options.shell, false);
  assert.equal(child.options.windowsHide, true);
  assert.equal(child.options.env.CODEX_PERMISSION_PROFILE, undefined);
  assert.deepEqual(child.args, ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'workspace-write',
    '-c', 'sandbox_workspace_write.writable_roots=[]', '-c', 'approval_policy="never"',
    '--add-dir', fs.realpathSync(source), '-']);
  const prompt = child.stdin.read().toString();
  assert.ok(prompt.endsWith(message));
  assert.match(prompt, /AGENTS\.md/);
  assert.match(prompt, /Dự án đã chọn là demo/);
  assert.ok(child.stdin.writableEnded);
  assert.equal(job.status, 'running');
  assert.equal(job.sessionId, null);
  assert.equal(job.finishedAt, null);
  assert.throws(() => api.start({ message }), { statusCode: 409 });
  const sessionId = randomUUID();
  child.send({ type: 'thread.started', thread_id: sessionId });
  child.send({ type: 'turn.started' });
  child.send({ type: 'item.started', item: { type: 'command_execution', command: 'riêng tư' } });
  assert.match(api.list()[0].output, /Đang chạy/);
  child.stdout.write('không phải JSON\n');
  child.send({ type: 'error', message: 'Reconnecting' });
  child.send({ type: 'item.completed', item: { type: 'agent_message', text: 'Đang kiểm tra' } });
  assert.equal(api.list()[0].output, 'Đang kiểm tra');
  child.answer('Đã xong 🎉');
  const [done] = api.list();
  assert.equal(done.status, 'done');
  assert.equal(done.sessionId, sessionId);
  assert.equal(done.output, 'Đã xong 🎉');
  assert.ok(Date.parse(done.finishedAt) >= Date.parse(done.createdAt));
  assert.throws(() => api.cancel(done.id), { statusCode: 409 });
});

test('Trả lời tiếp sau khi mở lại chỉ dùng phiên từ hồ sơ và giữ đúng dự án', t => {
  const { add, calls, open, api } = setup(t);
  add('demo', null);
  add('khac', null);
  const first = api.start({ message: 'Kiểm tra', project: 'demo' });
  const sessionId = randomUUID();
  calls[0].send({ type: 'thread.started', thread_id: sessionId });
  calls[0].answer('Bạn đồng ý chứ?');
  const again = open();
  assert.deepEqual(again.list(), api.list());
  const reply = { message: 'Đồng ý', replyTo: first.id, sessionId: randomUUID() };
  assert.throws(() => again.start({ ...reply, replyTo: sessionId }), { statusCode: 404 });
  assert.throws(() => again.start({ ...reply, project: 'khac' }), { statusCode: 409 });
  again.list()[0].sessionId = randomUUID();
  const second = again.start(reply);
  assert.equal(second.project, 'demo');
  assert.equal(second.replyTo, first.id);
  assert.equal(second.sessionId, sessionId);
  assert.deepEqual(calls[1].args.slice(-3), ['resume', sessionId, '-']);
  assert.ok(!calls[1].args.includes('--add-dir'));
  calls[1].answer('Đã nhận');
  assert.deepEqual(again.list().map(r => r.id), [second.id, first.id]);
});

test('Phiên mới lấy model và mức suy luận điều phối, trả lời tiếp giữ nguyên sau khi đổi cấu hình', t => {
  const { api, calls, configure, open } = setup(t);
  configure('demo/engine:1.0', 'low');
  const first = api.start({ message: 'Thử', model: '--last', effort: 'high' });
  assert.equal(first.model, 'demo/engine:1.0');
  assert.equal(first.effort, 'low');
  const args = ['--model', first.model, '-c', 'model_reasoning_effort="low"'];
  assert.deepEqual(calls[0].args.slice(-5), [...args, '-']);
  const sessionId = randomUUID();
  calls[0].send({ type: 'thread.started', thread_id: sessionId });
  calls[0].answer('Xong');
  configure('engine-2', 'high');
  const again = open();
  const reply = again.start({ message: 'Tiếp', replyTo: first.id });
  assert.equal(reply.model, first.model);
  assert.equal(reply.effort, first.effort);
  assert.deepEqual(calls[1].args.slice(-7), [...args, 'resume', sessionId, '-']);
  calls[1].answer('Đã xác nhận');
  const next = again.start({ message: 'Việc mới' });
  assert.equal(next.model, 'engine-2');
  assert.equal(next.effort, 'high');
  assert.deepEqual(calls[2].args.slice(-5), ['--model', 'engine-2', '-c', 'model_reasoning_effort="high"', '-']);
  calls[2].answer('Xong');
});

test('Giữ mặc định CLI khi thiếu model, thiếu mức suy luận hoặc cấu hình sai', t => {
  const { api, calls, configure } = setup(t);
  for (const [model, effort] of [[null, 'low'], ['engine', undefined], ['engine', 'high" --last']]) {
    configure(model, effort);
    const job = api.start({ message: 'Thử' });
    assert.equal(job.model, model);
    assert.equal(job.effort, null);
    assert.ok(!calls.at(-1).args.some(arg => arg.startsWith('model_reasoning_effort=')));
    calls.at(-1).answer('Xong');
  }
});

test('Trả lời phiên đã lưu model nhưng chưa có mức suy luận không áp dụng mức mới', t => {
  const { root, api, calls, configure, open } = setup(t);
  configure('engine');
  const first = api.start({ message: 'Thử' });
  const id = randomUUID();
  calls[0].send({ type: 'thread.started', thread_id: id });
  calls[0].answer('Đã nhận');
  const [legacy] = api.list();
  delete legacy.effort;
  fs.writeFileSync(path.join(root, 'ui', '.local', 'dispatch', first.id + '.json'), JSON.stringify(legacy));
  configure('engine', 'high');
  const reply = open().start({ message: 'Tiếp', replyTo: first.id });
  assert.equal(reply.effort, null);
  assert.deepEqual(calls[1].args.slice(-5), ['--model', 'engine', 'resume', id, '-']);
  calls[1].answer('Đã xong');
});

test('Không ép model mới cho lượt trả lời của phiên cũ và không truyền tên model dạng cờ lệnh', t => {
  const { root, api, calls, configure, open } = setup(t);
  configure('--last');
  const first = api.start({ message: 'Thử' });
  assert.equal(first.model, null);
  assert.ok(!calls[0].args.includes('--model'));
  calls[0].send({ type: 'thread.started', thread_id: randomUUID() });
  calls[0].answer('Đã nhận');
  const [legacy] = api.list();
  delete legacy.model;
  fs.writeFileSync(path.join(root, 'ui', '.local', 'dispatch', first.id + '.json'), JSON.stringify(legacy));
  configure('engine-2');
  const reply = open().start({ message: 'Tiếp', replyTo: first.id });
  assert.equal(reply.model, null);
  assert.ok(!calls[1].args.includes('--model'));
  calls[1].answer('Đã xong');
});

test('Không khởi chạy khi thiếu nội dung, dự án lạ hoặc source không hợp lệ', t => {
  const { root, add, api, calls } = setup(t);
  add('sai', '--add-dir');
  add('thieu', path.join(root, 'thieu'));
  for (const body of [null, {}, { message: '  ' }, { message: 23 }, { message: 'x'.repeat(16001) },
    { message: 'a', project: '../demo' }, { message: 'a', project: 'sai' }, { message: 'a', project: 'thieu' }]) {
    assert.throws(() => api.start(body), { statusCode: 400 });
  }
  assert.throws(() => api.start({ message: 'a', project: 'demo' }), { statusCode: 404 });
  assert.throws(() => api.cancel('unknown'), { statusCode: 404 });
  assert.deepEqual(calls, []);
  assert.deepEqual(api.list(), []);
});

test('Dừng đúng lượt, chặn tiến trình thứ hai cho tới khi tiến trình cũ thoát', t => {
  const { api, calls, open } = setup(t);
  const job = api.start({ message: 'Làm việc' });
  assert.equal(job.project, null);
  assert.ok(!calls[0].args.includes('--add-dir'));
  const cancelled = api.cancel(job.id);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(calls[0].kill.mock.callCount(), 1);
  assert.throws(() => api.start({ message: 'a' }), { statusCode: 409 });
  calls[0].answer('Phản hồi đến trễ');
  assert.deepEqual(open().list(), [cancelled]);
  assert.throws(() => api.start({ message: 'a', replyTo: job.id }), { statusCode: 409 });
  api.start({ message: 'Thử lại' });
  calls[1].answer('Đã xong');
});

test('Khi mở lại sau gián đoạn, báo lỗi một lần và không tự chạy lại lệnh', t => {
  const { api, calls, open, root } = setup(t);
  const job = api.start({ message: 'Kiểm tra' });
  const record = path.join(root, 'ui', '.local', 'dispatch', job.id + '.json');
  const pending = fs.readFileSync(record);
  calls[0].answer('Xong');
  fs.writeFileSync(record, pending);
  const [interrupted] = open().list();
  assert.equal(interrupted.status, 'error');
  assert.match(interrupted.output, /khởi động lại/);
  assert.deepEqual(open().list(), [interrupted]);
  assert.equal(calls.length, 1);
});

test('Không khởi chạy khi không lưu được, vẫn trả kết quả nếu đĩa lỗi giữa lượt', t => {
  const before = setup(t);
  fs.writeFileSync(path.join(before.root, 'ui'), 'chặn tạo thư mục');
  assert.throws(() => before.api.start({ message: 'Thử' }), { statusCode: 409 });
  assert.deepEqual(before.calls, []);
  const { api, calls, root } = setup(t);
  const job = api.start({ message: 'Thử' });
  fs.mkdirSync(path.join(root, 'ui', '.local', 'dispatch', job.id + '.json.tmp'));
  calls[0].send({ type: 'thread.started', thread_id: randomUUID() });
  calls[0].answer('Đã xử lý');
  assert.match(api.list()[0].output, /Đã xử lý\nKhông lưu được/);
});

test('Đọc JSONL bị chia giữa ký tự UTF-8 và bỏ qua mã phiên sai định dạng', t => {
  const { api, calls } = setup(t);
  const job = api.start({ message: 'Thử' });
  const [child] = calls;
  child.send({ type: 'thread.started', thread_id: '--last' });
  const line = Buffer.from('{"type":"item.completed","item":{"type":"agent_message","text":"Đã nhận"}}\r\n');
  const point = line.indexOf('Đ') + 1;
  child.stdout.write(line.subarray(0, point));
  child.stdout.write(line.subarray(point));
  child.send({ type: 'turn.completed' });
  child.close();
  assert.equal(api.list()[0].output, 'Đã nhận');
  assert.throws(() => api.start({ replyTo: job.id, message: 'Tiếp' }), { statusCode: 409 });
});

test('Báo lỗi khi thiếu Codex, lỗi tác vụ, mất kết nối hoặc không có phản hồi', t => {
  const { api, calls } = setup(t);
  for (const [simulate, expected] of [
    [p => p.emit('error', Object.assign(new Error(), { code: 'ENOENT' })), /Không tìm thấy Codex CLI/],
    [p => p.send({ type: 'turn.failed', error: { message: 'Hết hạn' } }), /Hết hạn/],
    [p => p.stderr.write('Please run codex login'), /codex login/],
    [p => p.stdin.emit('error', Object.assign(new Error(), { code: 'EPIPE' })), /EPIPE/],
    [() => {}, /Không nhận đủ phản hồi/],
  ]) {
    api.start({ message: 'Thử' });
    const child = calls.at(-1);
    simulate(child);
    child.close();
    const [failed] = api.list();
    assert.equal(failed.status, 'error');
    assert.match(failed.output, expected);
  }
});
