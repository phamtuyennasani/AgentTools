import { normalizeConfig } from '../pipeline/tools/lib.mjs';
import { isCodexEffort, isCodexModelId } from '../pipeline/tools/codex-models.mjs';
import { agentForCodex } from '../pipeline/tools/sync-codex.mjs';
import { AGENTS } from './office-model.mjs';
import { snapshot, commit } from './prompt-store.mjs';
import { listCodexModels } from './codex-models.mjs';

export const claudeChoices = ['inherit', 'haiku', 'sonnet', 'opus', 'fable'];
const ids = new Set(AGENTS.map(a => a.id));
const childIds = [...ids].filter(id => id !== 'orchestrator');
const source = id => '.claude/agents/' + id + '.md';
const error = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

function claudeModel(text) {
  const meta = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)?.[1] ?? '';
  return /^model[ \t]*:[ \t]*(.+)$/m.exec(meta)?.[1].trim() || 'inherit';
}

export function currentModels(root) {
  return Object.fromEntries(childIds.map(id => [id, claudeModel(snapshot(root, source(id)).text)]));
}

// Các tab cùng tải dùng chung tiến trình liệt kê. Có thể yêu cầu làm mới sau khi đổi tài khoản.
export function createModelSettings(root) {
  let pending, cached, expires = 0;
  async function catalog(refresh = false) {
    if (pending) return pending;
    if (!refresh && Date.now() < expires) return cached;
    pending = listCodexModels(root).catch(() => []).then(models => {
      expires = Date.now() + (models.length ? 300000 : 10000);
      cached = models.length ? { models } : {
        models: [], warning: 'Chưa lấy được danh sách model. Kiểm tra Codex CLI và tài khoản đăng nhập rồi thử lại.',
      };
      return cached;
    }).finally(() => { pending = null; });
    return pending;
  }

  async function save(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw error('Thiếu cấu hình.');
    for (const key of ['models', 'codexModels', 'codexEfforts']) {
      if (!(key in body)) continue;
      if (!body[key] || typeof body[key] !== 'object' || Array.isArray(body[key])) throw error('Bảng model không hợp lệ.');
      for (const [id, value] of Object.entries(body[key])) {
        if (!ids.has(id) || (key === 'models' && id === 'orchestrator')) throw error('Agent không hợp lệ.');
        if (key === 'codexModels' && value !== 'inherit' && !isCodexModelId(value)) throw error('Model Codex không hợp lệ.');
        if (key === 'codexEfforts' && value !== 'inherit' && !isCodexEffort(value)) throw error('Mức suy luận không hợp lệ.');
      }
    }
    const file = snapshot(root, 'pipeline/config.json');
    const previous = normalizeConfig(JSON.parse(file.text ?? '{}'));
    const next = normalizeConfig({ ...previous, ...body });
    for (const [id, effort] of Object.entries(body.codexEfforts ?? {})) {
      if (effort !== 'inherit' && !next.codexModels[id]) throw error('Hãy chọn model Codex trước khi đặt mức suy luận.');
    }
    // Bản giao diện cũ chỉ gửi model. Khi đổi model không mang theo mức suy luận cũ.
    if (!body.codexEfforts) {
      for (const id of Object.keys(next.codexEfforts)) {
        if (next.codexModels[id] !== previous.codexModels[id]) delete next.codexEfforts[id];
      }
    }
    // Cho phép giữ hoặc bỏ model đã lưu kể cả khi Codex trên máy này đang ngoại tuyến.
    const changed = Object.entries(next.codexModels).filter(([id, model]) => previous.codexModels[id] !== model ||
      (next.codexEfforts[id] && previous.codexEfforts[id] !== next.codexEfforts[id]));
    if (changed.length) {
      const { models, warning } = await catalog();
      if (!models.length) throw error(warning, 503);
      for (const [id, selected] of changed) {
        const model = models.find(m => m.id === selected);
        if (!model) throw error('Model không có trong danh sách Codex hiện tại. Hãy tải lại danh sách.');
        const effort = next.codexEfforts[id];
        if (effort && !model.efforts?.includes(effort)) {
          throw error('Model ' + selected + ' không hỗ trợ mức suy luận ' + effort + '.');
        }
      }
    }

    // Chuẩn bị toàn bộ nội dung trước khi ghi. Không thay model Claude khi chỉ chỉnh Codex.
    const edits = [], changedAgents = [];
    next.models = {};
    for (const id of childIds) {
      const original = snapshot(root, source(id));
      if (!original.text) throw error('Thiếu định nghĩa agent ' + id + '.', 409);
      const before = claudeModel(original.text);
      const want = body.models?.[id] ?? before;
      if (want !== before && !claudeChoices.includes(want)) throw error('Model Claude Code không hợp lệ.');
      if (want !== 'inherit') next.models[id] = want;
      let text = original.text;
      if (want !== before) {
        const { prefix } = agentForCodex(original.file, text);
        const eol = prefix.includes('\r\n') ? '\r\n' : '\n';
        const head = prefix.replace(/^model[ \t]*:[^\r\n]*\r?\n/gm, '');
        text = head.replace(/\r?\n---(?:\r?\n)+$/, tail =>
          (want === 'inherit' ? '' : eol + 'model: ' + want) + tail) + text.slice(prefix.length);
      }
      const target = snapshot(root, '.codex/agents/' + id + '.toml');
      const { toml } = agentForCodex(original.file, text, next.codexModels[id], next.codexEfforts[id]);
      edits.push([original, text], [target, toml]);
      if (want !== before || target.text !== toml) changedAgents.push(id);
    }
    if (previous.codexModels.orchestrator !== next.codexModels.orchestrator ||
        previous.codexEfforts.orchestrator !== next.codexEfforts.orchestrator) changedAgents.push('orchestrator');
    edits.push([file, JSON.stringify(next, null, 2) + '\n']);
    commit(root, edits);
    return { config: next, models: currentModels(root), codexModels: next.codexModels, codexEfforts: next.codexEfforts, changedAgents };
  }
  return { catalog, save };
}
