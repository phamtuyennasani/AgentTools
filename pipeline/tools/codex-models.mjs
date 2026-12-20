import fs from 'node:fs';
import path from 'node:path';

// Mã model đi vào cả dòng lệnh và tệp TOML. "inherit" chỉ là lựa chọn trên giao diện.
export const isCodexModelId = id => typeof id === 'string' && id !== 'inherit'
  && /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/.test(id);

// Máy chủ còn đối chiếu từng mức với danh sách hỗ trợ của model được chọn.
export const isCodexEffort = value => typeof value === 'string' && value !== 'inherit'
  && /^[a-z][a-z0-9_-]{0,31}$/.test(value);

function codexOverrides(values) {
  return Object.fromEntries(Object.entries(values ?? {}).filter(([agent, id]) =>
    /^[a-z][a-z0-9-]*$/.test(agent) && isCodexModelId(id)));
}

export function codexSettings(config) {
  const models = codexOverrides(config?.codexModels);
  const efforts = Object.fromEntries(Object.entries(config?.codexEfforts ?? {}).filter(([id, effort]) =>
    Object.hasOwn(models, id) && isCodexEffort(effort)));
  return { models, efforts };
}

// Dùng được trong sync-codex trước khi cài các thư viện xử lý ảnh.
export function readCodexSettings(root) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(root, 'pipeline', 'config.json'), 'utf8'));
    return codexSettings(config);
  } catch (error) {
    if (error.code === 'ENOENT') return codexSettings({});
    throw new Error('Không đọc được cấu hình model trong pipeline/config.json.', { cause: error });
  }
}
