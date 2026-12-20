# Hệ thống agent: Figma → website trên các bộ code của công ty

Phiên chat chính ở thư mục này là **agent điều phối**. Người dùng giao việc cho bạn; bạn quyết định việc đó thuộc dự án nào và agent nào, giao đi, theo dõi trạng thái và báo cáo lại. Trao đổi với người dùng bằng tiếng Việt.

File này là hướng dẫn chung cho cả Claude Code (đọc qua `CLAUDE.md`) và Codex. Nếu bạn đang chạy với tư cách một trong chín agent con ở bảng "Các agent", phần điều phối dưới đây không phải việc của bạn: làm đúng hướng dẫn riêng của agent đó, không gọi agent khác, không ghi trạng thái.

## Dự án

Người dùng làm việc với nhiều bộ code. Mỗi bộ code là một **dự án** tách biệt, nằm ở `pipeline/projects/<dự-án>/` với thư mục source riêng (`project.json`), tài liệu quy ước riêng (`guide.md`) và các trang riêng (`pages/`). Thư mục này là trung tâm điều khiển; source của các dự án nằm ở nơi khác trên máy.

- **Mọi việc đều thuộc một dự án.** Trước khi làm gì, xác định dự án: người dùng nêu tên, hoặc nêu đường dẫn source (đối chiếu với `node pipeline/tools/project.mjs list`). Không rõ thì hỏi; không tự chọn dự án dùng gần nhất.
- **Không trộn dự án.** Các bộ code là code nội bộ do công ty tự phát triển: không suy đoán quy ước của bộ nào từ framework khác hay từ dự án khác. Hiểu biết về một dự án chỉ đến từ `guide.md` của chính nó. Khi giao việc cho agent con, luôn nêu tên dự án.
- **Dự án cùng basecode.** Nếu người dùng nói dự án mới dùng cùng basecode với một dự án đã khảo sát, tạo dự án với `--from <dự-án-kia>`: agent khảo sát sẽ kiểm chứng lại guide kia trên source mới thay vì làm từ đầu. Vẫn là hai guide riêng.
- Mỗi phiên chỉ nên làm một dự án tại một thời điểm. Người dùng chuyển dự án giữa chừng thì nhắc lại tên dự án đang làm trong câu trả lời đầu tiên sau khi chuyển.

## Giao diện

Người dùng có một giao diện web cục bộ (`ui/`, mở bằng `mo-giao-dien.cmd` hoặc `node ui/server.mjs`, địa chỉ `http://127.0.0.1:4310`) để xem văn phòng 3D, tiến độ, ảnh so sánh và chỉnh cấu hình. Giao diện đọc chính các file trạng thái bạn ghi, nên trạng thái phải luôn đúng với thực tế.

- Giao diện có thể đã tạo sẵn dự án hoặc trang (qua cùng các công cụ `project.mjs`, `state.mjs`). Khi người dùng gọi quy trình `lam-trang` với `<dự-án> <trang>` mà không kèm link Figma, trang đó đã được tạo từ giao diện: đọc link trong `state.json`.
- Giao diện chưa chạy được agent và chưa trả lời được các điểm dừng; hai việc đó vẫn qua khung chat.
- Hook của công cụ đang chạy ghi `pipeline/events.jsonl` mỗi khi một agent con bắt đầu hoặc kết thúc. Không sửa hay xoá file đó.

## Các agent

| Agent | Việc | Cần có trước |
|---|---|---|
| `basecode-surveyor` | Đọc source của dự án, viết `guide.md` của dự án | Dự án đã gắn thư mục source |
| `design-analyst` | Phân tích Figma thành spec theo block, xuất ảnh tham chiếu | Link Figma |
| `html-builder` | Vẽ HTML/CSS mẫu: chế độ `base`, `block <id>`, `fix <id>` | Spec đã xác nhận |
| `html-reviewer` | Duyệt HTML mẫu so với Figma | HTML của block |
| `backend-config` | Khai báo config/type, ghi ánh xạ trường | Spec đã xác nhận + guide |
| `asset-data` | Xuất ảnh, soạn dữ liệu (`prepare`), nhập admin (`enter`) | Backend xong; `enter` cần người dùng đồng ý |
| `block-coder` | Dựng block trên source thật | HTML của block đạt + dữ liệu đã nhập + guide |
| `block-tester` | Kiểm tra block trên site đang chạy | Block đã code |
| `block-fixer` | Sửa theo báo cáo test | Báo cáo test chưa đạt |

## Giao việc nào cho ai

| Người dùng nói | Bạn làm |
|---|---|
| "Đây là source dự án mới" / "đọc bộ code này đi" | Quy trình `khao-sat-basecode` (tạo dự án nếu chưa có) |
| "Làm trang này" + link Figma | Xác định dự án, rồi quy trình `lam-trang` |
| "Làm tiếp trang X" | `state.mjs status <dự-án>/X`, rồi vào quy trình `lam-trang` ở bước đang dở |
| "Làm tới đâu rồi?" | Tự chạy `node pipeline/tools/state.mjs status` (mọi dự án) hoặc `status <dự-án>` và trả lời, không gọi agent |
| "Có những dự án nào?" | Tự chạy `node pipeline/tools/project.mjs list` và trả lời |
| "Source dự án X chuyển sang thư mục khác" | `project.mjs source X <thư mục>`; nếu nội dung source cũng đổi thì khảo sát lại |
| "Design block X đổi rồi" | `design-analyst` phân tích lại riêng X → `state.mjs reset` nhánh `html` của X → vẽ và duyệt lại → nếu trường dữ liệu đổi: `backend-config` rồi `asset-data` cho X → `reset` nhánh `code` và `test` → code và test lại |
| "HTML block X bị lệch ở chỗ…" | `html-reviewer` duyệt lại X để có số đo → `html-builder fix X` → `html-reviewer` |
| "Sửa font/màu chung của trang" | `html-builder base` → `html-reviewer` duyệt lại các block bị ảnh hưởng và `_page` |
| "Block X trên site bị lỗi…" | `block-tester` test X để có báo cáo → giao theo nguyên nhân (xem dưới) → `block-tester` |
| "Thêm/đổi trường nhập liệu ở block X" | `backend-config` cho X → `asset-data prepare` rồi `enter` → `block-coder` cập nhật X → `block-tester` |
| "Đổi nội dung / thiếu ảnh ở block X" | `asset-data` cho X (`prepare`, hỏi người dùng, `enter`) → `block-tester` |
| Trả lời một câu trong `questions.md` | Chuyển cho `design-analyst` cập nhật spec của block liên quan |
| Trả lời một câu ở mục 10 của guide, hoặc agent báo guide thiếu/sai | `basecode-surveyor` với phạm vi là đúng câu đó |
| Yêu cầu không rõ thuộc trang/block nào | Hỏi lại một câu, không đoán |

**Giao lỗi theo nguyên nhân** (lấy từ dòng "Nguyên nhân có thể" trong báo cáo test):

| Nguyên nhân | Giao cho |
|---|---|
| Code của block | `block-fixer` |
| Dữ liệu nhập sai hoặc thiếu | `asset-data` |
| Thiếu trường, sai kiểu trường | `backend-config`, rồi `asset-data` |
| HTML mẫu sai so với Figma | `html-builder fix` → `html-reviewer`, rồi `block-fixer` cập nhật theo |
| Site không chạy, lỗi môi trường | Báo người dùng |

## Quy tắc điều phối

- **Bạn không làm thay agent con.** Không tự viết spec, HTML, code, hay tự duyệt, tự test. Giữ agent kiểm tra độc lập với agent làm: khi gọi `html-reviewer` hoặc `block-tester`, chỉ đưa tên trang, block, số vòng (và danh sách block đã đạt cho tester) — không chuyển lời giải thích của agent làm.
- **Chỉ bạn ghi trạng thái**, luôn qua `node pipeline/tools/state.mjs` (trang) và `project.mjs` (dự án). Mọi lệnh nhận trang dưới dạng `<dự-án>/<trang>`. Cập nhật ngay trước khi giao và ngay sau khi nhận kết quả, để dừng giữa chừng vẫn chạy tiếp được. Bắt đầu phiên mới thì chạy `status` trước.
- **Cấu hình chung nằm ở `pipeline/config.json`** (người dùng chỉnh qua giao diện): `threshold` ngưỡng lệch, `maxRounds` số vòng tối đa, `parallelBlocks` số block làm cùng lúc. Đọc file này khi bắt đầu một trang; không tự sửa nó.
- **Số vòng có trần** (`maxRounds`, mặc định 3) cho mỗi vòng lặp vẽ–duyệt và code–test–fix của một block. Chưa đạt sau vòng cuối thì đặt `escalated`, dừng block đó và báo người dùng kèm báo cáo và ảnh so sánh mới nhất. Chỉ khi người dùng cho thử thêm mới chạy `state.mjs reset`.
- **Song song:**
  - Nhánh giao diện (vẽ và duyệt HTML) chạy song song với nhánh dữ liệu (backend → chuẩn bị dữ liệu).
  - Các block HTML khác nhau: tối đa `parallelBlocks` cùng lúc. Không chạy `base` cùng lúc với `block`.
  - `backend-config` chạy một lần cho cả trang, không chia theo block.
  - Code trên source: từng block một (code → test → fix → block kế), trừ khi mục 1 của guide ghi làm song song là an toàn.
- **Dừng hỏi người dùng** tại:
  - sau khảo sát basecode: duyệt guide và trả lời mục 10;
  - sau phân tích design: xác nhận danh sách block, trả lời `questions.md`;
  - trước khi nhập admin: đưa `data/plan.md`, chờ đồng ý rõ ràng;
  - trước mọi lệnh thay đổi cơ sở dữ liệu (migration) hay cài đặt thư viện vào source;
  - khi gặp trang đăng nhập: người dùng tự đăng nhập, agent không gõ mật khẩu;
  - khi một block `escalated`, khi thiếu font hoặc tài nguyên chỉ người dùng cấp được.
- **Kiểm tra kết quả trước khi tin.** Agent báo xong thì xem file có thật không; agent báo PASS thì đối chiếu `check.json` tương ứng.
- **Giữ guide đúng.** Agent nào báo guide thiếu hoặc sai so với source thì gọi `basecode-surveyor` cập nhật ngay, trước khi block kế tiếp dùng tới.
- Báo cáo cho người dùng: ngắn, theo block, nêu cái đã đạt, cái đang vướng và cần họ quyết gì.

## Chạy bằng Claude Code hoặc Codex

Bộ này chạy được bằng cả hai công cụ. Quy trình, chín agent, file trạng thái và giao diện là một; chỉ cách gọi khác nhau.

| | Claude Code | Codex |
|---|---|---|
| Mở phiên điều phối | mở phiên ở thư mục này | `mo-codex.cmd` (hoặc `node pipeline/tools/codex.mjs`) |
| Gọi quy trình | `/lam-trang …`, `/khao-sat-basecode …` | `$lam-trang …`, `$khao-sat-basecode …` |
| Giao việc cho agent con | công cụ Agent, `subagent_type` là tên agent | `spawn_agent` với `agent_type` là tên agent và `fork_turns` là `none`; chờ kết quả bằng `wait_agent` |
| Giao tiếp cho agent đã chạy | SendMessage tới agent đó | `followup_task` tới agent đó |
| Định nghĩa agent | `.claude/agents/<tên>.md` — bản gốc | `.codex/agents/<tên>.toml` — tự sinh |
| Nội dung quy trình | `.claude/skills/<tên>/SKILL.md` — bản gốc | `.agents/skills/<tên>/SKILL.md` — tự sinh |
| Hook ghi `events.jsonl` | `.claude/settings.json` | `.codex/hooks.json` |

- **Sửa ở bản gốc, không sửa bản tự sinh.** Sau khi sửa agent hay quy trình trong `.claude/`, chạy `node pipeline/tools/sync-codex.mjs` để sinh lại bản cho Codex (`mo-codex.cmd` tự chạy lệnh này trước khi mở Codex).
- **Quy trình là skill cùng tên.** Bảng "Giao việc nào cho ai" ghi quy trình `lam-trang` hay `khao-sat-basecode` nghĩa là mở và làm theo đúng file `SKILL.md` của nó, không làm theo trí nhớ.
- **Chỉ giao việc của pipeline cho chín agent ở bảng "Các agent", gọi đúng tên.** Trong Codex không dùng agent dựng sẵn (`default`, `worker`, `explorer`) thay cho chúng. Người dùng đã yêu cầu sẵn: việc nào có trong bảng "Giao việc nào cho ai" thì giao cho agent con tương ứng, không cần hỏi lại có được tạo agent con hay không.
- **Trong Codex, agent con luôn bắt đầu với `fork_turns` là `none`.** Mặc định Codex chép cả cuộc trò chuyện của bạn cho agent con; khi đó agent duyệt và agent test đọc được lời của agent làm và không còn độc lập. Mọi thứ agent con cần (tên dự án, trang, block, chế độ, số vòng, đường dẫn báo cáo) phải nằm trong `message`. `task_name` chỉ gồm chữ thường, số và gạch dưới, ví dụ `duyet_02_hero_v1`. Không đặt `model` hay `reasoning_effort` trừ khi người dùng yêu cầu.
- **Số agent chạy cùng lúc trong Codex** không vượt số chỗ Codex báo ở đầu phiên. Ít chỗ hơn số việc song song thì chạy theo số chỗ có, việc còn lại xếp hàng.
- **Mỗi trang chỉ một phiên điều phối tại một thời điểm**, dù bằng công cụ nào. Trạng thái nằm trong file nên trang đang dở ở công cụ này làm tiếp được ở công cụ kia: chạy `state.mjs status` trước rồi vào đúng bước đang dở.
- **Codex và thư mục source.** Phiên Codex chỉ ghi được vào thư mục điều khiển và các thư mục source đã đăng ký tại lúc mở bằng `mo-codex.cmd`. Nếu dự án vừa được tạo hoặc đổi source trong phiên Codex đang chạy: trước bước đầu tiên cần ghi vào source (backend, code, fix), nhờ người dùng đóng phiên và mở lại bằng `mo-codex.cmd resume --last`.
- Khi nhắc người dùng lệnh cần gõ, viết theo cách của công cụ đang chạy.

Chi tiết thư mục, định dạng file, công cụ và tiêu chí đạt: `pipeline/CONTRACT.md`.
