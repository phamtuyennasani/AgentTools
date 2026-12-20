#!/usr/bin/env node
// Chụp HTML mẫu và so với ảnh tham chiếu từ Figma.
//
//   node pipeline/tools/check.mjs <dự-án>/<trang> <block>     so một block ở mọi viewport
//   node pipeline/tools/check.mjs <dự-án>/<trang> _page       so cả trang (html/index.html)
//   node pipeline/tools/check.mjs <dự-án>/<trang> <block|_page> [block-khác ...] --site
//        chụp nhiều đích trên cùng trang thật, mở trang một lần ở mỗi viewport
//   node pipeline/tools/check.mjs <dự-án>/<trang> <block> --zoom <viewport>:<y>:<cao>
//        cắt một dải từ kết quả lần chụp gần nhất để nhìn kỹ ở kích thước thật
//
// Thêm --site để chụp trang thật đang chạy (URL đặt bằng state.mjs url) thay cho HTML mẫu.
// Khi đó phần tử của block lấy theo "selector" trong code/<block>.json, mặc định [data-block="<block>"].
//
// Kết quả ghi vào review/<block>/ (HTML mẫu) hoặc test/<block>/ (--site):
//   check.json               tổng hợp: % lệch, kích thước, dải lệch nhiều nhất, lỗi tải file, font, console và JS
//   <viewport>.actual.png    ảnh chụp HTML
//   <viewport>.diff.png      điểm lệch tô đỏ
//   <viewport>.compare.png   Figma | HTML | điểm lệch, đặt cạnh nhau
//   <viewport>.measure.json  số đo thực tế của từng phần tử (font, màu, vị trí, khoảng cách)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import pixelmatch from 'pixelmatch';
import { requirePage, readSpec, readPng, writePng, newPng, crop, pad, sideBySide, readJson, writeJson, readConfig, parseArgs, die, rel } from './lib.mjs';
import { assemble } from './assemble.mjs';

const argv = process.argv.slice(2);
// --site luôn là cờ, không lấy nhầm id của block kế tiếp làm giá trị.
const site = argv.includes('--site');
const { _: [page, ...targets], flags } = parseArgs(argv.filter((arg) => arg !== '--site'));
if (!page || !targets.length) die('Cách dùng: node pipeline/tools/check.mjs <dự-án>/<trang> <block|_page> [block-khác ...] [--site] [--zoom viewport:y:cao]');
if (targets.length > 1 && (!site || flags.zoom)) die('Chỉ đo nhiều block cùng lúc với --site và không dùng --zoom.');

const dir = requirePage(page);
const spec = readSpec(page);
const what = site ? 'Site' : 'HTML';
const jobs = [...new Set(targets)].map((target) => {
  const block = spec.blocks.find((b) => b.id === target);
  if (!block && target !== '_page') die(`Không có block "${target}" trong spec.json`);
  const outDir = path.join(dir, site ? 'test' : 'review', target);
  const refFile = (vp) => path.join(dir, 'spec', 'ref', vp, `${target}.png`);
  const selector = block ? `[data-block="${target}"]` : null;
  return { target, block, outDir, refFile, selector, results: [] };
});

// Ngưỡng lệch: riêng của trang (spec.json) nếu có, không thì lấy cấu hình chung.
const threshold = Number(spec.threshold ?? readConfig().threshold);

if (flags.zoom) {
  const [{ outDir, refFile }] = jobs;
  const [vp, y, h] = String(flags.zoom).split(':');
  if (!spec.viewports.some((v) => v.name === vp)) die(`Không có viewport "${vp}" trong spec.json`);
  const files = [refFile(vp), path.join(outDir, `${vp}.actual.png`), path.join(outDir, `${vp}.diff.png`)];
  for (const f of files) if (!fs.existsSync(f)) die(`Thiếu ${rel(f)} — chạy check trước khi zoom`);
  const yy = Math.max(0, Number(y) || 0);
  const parts = files.map((f) => {
    const png = readPng(f);
    const hh = Math.max(1, Math.min(Number(h) || 400, png.height - yy));
    return yy < png.height ? crop(png, 0, yy, png.width, hh) : newPng(png.width, 1);
  });
  const out = path.join(outDir, `zoom-${vp}-${yy}.png`);
  writePng(out, sideBySide(parts));
  console.log(`Figma | HTML | lệch, dải y=${yy}: ${rel(out)}`);
  process.exit(0);
}

// Đo trong trình duyệt: mọi phần tử có chữ, ảnh, nền, viền hoặc là khung flex/grid.
function measure(root) {
  const base = root.getBoundingClientRect();
  const r = (n) => Math.round(n * 10) / 10;
  const out = [];
  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (out.length >= 400) break;
    const cs = getComputedStyle(el);
    const b = el.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility === 'hidden' || b.width === 0 || b.height === 0) continue;
    const item = {
      el: el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].join('.') : ''),
      rect: { x: r(b.left - base.left), y: r(b.top - base.top), w: r(b.width), h: r(b.height) },
    };
    let keep = el === root;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    if (text) {
      keep = true;
      item.text = text.slice(0, 80);
      item.font = {
        family: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight, lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing, color: cs.color, align: cs.textAlign, transform: cs.textTransform,
      };
    }
    if (el.tagName === 'IMG') {
      keep = true;
      item.img = { src: el.getAttribute('src'), natural: `${el.naturalWidth}x${el.naturalHeight}`, fit: cs.objectFit };
    }
    if (el.tagName.toLowerCase() === 'svg') keep = true;
    const box = {};
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') box.bg = cs.backgroundColor;
    if (cs.backgroundImage !== 'none') box.bgImage = cs.backgroundImage.slice(0, 160);
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none') {
        (box.border ??= {})[side.toLowerCase()] = `${cs[`border${side}Width`]} ${cs[`border${side}Style`]} ${cs[`border${side}Color`]}`;
      }
    }
    if (cs.borderRadius !== '0px') box.radius = cs.borderRadius;
    if (cs.boxShadow !== 'none') box.shadow = cs.boxShadow;
    if (cs.opacity !== '1') box.opacity = cs.opacity;
    if (Object.keys(box).length) {
      keep = true;
      item.box = box;
    }
    if (cs.display.includes('flex') || cs.display.includes('grid')) {
      keep = true;
      item.layout = { display: cs.display, gap: cs.gap, padding: cs.padding };
    } else if (keep && cs.padding !== '0px') item.padding = cs.padding;
    if (keep) out.push(item);
  }
  return out;
}

async function launch() {
  const { chromium } = await import('playwright-core');
  const tries = process.env.PIPELINE_BROWSER
    ? [{ executablePath: process.env.PIPELINE_BROWSER }]
    : [{ channel: 'chrome' }, { channel: 'msedge' }];
  let last;
  for (const opt of tries) {
    try {
      return await chromium.launch({ ...opt, headless: true });
    } catch (e) {
      last = e;
    }
  }
  die('Không mở được Chrome hay Edge. Đặt biến PIPELINE_BROWSER trỏ tới file chạy của trình duyệt. ' + (last?.message || ''));
}

function compare(ref, actual) {
  const width = Math.max(ref.width, actual.width);
  const height = Math.max(ref.height, actual.height);
  // Phần thừa tô hai màu khác nhau để luôn bị tính là lệch.
  const a = pad(ref, width, height, [255, 0, 255]);
  const b = pad(actual, width, height, [0, 255, 0]);
  const diff = newPng(width, height);
  const count = pixelmatch(a.data, b.data, diff.data, width, height, { threshold: 0.1 });
  // Chia dải 100px để chỉ ra chỗ lệch nhiều nhất.
  const bandH = 100;
  const bands = [];
  for (let y0 = 0; y0 < height; y0 += bandH) {
    const h = Math.min(bandH, height - y0);
    let n = 0;
    for (let y = y0; y < y0 + h; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0) n++;
      }
    }
    bands.push({ y: y0, h, pct: +((n / (width * h)) * 100).toFixed(2) });
  }
  const worstBands = bands.filter((x) => x.pct > 0).sort((x, y) => y.pct - x.pct).slice(0, 6);
  return { diff, mismatchPct: +((count / (width * height)) * 100).toFixed(2), worstBands, padded: [a, b] };
}

const warnings = [];
let url;
if (site) {
  url = readJson(path.join(dir, 'state.json')).siteUrl;
  if (!url) die(`Chưa đặt URL của trang trên site. Chạy: node pipeline/tools/state.mjs url ${page} <url>`);
  for (const job of jobs) {
    const codeFile = path.join(dir, 'code', `${job.target}.json`);
    if (!job.block || !fs.existsSync(codeFile)) continue;
    try {
      job.selector = readJson(codeFile).selector || job.selector;
    } catch (e) {
      job.error = `Không đọc được ${rel(codeFile)} — ${e.message}`;
      process.exitCode = 1;
    }
  }
} else {
  const built = assemble(page, jobs[0].block?.id);
  warnings.push(...built.warnings);
  url = pathToFileURL(built.out).href;
}
const origin = site ? new URL(url).origin : null;

// Các lỗi phát sinh trên trang dùng chung cho mọi đích ở đúng viewport đó.
// Chốt sau khi chụp xong để tính cả lỗi xuất hiện trong lúc cuộn và chụp.
function monitor(tab) {
  const errors = [];
  const failedRequests = new Set();
  const external = new Set();
  let blockingRequest = false;
  function failed(resource, status = '') {
    failedRequests.add(status + resource);
    if (site && new URL(resource).origin !== origin) external.add(resource);
    else blockingRequest = true;
  }
  tab.on('requestfailed', (q) => failed(q.url()));
  tab.on('response', (r) => r.status() >= 400 && failed(r.url(), `${r.status()} `));
  tab.on('console', (m) => {
    if (m.type() !== 'error') return;
    // Chromium cũng ghi lỗi mạng vào console. Không tính hai lần lỗi tải
    // tài nguyên bên thứ ba được miễn trên site. console.error của JS vẫn tính.
    const resource = !m.args().length && m.text().startsWith('Failed to load resource:') ? m.location().url : null;
    errors.push({ resource, text: m.text().slice(0, 300) });
  });
  tab.on('pageerror', (e) => errors.push({ text: `pageerror: ${String(e).slice(0, 300)}` }));
  return () => ({
    consoleErrors: errors.filter((e) => !external.has(e.resource)).map((e) => e.text),
    failedRequests: [...failedRequests],
    blockingRequest,
  });
}

// Trang thật có thể giữ kết nối mở mãi (hot reload, thống kê): chờ tối đa 15 giây rồi đi tiếp.
const settle = (tab) => tab.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

async function prepare(tab) {
  try {
    await tab.goto(url, { waitUntil: 'load', timeout: 60000 });
  } catch (e) {
    throw new Error(`Không mở được ${url} — ${String(e.message).split('\n')[0]}${site ? '. Kiểm tra site local đã chạy chưa.' : ''}`);
  }
  await settle(tab);
  await tab.addStyleTag({
    content: '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important;scroll-behavior:auto!important}',
  });
  // Cuộn hết trang để ảnh lazy-load và hiệu ứng theo cuộn kịp chạy.
  await tab.evaluate(async () => {
    const total = document.documentElement.scrollHeight;
    for (let y = 0; y < total; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  await settle(tab);

  // Font: chỉ tính là có khi webfont thật sự được nạp, không phải font thay thế.
  const loaded = await tab.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')))]);
  const wanted = (spec.tokens?.fonts || []).map((f) => f.family);
  return { loaded, notLoaded: wanted.filter((f) => !loaded.includes(f)) };
}

// Playwright cuộn cả các khung cha khi chụp một phần tử. Giữ vị trí
// trước khi chụp để block kế tiếp thấy cùng trạng thái với khi đo riêng.
async function saveScroll(el) {
  return el.evaluateHandle((root) => {
    const positions = [];
    for (let node = root; node; node = node.parentElement || node.getRootNode().host) {
      positions.push([node, node.scrollLeft, node.scrollTop]);
    }
    return positions;
  });
}

async function capture(tab, { block, selector, outDir }, res, restoreScroll) {
  const actualFile = path.join(outDir, `${res.name}.actual.png`);
  const measureFile = path.join(outDir, `${res.name}.measure.json`);
  const el = block ? tab.locator(selector).first() : tab.locator('body');
  if (block && (await el.count()) === 0) {
    res.status = 'fail';
    res.note = `không tìm thấy phần tử ${selector} tại ${url}`;
    return;
  }
  const scroll = restoreScroll && await saveScroll(el);
  try {
    if (block) {
      await el.screenshot({ path: actualFile });
    } else {
      // Cắt đúng chiều cao nội dung: trang ngắn hơn cửa sổ thì không lấy phần trống bên dưới.
      const height = await tab.evaluate(() => Math.ceil(document.body.getBoundingClientRect().bottom + window.scrollY));
      await tab.screenshot({ path: actualFile, fullPage: true, clip: { x: 0, y: 0, width: res.width, height: Math.max(1, height) } });
    }
    writeJson(measureFile, await el.evaluate(measure));
    res.files = { actual: rel(actualFile), measure: rel(measureFile) };
  } finally {
    if (scroll) {
      await scroll.evaluate((positions) => {
        for (const [node, x, y] of positions) {
          if (x !== node.scrollLeft || y !== node.scrollTop) node.scrollTo(x, y);
        }
      });
      await scroll.dispose();
    }
  }
}

function compareCapture({ outDir, refFile }, res, clean) {
  const actual = readPng(res.files.actual);
  res.actualSize = `${actual.width}x${actual.height}`;
  const file = refFile(res.name);
  if (!fs.existsSync(file)) {
    res.status = 'no-ref';
    res.note = `thiếu ${rel(file)}`;
    return;
  }
  const ref = readPng(file);
  const { diff, mismatchPct, worstBands, padded } = compare(ref, actual);
  const diffFile = path.join(outDir, `${res.name}.diff.png`);
  const compareFile = path.join(outDir, `${res.name}.compare.png`);
  writePng(diffFile, diff);
  writePng(compareFile, sideBySide([...padded, diff]));
  res.refSize = `${ref.width}x${ref.height}`;
  res.sizeMatch = ref.width === actual.width && ref.height === actual.height;
  res.mismatchPct = mismatchPct;
  res.worstBands = worstBands;
  res.files.ref = rel(file);
  res.files.diff = rel(diffFile);
  res.files.compare = rel(compareFile);
  res.status = mismatchPct <= threshold && res.sizeMatch && clean ? 'pass' : 'fail';
}

// Lỗi vận hành giữ mã thoát khác 0 nhưng không làm mất báo cáo của các block còn lại.
function measurementError(res, error) {
  res.status = 'fail';
  res.note = error.message.split('\n')[0];
  process.exitCode = 1;
}

async function checkViewport(browser, vp) {
  const active = [];
  for (const job of jobs) {
    const res = { name: vp.name, width: vp.width };
    job.results.push(res);
    if (job.block && !job.block.frames?.[vp.name]) {
      res.status = 'skip';
      res.note = 'block không có ở viewport này';
    } else if (job.error) {
      res.status = 'fail';
      res.note = job.error;
    } else {
      active.push({ job, res });
    }
  }
  if (!active.length) return;
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height || 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  let diagnostics, fonts;
  try {
    const tab = await context.newPage();
    diagnostics = monitor(tab);
    fonts = await prepare(tab);
    for (const [i, { job, res }] of active.entries()) {
      try {
        await capture(tab, job, res, i < active.length - 1);
      } catch (e) {
        measurementError(res, e);
      }
    }
  } finally {
    await context.close();
  }
  const { consoleErrors, failedRequests, blockingRequest } = diagnostics();
  const clean = !blockingRequest && !fonts.notLoaded.length && !consoleErrors.length;
  for (const { job, res } of active) {
    Object.assign(res, { fonts, consoleErrors, failedRequests });
    if (res.status) continue;
    try {
      compareCapture(job, res, clean);
    } catch (e) {
      measurementError(res, e);
    }
  }
}

function report({ target, selector, outDir, results }) {
  const summary = {
    page,
    target,
    source: site ? url : 'html mẫu',
    selector,
    time: new Date().toISOString(),
    threshold,
    pass: results.some((r) => r.status === 'pass') && results.every((r) => r.status === 'pass' || r.status === 'skip'),
    warnings,
    viewports: results,
  };
  const file = path.join(outDir, 'check.json');
  try {
    writeJson(file, summary);
  } catch (e) {
    console.error(`LỖI: Không ghi được ${rel(file)} — ${e.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`\n${page} / ${target}   nguồn: ${site ? url : 'HTML mẫu'}   ngưỡng lệch: ${threshold}%`);
  for (const r of results) {
    if (r.mismatchPct === undefined) {
      console.log(`  [${r.name}] ${r.status.toUpperCase()} — ${r.note}`);
    } else {
      console.log(`  [${r.name}] ${r.status.toUpperCase()}  lệch ${r.mismatchPct}%  Figma ${r.refSize} / ${what} ${r.actualSize}${r.sizeMatch ? '' : '  (KHÁC KÍCH THƯỚC)'}`);
      if (r.worstBands.length) console.log('      dải lệch nhiều nhất: ' + r.worstBands.map((b) => `y=${b.y} ${b.pct}%`).join(', '));
    }
    if (r.failedRequests?.length) console.log('      file không tải được: ' + r.failedRequests.join(', '));
    if (r.fonts?.notLoaded.length) console.log('      font chưa nạp: ' + r.fonts.notLoaded.join(', '));
    for (const error of r.consoleErrors || []) console.log('      lỗi console: ' + error);
  }
  warnings.forEach((w) => console.log('  CẢNH BÁO: ' + w));
  console.log(`  KẾT QUẢ MÁY ĐO: ${summary.pass ? 'ĐẠT' : 'CHƯA ĐẠT'}   chi tiết: ${rel(file)}`);
}

const browser = await launch();
try {
  for (const vp of spec.viewports) await checkViewport(browser, vp);
  for (const job of jobs) report(job);
} catch (e) {
  console.error('LỖI: ' + e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
