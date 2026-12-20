import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline';
import { listCodexModels } from './codex-models.mjs';

function mockServer(t, onRequest, timeoutMs = 1000) {
  const child = new EventEmitter(), requests = [];
  for (const stream of ['stdin', 'stdout', 'stderr']) child[stream] = new PassThrough();
  child.kill = t.mock.fn(() => true);
  child.send = event => child.stdout.write(JSON.stringify(event) + '\n');
  // Máy chủ giả đọc đầu bên kia của stdin, cùng nhận lỗi đường ống với phía gửi.
  const input = createInterface({ input: child.stdin });
  input.on('error', () => input.close());
  input.on('line', line => {
    const request = JSON.parse(line);
    requests.push(request);
    queueMicrotask(() => onRequest(child, request));
  });
  const startProcess = t.mock.fn(() => child);
  const result = listCodexModels(process.cwd(), { startProcess, timeoutMs });
  return { child, requests, args: startProcess.mock.calls[0].arguments, result };
}

test('Chỉ đọc model/list qua stdio, phân trang, lọc ẩn, trùng và tên không hợp lệ', async t => {
  const { child, requests, args, result } = mockServer(t, (server, { id, method, params }) => {
    if (method === 'initialize') return server.send({ id, result: {} });
    if (method !== 'model/list') return;
    if (params.cursor === null) {
      server.stdout.write('log không phải JSON\n');
      server.send({ method: 'notification', params: { secret: true } });
      server.send({ id: -1, result: { data: [] } });
      server.send({ id, result: { data: [
        { id: 'alias', model: 'v1.0-alpha', displayName: 'Tên mẫu', description: 'nội bộ',
          defaultReasoningEffort: 'high', supportedReasoningEfforts: [
            { reasoningEffort: 'low', description: 'nội bộ' }, { reasoningEffort: 'high' },
            { reasoningEffort: 'low' }, { reasoningEffort: '--last' }, { reasoningEffort: 42 }, null,
          ] },
        { model: 'hidden', hidden: true }, { model: 'inherit' }, { model: '--last' },
        { model: 'bad value' }, { id: 'a'.repeat(101) }, { id: 77 }, null,
      ], nextCursor: 'page-2' } });
    } else {
      server.send({ id, result: { data: [
        { id: 'v1.0-alpha', displayName: 'Bản trùng' },
        { model: '', id: 'test/name:2_0', displayName: '  ' },
        { id: 'bad-effort', defaultReasoningEffort: '--bad', supportedReasoningEfforts: 'low' },
      ], nextCursor: null } });
    }
  });
  assert.deepEqual(await result, [
    { id: 'v1.0-alpha', label: 'Tên mẫu', efforts: ['low', 'high'], defaultEffort: 'high' },
    { id: 'test/name:2_0', label: 'test/name:2_0', efforts: [], defaultEffort: null },
    { id: 'bad-effort', label: 'bad-effort', efforts: [], defaultEffort: null },
  ]);
  assert.match(args[0], /codex(?:\.exe)?$/);
  assert.deepEqual(args[1], ['app-server', '--listen', 'stdio://']);
  assert.equal(args[2].cwd, process.cwd());
  assert.equal(args[2].shell, false);
  assert.equal(args[2].windowsHide, true);
  assert.deepEqual(requests.map(req => req.method), ['initialize', 'initialized', 'model/list', 'model/list']);
  assert.deepEqual(requests.slice(2).map(req => req.params), [
    { includeHidden: false, cursor: null }, { includeHidden: false, cursor: 'page-2' },
  ]);
  assert.ok(child.stdin.writableEnded);
  assert.equal(child.kill.mock.callCount(), 1);
});

test('Không để lộ stderr, lỗi RPC hoặc thông tin đăng nhập khi Codex không phản hồi đúng', async t => {
  const failure = { message: 'Không đọc được danh sách model từ Codex.' };
  for (const simulate of [
    (p, req) => p.send({ id: req.id, error: { message: 'secret' } }),
    p => p.emit('error', new Error('secret')),
    p => p.emit('close', 1),
    p => p.stdin.emit('error', new Error('secret')),
    p => p.stdout.emit('error', new Error('secret')),
  ]) {
    const { child, result } = mockServer(t, (p, req) => {
      p.stderr.write('secret');
      simulate(p, req);
    });
    await assert.rejects(result, failure);
    assert.ok(child.stdin.writableEnded);
  }
  await assert.rejects(listCodexModels(process.cwd(), { startProcess() { throw new Error('secret'); } }), failure);
});

test('Dừng tiến trình khi hết thời gian hoặc Codex lặp cùng trang', async t => {
  const slow = mockServer(t, () => {}, 20);
  await assert.rejects(slow.result, /Hết thời gian/);
  assert.equal(slow.child.kill.mock.callCount(), 1);
  const loop = mockServer(t, (p, { id }) => {
    if (id) p.send({ id, result: { data: [], nextCursor: 'same' } });
  });
  await assert.rejects(loop.result, /Không đọc được/);
  assert.equal(loop.requests.length, 4);
  assert.equal(loop.child.kill.mock.callCount(), 1);
});
