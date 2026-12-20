#!/usr/bin/env node
// Tự kiểm tra bộ công cụ trên máy này: tạo một trang giả, chạy mọi công cụ, rồi xoá.
//
//   node pipeline/tools/selftest.mjs
//
// Không đụng tới trang thật nào. Thoát mã 0 nếu mọi bước đúng.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = 'zz-selftest';
const PAGE = `${PROJECT}/trang-thu`;
const tmp = fs.realpathSync(os.tmpdir());
const sandbox = fs.mkdtempSync(path.join(tmp, 'agent-selftest-'));
const created = fs.lstatSync(sandbox, { bigint: true });
const projects = path.join(sandbox, 'projects');
const source = path.join(sandbox, 'source');
const evFile = path.join(sandbox, 'events.jsonl');
const projectRoot = path.join(projects, PROJECT);
const dir = path.join(projectRoot, 'pages', 'trang-thu');
const results = [];

function verifySandbox() {
  const current = fs.lstatSync(sandbox, { bigint: true });
  if (path.dirname(sandbox) !== tmp || fs.realpathSync(sandbox) !== sandbox ||
      !current.isDirectory() || current.dev !== created.dev || current.ino !== created.ino) {
    throw new Error(`Không xác minh được thư mục tạm của lần chạy này: ${sandbox}`);
  }
}

function runChild(script, args, payload) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(here, script), ...args], {
      cwd: path.resolve(here, '..', '..'),
      env: process.env,
    });
    let out = '';
    child.on('error', reject);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ code, out }));
    child.stdin.end(JSON.stringify(payload));
  });
}

const run = (script, ...args) => runChild(script, args);
const runHook = (args, payload) => runChild('hook-event.mjs', args, payload);

function expect(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? '  ĐÚNG' : '  SAI '}  ${name}${ok || !detail ? '' : '\n        ' + detail.trim().split('\n').join('\n        ')}`);
}

const CSS = `.hero{height:300px;padding:40px;background:#0b5fff;color:#fff;display:flex;flex-direction:column;gap:16px}
.hero h1{font-size:36px;line-height:44px}
.hero a{align-self:flex-start;padding:10px 24px;background:#fff;color:#0b5fff;border-radius:8px;text-decoration:none}`;
const BASE = '*{margin:0;box-sizing:border-box}body{font-family:Arial,sans-serif}';
const inner = '<h1>Trang tự kiểm tra</h1><a href="#">Liên hệ</a>';
const sitePage = (extra, js) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${CSS}${extra}</style></head>
<body><div class="hero site-hero">${inner}</div><div style="height:120px">phần khác của trang</div><script>${js}</script></body></html>`;

async function stateStep(cmd, ...args) {
  const r = await run('state.mjs', cmd, PAGE, ...args);
  expect(`state ${cmd} ${args.join(' ')}`, r.code === 0, r.out);
}

let server;
try {
  // Ghi đè cả biến có sẵn trước khi nạp lib.mjs. Mọi lệnh con dùng cùng môi trường này.
  verifySandbox();
  fs.mkdirSync(projects);
  fs.mkdirSync(source);
  process.env.AGENT_TEST_PROJECTS = projects;
  process.env.AGENT_EVENTS_FILE = evFile;
  const { PROJECTS, projectDir, pageDir, readJson, writeJson, readConfig } = await import('./lib.mjs');
  if (PROJECTS !== projects || projectDir(PROJECT) !== projectRoot || pageDir(PAGE) !== dir) {
    throw new Error('Dừng tự kiểm tra vì lib.mjs không dùng thư mục dự án tạm.');
  }

  const report = (type, id = '01-hero') => readJson(path.join(dir, type, id, 'check.json'));
  function hasVisualMismatch(type) {
    const summary = report(type);
    return summary.pass === false && summary.viewports.some((vp) => vp.mismatchPct > summary.threshold);
  }

  async function checkScriptErrors(site, setScript) {
    for (const [name, script, message] of [
      ['console.error', 'console.error("selftest-console")', /selftest-console/],
      ['lỗi JS chưa bắt', 'throw new Error("selftest-pageerror")', /^pageerror: .*selftest-pageerror/],
    ]) {
      setScript(script);
      const check = await run('check.mjs', PAGE, '01-hero', ...(site ? ['--site'] : []));
      const summary = check.code === 0 && report(site ? 'test' : 'review');
      expect(
        `${site ? 'site' : 'HTML'} khớp nhưng có ${name} → chưa đạt`,
        check.code === 0 && summary.pass === false && summary.viewports.length === 2 &&
          summary.viewports.every((vp) => vp.status === 'fail' && vp.sizeMatch && vp.mismatchPct === 0 &&
            !vp.failedRequests.length && !vp.fonts.notLoaded.length && vp.consoleErrors.some((line) => message.test(line))),
        check.out,
      );
    }
    setScript('');
  }

  let r = await run('state.mjs', 'init', PAGE, '--figma', 'https://www.figma.com/design/AbCdEfGhIjKlMnOpQrStUv/Demo?node-id=1-2');
  expect('chưa có dự án → không cho tạo trang', r.code !== 0 && r.out.includes('project.mjs add'), r.out);

  r = await run('project.mjs', 'add', PROJECT, '--source', source, '--note', 'tự kiểm tra');
  expect('tạo dự án', r.code === 0 && readJson(path.join(projectRoot, 'project.json')).source === source.replaceAll('\\', '/'), r.out);

  r = await run('project.mjs', 'add', 'zz-selftest-2', '--source', source);
  expect('một thư mục source không gắn được cho hai dự án', r.code !== 0 && r.out.includes('đã thuộc dự án'), r.out);

  r = await run('check.mjs', 'trang-thu', '_page');
  expect('thiếu tên dự án → báo lỗi rõ', r.code !== 0 && r.out.includes('<dự-án>/<trang>'), r.out);

  r = await run('state.mjs', 'init', PAGE, '--figma', 'https://www.figma.com/design/AbCdEfGhIjKlMnOpQrStUv/Demo?node-id=1-2');
  expect('tạo trang', r.code === 0, r.out);

  writeJson(path.join(dir, 'spec', 'spec.json'), {
    page: PAGE,
    threshold: 1,
    viewports: [{ name: 'desktop', width: 800, nodeId: '1:2' }, { name: 'mobile', width: 375, nodeId: '1:3' }],
    tokens: { fonts: [] },
    blocks: [{ id: '01-hero', name: 'Hero', frames: { desktop: { nodeId: '1:4', y: 0, height: 300 }, mobile: { nodeId: '1:5', y: 0, height: 300 } } }],
  });
  fs.writeFileSync(path.join(dir, 'html', 'css', 'base.css'), BASE);
  fs.writeFileSync(path.join(dir, 'html', 'css', '01-hero.css'), CSS);
  fs.writeFileSync(path.join(dir, 'html', 'blocks', '01-hero.html'), `<section class="hero" data-block="01-hero">${inner}</section>`);

  r = await run('state.mjs', 'sync', PAGE);
  expect('đồng bộ block từ spec', r.code === 0 && readJson(path.join(dir, 'state.json')).blocks.length === 1, r.out);
  for (const stage of ['analyze', 'spec-approved', 'html-base']) await stateStep('stage', stage, 'done');

  // Dùng chính ảnh chụp HTML làm "ảnh Figma" để có kết quả biết trước.
  r = await run('check.mjs', PAGE, '_page');
  expect('mở trình duyệt và chụp trang', r.code === 0 && fs.existsSync(path.join(dir, 'review', '_page', 'desktop.actual.png')), r.out);
  for (const vp of ['desktop', 'mobile']) {
    fs.mkdirSync(path.join(dir, 'spec', 'ref', vp), { recursive: true });
    fs.copyFileSync(path.join(dir, 'review', '_page', `${vp}.actual.png`), path.join(dir, 'spec', 'ref', vp, '_page.png'));
  }
  r = await run('refs.mjs', PAGE);
  expect('cắt ảnh tham chiếu', r.code === 0 && fs.existsSync(path.join(dir, 'spec', 'ref', 'mobile', '01-hero.png')), r.out);

  await checkScriptErrors(false, (js) => fs.writeFileSync(path.join(dir, 'html', 'js', '01-hero.js'), js));

  fs.writeFileSync(path.join(dir, 'html', 'css', '01-hero.css'), CSS.replace('padding:40px', 'padding:46px'));
  r = await run('check.mjs', PAGE, '01-hero');
  expect('HTML lệch → chưa đạt', r.code === 0 && hasVisualMismatch('review'), r.out);

  r = await run('check.mjs', PAGE, '01-hero', '--zoom', 'desktop:0:150');
  expect('cắt dải để nhìn kỹ', r.code === 0 && fs.existsSync(path.join(dir, 'review', '01-hero', 'zoom-desktop-0.png')), r.out);

  fs.writeFileSync(path.join(dir, 'html', 'css', '01-hero.css'), CSS);
  r = await run('check.mjs', PAGE, '01-hero');
  expect('HTML khớp → đạt', r.code === 0 && report('review').pass === true, r.out);

  // Site giả để thử chế độ --site.
  let extra = '';
  let siteJs = '';
  let visits = 0;
  server = http.createServer((req, res) => {
    if (req.url === '/') visits++;
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(sitePage(extra, siteJs));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}/`;

  r = await run('check.mjs', PAGE, '01-hero', '--site');
  expect('--site khi chưa đặt URL → báo lỗi rõ', r.code !== 0 && r.out.includes('state.mjs url'), r.out);

  await stateStep('url', url);
  await stateStep('stage', 'backend', 'done');
  await stateStep('stage', 'data-prepare', 'done');
  await stateStep('stage', 'data-enter', 'doing');
  await stateStep('set', '01-hero', 'data', 'done');
  await stateStep('stage', 'data-enter', 'done');
  await stateStep('set', '01-hero', 'html', 'done');
  writeJson(path.join(dir, 'code', '01-hero.json'), { block: '01-hero', selector: '.site-hero', files: [] });
  await stateStep('set', '01-hero', 'code', 'done');
  r = await run('check.mjs', PAGE, '01-hero', '_page', '--site');
  expect('site khớp → đạt (dùng selector trong code/<block>.json)', r.code === 0 && report('test').pass === true, r.out);
  // Hero khớp, nhưng site có thêm nội dung ở cuối trang.
  const wholePage = r.code === 0 && report('test', '_page');
  expect('đo nhiều đích trên site → một lần tải mỗi viewport và kết quả riêng cho cả trang',
    visits === 2 && wholePage.pass === false && wholePage.viewports.length === 2 &&
      wholePage.viewports.every((vp) => vp.status === 'fail' && vp.sizeMatch === false),
    `${visits} lần tải\n${r.out}`);
  await checkScriptErrors(true, (js) => { siteJs = js; });

  extra = '.hero h1{font-size:40px}';
  r = await run('check.mjs', PAGE, '01-hero', '--site');
  expect('site lệch → chưa đạt', r.code === 0 && hasVisualMismatch('test'), r.out);

  await new Promise((ok) => server.close(ok));
  server = null;
  r = await run('check.mjs', PAGE, '01-hero', '--site');
  expect('site không chạy → báo lỗi rõ', r.code !== 0 && r.out.includes('Không mở được'), r.out);

  const max = readConfig().maxRounds;
  const codes = [];
  for (let i = 0; i <= max; i++) codes.push((await run('state.mjs', 'round', PAGE, '01-hero', 'test')).code);
  const st = readJson(path.join(dir, 'state.json')).blocks[0].test;
  const want = [...Array(max).fill(0), 2].join();
  expect(`chặn sau ${max} vòng và chuyển sang escalated`, codes.join() === want && st.status === 'escalated', codes.join());

  r = await run('state.mjs', 'reset', PAGE, '01-hero', 'test');
  expect('reset về vòng 0', readJson(path.join(dir, 'state.json')).blocks[0].test.round === 0, r.out);

  // Hai công cụ chạy: Claude Code và Codex.
  r = await run('sync-codex.mjs', '--check');
  expect('bản cho Codex khớp với bản gốc trong .claude/', r.code === 0, r.out);

  const hooks = [
    await runHook(['start', 'codex'], { hook_event_name: 'SubagentStart', agent_type: 'html-reviewer', agent_id: 'a1', session_id: 's1' }),
    await runHook(['stop', 'codex'], { hook_event_name: 'SubagentStop', agent_type: 'html-reviewer', agent_id: 'a1', session_id: 's1' }),
    await runHook(['start'], { hook_event_name: 'SubagentStart', agent_type: 'block-coder', agent_id: 'b1', session_id: 's2' }),
  ];
  const evs = fs.existsSync(evFile) ? fs.readFileSync(evFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  expect(
    'hook ghi sự kiện agent của cả Codex và Claude Code',
    evs.map((e) => `${e.via}:${e.ev}:${e.agent}`).join() === 'codex:start:html-reviewer,codex:stop:html-reviewer,claude:start:block-coder' &&
      hooks.every((h) => h.code === 0) && hooks.map((h) => h.out).join('|') === '|{}|',
    JSON.stringify({ evs, hooks }),
  );
} finally {
  if (server) server.close();
  verifySandbox();
  fs.rmSync(sandbox, { recursive: true, maxRetries: 3 });
}

const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed}/${results.length} bước SAI.` : `\nCả ${results.length} bước đều đúng. Bộ công cụ dùng được trên máy này.`);
process.exit(failed ? 1 : 0);
