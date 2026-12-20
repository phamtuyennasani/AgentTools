// Một lượt giao việc tương ứng với một lần chạy Codex. Chỉ tiếp tục phiên khi người dùng gửi tin mới.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { isCodexEffort, isCodexModelId, readCodexSettings } from '../pipeline/tools/codex-models.mjs';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const WINDOWS = process.platform === 'win32';
const now = () => new Date().toISOString();

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

function sourceOf(root, project) {
  if (project === null) return null;
  if (typeof project !== 'string' || !NAME.test(project)) fail(400, 'Tên dự án không hợp lệ.');
  const file = path.join(root, 'pipeline', 'projects', project, 'project.json');
  if (!fs.existsSync(file)) fail(404, 'Không tìm thấy dự án đã chọn.');
  let config;
  try {
    config = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    fail(400, 'Không đọc được cấu hình dự án.');
  }
  if (config?.name !== project) fail(400, 'Tên dự án không khớp với cấu hình.');
  if (config.source == null) return null;
  let source;
  try {
    if (typeof config.source === 'string' && path.isAbsolute(config.source) && fs.statSync(config.source).isDirectory()) {
      source = fs.realpathSync(config.source);
    }
  } catch { /* Thư mục đã di chuyển hoặc không còn đọc được. */ }
  if (!source) {
    fail(400, 'Không tìm thấy thư mục source đã đăng ký. Kiểm tra lại cấu hình dự án.');
  }
  if (path.dirname(source) === source) fail(400, 'Hãy chọn thư mục source cụ thể thay vì cả ổ đĩa.');
  return source;
}

// Trên Windows, chạy trực tiếp bản native kể cả khi npm chỉ đưa codex.cmd vào PATH.
function executable() {
  if (!WINDOWS) return 'codex';
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(p => path.isAbsolute(p));
  if (process.env.APPDATA) {
    const arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64';
    const vendor = path.join(process.env.APPDATA, 'npm', 'node_modules', '@openai', 'codex', 'node_modules',
      '@openai', 'codex-win32-' + process.arch, 'vendor', arch + '-pc-windows-msvc');
    dirs.push(path.join(vendor, 'bin'), path.join(vendor, 'codex'));
  }
  return dirs.map(dir => path.join(dir, 'codex.exe')).find(file => fs.existsSync(file)) || 'codex.exe';
}

export function launchCodex(root, args, startProcess = spawn) {
  // UI có thể được mở từ một phiên Codex khác. Không kế thừa phiên hay quyền của phiên đó.
  const env = { ...process.env };
  for (const key of ['CODEX_PERMISSION_PROFILE', 'CODEX_THREAD_ID', 'CODEX_SESSION_ID', 'CODEX_TOOL_CALL_ID',
    'CODEX_MCP_PARENT_PID', 'CODEX_MCP_PARENT_BINDING', 'CODEX_APP_TOOLS_PIPE_PATH']) delete env[key];
  return startProcess(executable(), args, { cwd: root, shell: false, windowsHide: true, env });
}

function stop(child) {
  if (WINDOWS && child.pid && child.exitCode === null) {
    const taskkill = path.join(process.env.SystemRoot, 'System32', 'taskkill.exe');
    const result = spawnSync(taskkill, ['/PID', String(child.pid), '/T', '/F'],
      { shell: false, windowsHide: true, stdio: 'ignore', timeout: 3000 });
    if (result.status === 0) return true;
  }
  return child.kill();
}

function promptFor(record) {
  return [
    'Bạn là agent điều phối tại thư mục này. Tuân thủ AGENTS.md và trả lời bằng tiếng Việt.',
    record.project ? 'Dự án đã chọn là ' + record.project + '.' : 'Chưa chọn dự án. Nếu cần xác định dự án, hãy hỏi người dùng.',
    'Tại mỗi điểm cần phê duyệt, hãy kết thúc lượt bằng câu hỏi và chờ người dùng trả lời ở lượt tiếp theo. Không tự phê duyệt.',
    'Nội dung người dùng gửi từ văn phòng:',
    record.message,
  ].join('\n');
}

const progress = {
  command_execution: 'Đang chạy công cụ của dự án…',
  file_change: 'Đang cập nhật tệp…',
  mcp_tool_call: 'Đang gọi công cụ…',
  collab_tool_call: 'Đang phối hợp với các agent…',
  web_search: 'Đang tìm thông tin…',
};

function run(child, record, save, finish) {
  let answer = '', failure = '', warning = '', stderr = '';
  let completed = false;
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2000); });
  child.stderr.on('error', () => { warning = 'Không đọc được thông báo lỗi của Codex.'; });
  // Chỉ đưa phản hồi và tiến độ ra UI. Không lưu lệnh, nội dung công cụ hay suy luận.
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  lines.on('error', () => { failure = 'Không đọc được phản hồi từ Codex.'; });
  lines.on('line', line => {
    if (record.status !== 'running') return;
    let event;
    try { event = JSON.parse(line); } catch { return; }
    const item = event?.item;
    switch (event?.type) {
      case 'thread.started':
        if (typeof event.thread_id === 'string' && UUID.test(event.thread_id)) {
          record.sessionId = event.thread_id;
          save(record);
        }
        break;
      case 'turn.started':
        record.output = 'Điều phối đang xử lý yêu cầu…';
        break;
      case 'item.started':
        if (Object.hasOwn(progress, item?.type)) record.output = progress[item.type];
        break;
      case 'item.completed':
        if (item?.type === 'agent_message' && typeof item.text === 'string' && item.text.trim()) {
          answer = record.output = item.text.trim();
        }
        break;
      case 'turn.completed':
        completed = true;
        break;
      case 'error':
        // CLI cũng phát sự kiện error khi mất kết nối rồi thử lại thành công.
        warning = event.message;
        record.output = 'Codex gặp sự cố. Đang chờ kết quả…';
        break;
      case 'turn.failed':
        failure = event.error?.message || 'Codex không xử lý được yêu cầu.';
        break;
    }
  });
  child.stdin.on('error', err => { warning = 'Không gửi được nội dung đến Codex (' + err.code + ').'; });
  child.on('error', err => {
    failure = err.code === 'ENOENT'
      ? 'Không tìm thấy Codex CLI. Kiểm tra cài đặt Codex và PATH.'
      : 'Không chạy được Codex (' + (err.code || err.message) + ').';
  });
  child.once('close', (code, signal) => {
    if (code === 0 && completed && !failure && answer) return finish('done', answer);
    const reason = failure || warning || stderr.trim()
      || (code === 0 ? 'Không nhận đủ phản hồi từ Codex.' : 'Tiến trình dừng với mã ' + (signal || code) + '.');
    finish('error', 'Lượt giao việc chưa hoàn tất. ' + reason);
  });
  child.stdin.end(promptFor(record), 'utf8');
}

export function createDispatch(root, { startProcess = spawn } = {}) {
  const dir = path.join(root, 'ui', '.local', 'dispatch');
  const records = [];
  let active = null;

  function save(record, initial = false) {
    const file = path.join(dir, record.id + '.json');
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      fs.writeFileSync(file + '.tmp', JSON.stringify(record), { mode: 0o600 });
      fs.renameSync(file + '.tmp', file);
    } catch (err) {
      // Chưa ghi được lượt đầu thì không khởi chạy. Lỗi ghi giữa chừng không được làm sập máy chủ.
      const message = 'Không lưu được lịch sử giao việc (' + err.code + ').';
      if (initial) fail(409, message);
      if (record.status !== 'running') record.output += '\n' + message;
    }
  }

  function finish(record, status, output) {
    Object.assign(record, { status, output, finishedAt: now() });
    save(record);
  }

  // Không chạy lại prompt sau sự cố, kể cả khi đã có mã phiên.
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (!name.endsWith('.json') || !UUID.test(name.slice(0, -5))) continue;
    let record;
    try { record = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch { continue; }
    if (record?.id !== name.slice(0, -5) || typeof record.createdAt !== 'string') continue;
    if (record.status === 'running') {
      finish(record, 'error', 'Máy chủ đã khởi động lại khi đang xử lý. Hãy kiểm tra tiến độ trước khi gửi tiếp.');
    }
    records.push(record);
  }
  records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  function start(body) {
    if (active) fail(409, 'Điều phối đang bận. Hãy chờ lượt hiện tại kết thúc hoặc dừng lượt đó.');
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) fail(400, 'Hãy nhập nội dung cần giao.');
    if (message.length > 16000) fail(400, 'Nội dung quá dài. Mỗi lượt tối đa 16.000 ký tự.');
    let project = body.project === '' ? null : body.project ?? null;
    const replyTo = body.replyTo ?? null;
    let sessionId = null, model, effort;
    if (replyTo !== null) {
      const previous = records.find(r => r.id === replyTo);
      if (!previous) fail(404, 'Không tìm thấy lượt cần trả lời.');
      if (typeof previous.sessionId !== 'string' || !UUID.test(previous.sessionId)) {
        fail(409, 'Lượt này chưa có mã phiên Codex. Hãy gửi yêu cầu mới.');
      }
      if (project !== null && project !== previous.project) fail(409, 'Không thể đổi dự án khi trả lời trong cùng phiên.');
      project = previous.project;
      sessionId = previous.sessionId;
      // Nếu lượt cũ thiếu lựa chọn, để Codex tự khôi phục theo phiên.
      model = previous.model;
      effort = previous.effort;
    } else {
      const { models, efforts } = readCodexSettings(root);
      model = models.orchestrator;
      effort = efforts.orchestrator;
    }
    if (!isCodexModelId(model)) model = null;
    if (!model || !isCodexEffort(effort)) effort = null;
    const source = sourceOf(root, project);
    const args = ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'workspace-write',
      '-c', 'sandbox_workspace_write.writable_roots=[]', '-c', 'approval_policy="never"'];
    if (source) args.push('--add-dir', source);
    if (model) args.push('--model', model);
    if (effort) args.push('-c', 'model_reasoning_effort="' + effort + '"');
    if (sessionId) args.push('resume', sessionId);
    args.push('-');

    const record = { id: randomUUID(), message, project, replyTo, sessionId, model, effort, status: 'running',
      createdAt: now(), finishedAt: null, output: 'Đang khởi động Codex…' };
    save(record, true);
    records.unshift(record);
    try {
      const child = launchCodex(root, args, startProcess);
      active = { child, record };
      const shutdown = () => stop(child);
      process.once('exit', shutdown);
      run(child, record, save, (status, output) => {
        process.off('exit', shutdown);
        active = null;
        if (record.status === 'running') finish(record, status, output);
      });
    } catch (err) {
      active = null;
      finish(record, 'error', 'Không thể khởi động Codex. ' + err.message);
    }
    return { ...record };
  }

  function cancel(id) {
    const record = records.find(r => r.id === id);
    if (!record) fail(404, 'Không tìm thấy lượt giao việc.');
    if (active?.record !== record || record.status !== 'running') fail(409, 'Lượt giao việc này đã kết thúc.');
    if (!stop(active.child)) fail(409, 'Chưa dừng được Codex. Hãy kiểm tra lại tiến độ.');
    finish(record, 'cancelled', 'Đã dừng theo yêu cầu. Những thay đổi trước đó được giữ nguyên.');
    return { ...record };
  }

  return { list: () => records.map(record => ({ ...record })), start, cancel };
}
