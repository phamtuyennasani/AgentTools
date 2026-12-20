#!/usr/bin/env node
// Ghép các mảnh HTML của block vào khung trang để xem được trên trình duyệt.
//
//   node pipeline/tools/assemble.mjs <dự-án>/<trang>            -> html/index.html (mọi block đã có)
//   node pipeline/tools/assemble.mjs <dự-án>/<trang> <block>    -> html/<block>.html (một block)
//
// Agent chỉ viết: html/blocks/<block>.html (mảnh), html/css/<block>.css, html/js/<block>.js.
// Các file html/<block>.html và html/index.html là file sinh ra, không sửa tay.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { requirePage, readSpec, die, rel } from './lib.mjs';

export function assemble(page, blockId = null) {
  const dir = requirePage(page);
  const spec = readSpec(page);
  const html = path.join(dir, 'html');
  const template = fs.readFileSync(path.join(html, '_template.html'), 'utf8');
  for (const mark of ['<!-- @css -->', '<!-- @blocks -->', '<!-- @js -->']) {
    if (!template.includes(mark)) die(`html/_template.html thiếu chỗ đánh dấu ${mark}`);
  }
  if (blockId && !spec.blocks.some((b) => b.id === blockId)) die(`Không có block "${blockId}" trong spec.json`);

  const ids = blockId ? [blockId] : spec.blocks.map((b) => b.id);
  const css = [];
  const parts = [];
  const js = [];
  const missing = [];
  const warnings = [];
  for (const id of ids) {
    const frag = path.join(html, 'blocks', `${id}.html`);
    if (!fs.existsSync(frag)) {
      missing.push(id);
      continue;
    }
    const content = fs.readFileSync(frag, 'utf8');
    if (!content.includes(`data-block="${id}"`)) warnings.push(`${id}: mảnh HTML thiếu thuộc tính data-block="${id}" ở thẻ ngoài cùng`);
    if (/<html|<head|<body/i.test(content)) warnings.push(`${id}: mảnh HTML không được chứa thẻ html/head/body`);
    parts.push(content.trim());
    if (fs.existsSync(path.join(html, 'css', `${id}.css`))) css.push(`<link rel="stylesheet" href="css/${id}.css">`);
    if (fs.existsSync(path.join(html, 'js', `${id}.js`))) js.push(`<script src="js/${id}.js"></script>`);
  }
  if (blockId && missing.length) die(`Chưa có mảnh ${rel(path.join(html, 'blocks', blockId + '.html'))}`);

  const out = path.join(html, blockId ? `${blockId}.html` : 'index.html');
  fs.writeFileSync(
    out,
    template
      .replace('<!-- @css -->', css.join('\n  '))
      .replace('<!-- @blocks -->', parts.join('\n\n'))
      .replace('<!-- @js -->', js.join('\n')),
  );
  return { out, missing, warnings };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { out, missing, warnings } = assemble(process.argv[2], process.argv[3] || null);
  console.log(`Đã ghép: ${rel(out)}`);
  if (missing.length) console.log(`Block chưa có HTML: ${missing.join(', ')}`);
  warnings.forEach((w) => console.log('CẢNH BÁO: ' + w));
}
