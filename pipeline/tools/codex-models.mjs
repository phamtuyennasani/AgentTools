import fs from 'node:fs';
import path from 'node:path';

// Mã model đi vào cả dòng lệnh và tệp TOML. "inherit" chỉ là lựa chọn trên giao diện.
export const isCodexModelId = id => typeof id === 'string' && id !== 'inherit'
  && /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/.test(id);

export function codexOverrides(values) {
  return Object.fromEntries(Object.entries(values ?? {}).filter(([agent, id]) =>
    /^[a-z][a-z0-9-]*$/.test(agent) && isCodexModelId(id)));
}

// Dùng được trong sync-codex trước khi cài các thư viện xử lý ảnh.
export function readCodexModels(root) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(root, 'pipeline', 'config.json'), 'utf8'));
    return codexOverrides(config.codexModels);
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error('Không đọc được cấu hình model trong pipeline/config.json.', { cause: error });
  }
}
