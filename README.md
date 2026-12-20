# AgentTools

AgentTools điều phối 9 agent để chuyển thiết kế Figma thành trang web trên mã nguồn của từng dự án. Giao diện **Tây Hồ Cung** cho phép theo dõi tiến độ, xem ảnh so sánh và giao việc cho Codex ngay trên máy.

## Chạy lần đầu trên Windows

1. Cài **Node.js 20 trở lên** kèm npm. Dùng Chrome hoặc Edge có WebGL 2 để xem văn phòng 3D.
2. Tải và giải nén [AgentTools trên GitHub](https://github.com/phamtuyennasani/AgentTools) qua **Code → Download ZIP**, hoặc dùng Git trong PowerShell.

   ```powershell
   git clone https://github.com/phamtuyennasani/AgentTools.git
   Set-Location AgentTools
   ```

3. Mở thư mục chứa `AGENTS.md`, bấm đúp **`cai-dat.cmd`** một lần khi có mạng. Chờ cài đặt thành công.
4. Bấm đúp **`mo-giao-dien.cmd`** và giữ cửa sổ lệnh mở. Truy cập [http://127.0.0.1:4310](http://127.0.0.1:4310), chọn **Hoàng cung → Mô phỏng** để xem thử. Chưa cần tài khoản AI hay dự án. Những lần sau chỉ cần mở `mo-giao-dien.cmd`.

<details>
<summary>Cài và chạy bằng lệnh từ thư mục gốc</summary>

```sh
npm ci --no-audit --no-fund --prefix pipeline/tools
npm ci --no-audit --no-fund --prefix ui
node pipeline/tools/sync-codex.mjs --check
node ui/server.mjs
```

Máy chủ dùng hai cổng liên tiếp trên máy này. Cổng `4310` phục vụ giao diện và `4311` phục vụ tệp dự án. Nếu cổng bận, đặt `$env:UI_PORT = '4410'` trong PowerShell rồi chạy `node ui/server.mjs` và mở [cổng 4410](http://127.0.0.1:4410). Nhấn `Ctrl+C` để dừng.

</details>

## Giao việc thật

Nếu dùng Codex, cài Codex CLI bằng `npm install -g @openai/codex`, đăng nhập bằng `codex login` rồi mở lại giao diện. Trong lần đầu mở `mo-codex.cmd`, kiểm tra và duyệt hai hook trong `/hooks` để giao diện hiển thị hoạt động của agent.

- **Trên giao diện**, chọn dự án rồi mở **Giao việc**. Nút **Gửi điều phối** khởi chạy Codex CLI và có thể sửa tệp trong dự án đã chọn, kể cả khi đang xem mô phỏng. Xem kết quả và trả lời trong **Đã giao**.
- **Trong terminal**, `mo-codex.cmd` mở Codex với quyền ghi vào mã nguồn của mọi dự án đã đăng ký. Khi thêm hoặc đổi thư mục mã nguồn giữa phiên, đóng phiên rồi chạy `.\mo-codex.cmd resume --last` để cập nhật quyền ghi.
- **Với Claude Code**, cài và đăng nhập Claude Code, chạy `claude` tại thư mục gốc rồi dùng **Chép cho Claude** để dán yêu cầu vào phiên chat.

### Dự án đầu tiên

1. Vào **Dự án → Thêm dự án**, đặt tên như `cong-ty-a` và chọn thư mục mã nguồn website. Có thể để trống nếu chỉ làm HTML mẫu.
2. Với dự án đã gắn mã nguồn, yêu cầu khảo sát và duyệt tài liệu `guide.md`.
3. Chọn **Thêm trang**, đặt tên như `trang-chu`, dán liên kết tới đúng frame Figma có `node-id` rồi giao việc. Mỗi trang chỉ dùng một phiên điều phối tại một thời điểm.

| Nhập trong phiên chat | Codex | Claude Code |
| --- | --- | --- |
| Khảo sát dự án đã gắn mã nguồn | `$khao-sat-basecode cong-ty-a` | `/khao-sat-basecode cong-ty-a` |
| Làm tiếp hoặc bắt đầu trang đã tạo | `$lam-trang cong-ty-a trang-chu` | `/lam-trang cong-ty-a trang-chu` |

### Điều kiện cho từng bước

- **Phân tích thiết kế** cần kết nối Figma trong phiên AI, quyền đọc và xuất ảnh, cùng font riêng nếu có.
- **So ảnh** dùng Chrome hoặc Edge. Chạy `node pipeline/tools/selftest.mjs` để kiểm tra bằng dữ liệu tạm. Nếu công cụ không tìm thấy trình duyệt, đặt biến `PIPELINE_BROWSER` trỏ tới tệp thực thi của trình duyệt.
- **Kiểm tra trang thật** cần website và trang quản trị chạy theo hướng dẫn của dự án. Tự đăng nhập và duyệt kế hoạch trước khi nhập dữ liệu.

## Chuyển sang máy khác

GitHub lưu bộ công cụ. Dự án và tiến độ trong `pipeline/projects/`, nhật ký `pipeline/events.jsonl`, lịch sử giao việc và bản sao hướng dẫn trong `ui/.local/` nằm trên từng máy.

Để tiếp tục công việc, dừng các phiên đang chạy, sao chép riêng thư mục `pipeline/projects/<tên-dự-án>/` và chuyển mã nguồn, cơ sở dữ liệu cùng tài nguyên website qua kênh riêng. Trên máy mới, cài lại theo hướng dẫn trên, đăng nhập các dịch vụ, chọn **Dự án → Thư mục source → Đổi** và kiểm tra lại URL trong `guide.md`. Dùng lệnh làm tiếp trang trong phiên mới. Không đưa dữ liệu riêng hoặc thông tin đăng nhập lên GitHub.

Xem [quy tắc điều phối](AGENTS.md) và [cấu trúc tệp, lệnh kiểm tra](pipeline/CONTRACT.md).
