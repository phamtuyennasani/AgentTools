#!/usr/bin/env node
// Cắt ảnh tham chiếu từng block từ ảnh cả trang xuất từ Figma.
//
//   node pipeline/tools/refs.mjs <dự-án>/<trang>
//
// Đầu vào:  spec/ref/<viewport>/_page.png  (xuất từ Figma ở tỉ lệ 1x, rộng đúng bằng viewport.width)
//           spec/spec.json: blocks[].frames.<viewport> = { y, height }
// Đầu ra:   spec/ref/<viewport>/<block>.png
import fs from 'node:fs';
import path from 'node:path';
import { requirePage, readSpec, readPng, writePng, crop, die, rel } from './lib.mjs';

const page = process.argv[2];
const dir = requirePage(page);
const spec = readSpec(page);
let problems = 0;

for (const vp of spec.viewports) {
  const pageRef = path.join(dir, 'spec', 'ref', vp.name, '_page.png');
  if (!fs.existsSync(pageRef)) {
    console.log(`[${vp.name}] THIẾU ${rel(pageRef)}`);
    problems++;
    continue;
  }
  const png = readPng(pageRef);
  if (png.width !== vp.width) {
    console.log(`[${vp.name}] SAI KÍCH THƯỚC: _page.png rộng ${png.width}px nhưng viewport là ${vp.width}px. Xuất lại từ Figma ở tỉ lệ 1x.`);
    problems++;
    continue;
  }
  console.log(`[${vp.name}] _page.png ${png.width}x${png.height}`);
  for (const block of spec.blocks) {
    const frame = block.frames?.[vp.name];
    if (!frame) {
      console.log(`  ${block.id}: không có ở viewport này, bỏ qua`);
      continue;
    }
    const y = Math.round(frame.y);
    const h = Math.round(frame.height);
    if (!(h > 0) || y < 0 || y + h > png.height + 1) {
      console.log(`  ${block.id}: SAI TOẠ ĐỘ y=${frame.y} height=${frame.height} (trang cao ${png.height}px)`);
      problems++;
      continue;
    }
    const out = path.join(dir, 'spec', 'ref', vp.name, `${block.id}.png`);
    writePng(out, crop(png, 0, y, png.width, Math.min(h, png.height - y)));
    console.log(`  ${block.id}: y=${y} cao=${h} -> ${rel(out)}`);
  }
}

if (problems) die(`${problems} vấn đề cần sửa trước khi vẽ HTML.`);
console.log('Ảnh tham chiếu đã sẵn sàng.');
