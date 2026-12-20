#!/usr/bin/env node
// Được Claude Code hoặc Codex gọi qua hook mỗi khi một agent con bắt đầu hoặc kết thúc
// (xem .claude/settings.json và .codex/hooks.json).
// Ghi một dòng vào pipeline/events.jsonl để giao diện biết agent nào đang thật sự chạy.
//
//   node pipeline/tools/hook-event.mjs start|stop [claude|codex]      (dữ liệu của hook đọc từ stdin)
//
// Không bao giờ được làm hỏng hay làm chậm việc của agent: không in chữ nào ra, luôn thoát mã 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// AGENT_EVENTS_FILE chỉ dành cho bộ tự kiểm (selftest.mjs), để không ghi sự kiện giả vào file thật.
const file = process.env.AGENT_EVENTS_FILE || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'events.jsonl');
const ev = process.argv[2] === 'stop' ? 'stop' : 'start';
const via = process.argv[3] === 'codex' ? 'codex' : 'claude';

function done() {
  // Codex đòi hook SubagentStop trả JSON ở stdout; một đối tượng rỗng nghĩa là "không can thiệp gì".
  if (via === 'codex' && ev === 'stop') process.stdout.write('{}');
  process.exit(0);
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  try {
    const d = JSON.parse(raw || '{}');
    const agent = d.agent_type || d.subagent_type || d.tool_input?.subagent_type;
    if (agent) {
      const line = JSON.stringify({ t: new Date().toISOString(), ev, agent: String(agent), id: d.agent_id || null, session: d.session_id || null, via });
      fs.appendFileSync(file, line + '\n');
      // Giữ file nhỏ: quá 1 MB thì chỉ để lại 500 dòng cuối.
      if (fs.statSync(file).size > 1_000_000) {
        fs.writeFileSync(file, fs.readFileSync(file, 'utf8').trim().split('\n').slice(-500).join('\n') + '\n');
      }
    }
  } catch {
    // bỏ qua mọi lỗi
  }
  done();
});
process.stdin.on('error', done);
setTimeout(done, 4000).unref();
