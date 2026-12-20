// Các điều kiện và quan hệ phụ thuộc của quy trình lam-trang.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { die, pageDir, readSpec } from './lib.mjs';

export const TRACKS = ['html', 'data', 'code', 'test'];
const prerequisites = {
  'spec-approved': 'analyze',
  'html-base': 'spec-approved',
  backend: 'spec-approved',
  'data-prepare': 'backend',
  'data-enter': 'data-prepare',
  'html-page': 'html-base',
};
const pageTracks = { 'html-page': 'html', 'data-enter': 'data', 'site-page': 'test' };
const downstream = { html: 'code', data: 'code', code: 'test' };

function requireStage(state, stage) {
  if (state.stages[stage] !== 'done') die(`Cần hoàn tất bước ${stage} trước.`);
}

export function checkStage(state, stage, status) {
  if (status === 'pending') return;
  if (prerequisites[stage]) requireStage(state, prerequisites[stage]);
  const track = pageTracks[stage];
  if (!track || status !== 'done') return;
  const missing = state.blocks.filter(b => b[track].status !== 'done');
  if (missing.length) die(`Chưa xong ${track} của ${missing.map(b => b.id).join(', ')}.`);
}

export function checkTransition(state, block, track, status) {
  if (block[track].status === 'escalated' && status !== 'escalated') {
    die(`${block.id}.${track} đã escalated. Chỉ reset khi người dùng đồng ý.`, 2);
  }
  if (status === 'pending') return;
  if (track === 'html') requireStage(state, 'html-base');
  if (track === 'data') {
    // Nhánh data bắt đầu ngay trong lúc cấu hình backend. Từng block được
    // xác nhận nhập xong trước khi đặt data-enter done cho toàn trang.
    const step = status === 'done' ? 'data-enter' : 'backend';
    if (!['doing', 'done'].includes(state.stages[step])) die(`Cần bắt đầu bước ${step} trước.`);
  }
  if (track === 'code' || track === 'test') {
    const required = track === 'code' ? ['html', 'data'] : ['html', 'data', 'code'];
    for (const key of required) {
      if (block[key].status !== 'done') die(`Cần hoàn tất ${block.id}.${key} trước ${track}.`);
    }
  }
  if (track === 'test' && !state.siteUrl) die('Cần đặt URL trang bằng state.mjs url trước khi test.');
}

// Sửa trong cùng một vòng lặp không cấp lại số vòng. Chỉ reset có chủ
// đích hoặc thay đổi spec mới bắt đầu vòng mới. Giữ chốt escalated.
export function invalidate(state, block, track, resetRounds = false) {
  const current = block[track];
  if (current.status !== 'escalated') {
    block[track] = { status: 'pending', round: resetRounds ? 0 : current.round };
  }
  invalidateAfter(state, block, track, resetRounds);
}

export function invalidateAfter(state, block, track, resetRounds = false) {
  if (track === 'html') state.stages['html-page'] = 'pending';
  if (track === 'data' && state.stages['data-enter'] === 'done') state.stages['data-enter'] = 'pending';
  if (track === 'test') state.stages['site-page'] = 'pending';
  if (downstream[track]) invalidate(state, block, downstream[track], resetRounds);
}

export function reopenStage(state, stage) {
  for (const [child, parent] of Object.entries(prerequisites)) {
    if (parent !== stage) continue;
    state.stages[child] = 'pending';
    reopenStage(state, child);
  }
  if (stage === 'html-base' || stage === 'data-enter') {
    const track = stage === 'html-base' ? 'html' : 'data';
    for (const block of state.blocks) invalidate(state, block, track);
  }
}

// Bỏ qua thứ tự khóa JSON, giữ thứ tự các mảng (viewport, block...).
function fingerprint(value) {
  const canonical = JSON.stringify(value, (_, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(k => [k, item[k]]))
      : item);
  return createHash('sha256').update(canonical).digest('hex');
}

function inputs(page) {
  const { blocks, ...common } = readSpec(page);
  const dir = path.join(pageDir(page), 'spec', 'blocks');
  return {
    common: fingerprint(common),
    blocks: blocks.map(block => {
      const file = path.join(dir, block.id + '.md');
      const details = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
      return { id: block.id, name: block.name || block.id, specHash: fingerprint(block), detailsHash: fingerprint(details) };
    }),
  };
}

function matches(block, input) {
  return block?.id === input.id && block.specHash === input.specHash && block.detailsHash === input.detailsHash;
}

export function requireSync(page, state) {
  const spec = inputs(page);
  if (state.commonHash !== spec.common || state.blocks.length !== spec.blocks.length ||
      spec.blocks.some((input, i) => !matches(state.blocks[i], input))) {
    die(`Spec chưa đồng bộ. Chạy node pipeline/tools/state.mjs sync ${page} trước.`);
  }
}

export function syncBlocks(page, state) {
  const spec = inputs(page);
  const old = new Map(state.blocks.map(b => [b.id, b]));
  const sharedChanged = state.commonHash !== spec.common;
  const added = [], changed = [];
  const reordered = spec.blocks.some((input, i) => state.blocks[i]?.id !== input.id);
  state.blocks = spec.blocks.map(input => {
    const block = old.get(input.id);
    old.delete(input.id);
    if (!block) {
      added.push(input.id);
      return { ...input, ...Object.fromEntries(TRACKS.map(t => [t, { status: 'pending', round: 0 }])) };
    }
    if (sharedChanged || !matches(block, input)) {
      changed.push(input.id);
      invalidate(state, block, 'html', true);
      // Thay đổi hình học không làm mất xác nhận nhập dữ liệu.
      if (block.detailsHash !== input.detailsHash) invalidate(state, block, 'data', true);
    }
    return { ...block, ...input };
  });
  const removed = [...old.keys()];
  if (added.length || removed.length || reordered) {
    state.stages['html-page'] = state.stages['site-page'] = 'pending';
    if (state.stages['data-enter'] === 'done') state.stages['data-enter'] = 'pending';
  }
  if (sharedChanged) state.stages['html-base'] = 'pending';
  state.commonHash = spec.common;
  return { added, removed, changed };
}
