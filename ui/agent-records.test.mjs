// node --test ui/agent-records.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// lib.mjs và office-model.mjs lấy đường dẫn từ biến môi trường ngay lúc nạp.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-records-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.AGENT_TEST_PROJECTS = path.join(tmp, 'projects');
process.env.AGENT_EVENTS_FILE = path.join(tmp, 'events.jsonl');
const { agentRecords } = await import('./agent-records.mjs');
const { AGENTS } = await import('./office-model.mjs');

const time = n => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString();
function writePage(project, page, entries) {
  const root = path.join(process.env.AGENT_TEST_PROJECTS, project);
  const dir = path.join(root, 'pages', page);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(root, 'project.json'), '{}');
  fs.writeFileSync(path.join(dir, 'state.json'), '{}');
  fs.writeFileSync(path.join(dir, 'log.txt'), entries.map(([n, line]) => `${time(n)}  ${line}\n`).join(''));
}

test('Đủ hồ sơ cho mười vai trò, không tự tạo lịch sử khi chưa có nhật ký', () => {
  assert.equal(AGENTS.length, 10);
  for (const { id } of AGENTS) {
    const { skills, permissions, history } = agentRecords(id);
    for (const list of [skills, permissions]) {
      assert.ok(list.length && list.every(line => typeof line === 'string' && line.trim() && !line.includes('\n')), id);
    }
    assert.deepEqual(history, []);
  }
  for (const id of ['__proto__', 'constructor', '../test', null]) assert.equal(agentRecords(id), null);
});

test('Mỗi phiên giữ đúng vai trò và công cụ, kết thúc phiên không đồng nghĩa với thành công', () => {
  const agent = 'basecode-surveyor';
  const events = [
    { t: time(2), agent, ev: 'stop', via: 'codex', session: 'private' },
    { t: time(1), agent, ev: 'start' },
    { t: time(3), agent: 'block-fixer', ev: 'start', via: 'codex' },
    { t: time(4), agent, ev: 'unknown' },
    { t: 'sai giờ', agent, ev: 'start' },
    null,
  ].map(event => JSON.stringify(event));
  fs.writeFileSync(process.env.AGENT_EVENTS_FILE, [...events, '{"t":'].join('\r\n'));
  assert.deepEqual(agentRecords(agent).history, [
    { time: time(2), label: 'Kết thúc phiên', detail: 'Codex' },
    { time: time(1), label: 'Bắt đầu phiên', detail: 'Claude Code' },
  ]);
  assert.equal(agentRecords('block-fixer').history.length, 1);
});

test('Sự kiện trang và block theo đúng vai trò, không lộ URL, ghi chú hoặc gán nhầm người sửa', () => {
  writePage('cong-ty', 'trang-chu', [
    [1, 'init https://example.org/private'],
    [2, 'stage analyze done  # private'],
    [3, 'stage spec-approved done'],
    [4, 'set hero html doing'],
    [5, 'set hero html review'],
    [6, 'set hero html done'],
    [7, 'set hero data doing'],
    [8, 'set hero data done'],
    [9, 'set hero code done'],
    [10, 'set hero test changes  # private'],
    [11, 'stage constructor done'],
    [12, 'set ../private code done'],
    [13, 'stage analyze invalid'],
  ]);
  writePage('khac', 'lien-he', [[15, 'stage analyze doing']]);
  const expected = {
    'design-analyst': [15, 2], 'html-builder': [4], 'html-reviewer': [6, 5],
    'backend-config': [7], 'asset-data': [8], 'block-coder': [9], 'block-tester': [10],
    orchestrator: [15, 10, 9, 8, 7, 6, 5, 4, 3, 2],
  };
  for (const [id, times] of Object.entries(expected)) {
    const { history } = agentRecords(id);
    assert.deepEqual(history.map(h => h.time), times.map(time), id);
    assert.doesNotMatch(JSON.stringify(history), /private/);
    for (const item of history) {
      assert.equal(item.project, item.time === time(15) ? 'khac' : 'cong-ty');
      assert.ok(item.detail.startsWith(item.project + '/'));
    }
  }
  assert.match(agentRecords('block-tester').history[0].detail, /hero · Cần sửa/);
  assert.equal(agentRecords('orchestrator').history[0].label, 'Cập nhật tiến độ');
  assert.match(agentRecords('orchestrator').history[0].detail, /Phân tích Figma/);
  assert.ok(agentRecords('block-fixer').history.every(h => !h.project));
});

test('Gộp cả hai nguồn trước khi lấy hai mươi mốc gần nhất', () => {
  writePage('du-an', 'gioi-thieu', Array.from({ length: 25 }, (_, i) => [i, 'stage html-base doing']));
  const event = { t: time(23), ev: 'stop', via: 'codex', agent: 'html-builder' };
  fs.writeFileSync(process.env.AGENT_EVENTS_FILE, JSON.stringify(event));
  const { history } = agentRecords(event.agent);
  assert.equal(history.length, 20);
  assert.equal(history[0].time, time(24));
  assert.ok(history.slice(1, 3).some(h => h.detail === 'Codex'));
  assert.equal(history.at(-1).time, time(6));
});
