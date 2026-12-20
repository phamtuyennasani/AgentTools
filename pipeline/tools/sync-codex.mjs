#!/usr/bin/env node
// Sinh bản cho Codex từ bản gốc trong .claude/, để Claude Code và Codex dùng chung một bộ agent và quy trình.
//
//   node pipeline/tools/sync-codex.mjs            sinh lại (chỉ ghi file có thay đổi)
//   node pipeline/tools/sync-codex.mjs --check    chỉ kiểm tra; thoát mã 1 nếu bản cho Codex đã cũ hoặc thiếu
//
//   Bản gốc (sửa ở đây)                     Bản tự sinh (không sửa tay)
//   .claude/agents/<tên>.md            →    .codex/agents/<tên>.toml
//   .claude/skills/<tên>/…             →    .agents/skills/<tên>/…
//
// Phần viết tay cho Codex, lệnh này chỉ kiểm tra chứ không sinh: AGENTS.md, CLAUDE.md, .codex/hooks.json.
// Không phụ thuộc thư viện nào.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isCodexModelId, isCodexEffort, readCodexSettings } from './codex-models.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC_AGENTS = path.join(ROOT, '.claude', 'agents');
const SRC_SKILLS = path.join(ROOT, '.claude', 'skills');
const OUT_AGENTS = path.join(ROOT, '.codex', 'agents');
const OUT_SKILLS = path.join(ROOT, '.agents', 'skills');
const MARK = 'TỰ SINH';
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const DOC_LIMIT = 32 * 1024; // Codex chỉ đọc 32 KiB đầu của AGENTS.md (project_doc_max_bytes)

const rel = (file) => path.relative(ROOT, file).replaceAll('\\', '/');
const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []);

// Tách phần đầu "--- … ---" (mỗi dòng một cặp khoá: giá trị) và phần thân.
function parseDoc(file, text = fs.readFileSync(file, 'utf8')) {
  // Giữ nguyên phần đầu (kể cả BOM, CRLF và dòng trống) khi UI chỉ sửa phần thân.
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n)+/.exec(text);
  if (!m) throw new Error(`${rel(file)}: thiếu phần đầu "---" chứa name và description`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 1 || /^\s/.test(line)) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  const id = path.basename(file) === 'SKILL.md' ? path.basename(path.dirname(file)) : path.basename(file, '.md');
  if (!NAME.test(id)) throw new Error(`${rel(file)}: tên "${id}" chỉ được gồm a-z, 0-9 và gạch nối`);
  if (meta.name !== id) throw new Error(`${rel(file)}: name "${meta.name ?? ''}" phải trùng với tên file/thư mục "${id}"`);
  if (!meta.description) throw new Error(`${rel(file)}: thiếu description`);
  const body = text.slice(m[0].length).replaceAll('\r\n', '\n');
  if (!body.trim()) throw new Error(`${rel(file)}: phần hướng dẫn đang trống`);
  return { id, meta, body, prefix: m[0] };
}

// Chuỗi một dòng của TOML (cũng là chuỗi nháy kép hợp lệ của YAML).
const quoted = (s) => JSON.stringify(s).replaceAll('\u007f', '\\u007F');

// Chuỗi nhiều dòng của TOML. Ưu tiên dạng nguyên văn ''' … ''' vì không phải thoát ký tự nào nên đọc lại được.
function tomlBlock(s) {
  const text = s.endsWith('\n') ? s : s + '\n';
  if (!text.includes("'''") && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(text)) return `'''\n${text}'''`;
  return quoted(text);
}

// "model:" trong bản gốc chỉ dành cho Claude. Model Codex lấy từ cấu hình riêng,
// bỏ cả model và mức suy luận nếu agent kế thừa lựa chọn của phiên hiện tại.
// Cho phép UI tính trước đúng bản TOML của một agent mà không ghi hay dọn các file khác.
export function agentForCodex(file, source, model, effort) {
  const { id, meta, body, prefix } = parseDoc(file, source);
  const explicit = isCodexModelId(model);
  const toml = [
    `# ${MARK} từ .claude/agents/${id}.md — không sửa tay.`,
    '# Sửa bản gốc rồi chạy: node pipeline/tools/sync-codex.mjs',
    '',
    `name = ${quoted(id)}`,
    `description = ${quoted(meta.description)}`,
    ...(explicit ? [`model = ${quoted(model)}`] : []),
    ...(explicit && isCodexEffort(effort) ? [`model_reasoning_effort = ${quoted(effort)}`] : []),
    `developer_instructions = ${tomlBlock(body)}`,
    '',
  ].join('\n');
  return { body, prefix, description: meta.description, toml };
}

// Quy trình: Codex gọi bằng $tên thay cho /tên và không có biến $ARGUMENTS.
function skillForCodex(file, names) {
  const { id, meta, body } = parseDoc(file);
  const slash = new RegExp(`(?<![\\w./\\\\-])/(${names.join('|')})(?![\\w/-])`, 'g');
  const text = body
    .replaceAll('$ARGUMENTS', () => `phần họ gõ kèm khi gọi quy trình này (sau \`$${id}\`); không có gì đi kèm thì lấy từ tin nhắn gần nhất của họ.`)
    .replace(slash, (_, name) => `$${name}`);
  return [
    '---',
    `name: ${id}`,
    `description: ${quoted(meta.description)}`,
    '---',
    '',
    `<!-- ${MARK} từ .claude/skills/${id}/SKILL.md — không sửa tay. Sửa bản gốc rồi chạy: node pipeline/tools/sync-codex.mjs -->`,
    '',
    text.endsWith('\n') ? text : text + '\n',
  ].join('\n');
}

function walk(dir, base = dir) {
  return list(dir).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]));
}

// Toàn bộ file cần có ở phía Codex: đường dẫn → nội dung.
function plan({ models, efforts }) {
  const files = new Map();
  for (const e of list(SRC_AGENTS)) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    const id = path.basename(e.name, '.md');
    const { toml } = agentForCodex(path.join(SRC_AGENTS, e.name), undefined, models[id], efforts[id]);
    files.set(path.join(OUT_AGENTS, id + '.toml'), Buffer.from(toml));
  }
  const skills = list(SRC_SKILLS).filter((e) => e.isDirectory() && fs.existsSync(path.join(SRC_SKILLS, e.name, 'SKILL.md'))).map((e) => e.name);
  for (const name of skills) {
    for (const part of walk(path.join(SRC_SKILLS, name))) {
      const from = path.join(SRC_SKILLS, name, part);
      files.set(path.join(OUT_SKILLS, name, part), part === 'SKILL.md' ? Buffer.from(skillForCodex(from, skills)) : fs.readFileSync(from));
    }
  }
  return { files, agents: [...files.keys()].filter((f) => f.endsWith('.toml')).length, skills };
}

// File tự sinh từ lần trước mà nay không còn bản gốc. Chỉ đụng tới thứ có dấu "TỰ SINH"; file bạn tự thêm cho Codex được giữ nguyên.
function leftovers(want) {
  const out = [];
  const has = (file, mark) => {
    try {
      return fs.readFileSync(file, 'utf8').slice(0, 400).includes(mark);
    } catch {
      return false;
    }
  };
  for (const e of list(OUT_AGENTS)) {
    const file = path.join(OUT_AGENTS, e.name);
    if (e.isFile() && e.name.endsWith('.toml') && !want.files.has(file) && has(file, `# ${MARK}`)) out.push(file);
  }
  for (const e of list(OUT_SKILLS)) {
    const dir = path.join(OUT_SKILLS, e.name);
    if (!e.isDirectory() || !has(path.join(dir, 'SKILL.md'), `<!-- ${MARK}`)) continue;
    if (!want.skills.includes(e.name)) out.push(dir);
    else for (const part of walk(dir)) if (!want.files.has(path.join(dir, part))) out.push(path.join(dir, part));
  }
  return out;
}

// Phần viết tay mà Codex và Claude Code cần để dùng chung bộ này.
function staticProblems() {
  const out = [];
  const doc = path.join(ROOT, 'AGENTS.md');
  if (!fs.existsSync(doc)) out.push('Thiếu AGENTS.md (hướng dẫn điều phối mà Codex đọc).');
  else if (fs.statSync(doc).size > DOC_LIMIT) out.push(`AGENTS.md dài ${fs.statSync(doc).size} byte, quá ${DOC_LIMIT} byte: Codex sẽ cắt phần cuối. Rút gọn, hoặc chuyển chi tiết sang pipeline/CONTRACT.md.`);
  const claude = path.join(ROOT, 'CLAUDE.md');
  if (!fs.existsSync(claude) || !/^@AGENTS\.md\s*$/m.test(fs.readFileSync(claude, 'utf8'))) out.push('CLAUDE.md phải có dòng "@AGENTS.md" để Claude Code đọc cùng hướng dẫn với Codex.');
  try {
    const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, '.codex', 'hooks.json'), 'utf8')).hooks || {};
    for (const [event, arg] of [['SubagentStart', 'start'], ['SubagentStop', 'stop']]) {
      const cmds = (hooks[event] || []).flatMap((g) => g.hooks || []).map((h) => h.command || '');
      if (!cmds.some((c) => c.includes('hook-event.mjs') && c.includes(` ${arg} codex`))) out.push(`.codex/hooks.json thiếu hook ${event} gọi "hook-event.mjs ${arg} codex".`);
    }
  } catch {
    out.push('Thiếu hoặc hỏng .codex/hooks.json (hook ghi pipeline/events.jsonl khi chạy bằng Codex).');
  }
  return out;
}

// Trả về danh sách thay đổi. check = true thì không ghi gì.
export function syncCodex({ check = false, settings = readCodexSettings(ROOT) } = {}) {
  const want = plan(settings);
  const changes = [];
  for (const [file, data] of want.files) {
    const have = fs.existsSync(file) ? fs.readFileSync(file) : null;
    if (have && have.equals(data)) continue;
    changes.push({ file: rel(file), kind: have ? 'đã cũ' : 'chưa có' });
    if (!check) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
    }
  }
  for (const file of leftovers(want)) {
    changes.push({ file: rel(file), kind: 'thừa (bản gốc đã bỏ)' });
    if (!check) fs.rmSync(file, { recursive: true, force: true });
  }
  return { changes, agents: want.agents, skills: want.skills.length, problems: staticProblems() };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (isMain) {
  const check = process.argv.includes('--check');
  try {
    const { changes, agents, skills, problems } = syncCodex({ check });
    const lines = changes.map((c) => `  ${c.file} — ${c.kind}`).join('\n');
    if (check && changes.length) console.log(`Bản cho Codex chưa khớp với bản gốc:\n${lines}\nChạy: node pipeline/tools/sync-codex.mjs`);
    else if (changes.length) console.log(`Đã cập nhật bản cho Codex:\n${lines}`);
    else console.log(`Bản cho Codex khớp với bản gốc (${agents} agent, ${skills} quy trình).`);
    for (const p of problems) console.log('CẦN SỬA: ' + p);
    process.exit((check && changes.length) || problems.length ? 1 : 0);
  } catch (e) {
    console.error('LỖI: ' + e.message);
    process.exit(2);
  }
}
