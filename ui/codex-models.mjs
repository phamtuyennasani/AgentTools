import { createInterface } from 'node:readline';
import { isCodexEffort, isCodexModelId } from '../pipeline/tools/codex-models.mjs';
import { launchCodex } from './dispatch.mjs';

// Chỉ đọc danh mục qua stdio. Không tạo thread, không gửi prompt và không trả log của CLI về trình duyệt.
export async function listCodexModels(root, { startProcess, timeoutMs = 10000 } = {}) {
  const failed = 'Không đọc được danh sách model từ Codex.';
  let child;
  try {
    child = launchCodex(root, ['app-server', '--listen', 'stdio://'], startProcess);
  } catch {
    throw new Error(failed);
  }
  return new Promise((resolve, reject) => {
    const models = new Map(), seen = new Set();
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    let id = 1, ended = false;
    const timer = setTimeout(() => finish('Hết thời gian chờ danh sách model từ Codex.'), timeoutMs);
    function finish(error) {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      lines.close();
      child.stdin.end();
      if (child.exitCode == null && child.signalCode == null) child.kill();
      if (error) reject(new Error(error));
      else resolve([...models.values()]);
    }
    const fail = () => finish(failed);
    child.on('error', fail);
    child.once('close', fail);
    child.stdin.on('error', fail);
    child.stdout.on('error', fail);
    child.stderr.on('error', fail);
    child.stderr.resume();
    lines.on('error', fail);
    const send = request => child.stdin.write(JSON.stringify(request) + '\n');
    function page(cursor) {
      send({ id: ++id, method: 'model/list', params: { includeHidden: false, cursor } });
    }
    lines.on('line', line => {
      if (ended) return;
      let reply;
      try { reply = JSON.parse(line); } catch { return; }
      if (reply?.id !== id || reply.method) return;
      if (reply.error || !reply.result) return fail();
      if (id === 1) {
        send({ method: 'initialized', params: {} });
        return page(null);
      }
      const { data, nextCursor } = reply.result;
      if (!Array.isArray(data)) return fail();
      for (const model of data) {
        const key = model?.model || model?.id;
        if (!isCodexModelId(key) || model.hidden || models.has(key)) continue;
        const label = typeof model.displayName === 'string' ? model.displayName.trim() : '';
        const supported = Array.isArray(model.supportedReasoningEfforts) ? model.supportedReasoningEfforts : [];
        const efforts = [...new Set(supported.map(item => item?.reasoningEffort).filter(isCodexEffort))];
        const defaultEffort = isCodexEffort(model.defaultReasoningEffort) ? model.defaultReasoningEffort : null;
        models.set(key, { id: key, label: label || key, efforts, defaultEffort });
      }
      if (nextCursor == null || nextCursor === '') return finish();
      if (typeof nextCursor !== 'string' || seen.has(nextCursor)) return fail();
      seen.add(nextCursor);
      page(nextCursor);
    });
    send({ id, method: 'initialize', params: { clientInfo: { name: 'office_ui', title: 'Agent Office', version: '1.0' } } });
  });
}
