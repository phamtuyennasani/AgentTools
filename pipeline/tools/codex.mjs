#!/usr/bin/env node
// Mở Codex làm agent điều phối của bộ này (mo-codex.cmd gọi file này).
//
//   node pipeline/tools/codex.mjs [tham số của codex…]
//   node pipeline/tools/codex.mjs resume --last      mở lại phiên gần nhất
//   node pipeline/tools/codex.mjs --dry-run          chỉ in lệnh sẽ chạy, không mở Codex
//
// Trước khi mở:
//   1. sinh lại bản cho Codex nếu bản gốc trong .claude/ đã đổi (sync-codex.mjs);
//   2. thêm --add-dir cho thư mục source của mọi dự án đã đăng ký, vì agent code phải ghi vào source nằm ngoài thư mục này.
//   3. dùng model và mức suy luận đã chọn cho phiên mới, ưu tiên tham số dòng lệnh.
// Codex luôn được mở tại thư mục điều khiển: nó chỉ tìm AGENTS.md, .codex/ và .agents/ từ thư mục đang đứng.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { syncCodex, ROOT } from './sync-codex.mjs';
import { readCodexSettings } from './codex-models.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
if (dry) args.splice(args.indexOf('--dry-run'), 1);

let settings;
try {
  settings = readCodexSettings(ROOT);
  const { changes, problems } = syncCodex({ check: dry, settings });
  if (changes.length) console.log(`${dry ? 'Cần' : 'Đã'} cập nhật ${changes.length} file cho Codex.`);
  for (const p of problems) console.log('CẦN SỬA: ' + p);
} catch (e) {
  console.error('LỖI: ' + e.message);
  process.exit(2);
}

// Thư mục source của các dự án đã đăng ký.
const projects = path.join(ROOT, 'pipeline', 'projects');
const sources = [];
for (const e of fs.existsSync(projects) ? fs.readdirSync(projects, { withFileTypes: true }) : []) {
  if (!e.isDirectory()) continue;
  let source;
  try {
    source = JSON.parse(fs.readFileSync(path.join(projects, e.name, 'project.json'), 'utf8')).source;
  } catch {
    continue;
  }
  if (!source) continue;
  if (!fs.existsSync(source)) console.log(`LƯU Ý: không thấy thư mục source của dự án "${e.name}": ${source}`);
  else if (!sources.some((s) => s.toLowerCase() === source.toLowerCase())) sources.push(source);
}
const addDirs = sources.flatMap((s) => ['--add-dir', s]);

// --add-dir chỉ có ở phiên làm việc (mặc định, resume, fork, exec); lệnh quản trị như login, doctor thì giữ nguyên tham số.
const WITH_DIRS = new Set(['resume', 'fork', 'exec', 'e']);
const OTHER = new Set(['agents', 'review', 'login', 'logout', 'mcp', 'plugin', 'app-server', 'remote-control', 'app', 'completion', 'update', 'doctor', 'sandbox', 'debug', 'queue', 'archive', 'delete', 'migrate-rollouts', 'migrate-nfs-db', 'unarchive', 'exec-server', 'features', 'help']);
const session = !OTHER.has(args[0]);
const options = args.slice(0, args.includes('--') ? args.indexOf('--') : args.length);
const fresh = session && !options.some((a) => ['resume', 'fork', 'review', '--help', '-h', '--version', '-V'].includes(a));
// Cả "-c khóa=giá_trị" và "--config=khóa=giá_trị" đều ghi đè cấu hình.
const configKeys = options.map((arg, i) => {
  const pair = ['-c', '--config'].includes(arg) ? options[i + 1] : /^(?:-c=?|--config=)(.+)$/.exec(arg)?.[1];
  return pair?.split('=', 1)[0].trim();
});
const explicitModel = configKeys.includes('model') || options.some((a) => a.startsWith('-m') || /^--model(?:=|$)/.test(a));
// Mức suy luận đi kèm model đã chọn, không áp dụng sang model khác do người dùng chỉ định.
const model = fresh && !explicitModel ? settings.models.orchestrator : null;
const effort = model && !configKeys.includes('model_reasoning_effort') ? settings.efforts.orchestrator : null;
const defaults = [
  ...(model ? ['--model', model] : []),
  ...(effort ? ['-c', 'model_reasoning_effort=' + effort] : []),
  ...addDirs,
];
const cmdArgs = WITH_DIRS.has(args[0]) ? [args[0], ...defaults, ...args.slice(1)] : session ? [...defaults, ...args] : args;

const win = process.platform === 'win32';
const quote = (a) => (/[\s"&|<>^()%!]/.test(a) || a === '' ? `"${a.replaceAll('"', '\\"')}"` : a);
const shown = ['codex', ...cmdArgs.map(quote)].join(' ');

if (dry) {
  console.log(`Thư mục: ${ROOT}`);
  console.log(`Lệnh   : ${shown}`);
  process.exit(0);
}

if (session) {
  const events = path.join(ROOT, 'pipeline', 'events.jsonl');
  const seen = fs.existsSync(events) && fs.readFileSync(events, 'utf8').includes('"via":"codex"');
  if (!seen) console.log('Lần đầu dùng Codex ở đây: gõ /hooks trong Codex và duyệt hai hook của thư mục này, để giao diện thấy agent nào đang chạy.');
  if (sources.length) console.log(`Codex được ghi vào source của ${sources.length} dự án: ${sources.join(', ')}`);
}

// Trên Windows codex là file .cmd nên phải chạy qua shell.
const child = win ? spawn(shown, { cwd: ROOT, stdio: 'inherit', shell: true }) : spawn('codex', cmdArgs, { cwd: ROOT, stdio: 'inherit' });
process.on('SIGINT', () => {}); // Ctrl+C là của Codex, không phải của file này
child.on('error', (e) => {
  console.error(`LỖI: không chạy được codex (${e.code || e.message}). Cài bằng: npm install -g @openai/codex`);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 0));
