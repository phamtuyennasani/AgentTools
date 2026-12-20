#!/usr/bin/env node
// Quản lý các dự án. Mỗi dự án là một bộ code riêng, có tài liệu quy ước và các trang riêng.
//
//   node pipeline/tools/project.mjs add <dự-án> [--source <thư mục source>] [--from <dự-án-khác>] [--note "..."]
//   node pipeline/tools/project.mjs source <dự-án> <thư mục source>
//   node pipeline/tools/project.mjs list
//   node pipeline/tools/project.mjs show <dự-án>
//
// --from: dự án này dùng cùng bộ basecode với một dự án đã khảo sát; agent khảo sát sẽ lấy
//         guide của dự án kia làm giả thuyết ban đầu và kiểm chứng lại trên source này.
import fs from 'node:fs';
import path from 'node:path';
import { die, projectDir, requireProject, listProjects, listPages, readJson, writeJson, parseArgs, rel } from './lib.mjs';

const { _: args, flags } = parseArgs(process.argv.slice(2));
const [cmd, name, extra] = args;

function resolveSource(input) {
  const abs = path.resolve(String(input));
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) die(`Không tìm thấy thư mục source: ${abs}`);
  const norm = abs.replaceAll('\\', '/');
  for (const other of listProjects()) {
    if (other === name) continue;
    const o = readJson(path.join(projectDir(other), 'project.json'));
    if (o.source && o.source.toLowerCase() === norm.toLowerCase()) {
      die(`Thư mục này đã thuộc dự án "${other}". Một bộ code chỉ gắn với một dự án.`);
    }
  }
  return norm;
}

function describe(project) {
  const dir = projectDir(project);
  const p = readJson(path.join(dir, 'project.json'));
  const guide = fs.existsSync(path.join(dir, 'guide.md'));
  const pages = listPages(project);
  console.log(`\n${p.name}`);
  console.log(`  source : ${p.source || '(chưa gắn — chỉ làm được phần HTML mẫu)'}`);
  console.log(`  guide  : ${guide ? rel(path.join(dir, 'guide.md')) : '(chưa khảo sát)'}${p.basedOn ? `   — cùng basecode với "${p.basedOn}"` : ''}`);
  console.log(`  trang  : ${pages.length ? pages.join(', ') : '(chưa có)'}`);
  if (p.note) console.log(`  ghi chú: ${p.note}`);
}

switch (cmd) {
  case 'add': {
    const dir = projectDir(name);
    if (fs.existsSync(path.join(dir, 'project.json'))) die(`Dự án "${name}" đã tồn tại.`);
    if (flags.from) requireProject(String(flags.from));
    const project = {
      name,
      source: flags.source ? resolveSource(flags.source) : null,
      basedOn: flags.from ? String(flags.from) : null,
      note: flags.note ? String(flags.note) : '',
      created: new Date().toISOString(),
    };
    fs.mkdirSync(path.join(dir, 'pages'), { recursive: true });
    writeJson(path.join(dir, 'project.json'), project);
    console.log(`Đã tạo dự án "${name}" tại ${rel(dir)}`);
    describe(name);
    break;
  }
  case 'source': {
    const dir = requireProject(name);
    const file = path.join(dir, 'project.json');
    const project = readJson(file);
    if (!extra) die('Thiếu thư mục source.');
    const next = resolveSource(extra);
    if (project.source && project.source !== next && fs.existsSync(path.join(dir, 'guide.md'))) {
      console.log(`LƯU Ý: source đổi từ ${project.source}. Guide hiện có viết cho source cũ — cần khảo sát lại.`);
    }
    project.source = next;
    writeJson(file, project);
    describe(name);
    break;
  }
  case 'list': {
    const all = listProjects();
    if (!all.length) console.log('Chưa có dự án nào. Tạo bằng: node pipeline/tools/project.mjs add <dự-án> --source <thư mục source>');
    all.forEach(describe);
    break;
  }
  case 'show':
    requireProject(name);
    describe(name);
    break;
  default:
    die('Lệnh không hợp lệ. Xem phần chú thích đầu file pipeline/tools/project.mjs');
}
