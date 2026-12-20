// Phạm vi công việc theo AGENTS.md và .claude/agents/. Đây là mô tả vai trò trên giao diện.
import fs from 'node:fs';
import path from 'node:path';
import { PIPELINE, PROJECTS, listProjects, listPages } from '../pipeline/tools/lib.mjs';

const profiles = {
  orchestrator: {
    skills: [
      'Phân công theo dự án, trang và block',
      'Theo dõi tiến độ và số vòng duyệt',
      'Chuyển lỗi cho đúng người xử lý',
    ],
    permissions: [
      'Giao việc cho chín agent chuyên trách',
      'Cập nhật trạng thái dự án và trang',
      'Chờ bạn duyệt trước khi nhập admin, đổi cơ sở dữ liệu hoặc cài thư viện',
    ],
  },
  'design-analyst': {
    skills: [
      'Chia trang Figma thành các block',
      'Đo bố cục, kiểu chữ và màu ở từng cỡ màn hình',
      'Xác định các trường nội dung cần nhập',
    ],
    permissions: [
      'Đọc thiết kế và xuất ảnh tham chiếu từ Figma',
      'Chỉ ghi vào thư mục spec của trang được giao',
    ],
  },
  'html-builder': {
    skills: [
      'Dựng khung trang và thiết lập phông chữ',
      'Viết HTML, CSS và tương tác cho từng block',
      'Sửa chỗ lệch theo báo cáo duyệt',
    ],
    permissions: [
      'Chỉ sửa khung và CSS chung khi được giao dựng khung',
      'Khi làm block, chỉ sửa tệp và tài nguyên riêng của block đó',
      'Chạy công cụ so ảnh để tự kiểm tra',
    ],
  },
  'html-reviewer': {
    skills: [
      'So ảnh HTML mẫu với Figma',
      'Đối chiếu số đo, nội dung và tương tác',
      'Chỉ rõ vị trí và mức độ sai lệch',
    ],
    permissions: [
      'Đánh giá độc lập từng block hoặc cả trang',
      'Chỉ ghi kết quả vào thư mục review',
      'Không chỉnh sửa HTML mẫu',
    ],
  },
  'basecode-surveyor': {
    skills: [
      'Lần theo dữ liệu từ admin đến giao diện',
      'Xác định quy ước tổ chức mã nguồn',
      'Ghi lại cách chạy và kiểm tra dự án',
    ],
    permissions: [
      'Chỉ đọc mã nguồn của dự án được giao',
      'Chỉ ghi tài liệu guide.md của dự án',
      'Không cài đặt hoặc thay đổi cơ sở dữ liệu',
    ],
  },
  'backend-config': {
    skills: [
      'Chọn kiểu dữ liệu cho từng trường',
      'Khai báo trường trên biểu mẫu admin',
      'Ghi cách đọc từng trường trong giao diện',
    ],
    permissions: [
      'Sửa cấu hình theo thiết kế đã duyệt',
      'Kiểm tra biểu mẫu mà không nhập dữ liệu',
      'Chờ bạn đồng ý trước khi đổi cấu trúc cơ sở dữ liệu',
    ],
  },
  'asset-data': {
    skills: [
      'Xuất ảnh và biểu tượng từ Figma',
      'Lập kế hoạch nhập nội dung theo từng trường',
      'Đối chiếu dữ liệu sau khi lưu',
    ],
    permissions: [
      'Khi chuẩn bị, chỉ ghi vào thư mục data',
      'Chỉ nhập vào admin sau khi bạn duyệt kế hoạch',
      'Chỉ dùng môi trường local hoặc staging của dự án',
      'Để bạn tự đăng nhập admin',
      'Không xoá dữ liệu hoặc ghi đè thiết lập chung',
    ],
  },
  'block-coder': {
    skills: [
      'Chuyển HTML đã duyệt thành giao diện trên mã nguồn thật',
      'Hiển thị nội dung từ admin',
      'Xử lý trường trống và danh sách thay đổi độ dài',
    ],
    permissions: [
      'Dựng block đã đạt HTML và có đủ dữ liệu',
      'Chỉ sửa tệp dùng chung khi cần và ghi lại thay đổi',
      'Chạy lệnh build và tự kiểm tra trên site',
    ],
  },
  'block-tester': {
    skills: [
      'So trang đang chạy với Figma và HTML mẫu',
      'Kiểm tra nguồn dữ liệu và lỗi trình duyệt',
      'Phát hiện lỗi mới ở các block đã đạt',
    ],
    permissions: [
      'Kiểm tra độc lập từng block hoặc cả trang',
      'Chỉ ghi kết quả vào thư mục test',
      'Không chỉnh sửa mã nguồn',
    ],
  },
  'block-fixer': {
    skills: [
      'Tái hiện lỗi trong báo cáo kiểm tra',
      'Tìm nguyên nhân và sửa lỗi trong mã nguồn',
      'Kiểm tra lại các block bị ảnh hưởng',
    ],
    permissions: [
      'Chỉ sửa phần mã liên quan đến lỗi đã xác minh',
      'Báo điều phối khi lỗi thuộc dữ liệu, cấu hình hoặc HTML mẫu',
      'Không sửa báo cáo, thiết kế hoặc ảnh tham chiếu',
    ],
  },
};

const eventsFile = process.env.AGENT_EVENTS_FILE || path.join(PIPELINE, 'events.jsonl');
const name = /^[a-z0-9][a-z0-9-]*$/;
const limit = 20;

function lines(file) {
  try {
    return fs.readFileSync(file, 'utf8').split(/\r?\n/);
  } catch {
    return [];
  }
}

function isoTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(value)) return;
  const date = new Date(value);
  if (Number.isFinite(date.getTime())) return date.toISOString();
}

// Hook chỉ cho biết phiên bắt đầu hay kết thúc. Không có kết quả, trang hay dự án.
function sessions(id) {
  const history = [];
  for (const line of lines(eventsFile)) {
    if (!line) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue; // Hook có thể đang ghi dở dòng cuối.
    }
    if (event?.agent !== id || !['start', 'stop'].includes(event.ev)) continue;
    const time = isoTime(event.t);
    if (!time) continue;
    const label = event.ev === 'start' ? 'Bắt đầu phiên' : 'Kết thúc phiên';
    // Các dòng trước khi hỗ trợ Codex không có trường via.
    const via = event.via ?? 'claude';
    const detail = via === 'codex' ? 'Codex' : via === 'claude' ? 'Claude Code' : 'Nhật ký phiên';
    history.push({ time, label, detail });
  }
  return history;
}

const stages = {
  analyze: ['design-analyst', 'Phân tích Figma'],
  'spec-approved': ['orchestrator', 'Xác nhận thiết kế'],
  'html-base': ['html-builder', 'Dựng khung HTML'],
  'html-page': ['html-reviewer', 'Duyệt HTML cả trang'],
  backend: ['backend-config', 'Cấu hình trường nhập liệu'],
  'data-prepare': ['asset-data', 'Chuẩn bị ảnh và nội dung'],
  'data-enter': ['asset-data', 'Nhập dữ liệu vào admin'],
  'site-page': ['block-tester', 'Kiểm tra toàn trang trên site'],
};
const statuses = {
  doing: 'Đang làm', review: 'Đang kiểm tra', changes: 'Cần sửa', done: 'Đã xong', escalated: 'Chờ bạn quyết định',
};
// Theo quy trình lam-trang, test changes có thể do dữ liệu, cấu hình, HTML hoặc code.
// Mốc này chỉ xác nhận kết quả kiểm tra, chưa cho biết ai nhận sửa.
const blockSteps = {
  'html doing': ['html-builder', 'Dựng HTML mẫu'],
  'html changes': ['html-builder', 'Dựng HTML mẫu'],
  'html review': ['html-reviewer', 'Duyệt HTML mẫu'],
  'html done': ['html-reviewer', 'Duyệt HTML mẫu'],
  'html escalated': ['html-reviewer', 'Duyệt HTML mẫu'],
  'data doing': ['backend-config', 'Cấu hình trường nhập liệu'],
  'data done': ['asset-data', 'Nhập dữ liệu vào admin'],
  'code doing': ['block-coder', 'Dựng block trên site'],
  'code done': ['block-coder', 'Dựng block trên site'],
  'test review': ['block-tester', 'Kiểm tra block trên site'],
  'test changes': ['block-tester', 'Kiểm tra block trên site'],
  'test done': ['block-tester', 'Kiểm tra block trên site'],
  'test escalated': ['block-tester', 'Kiểm tra block trên site'],
};

// Chỉ đọc phần lệnh do state.mjs ghi. Không đưa URL, ghi chú hoặc nội dung tự do ra hồ sơ.
function pageHistory(id, project, page) {
  const history = [];
  for (const line of lines(path.join(PROJECTS, project, 'pages', page, 'log.txt'))) {
    const [rawTime, cmd, key, arg, value] = line.split(/\s+/, 5);
    let step, status, block;
    if (cmd === 'set' && name.test(key)) {
      block = key;
      step = blockSteps[`${arg} ${value}`];
      status = value;
    } else if (cmd === 'stage' && Object.hasOwn(stages, key)) {
      step = stages[key];
      status = arg;
    }
    if (!step || !Object.hasOwn(statuses, status)) continue;
    const [owner, action] = step;
    if (id !== 'orchestrator' && id !== owner) continue;
    const time = isoTime(rawTime);
    if (!time) continue;
    const isUpdate = id === 'orchestrator' && id !== owner;
    const label = isUpdate ? 'Cập nhật tiến độ' : action;
    const detail = [`${project}/${page}`, block, isUpdate && action, statuses[status]].filter(Boolean).join(' · ');
    history.push({ time, label, detail, project });
  }
  return history;
}

export function agentRecords(id) {
  if (typeof id !== 'string' || !Object.hasOwn(profiles, id)) return null;
  const history = sessions(id);
  for (const project of listProjects().filter(p => name.test(p))) {
    for (const page of listPages(project).filter(p => name.test(p))) {
      history.push(...pageHistory(id, project, page));
    }
  }
  history.reverse().sort((a, b) => b.time.localeCompare(a.time));
  return { ...profiles[id], history: history.slice(0, limit) };
}
