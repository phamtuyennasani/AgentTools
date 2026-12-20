#!/usr/bin/env node
// Giao diện cục bộ cho hệ thống agent. Chỉ nghe trên máy này (127.0.0.1).
//
//   node ui/server.mjs            rồi mở http://127.0.0.1:4310
//
// Cổng chính (4310): giao diện và API.
// Cổng phụ (4311): chỉ phát file trong pipeline/projects (ảnh so sánh, HTML mẫu), tách riêng để
// HTML mẫu do agent sinh ra không gọi được API của giao diện.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PIPELINE, PROJECTS, CONFIG_FILE, CONFIG_DEFAULTS, readConfig } from '../pipeline/tools/lib.mjs';
import { AGENTS, buildOffice, demoOffice, waitingFor } from './office-model.mjs';
import { createPromptStore } from './prompt-store.mjs';
import { agentRecords } from './agent-records.mjs';
import { createDispatch } from './dispatch.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(PIPELINE, '..');
const PUBLIC = path.join(here, 'public');
const TOOLS = path.join(PIPELINE, 'tools');
const AGENT_DIR = path.join(ROOT, '.claude', 'agents');
const PORT = Number(process.env.UI_PORT || 4310);
const FILES_PORT = PORT + 1;
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const MODELS = ['inherit', 'haiku', 'sonnet', 'opus', 'fable'];
const prompts = createPromptStore(ROOT);
const dispatch = createDispatch(ROOT);
const taskLabels = {running:'Đang thực hiện', done:'Đã trả lời', error:'Gặp lỗi', cancelled:'Đã dừng'};

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

// ---------- tiện ích ----------

const readJsonSafe = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(data);
}

// Phát file nằm trong `base`. Chặn mọi đường dẫn thoát ra ngoài.
function sendFile(res, base, relPath) {
  const file = path.resolve(base, '.' + path.posix.normalize('/' + relPath));
  if (file !== base && !file.startsWith(base + path.sep)) return send(res, 403, { error: 'Ngoài phạm vi cho phép' });
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, { error: 'Không có file này' });
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  });
}

// Chỉ nhận yêu cầu gửi tới đúng địa chỉ máy này (chống trang web khác trỏ tên miền về 127.0.0.1).
function hostOk(req, port) {
  return [`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host || '');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (c) => {
      if (raw.length > 200_000) return;
      raw += c;
      if (raw.length > 200_000) reject(Object.assign(new Error('Dữ liệu gửi lên quá lớn'),{statusCode:413}));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Dữ liệu gửi lên không phải JSON'),{statusCode:400}));
      }
    });
  });
}

// Gọi công cụ dòng lệnh sẵn có (project.mjs, state.mjs) để mọi thay đổi đi qua cùng một chỗ.
function tool(script, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(TOOLS, script), ...args], { cwd: ROOT });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ ok: code === 0, out: out.trim() }));
  });
}

const fileUrl = (relFromProjects) => `http://127.0.0.1:${FILES_PORT}/${relFromProjects.split(path.sep).join('/')}`;

// ---------- đọc dữ liệu ----------

function listProjectNames() {
  if (!fs.existsSync(PROJECTS)) return [];
  return fs.readdirSync(PROJECTS).filter((p) => NAME.test(p) && fs.existsSync(path.join(PROJECTS, p, 'project.json'))).sort();
}

function listPageNames(project) {
  const dir = path.join(PROJECTS, project, 'pages');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((p) => NAME.test(p) && fs.existsSync(path.join(dir, p, 'state.json'))).sort();
}

function pageSummary(project, page) {
  const state = readJsonSafe(path.join(PROJECTS, project, 'pages', page, 'state.json')) || { stages: {}, blocks: [] };
  const count = (track, status) => state.blocks.filter((b) => b[track]?.status === status).length;
  return {
    name: page,
    blocks: state.blocks.length,
    htmlDone: count('html', 'done'),
    testDone: count('test', 'done'),
    escalated: state.blocks.filter((b) => ['html', 'data', 'code', 'test'].some((t) => b[t]?.status === 'escalated')).length,
    waiting: waitingFor(project, page, state).length,
    figma: state.figma?.url || null,
    siteUrl: state.siteUrl || null,
  };
}

function overview() {
  const projects = listProjectNames().map((name) => {
    const dir = path.join(PROJECTS, name);
    const p = readJsonSafe(path.join(dir, 'project.json')) || {};
    return {
      name,
      source: p.source || null,
      sourceExists: p.source ? fs.existsSync(p.source) : false,
      basedOn: p.basedOn || null,
      note: p.note || '',
      created: p.created || null,
      hasGuide: fs.existsSync(path.join(dir, 'guide.md')),
      pages: listPageNames(name).map((pg) => pageSummary(name, pg)),
    };
  });
  return { projects, config: readConfig(), agents: AGENTS, filesBase: `http://127.0.0.1:${FILES_PORT}` };
}

function checkSummary(file) {
  const c = readJsonSafe(file);
  if (!c) return null;
  const toUrl = (p) => (p && p.startsWith('pipeline/projects/') ? fileUrl(p.slice('pipeline/projects/'.length)) : null);
  return {
    pass: c.pass,
    time: c.time,
    threshold: c.threshold,
    source: c.source,
    viewports: (c.viewports || []).map((v) => ({
      name: v.name, status: v.status, note: v.note || null, mismatchPct: v.mismatchPct ?? null,
      refSize: v.refSize || null, actualSize: v.actualSize || null, sizeMatch: v.sizeMatch ?? null,
      failedRequests: v.failedRequests || [], consoleErrors: (v.consoleErrors || []).length, fontsNotLoaded: v.fonts?.notLoaded || [],
      worstBands: v.worstBands || [],
      images: { ref: toUrl(v.files?.ref), actual: toUrl(v.files?.actual), diff: toUrl(v.files?.diff) },
    })),
  };
}

function reports(dir, base) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^round-\d+\.md$/.test(f)).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6))).map((f) => `${base}/${f}`);
}

function pageDetail(project, page) {
  const dir = path.join(PROJECTS, project, 'pages', page);
  const state = readJsonSafe(path.join(dir, 'state.json'));
  if (!state) return null;
  const spec = readJsonSafe(path.join(dir, 'spec', 'spec.json'));
  const base = `${project}/pages/${page}`;
  const questions = fs.existsSync(path.join(dir, 'spec', 'questions.md')) ? fs.readFileSync(path.join(dir, 'spec', 'questions.md'), 'utf8').trim() : '';
  const has = (p) => fs.existsSync(path.join(dir, p));
  return {
    project,
    page,
    figma: state.figma?.url || null,
    siteUrl: state.siteUrl || null,
    stages: state.stages || {},
    viewports: spec?.viewports || [],
    threshold: spec?.threshold ?? readConfig().threshold,
    thresholdOwn: spec?.threshold !== undefined,
    waiting: waitingFor(project, page, state),
    questions: /^không có\.?$/i.test(questions) ? '' : questions,
    links: {
      mock: has('html/index.html') ? fileUrl(`${base}/html/index.html`) : null,
      plan: has('data/plan.md') ? `${base}/data/plan.md` : null,
      pageNotes: has('backend/_page.md') ? `${base}/backend/_page.md` : null,
    },
    blocks: state.blocks.map((b) => ({
      id: b.id,
      name: b.name,
      tracks: Object.fromEntries(['html', 'data', 'code', 'test'].map((t) => [t, b[t] || { status: 'pending', round: 0 }])),
      spec: has(`spec/blocks/${b.id}.md`) ? `${base}/spec/blocks/${b.id}.md` : null,
      review: checkSummary(path.join(dir, 'review', b.id, 'check.json')),
      test: checkSummary(path.join(dir, 'test', b.id, 'check.json')),
      reviewReports: reports(path.join(dir, 'review', b.id), `${base}/review/${b.id}`),
      testReports: reports(path.join(dir, 'test', b.id), `${base}/test/${b.id}`),
    })),
    pageChecks: { review: checkSummary(path.join(dir, 'review', '_page', 'check.json')), test: checkSummary(path.join(dir, 'test', '_page', 'check.json')) },
    log: has('log.txt') ? fs.readFileSync(path.join(dir, 'log.txt'), 'utf8').trim().split('\n').slice(-40) : [],
  };
}

// Duyệt thư mục để chọn source. Chỉ trả tên thư mục con, không trả file.
function browse(dir) {
  if (!dir) {
    const drives = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => `${l}:/`).filter((d) => fs.existsSync(d));
    return { dir: '', parent: null, dirs: drives.length ? drives : ['/'] };
  }
  const abs = path.resolve(dir);
  const entries = fs.readdirSync(abs, { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith('$') && e.name !== 'System Volume Information').map((e) => e.name).sort((a, b) => a.localeCompare(b));
  const parent = path.dirname(abs);
  return { dir: abs.replaceAll('\\', '/'), parent: parent === abs ? '' : parent.replaceAll('\\', '/'), dirs };
}

// Ghi model của từng agent vào phần đầu file định nghĩa agent.
function applyModels(models) {
  const changed = [];
  for (const agent of AGENTS) {
    if (agent.id === 'orchestrator') continue;
    const file = path.join(AGENT_DIR, `${agent.id}.md`);
    if (!fs.existsSync(file)) continue;
    const want = MODELS.includes(models[agent.id]) ? models[agent.id] : 'inherit';
    const text = fs.readFileSync(file, 'utf8');
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
    if (!m) continue;
    const lines = m[1].split(/\r?\n/).filter((l) => !/^model\s*:/.test(l));
    if (want !== 'inherit') lines.push(`model: ${want}`);
    const next = `---\n${lines.join('\n')}\n---\n${text.slice(m[0].length)}`;
    if (next !== text) {
      fs.writeFileSync(file, next);
      changed.push(agent.id);
    }
  }
  return changed;
}

function currentModels() {
  const out = {};
  for (const agent of AGENTS) {
    if (agent.id === 'orchestrator') continue;
    const file = path.join(AGENT_DIR, `${agent.id}.md`);
    const m = fs.existsSync(file) ? /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(file, 'utf8')) : null;
    const line = m ? m[1].split(/\r?\n/).find((l) => /^model\s*:/.test(l)) : null;
    out[agent.id] = line ? line.split(':')[1].trim() : 'inherit';
  }
  return out;
}

// ---------- API ----------

function liveOffice(project) {
  const model=buildOffice(project);
  const active=dispatch.list().find(t=>t.status==='running');
  if (active) {
    model.dispatching=true;
    const chief=model.agents.find(a=>a.id==='orchestrator');
    chief.status='working';
    chief.running++;
    if (!chief.via.includes('codex')) chief.via.push('codex');
    chief.tasks.push({id:active.id,text:active.message.slice(0,180),dispatch:true});
  }
  return model;
}

function dossier(id) {
  const agent=AGENTS.find(a=>a.id===id);
  if (!agent) return null;
  const records=agentRecords(id);
  if (id==='orchestrator') {
    for (const t of dispatch.list()) records.history.push({
      time:t.finishedAt || t.createdAt,label:taskLabels[t.status],detail:t.message,project:t.project,taskId:t.id,
    });
    records.history.sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
  }
  return {...agent,...records,...prompts.read(id)};
}

async function api(req, res, url) {
  const q = url.searchParams;
  const route = `${req.method} ${url.pathname}`;

  if (req.method === 'POST') {
    const origin = req.headers.origin || '';
    if (origin !== 'http://'+req.headers.host || req.headers['content-type']?.split(';')[0].trim()!=='application/json') {
      return send(res, 403, { error: 'Yêu cầu không đến từ giao diện này' });
    }
  }

  switch (route) {
    case 'GET /api/overview':
      return send(res, 200, overview());

    case 'GET /api/office':
      return send(res, 200, q.get('demo') ? demoOffice() : liveOffice(q.get('project') || null));

    case 'GET /api/agent': {
      const data=dossier(q.get('id'));
      return data ? send(res,200,data) : send(res,404,{error:'Không tìm thấy agent.'});
    }
    case 'POST /api/agent/prompt':
      return send(res,200,prompts.save(await readBody(req)));
    case 'POST /api/agent/restore':
      return send(res,200,prompts.restore(await readBody(req)));
    case 'GET /api/dispatch':
      return send(res,200,{tasks:dispatch.list()});
    case 'POST /api/dispatch':
      return send(res,202,{task:dispatch.start(await readBody(req))});
    case 'POST /api/dispatch/cancel':
      return send(res,200,{task:dispatch.cancel((await readBody(req))?.id)});

    case 'GET /api/page': {
      const [project, page] = [q.get('project'), q.get('page')];
      if (!NAME.test(project || '') || !NAME.test(page || '')) return send(res, 400, { error: 'Thiếu tên dự án hoặc tên trang' });
      const detail = pageDetail(project, page);
      return detail ? send(res, 200, detail) : send(res, 404, { error: 'Không có trang này' });
    }

    case 'GET /api/text': {
      // Báo cáo, spec, guide: chỉ file chữ trong pipeline/projects.
      const p = q.get('p') || '';
      if (!/\.(md|txt|json)$/i.test(p)) return send(res, 400, { error: 'Chỉ đọc được file .md, .txt, .json' });
      return sendFile(res, PROJECTS, p);
    }

    case 'GET /api/browse':
      try {
        return send(res, 200, browse(q.get('dir') || ''));
      } catch (e) {
        return send(res, 400, { error: `Không mở được thư mục: ${e.code || e.message}` });
      }

    case 'GET /api/config':
      return send(res, 200, { config: readConfig(), defaults: CONFIG_DEFAULTS, models: currentModels(), modelChoices: MODELS, agents: AGENTS });

    case 'POST /api/config': {
      const body = await readBody(req);
      const ids = AGENTS.map((a) => a.id);
      const models = Object.fromEntries(Object.entries(body.models || {}).filter(([id, m]) => ids.includes(id) && MODELS.includes(m) && m !== 'inherit'));
      const next = { threshold: Number(body.threshold), maxRounds: Number(body.maxRounds), parallelBlocks: Number(body.parallelBlocks), models };
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2) + '\n');
      const saved = readConfig(); // đọc lại để lấy giá trị đã được kẹp vào khoảng hợp lệ
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(saved, null, 2) + '\n');
      const changed = applyModels(saved.models);
      return send(res, 200, { config: saved, models: currentModels(), changedAgents: changed });
    }

    case 'POST /api/project': {
      const body = await readBody(req);
      if (!NAME.test(body.name || '')) return send(res, 400, { error: 'Tên dự án chỉ gồm chữ thường không dấu, số và gạch nối, ví dụ: cong-ty-a' });
      const args = ['add', body.name];
      if (body.source) args.push('--source', String(body.source));
      if (body.from) args.push('--from', String(body.from));
      if (body.note) args.push('--note', String(body.note));
      const r = await tool('project.mjs', args);
      return send(res, r.ok ? 200 : 400, r.ok ? { ok: true } : { error: r.out.replace(/^LỖI:\s*/, '') });
    }

    case 'POST /api/project/source': {
      const body = await readBody(req);
      if (!NAME.test(body.name || '') || !body.source) return send(res, 400, { error: 'Thiếu tên dự án hoặc thư mục source' });
      const r = await tool('project.mjs', ['source', body.name, String(body.source)]);
      return send(res, r.ok ? 200 : 400, r.ok ? { ok: true, note: r.out.includes('LƯU Ý') ? 'Thư mục source đã đổi. Tài liệu quy ước hiện có viết cho source cũ, nên khảo sát lại.' : null } : { error: r.out.replace(/^LỖI:\s*/, '') });
    }

    case 'POST /api/page': {
      const body = await readBody(req);
      if (!NAME.test(body.project || '')) return send(res, 400, { error: 'Chưa chọn dự án' });
      if (!NAME.test(body.page || '')) return send(res, 400, { error: 'Tên trang chỉ gồm chữ thường không dấu, số và gạch nối, ví dụ: trang-chu' });
      const r = await tool('state.mjs', ['init', `${body.project}/${body.page}`, '--figma', String(body.figma || '')]);
      return send(res, r.ok ? 200 : 400, r.ok ? { ok: true } : { error: r.out.replace(/^LỖI:\s*/, '') });
    }

    default:
      return send(res, 404, { error: 'Không có đường dẫn này' });
  }
}

// ---------- hai máy chủ ----------

const main = http.createServer(async (req, res) => {
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  if (!hostOk(req, PORT)) return send(res, 403, { error: 'Sai địa chỉ máy chủ' });
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET') return send(res, 405, { error: 'Không hỗ trợ' });
    const p = decodeURIComponent(url.pathname);
    if (p.startsWith('/vendor/three/')) return sendFile(res, path.join(here, 'node_modules', 'three'), p.slice('/vendor/three/'.length));
    if (p.startsWith('/vendor/font/')) return sendFile(res, path.join(here, 'node_modules', '@fontsource', 'be-vietnam-pro'), p.slice('/vendor/font/'.length));
    return sendFile(res, PUBLIC, p === '/' ? 'index.html' : p.slice(1));
  } catch (e) {
    send(res, e.statusCode || 500, { error: e.message });
  }
});

const files = http.createServer((req, res) => {
  if (!hostOk(req, FILES_PORT) || req.method !== 'GET') return send(res, 403, { error: 'Không cho phép' });
  const url = new URL(req.url, `http://127.0.0.1:${FILES_PORT}`);
  sendFile(res, PROJECTS, decodeURIComponent(url.pathname).slice(1));
});

fs.mkdirSync(PROJECTS, { recursive: true });
main.listen(PORT, '127.0.0.1', () => console.log(`Giao diện: http://127.0.0.1:${PORT}`));
files.listen(FILES_PORT, '127.0.0.1', () => console.log(`File dự án: http://127.0.0.1:${FILES_PORT} (chỉ đọc)`));
for (const s of [main, files]) {
  s.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Cổng đang bị dùng (${e.port}). Đặt cổng khác bằng biến UI_PORT, hoặc giao diện đã chạy sẵn.` : e.message);
    process.exit(1);
  });
}
