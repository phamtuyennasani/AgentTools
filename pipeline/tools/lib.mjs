// Hàm dùng chung cho các công cụ trong pipeline/tools.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { withLock } from './page-lock.mjs';
import { codexSettings } from './codex-models.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PIPELINE = path.resolve(here, '..');
export const PROJECTS = process.env.AGENT_TEST_PROJECTS
  ? path.resolve(process.env.AGENT_TEST_PROJECTS)
  : path.join(PIPELINE, 'projects');
export const CONFIG_FILE = path.join(PIPELINE, 'config.json');

// Cấu hình chung, chỉnh qua giao diện (ui/) hoặc sửa pipeline/config.json.
export const CONFIG_DEFAULTS = { threshold: 1, maxRounds: 3, parallelBlocks: 3, models: {}, codexModels: {}, codexEfforts: {} };

export function readConfig() {
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch {
    // chưa có file hoặc file hỏng: dùng mặc định
  }
  return normalizeConfig(saved);
}

export function normalizeConfig(saved) {
  const { models: codexModels, efforts: codexEfforts } = codexSettings(saved);
  const num = (v, min, max, def) => (Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : def);
  return {
    threshold: num(saved.threshold, 0, 20, CONFIG_DEFAULTS.threshold),
    maxRounds: Math.round(num(saved.maxRounds, 1, 10, CONFIG_DEFAULTS.maxRounds)),
    parallelBlocks: Math.round(num(saved.parallelBlocks, 1, 8, CONFIG_DEFAULTS.parallelBlocks)),
    models: saved.models && typeof saved.models === 'object' ? saved.models : {},
    codexModels, codexEfforts,
  };
}
const NAME = /^[a-z0-9][a-z0-9-]*$/;

export function die(msg, code = 1) {
  console.error('LỖI: ' + msg);
  process.exit(code);
}

// Mỗi dự án là một bộ code riêng: pipeline/projects/<dự-án>/ chứa project.json, guide.md và pages/.
export function projectDir(project) {
  if (!NAME.test(project || '')) {
    die(`Tên dự án không hợp lệ: "${project}". Chỉ dùng a-z, 0-9 và gạch nối, ví dụ: cong-ty-a`);
  }
  return path.join(PROJECTS, project);
}

export function requireProject(project) {
  const dir = projectDir(project);
  if (!fs.existsSync(path.join(dir, 'project.json'))) {
    die(`Chưa có dự án "${project}". Tạo bằng: node pipeline/tools/project.mjs add ${project} --source <thư mục source>`);
  }
  return dir;
}

export function listProjects() {
  if (!fs.existsSync(PROJECTS)) return [];
  return fs.readdirSync(PROJECTS).filter((p) => fs.existsSync(path.join(PROJECTS, p, 'project.json'))).sort();
}

export function listPages(project) {
  const dir = path.join(projectDir(project), 'pages');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((p) => fs.existsSync(path.join(dir, p, 'state.json'))).sort();
}

// Mọi công cụ nhận trang dưới dạng "<dự-án>/<trang>".
export function splitRef(ref) {
  const m = /^([^/\\]+)\/([^/\\]+)$/.exec(ref || '');
  if (!m) die(`Cần chỉ rõ dự án và trang dạng <dự-án>/<trang>, ví dụ: cong-ty-a/trang-chu. Nhận được: "${ref ?? ''}"`);
  return { project: m[1], page: m[2] };
}

export function pageDir(ref) {
  const { project, page } = splitRef(ref);
  if (!NAME.test(page)) {
    die(`Tên trang không hợp lệ: "${page}". Chỉ dùng a-z, 0-9 và gạch nối, ví dụ: trang-chu`);
  }
  return path.join(projectDir(project), 'pages', page);
}

export function requirePage(ref) {
  const { project } = splitRef(ref);
  requireProject(project);
  const dir = pageDir(ref);
  if (!fs.existsSync(path.join(dir, 'state.json'))) {
    die(`Chưa có trang "${ref}". Tạo bằng: node pipeline/tools/state.mjs init ${ref} --figma <url>`);
  }
  return dir;
}

export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// Dùng cho toàn bộ lệnh ghi đồng bộ, kể cả init khi thư mục trang chưa tồn tại.
export function withPageLock(ref, fn) {
  const dir = pageDir(ref);
  requireProject(splitRef(ref).project);
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  return withLock(path.join(path.dirname(dir), `.${path.basename(dir)}.lock`), fn);
}

export function writeJson(file, data) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const json = JSON.stringify(data, null, 2) + '\n';
  const tmp = path.join(dir, `.${randomUUID()}.tmp`);
  const fd = fs.openSync(tmp, 'wx');
  try {
    try {
      fs.writeFileSync(fd, json);
    } finally {
      fs.closeSync(fd);
    }
    // Windows có thể từ chối rename khi giao diện đang mở file để đọc.
    // Chờ ngắn rồi thử lại, luôn giữ bản cũ đến khi thay được bằng bản mới.
    for (let i = 0; ; i++) {
      try {
        fs.renameSync(tmp, file);
        break;
      } catch (err) {
        if (process.platform !== 'win32' || i >= 25 || !['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) throw err;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
      }
    }
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

// Đọc spec.json và kiểm tra các phần bắt buộc.
export function readSpec(page) {
  const file = path.join(requirePage(page), 'spec', 'spec.json');
  if (!fs.existsSync(file)) die(`Chưa có ${path.relative(process.cwd(), file)} (agent phân tích chưa chạy xong)`);
  const spec = readJson(file);
  if (!Array.isArray(spec.viewports) || spec.viewports.length === 0) die('spec.json thiếu "viewports"');
  if (!Array.isArray(spec.blocks) || spec.blocks.length === 0) die('spec.json thiếu "blocks"');
  for (const vp of spec.viewports) {
    if (!/^[a-z0-9-]+$/.test(vp.name || '') || !Number.isInteger(vp.width)) {
      die(`viewport không hợp lệ: ${JSON.stringify(vp)} (cần name dạng a-z0-9- và width là số nguyên)`);
    }
  }
  const seen = new Set();
  for (const b of spec.blocks) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(b.id || '')) die(`id block không hợp lệ: "${b.id}"`);
    if (seen.has(b.id)) die(`id block bị trùng: "${b.id}"`);
    seen.add(b.id);
  }
  return spec;
}

// Tách tham số dòng lệnh: vị trí vào `_`, còn `--khoa gia-tri` hoặc `--co` vào `flags`.
export function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out.flags[a.slice(2)] = true;
      else {
        out.flags[a.slice(2)] = next;
        i++;
      }
    } else out._.push(a);
  }
  return out;
}

// ---- PNG ----

// Đọc PNG và trải nền trắng (Figma xuất nền trong suốt khi frame không có màu nền).
export function readPng(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const d = png.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    if (a < 1) {
      d[i] = Math.round(d[i] * a + 255 * (1 - a));
      d[i + 1] = Math.round(d[i + 1] * a + 255 * (1 - a));
      d[i + 2] = Math.round(d[i + 2] * a + 255 * (1 - a));
      d[i + 3] = 255;
    }
  }
  return png;
}

export function writePng(file, png) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(png));
}

export function newPng(width, height, [r, g, b] = [255, 255, 255]) {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return png;
}

export function crop(png, x, y, w, h) {
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(png, out, x, y, w, h, 0, 0);
  return out;
}

// Đặt ảnh vào khung to hơn, phần thừa tô màu `fill`.
export function pad(png, width, height, fill) {
  if (png.width === width && png.height === height) return png;
  const out = newPng(width, height, fill);
  PNG.bitblt(png, out, 0, 0, png.width, png.height, 0, 0);
  return out;
}

// Ghép nhiều ảnh nằm ngang, cách nhau `gap` px.
export function sideBySide(images, gap = 12) {
  const width = images.reduce((s, p) => s + p.width, 0) + gap * (images.length - 1);
  const height = Math.max(...images.map((p) => p.height));
  const out = newPng(width, height, [40, 40, 40]);
  let x = 0;
  for (const p of images) {
    PNG.bitblt(p, out, 0, 0, p.width, p.height, x, 0);
    x += p.width + gap;
  }
  return out;
}

export const rel = (file) => path.relative(process.cwd(), file).replaceAll('\\', '/');
