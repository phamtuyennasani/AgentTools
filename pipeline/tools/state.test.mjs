import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readConfig, readJson, writeJson } from './lib.mjs';

const cli = fileURLToPath(new URL('./state.mjs', import.meta.url));
const ref = 'demo/home';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-state-'));
  t.after(() => fs.rmSync(root, { recursive: true, maxRetries: 3 }));
  const env = { ...process.env, AGENT_TEST_PROJECTS: root };
  const actual = execFileSync(process.execPath, ['--input-type=module', '-e',
    "import { PROJECTS } from './lib.mjs'; process.stdout.write(PROJECTS)"],
    { cwd: path.dirname(cli), env, encoding: 'utf8' });
  assert.equal(actual, root); // Dừng trước init nếu công cụ không nhận thư mục tạm.
  const dir = path.join(root, 'demo', 'pages', 'home');
  writeJson(path.join(root, 'demo', 'project.json'), { name: 'demo' });
  const spec = {
    viewports: [{ name: 'desktop', width: 1200 }],
    blocks: ['hero', 'news'].map(id => ({ id, frames: { desktop: { height: 320 } } })),
  };
  const read = () => readJson(path.join(dir, 'state.json'));
  const write = () => writeJson(path.join(dir, 'spec', 'spec.json'), spec);
  function run(command, code = 0) {
    const [cmd, ...args] = command.split(' ');
    const result = spawnSync(process.execPath, [cli, cmd, ref, ...args], {
      env, encoding: 'utf8',
    });
    assert.equal(result.status, code, command + '\n' + (result.error || result.stderr || result.stdout));
  }
  run('init --figma https://figma.com/design/demo/home?node-id=1-2');
  run('stage analyze doing');
  write();
  run('sync');
  function finish() {
    for (const stage of ['analyze', 'spec-approved', 'html-base']) run(`stage ${stage} done`);
    run('stage backend doing');
    for (const { id } of spec.blocks) run(`set ${id} data doing`);
    run('url http://localhost/home');
    run('stage backend done');
    run('stage data-prepare done');
    run('stage data-enter doing');
    for (const { id } of spec.blocks) {
      run(`set ${id} html done`);
      run(`set ${id} data done`);
    }
    run('stage data-enter done');
    run('stage html-page done');
    for (const { id } of spec.blocks) {
      run(`set ${id} code done`);
      run(`round ${id} test`);
      run(`set ${id} test done`);
    }
    run('stage site-page done');
  }
  return { dir, run, spec, read, write, finish };
}

test('không thể ghi nhận đạt khi thiếu đầu vào hoặc chưa hoàn tất mọi block', t => {
  const { dir, run, read } = fixture(t);
  const before = read();
  const log = () => fs.readFileSync(path.join(dir, 'log.txt'), 'utf8');
  const originalLog = log();
  for (const cmd of ['set hero test done', 'set hero code doing', 'round hero test', 'set hero html done',
    'set hero data done', 'stage spec-approved done', 'stage backend doing', 'stage data-enter done',
    'stage html-page done', 'stage site-page done']) run(cmd, 1);
  assert.deepEqual(read(), before);
  assert.equal(log(), originalLog);
  run('stage analyze done');
  run('stage spec-approved done');
  run('stage html-base done');
  run('set hero html done');
  run('stage html-page done', 1);
  run('set hero code done', 1);
  run('stage backend done');
  run('stage data-prepare done');
  run('stage data-enter doing');
  run('set hero data done');
  run('stage data-enter done', 1);
  run('set hero test done', 1);
  run('set hero code done');
  run('set hero test done', 1); // chưa đặt URL
});

test('sync phân biệt thay đổi cục bộ, đầu vào chung và đổi thứ tự', t => {
  const { dir, run, spec, read, write, finish } = fixture(t);
  finish();
  const baseline = read();
  const { frames, id } = spec.blocks[0];
  spec.blocks[0] = { frames, id };
  write();
  run('sync');
  assert.deepEqual(read(), baseline);
  frames.desktop.height++;
  write();
  run('set hero test done', 1);
  run('sync');
  const { stages, blocks: [hero, news] } = read();
  assert.equal(stages['site-page'], 'pending');
  assert.equal(stages['html-page'], 'pending');
  for (const key of ['html', 'code', 'test']) assert.deepEqual(hero[key], { status: 'pending', round: 0 });
  assert.equal(hero.data.status, 'done');
  assert.deepEqual(news, baseline.blocks[1]);
  spec.blocks.reverse();
  write();
  run('sync');
  assert.deepEqual(read().blocks[0], news);
  fs.writeFileSync(path.join(dir, 'spec', 'blocks', 'hero.md'), 'New content');
  run('sync');
  assert.equal(read().blocks[1].data.status, 'pending');
  assert.deepEqual(read().blocks[0], news);
  spec.viewports[0].width++;
  write();
  run('sync');
  assert.equal(read().stages['html-base'], 'pending');
  assert.ok(read().blocks.every(b => b.html.status === 'pending' && b.test.status === 'pending'));
});

test('đặt lại dữ liệu, đổi URL và mở lại khung trang chỉ hủy kết quả phụ thuộc', t => {
  const { run, read, finish } = fixture(t);
  finish();
  const news = read().blocks[1];
  run('reset hero data');
  const { stages, blocks: [hero] } = read();
  assert.equal(stages['html-page'], 'done');
  assert.equal(stages['data-enter'], 'pending');
  assert.equal(stages['site-page'], 'pending');
  assert.equal(hero.html.status, 'done');
  assert.ok(['data', 'code', 'test'].every(key => hero[key].status === 'pending'));
  assert.deepEqual(read().blocks[1], news);
  run('url http://localhost/home');
  assert.deepEqual(read().blocks[1], news);
  run('url http://localhost/new');
  assert.equal(read().blocks[1].test.status, 'pending');
  assert.equal(read().blocks[1].code.status, 'done');
  run('stage html-base doing');
  assert.equal(read().stages['html-page'], 'pending');
  assert.ok(read().blocks.every(b => b.html.status === 'pending' && b.code.status === 'pending'));
  assert.equal(read().blocks[1].data.status, 'done');
});

test('sửa code không cấp lại vòng test và không thể bỏ qua escalated', t => {
  const { run, read, finish } = fixture(t);
  finish();
  run('set hero code doing');
  assert.deepEqual(read().blocks[0].test, { status: 'pending', round: 1 });
  assert.equal(read().stages['site-page'], 'pending');
  run('set hero code done');
  for (let i = 1; i < readConfig().maxRounds; i++) run('round hero test');
  run('round hero test', 2);
  run('set hero test done', 2);
  run('set hero code doing');
  run('set hero code done');
  run('round hero test', 2);
  assert.equal(read().blocks[0].test.status, 'escalated');
  run('reset hero test');
  assert.deepEqual(read().blocks[0].test, { status: 'pending', round: 0 });
});

test('lần sync đầu của trang cũ bỏ kết quả không thể đối chiếu, lần tiếp theo giữ tiến độ', t => {
  const { dir, run, read } = fixture(t);
  const legacy = read();
  delete legacy.commonHash;
  for (const block of legacy.blocks) {
    delete block.specHash;
    delete block.detailsHash;
    block.test.status = 'done'; // trạng thái mâu thuẫn mà CLI cũ chấp nhận
  }
  legacy.stages['site-page'] = 'done';
  writeJson(path.join(dir, 'state.json'), legacy);
  run('sync');
  assert.ok(read().blocks.every(b => b.test.status === 'pending'));
  assert.equal(read().stages['site-page'], 'pending');
  run('stage analyze done');
  run('stage spec-approved done');
  run('stage html-base done');
  run('set hero html done');
  run('sync');
  assert.equal(read().blocks[0].html.status, 'done');
});
