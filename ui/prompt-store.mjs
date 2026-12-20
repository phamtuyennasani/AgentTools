// Chỉ thao tác trên các prompt trong danh sách văn phòng. Đường dẫn do máy chủ chọn.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { agentForCodex } from '../pipeline/tools/sync-codex.mjs';
import { readCodexSettings } from '../pipeline/tools/codex-models.mjs';
import { AGENTS } from './office-model.mjs';

const agents = new Map(AGENTS.map((a) => [a.id, a]));
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const error = (statusCode, message, cause) => Object.assign(new Error(message, { cause }), { statusCode });
const stale = () => error(409, 'Prompt đã thay đổi. Hãy tải lại trước khi tiếp tục.');

// Kiểm tra cả thư mục cha vì junction trên Windows cũng có thể dẫn ra ngoài.
export function snapshot(root, rel) {
  if (rel.split('/').some((part) => !part || part === '.' || part === '..' || /[\\:\0]/.test(part))) {
    throw error(400, 'Đường dẫn tệp không hợp lệ.');
  }
  const file = path.join(root, rel);
  let current = root;
  let stat;
  for (const part of ['.', ...rel.split('/')]) {
    current = path.join(current, part);
    stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) return { file, rel, text: null };
    if (stat.isSymbolicLink() || (current === file ? !stat.isFile() || stat.nlink > 1 : !stat.isDirectory())) {
      throw error(400, 'Đường dẫn tệp không hợp lệ hoặc chứa liên kết.');
    }
  }
  if (stat.size > 256 * 1024) throw error(400, 'Tệp quá lớn để mở.');
  return { file, rel, mode: stat.mode, text: utf8.decode(fs.readFileSync(file)) };
}

function replace({ file, mode }, text) {
  if (text === null) return fs.unlinkSync(file);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, text, { flag: 'wx', mode: mode ?? 0o600, flush: true });
    fs.renameSync(tmp, file);
  } catch (cause) {
    if (cause.code !== 'EEXIST') fs.rmSync(tmp, { force: true });
    throw cause;
  }
}

// Mỗi phần tử là [snapshot, nội dung mới]. Nếu một bước lỗi, hoàn lại các tệp đã đổi.
export function commit(root, edits) {
  const done = [];
  try {
    for (const [old, next] of edits) {
      const current = snapshot(root, old.rel);
      if (current.file !== old.file || current.text !== old.text) throw error(409, 'Tệp đã thay đổi. Hãy tải lại trước khi tiếp tục.');
      if (old.text === next) continue;
      replace(old, next);
      done.push([old, next]);
    }
    for (const [old, next] of edits) {
      if (snapshot(root, old.rel).text !== next) throw error(500, 'Không xác minh được tệp vừa lưu.');
    }
  } catch (cause) {
    let failed = false;
    for (const [old, next] of done.reverse()) {
      try {
        // Không ghi đè một thay đổi khác xảy ra trong lúc lưu.
        if (snapshot(root, old.rel).text !== next) failed = true;
        else replace(old, old.text);
      } catch {
        failed = true;
      }
    }
    if (failed) throw error(500, 'Không thể hoàn tác đầy đủ. Hãy kiểm tra tệp gốc và bản Codex.', cause);
    throw cause;
  }
}

function normalize(id, prompt) {
  if (typeof prompt !== 'string' || !prompt.trim()) throw error(400, 'Prompt không được để trống.');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(prompt)) {
    throw error(400, 'Prompt chứa ký tự không hợp lệ.');
  }
  const text = prompt.replace(/\r\n?/g, '\n');
  if (id === 'orchestrator') return text;
  if (Buffer.byteLength(text) > 64 * 1024) throw error(400, 'Prompt của agent không được vượt quá 64 KiB.');
  return text.replace(/^\n+/, '');
}

function parseBackup(id, text) {
  if (text === null) return null;
  try {
    const item = JSON.parse(text);
    if (item?.id === id && typeof item.backupAt === 'string' && Number.isFinite(Date.parse(item.backupAt))) {
      return { prompt: normalize(id, item.prompt), original: item.prompt, backupAt: item.backupAt };
    }
  } catch {
    // Giữ nguyên tệp hỏng để người dùng có thể kiểm tra.
  }
  throw error(500, 'Bản dự phòng của prompt không hợp lệ.');
}

function describe(id, source, backup, settings) {
  const doc = snapshotDoc(id, source, settings);
  const previous = parseBackup(id, backup.text);
  // Bao gồm cả phần đầu (vd. model) và bản khôi phục để phát hiện thay đổi từ cửa sổ khác.
  const revision = createHash('sha256').update(id).update('\0').update(source.text).update('\0').update(backup.text ?? '').digest('hex');
  const view = {
    prompt: doc.body,
    revision,
    source: source.rel,
    canRestore: !!previous && previous.prompt !== doc.body,
    backupAt: previous?.backupAt ?? null,
    description: doc.description,
  };
  return { doc, previous, view };
}

function snapshotDoc(id, { file, text }, settings) {
  if (id !== 'orchestrator') return agentForCodex(file, text, settings?.models[id], settings?.efforts[id]);
  const prefix = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  return { prefix, body: text.slice(prefix.length).replaceAll('\r\n', '\n'), description: agents.get(id).role };
}

export function createPromptStore(root) {
  root = path.resolve(root);

  function processRequest(action, input) {
    const id = input?.id;
    if (typeof id !== 'string' || !id) throw error(400, 'Thiếu tên agent.');
    if (!agents.has(id)) throw error(404, 'Không có agent này.');
    const boss = id === 'orchestrator';
    const source = snapshot(root, boss ? 'AGENTS.md' : '.claude/agents/' + id + '.md');
    if (source.text === null) throw error(404, 'Không tìm thấy tệp prompt của agent.');
    const backup = snapshot(root, 'ui/.local/prompts/' + id + '.json');
    const settings = !boss && action !== 'read' ? readCodexSettings(root) : undefined;
    const { doc, previous, view } = describe(id, source, backup, settings);
    if (action === 'read') return view;
    if (typeof input.revision !== 'string' || !input.revision) throw error(400, 'Thiếu phiên bản prompt.');
    if (input.revision !== view.revision) throw stale();
    if (action === 'restore' && !view.canRestore) throw error(404, 'Chưa có bản prompt trước để khôi phục.');

    const prompt = action === 'restore' ? previous.prompt : normalize(id, input.prompt);
    const target = boss ? null : snapshot(root, '.codex/agents/' + id + '.toml');
    if (prompt === view.prompt) {
      if (target && target.text !== doc.toml) commit(root, [[source, source.text], [target, doc.toml]]);
      return view;
    }
    const eol = source.text.includes('\r\n') ? '\r\n' : '\n';
    const text = doc.prefix + (action === 'restore' ? previous.original : prompt.replaceAll('\n', eol));
    if (boss && Buffer.byteLength(text) > 32 * 1024) throw error(400, 'AGENTS.md không được vượt quá 32 KiB.');

    // Chỉ khôi phục phần thân. Các thiết lập như model có thể đã đổi sau lần lưu trước.
    const saved = JSON.stringify({ id, prompt: source.text.slice(doc.prefix.length), backupAt: new Date().toISOString() });
    const next = describe(id, { ...source, text }, { ...backup, text: saved }, settings);
    const edits = [[backup, saved], [source, text]];
    if (target) edits.push([target, next.doc.toml]);
    commit(root, edits);
    return next.view;
  }

  function run(action, input) {
    try {
      return processRequest(action, input);
    } catch (cause) {
      if (cause.statusCode) throw cause;
      throw error(500, 'Không thể xử lý prompt. Hãy kiểm tra định dạng tệp và quyền truy cập.', cause);
    }
  }

  return {
    read: (id) => run('read', { id }),
    save: (input) => run('save', input),
    restore: (input) => run('restore', input),
  };
}
