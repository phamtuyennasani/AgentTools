#!/usr/bin/env node
// Quản lý trạng thái của một trang. Chỉ agent điều phối được gọi các lệnh ghi.
//
//   node pipeline/tools/state.mjs init <dự-án>/<trang> --figma <url>
//   node pipeline/tools/state.mjs sync <dự-án>/<trang>
//   node pipeline/tools/state.mjs stage <dự-án>/<trang> <buoc> <trang-thai> [--note "..."]
//   node pipeline/tools/state.mjs set <dự-án>/<trang> <block> <nhanh> <trang-thai> [--note "..."]
//   node pipeline/tools/state.mjs round <dự-án>/<trang> <block> <nhanh>
//   node pipeline/tools/state.mjs reset <dự-án>/<trang> <block> <nhanh> [--note "..."]
//   node pipeline/tools/state.mjs url <dự-án>/<trang> <url-trang-tren-site>
//   node pipeline/tools/state.mjs status [dự-án | dự-án/trang]
import fs from 'node:fs';
import path from 'node:path';
import { die, pageDir, requirePage, requireProject, splitRef, listProjects, listPages, readJson, writeJson, withPageLock, readConfig, parseArgs, rel } from './lib.mjs';
import { TRACKS, checkStage, checkTransition, invalidate, invalidateAfter, reopenStage, requireSync, syncBlocks } from './state-rules.mjs';

const STATUSES = ['pending', 'doing', 'review', 'changes', 'done', 'escalated'];
const STAGES = ['analyze', 'spec-approved', 'html-base', 'html-page', 'backend', 'data-prepare', 'data-enter', 'site-page'];
const MAX_ROUNDS = readConfig().maxRounds;

const { _: args, flags } = parseArgs(process.argv.slice(2));
const [cmd, page, a, b, c] = args;

const stateFile = (p) => path.join(pageDir(p), 'state.json');
const load = (p) => {
  requirePage(p);
  return readJson(stateFile(p));
};

function save(p, state, line) {
  writeJson(stateFile(p), state);
  if (line) fs.appendFileSync(path.join(pageDir(p), 'log.txt'), `${new Date().toISOString()}  ${line}\n`);
}

function parseFigma(url) {
  const m = /figma\.com\/(?:design|file)\/([0-9a-zA-Z]+)(?:\/branch\/([0-9a-zA-Z]+))?/.exec(url || '');
  if (!m) die('Link Figma không đúng dạng figma.com/design/<fileKey>/...?node-id=...');
  const node = /[?&]node-id=([0-9]+)[-:]([0-9]+)/.exec(url);
  if (!node) die('Link Figma thiếu node-id. Hãy copy link tới đúng frame của trang.');
  return { url, fileKey: m[2] || m[1], nodeId: `${node[1]}:${node[2]}` };
}

const TEMPLATE = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>HTML mẫu</title>
  <!-- Font của trang: agent vẽ HTML thêm thẻ link/@font-face ở đây khi chạy chế độ base -->
  <link rel="stylesheet" href="css/base.css">
  <!-- @css -->
</head>
<body>
<!-- @blocks -->
<!-- @js -->
</body>
</html>
`;

function findBlock(state, id) {
  const block = state.blocks.find((x) => x.id === id);
  if (!block) die(`Không có block "${id}". Các block: ${state.blocks.map((x) => x.id).join(', ') || '(chưa có, chạy sync)'}`);
  return block;
}

function checkTrack(t) {
  if (!TRACKS.includes(t)) die(`Nhánh không hợp lệ: "${t}". Dùng một trong: ${TRACKS.join(', ')}`);
}

function checkStatus(s) {
  if (!STATUSES.includes(s)) die(`Trạng thái không hợp lệ: "${s}". Dùng một trong: ${STATUSES.join(', ')}`);
}

function printStatus(p) {
  const s = load(p);
  console.log(`\nDự án: ${s.project}   Trang: ${s.page}   Figma: ${s.figma.url}`);
  console.log(`Site: ${s.siteUrl || '(chưa đặt)'}`);
  console.log('Bước chung: ' + STAGES.map((k) => `${k}=${s.stages[k] || 'pending'}`).join('  '));
  if (!s.blocks.length) return console.log('(chưa có block nào — chạy sync sau khi có spec.json)');
  const w = Math.max(5, ...s.blocks.map((x) => x.id.length));
  console.log(`${'block'.padEnd(w)}  ${TRACKS.map((t) => t.padEnd(18)).join('')}`);
  for (const blk of s.blocks) {
    const cells = TRACKS.map((t) => {
      const v = blk[t];
      return (v.round ? `${v.status} (v${v.round})` : v.status).padEnd(18);
    });
    console.log(`${blk.id.padEnd(w)}  ${cells.join('')}`);
  }
}

// Giữ khóa từ trước lần đọc đầu tiên đến hết lúc ghi log. status chỉ đọc
// file đã được thay thế nguyên tử nên không cần chờ lệnh ghi.
if (['init', 'sync', 'stage', 'set', 'round', 'url', 'reset'].includes(cmd)) withPageLock(page, run);
else run();

function run() {
  switch (cmd) {
    case 'init': {
      const ref = splitRef(page);
      requireProject(ref.project);
      const dir = pageDir(page);
      if (fs.existsSync(stateFile(page))) die(`Trang "${page}" đã tồn tại ở ${rel(dir)}`);
      const figma = parseFigma(flags.figma);
      for (const sub of ['spec/blocks', 'spec/ref', 'html/blocks', 'html/css', 'html/js', 'html/assets', 'review']) {
        fs.mkdirSync(path.join(dir, sub), { recursive: true });
      }
      fs.writeFileSync(path.join(dir, 'html', '_template.html'), TEMPLATE);
      fs.writeFileSync(path.join(dir, 'html', 'css', 'base.css'), '/* Biến màu, font, reset dùng chung cho cả trang */\n');
      const stages = Object.fromEntries(STAGES.map((k) => [k, 'pending']));
      save(page, { project: ref.project, page: ref.page, created: new Date().toISOString(), figma, stages, blocks: [] }, `init ${figma.url}`);
      console.log(`Đã tạo ${rel(dir)}  (fileKey=${figma.fileKey}, nodeId=${figma.nodeId})`);
      break;
    }
    case 'sync': {
      const state = load(page);
      const { added, removed, changed } = syncBlocks(page, state);
      save(page, state, `sync +[${added.join(',')}] -[${removed.join(',')}] ~[${changed.join(',')}]`);
      console.log(`Đồng bộ xong: ${state.blocks.length} block. Thêm: ${added.join(', ') || 'không'}. Bỏ: ${removed.join(', ') || 'không'}. Cần duyệt lại: ${changed.join(', ') || 'không'}.`);
      break;
    }
    case 'stage': {
      const state = load(page);
      if (!STAGES.includes(a)) die(`Bước không hợp lệ: "${a}". Dùng một trong: ${STAGES.join(', ')}`);
      checkStatus(b);
      if (b !== 'pending' && (a !== 'analyze' || b === 'done')) requireSync(page, state);
      checkStage(state, a, b);
      if (state.stages[a] === 'done' && b !== 'done') reopenStage(state, a);
      state.stages[a] = b;
      save(page, state, `stage ${a} ${b}${flags.note ? '  # ' + flags.note : ''}`);
      console.log(`${a} = ${b}`);
      break;
    }
    case 'set': {
      const state = load(page);
      const block = findBlock(state, a);
      checkTrack(b);
      checkStatus(c);
      if (c !== 'pending') requireSync(page, state);
      checkTransition(state, block, b, c);
      if (block[b].status === 'done' && c !== 'done') invalidateAfter(state, block, b);
      block[b].status = c;
      if (flags.note) block[b].note = String(flags.note);
      save(page, state, `set ${a} ${b} ${c}${flags.note ? '  # ' + flags.note : ''}`);
      console.log(`${a}.${b} = ${c}`);
      break;
    }
    case 'round': {
      // Tăng số vòng làm–duyệt. Quá MAX_ROUNDS thì chuyển sang escalated và thoát mã 2.
      const state = load(page);
      const block = findBlock(state, a);
      if (!['html', 'test'].includes(b)) die('Chỉ đếm vòng ở nhánh html và test.');
      requireSync(page, state);
      checkTransition(state, block, b, 'review');
      if (block[b].status === 'done') {
        invalidateAfter(state, block, b);
        block[b].status = 'review';
      }
      const next = block[b].round + 1;
      if (next > MAX_ROUNDS) {
        block[b].status = 'escalated';
        save(page, state, `round ${a} ${b} VƯỢT TRẦN ${MAX_ROUNDS}`);
        console.log(`DỪNG: ${a}.${b} đã hết ${MAX_ROUNDS} vòng. Đã chuyển sang escalated — báo người dùng kèm báo cáo duyệt mới nhất.`);
        process.exit(2);
      }
      block[b].round = next;
      save(page, state, `round ${a} ${b} ${next}`);
      console.log(`${a}.${b} vòng ${next}/${MAX_ROUNDS}`);
      break;
    }
    case 'url': {
      // Địa chỉ của trang trên site chạy local/staging, dùng cho check.mjs --site.
      const state = load(page);
      if (!/^https?:\/\/\S+$/.test(a || '')) die('Cần URL đầy đủ, ví dụ: http://localhost:8000/gioi-thieu');
      if (state.siteUrl !== a) {
        for (const block of state.blocks) invalidate(state, block, 'test');
        state.siteUrl = a;
      }
      save(page, state, `url ${a}`);
      console.log(`siteUrl = ${a}`);
      break;
    }
    case 'reset': {
      // Làm lại từ đầu một nhánh của block: về pending, vòng 0 (design đổi, hoặc người dùng cho thử thêm).
      const state = load(page);
      const block = findBlock(state, a);
      checkTrack(b);
      block[b] = { status: 'pending', round: 0 };
      invalidateAfter(state, block, b, true);
      save(page, state, `reset ${a} ${b}${flags.note ? '  # ' + flags.note : ''}`);
      console.log(`${a}.${b} = pending, vòng 0`);
      break;
    }
    case 'status': {
      // Không tham số: mọi dự án. "<dự-án>": mọi trang của dự án. "<dự-án>/<trang>": một trang.
      if (page && page.includes('/')) printStatus(page);
      else {
        if (page) requireProject(page);
        let count = 0;
        for (const project of page ? [page] : listProjects()) {
          for (const pg of listPages(project)) {
            printStatus(`${project}/${pg}`);
            count++;
          }
        }
        if (!count) console.log(page ? `Dự án "${page}" chưa có trang nào.` : 'Chưa có trang nào.');
      }
      break;
    }
    default:
      die('Lệnh không hợp lệ. Xem phần chú thích đầu file pipeline/tools/state.mjs');
  }
}
