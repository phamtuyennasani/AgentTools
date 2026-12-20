// Dựng "mô hình văn phòng" từ các file trạng thái: agent nào đang giữ việc gì, việc nào chờ người dùng.
// Không ghi gì. Dùng cho màn hình văn phòng 3D và danh sách việc chờ.
import fs from 'node:fs';
import path from 'node:path';
import { PIPELINE, PROJECTS } from '../pipeline/tools/lib.mjs';

const NAME = /^[a-z0-9][a-z0-9-]*$/;
// AGENT_EVENTS_FILE chỉ dành cho việc thử (cùng biến với pipeline/tools/hook-event.mjs), để không đụng file thật.
const EVENTS = process.env.AGENT_EVENTS_FILE || path.join(PIPELINE, 'events.jsonl');

export const AGENTS = [
  { id: 'orchestrator', label: 'Điều phối', role: 'Nhận việc từ bạn và giao cho đúng agent', group: 'center' },
  { id: 'design-analyst', label: 'Phân tích design', role: 'Đọc Figma, chia block, ghi số đo', group: 'design' },
  { id: 'html-builder', label: 'Vẽ HTML', role: 'Vẽ HTML mẫu từng block', group: 'design' },
  { id: 'html-reviewer', label: 'Duyệt HTML', role: 'So HTML mẫu với Figma', group: 'design' },
  { id: 'basecode-surveyor', label: 'Khảo sát bộ code', role: 'Đọc source, viết tài liệu quy ước', group: 'data' },
  { id: 'backend-config', label: 'Backend', role: 'Khai báo trường nhập liệu', group: 'data' },
  { id: 'asset-data', label: 'Ảnh và dữ liệu', role: 'Xuất ảnh, nhập nội dung vào admin', group: 'data' },
  { id: 'block-coder', label: 'Code', role: 'Dựng block trên source thật', group: 'source' },
  { id: 'block-tester', label: 'Test', role: 'Kiểm tra block trên site', group: 'source' },
  { id: 'block-fixer', label: 'Fix', role: 'Sửa lỗi theo báo cáo test', group: 'source' },
];

const TRACKS = ['html', 'data', 'code', 'test'];
const readJsonSafe = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

// Những chỗ quy trình đang dừng chờ người dùng ở một trang.
export function waitingFor(project, page, state) {
  const out = [];
  const st = state.stages || {};
  if (st.analyze === 'done' && st['spec-approved'] !== 'done') out.push({ project, page, kind: 'spec', text: 'Xác nhận danh sách block và trả lời câu hỏi về design' });
  if (st['data-prepare'] === 'done' && (st['data-enter'] || 'pending') === 'pending') out.push({ project, page, kind: 'data', text: 'Duyệt kế hoạch nhập dữ liệu vào admin' });
  for (const b of state.blocks || []) {
    for (const t of TRACKS) {
      if (b[t]?.status === 'escalated') out.push({ project, page, block: b.id, kind: 'escalated', text: `Block ${b.id} chưa đạt sau ${b[t].round || 'nhiều'} vòng ở bước ${TRACK_LABEL[t]}` });
    }
  }
  return out;
}

const TRACK_LABEL = { html: 'HTML mẫu', data: 'dữ liệu', code: 'code', test: 'test' };

// Một block đang nằm ở bàn nào.
function placeBlock(b) {
  const s = Object.fromEntries(TRACKS.map((t) => [t, b[t]?.status || 'pending']));
  const round = (t) => (b[t]?.round ? `, vòng ${b[t].round}` : '');
  if (TRACKS.some((t) => s[t] === 'escalated')) return ['user', 'blocked', 'Quá số vòng cho phép, chờ bạn quyết'];
  if (s.test === 'done') return ['done', 'done', 'Đã đạt trên site'];
  if (s.test === 'review') return ['block-tester', 'working', `Đang test${round('test')}`];
  if (s.test === 'changes') return ['block-fixer', 'working', `Đang sửa theo báo cáo test${round('test')}`];
  if (s.code === 'doing') return ['block-coder', 'working', 'Đang dựng trên source'];
  if (s.code === 'done') return ['block-tester', 'working', 'Chờ test'];
  if (s.html === 'doing') return ['html-builder', 'working', 'Đang vẽ HTML'];
  if (s.html === 'changes') return ['html-builder', 'working', `Đang sửa HTML${round('html')}`];
  if (s.html === 'review') return ['html-reviewer', 'working', `Đang duyệt HTML${round('html')}`];
  if (s.html === 'done') return ['queue', 'queued', s.data === 'done' ? 'HTML đã đạt, chờ code' : 'HTML đã đạt, chờ dữ liệu'];
  return ['inbox', 'queued', 'Chưa bắt đầu'];
}

function pageTickets(project, page, state) {
  const st = state.stages || {};
  const base = { project, page };
  const out = [];
  const add = (key, label, desk, status, detail) => out.push({ ...base, id: `${project}/${page}/_${key}`, block: null, label, kind: 'page', desk, status, detail });
  if (st.analyze === 'doing') add('analyze', 'Phân tích', 'design-analyst', 'working', 'Đang phân tích design');
  if (st.analyze === 'done' && st['spec-approved'] !== 'done') add('analyze', 'Phân tích', 'user', 'waiting', 'Chờ bạn xác nhận danh sách block');
  if (st['html-base'] === 'doing') add('base', 'Khung trang', 'html-builder', 'working', 'Đang dựng khung, font, màu chung');
  if (st['html-page'] === 'review') add('htmlpage', 'Cả trang', 'html-reviewer', 'working', 'Đang duyệt cả trang HTML');
  if (st.backend === 'doing') add('data', 'Dữ liệu', 'backend-config', 'working', 'Đang khai báo trường nhập liệu');
  else if (st['data-prepare'] === 'doing') add('data', 'Dữ liệu', 'asset-data', 'working', 'Đang xuất ảnh và soạn dữ liệu');
  else if (st['data-prepare'] === 'done' && (st['data-enter'] || 'pending') === 'pending') add('data', 'Dữ liệu', 'user', 'waiting', 'Chờ bạn duyệt kế hoạch nhập admin');
  else if (st['data-enter'] === 'doing') add('data', 'Dữ liệu', 'asset-data', 'working', 'Đang nhập vào admin');
  if (st['site-page'] === 'review') add('sitepage', 'Cả trang', 'block-tester', 'working', 'Đang test cả trang trên site');
  for (const b of state.blocks || []) {
    const [desk, status, detail] = placeBlock(b);
    out.push({ ...base, id: `${project}/${page}/${b.id}`, block: b.id, label: b.id, name: b.name || b.id, kind: 'block', desk, status, detail });
  }
  return out;
}

// Agent con nào đang thật sự chạy, theo nhật ký do hook của Claude Code hoặc Codex ghi (pipeline/tools/hook-event.mjs).
function liveAgents() {
  const live = {};
  const via = {};
  let last = null;
  if (!fs.existsSync(EVENTS)) return { live, via, last, hasLog: false };
  const lines = fs.readFileSync(EVENTS, 'utf8').trim().split('\n').slice(-400);
  const open = new Map();
  const cutoff = Date.now() - 3 * 3600 * 1000;
  for (const line of lines) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (!e.agent || new Date(e.t).getTime() < cutoff) continue;
    last = e;
    const key = e.id || e.agent;
    if (e.ev === 'start') open.set(key, e);
    else if (e.ev === 'stop') open.delete(key);
  }
  for (const e of open.values()) {
    live[e.agent] = (live[e.agent] || 0) + 1;
    const tool = e.via === 'codex' ? 'codex' : 'claude'; // dòng cũ không có via là của Claude Code
    if (!(via[e.agent] ||= []).includes(tool)) via[e.agent].push(tool);
  }
  return { live, via, last, hasLog: true };
}

function summarize(tickets, waiting, live = {}, via = {}) {
  const agents = AGENTS.map((a) => {
    const mine = tickets.filter((t) => t.desk === a.id);
    const running = live[a.id] || 0;
    return { ...a, status: mine.length || running ? 'working' : 'idle', running, via: via[a.id] || [], tasks: mine.map((t) => ({ id: t.id, text: `${t.project}/${t.page} · ${t.label}: ${t.detail}` })) };
  });
  const boss = agents[0];
  const anyWork = agents.slice(1).some((a) => a.status === 'working');
  boss.status = waiting.length ? 'waiting' : anyWork ? 'working' : 'idle';
  boss.tasks = waiting.map((w, i) => ({ id: `w${i}`, text: `${w.project}${w.page ? '/' + w.page : ''}: ${w.text}` }));
  return agents;
}

export function buildOffice(filterProject = null) {
  const tickets = [];
  const waiting = [];
  const names = fs.existsSync(PROJECTS) ? fs.readdirSync(PROJECTS).filter((p) => NAME.test(p) && fs.existsSync(path.join(PROJECTS, p, 'project.json'))) : [];
  for (const project of names) {
    if (filterProject && project !== filterProject) continue;
    const dir = path.join(PROJECTS, project);
    const info = readJsonSafe(path.join(dir, 'project.json')) || {};
    if (info.source && !fs.existsSync(path.join(dir, 'guide.md'))) waiting.push({ project, page: null, kind: 'survey', text: 'Bộ code chưa được khảo sát' });
    const pagesDir = path.join(dir, 'pages');
    const pages = fs.existsSync(pagesDir) ? fs.readdirSync(pagesDir).filter((p) => NAME.test(p)) : [];
    for (const page of pages) {
      const state = readJsonSafe(path.join(pagesDir, page, 'state.json'));
      if (!state) continue;
      tickets.push(...pageTickets(project, page, state));
      waiting.push(...waitingFor(project, page, state));
    }
  }
  const { live, via, last, hasLog } = liveAgents();
  return { demo: false, agents: summarize(tickets, waiting, live, via), tickets, waiting, projects: names, hasEventLog: hasLog, lastEvent: last, updated: new Date().toISOString() };
}

// ---------- bản mô phỏng: một trang 6 block chạy hết quy trình, lặp lại ----------

const DEMO_BLOCKS = [['01-header', 'Header'], ['02-hero', 'Hero'], ['03-dich-vu', 'Dịch vụ'], ['04-du-an', 'Dự án'], ['05-tin-tuc', 'Tin tức'], ['06-footer', 'Footer']];

function demoTimeline() {
  const seg = (arr, desk, n, detail) => {
    for (let i = 0; i < n; i++) arr.push([desk, detail]);
  };
  const page = [];
  seg(page, 'design-analyst', 3, 'Đang phân tích design');
  seg(page, 'user', 2, 'Chờ bạn xác nhận danh sách block');
  seg(page, 'html-builder', 2, 'Đang dựng khung, font, màu chung');
  const t0 = page.length;

  const data = [];
  seg(data, null, t0, '');
  seg(data, 'backend-config', 4, 'Đang khai báo trường nhập liệu');
  seg(data, 'asset-data', 3, 'Đang xuất ảnh và soạn dữ liệu');
  seg(data, 'user', 2, 'Chờ bạn duyệt kế hoạch nhập admin');
  seg(data, 'asset-data', 3, 'Đang nhập vào admin');
  const dataDone = data.length;

  const blocks = DEMO_BLOCKS.map((_, i) => {
    const a = [];
    seg(a, 'inbox', t0 + Math.floor(i / 3) * 5, 'Chưa bắt đầu');
    seg(a, 'html-builder', 2, 'Đang vẽ HTML');
    seg(a, 'html-reviewer', 1, 'Đang duyệt HTML, vòng 1');
    if (i % 3 === 1) {
      seg(a, 'html-builder', 1, 'Đang sửa HTML, vòng 1');
      seg(a, 'html-reviewer', 1, 'Đang duyệt HTML, vòng 2');
    }
    return a;
  });
  let free = dataDone;
  blocks.forEach((a, i) => {
    const start = Math.max(free, a.length);
    seg(a, 'queue', start - a.length, a.length < dataDone ? 'HTML đã đạt, chờ dữ liệu' : 'HTML đã đạt, chờ code');
    seg(a, 'block-coder', 2, 'Đang dựng trên source');
    seg(a, 'block-tester', 1, 'Đang test, vòng 1');
    if (i % 2 === 1) {
      seg(a, 'block-fixer', 1, 'Đang sửa theo báo cáo test, vòng 1');
      seg(a, 'block-tester', 1, 'Đang test, vòng 2');
    }
    free = a.length;
  });
  const total = free + 6;
  return { page, data, blocks, total };
}

const DEMO = demoTimeline();
const DEMO_STEP_MS = 4500; // đủ lâu để robot kịp mang hồ sơ tới nơi trước bước kế tiếp

export function demoOffice(now = Date.now()) {
  const step = Math.floor(now / DEMO_STEP_MS) % DEMO.total;
  const base = { project: 'ban-mo-phong', page: 'trang-chu' };
  const statusOf = (desk) => (desk === 'user' ? 'waiting' : desk === 'done' ? 'done' : desk === 'inbox' || desk === 'queue' ? 'queued' : 'working');
  const tickets = [];
  const at = (arr, s, after) => (s < arr.length ? arr[s] : after);
  const [pDesk, pDetail] = at(DEMO.page, step, [null, '']);
  if (pDesk) tickets.push({ ...base, id: 'demo/_analyze', block: null, label: pDesk === 'html-builder' ? 'Khung trang' : 'Phân tích', kind: 'page', desk: pDesk, status: statusOf(pDesk), detail: pDetail });
  const [dDesk, dDetail] = at(DEMO.data, step, [null, '']);
  if (dDesk) tickets.push({ ...base, id: 'demo/_data', block: null, label: 'Dữ liệu', kind: 'page', desk: dDesk, status: statusOf(dDesk), detail: dDetail });
  DEMO.blocks.forEach((arr, i) => {
    const [desk, detail] = at(arr, step, ['done', 'Đã đạt trên site']);
    tickets.push({ ...base, id: `demo/${DEMO_BLOCKS[i][0]}`, block: DEMO_BLOCKS[i][0], label: DEMO_BLOCKS[i][0], name: DEMO_BLOCKS[i][1], kind: 'block', desk, status: statusOf(desk), detail });
  });
  const waiting = tickets.filter((t) => t.desk === 'user').map((t) => ({ ...base, kind: 'demo', text: t.detail.replace(/^Chờ bạn /, '').replace(/^./, (c) => c.toUpperCase()) }));
  return { demo: true, agents: summarize(tickets, waiting), tickets, waiting, projects: ['ban-mo-phong'], hasEventLog: false, lastEvent: null, updated: new Date(now).toISOString() };
}
