# AgentTools

AgentTools điều phối 9 agent để chuyển thiết kế Figma thành trang web trên mã nguồn của từng dự án. Giao diện **Tây Hồ Cung** cho phép theo dõi tiến độ, xem ảnh so sánh và giao việc cho Codex ngay trên máy.

[Cài đặt trên Windows](#chạy-lần-đầu-trên-windows) · [Chọn model](#chọn-model-cho-từng-agent) · [Bắt đầu dự án đầu tiên](#bắt-đầu-dự-án-đầu-tiên) · [Chuyển sang máy khác](#chuyển-sang-máy-khác)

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

## Chọn model cho từng agent

1. Mở [Cấu hình → Model cho từng agent](http://127.0.0.1:4310/#/config/orchestrator) hoặc bấm vào một cung, mở **Hồ sơ → Chọn model**.
2. Trong cột **Codex**, chọn model cho điều phối và từng agent con. Danh sách được lấy từ Codex CLI trên máy. Để **Mặc định Codex** cho điều phối hoặc **Theo phiên chính** cho agent con nếu bạn muốn dùng thiết lập mặc định.
3. Sau khi chọn model Codex cụ thể, chọn **Mức suy luận** (effort) ngay bên cạnh. Mỗi hàng chỉ hiện những mức model đó hỗ trợ. Ví dụ, nếu cả hai mức đều có trong danh sách, bạn có thể dùng `low` cho điều phối và `high` cho agent kiểm tra dù cả hai dùng cùng model. Chọn **Theo Codex** để bỏ thiết lập riêng.
4. Bấm **Lưu cấu hình**, sau đó giao **Việc mới** hoặc mở lại `mo-codex.cmd`. **Trả lời tiếp** giữ model và mức suy luận điều phối đã chọn ở phiên cũ. Cột **Claude Code** lưu riêng lựa chọn của chín agent con.

Các lựa chọn dùng chung cho mọi dự án trên máy. Nếu danh sách trống, kiểm tra `codex login status`, mở lại máy chủ giao diện sau khi cài CLI và bấm **Thử lại**.

## Bắt đầu dự án đầu tiên

Ví dụ dưới đây dùng dự án `cong-ty-a` và trang `trang-chu`. Thay tên, đường dẫn và liên kết Figma bằng thông tin của bạn. Tên dự án và tên trang dùng chữ thường không dấu, số và dấu gạch nối.

### 1. Tạo dự án

Mở [Dự án](http://127.0.0.1:4310/#/projects), kéo xuống **Thêm dự án** và điền các trường sau.

| Trường | Ví dụ | Cách chọn |
| --- | --- | --- |
| Tên dự án | `cong-ty-a` | Dùng một tên riêng cho mỗi bộ mã nguồn. |
| Thư mục source | `D:\du-an\cong-ty-a` | Bấm **Chọn thư mục**, mở thư mục gốc chứa mã nguồn website rồi bấm **Chọn thư mục này**. |
| Cùng basecode với | **Không, đây là bộ code khác** | Chỉ chọn dự án cũ nếu đã khảo sát và hai dự án dùng chung bộ mã nền. |

Bấm **Thêm dự án**. Giao diện sẽ mở trang chi tiết của `cong-ty-a`.

> **Chỉ có thiết kế Figma?** Để trống **Thư mục source** và chuyển đến bước 3 để làm HTML mẫu. Khi có mã nguồn, mở lại dự án, chọn **Gắn thư mục → Lưu thư mục** rồi thực hiện bước 2 trước khi tích hợp vào website.

### 2. Giao khảo sát mã nguồn

1. Trong trang dự án, bấm **Giao việc** cạnh lệnh khảo sát. Kiểm tra dự án đã chọn là `cong-ty-a` và nội dung đã điền là `$khao-sat-basecode cong-ty-a`.
2. Bấm **Gửi điều phối**. Theo dõi kết quả ở **Giao việc → Đã giao**.
3. Khi khảo sát xong, tải lại trang dự án và bấm **Đọc tài liệu**. Kiểm tra `guide.md`, đặc biệt là các câu hỏi ở mục 10. Mở lại lượt khảo sát trong **Đã giao**, chọn **Trả lời tiếp**, bổ sung thông tin và bấm **Gửi trả lời**. Xác nhận khi tài liệu đã đúng.

### 3. Thêm trang Figma và giao việc

1. Trong Figma, nhấp chuột phải vào frame của toàn trang, chọn **Copy link to selection**. Kiểm tra đường dẫn có `node-id=` để agent đọc đúng frame.
2. Mở **Dự án → cong-ty-a → Thêm trang**. Nhập `trang-chu` vào **Tên trang**, dán **Link Figma** rồi bấm **Thêm trang**.
3. Trên màn hình trang vừa tạo, bấm **Giao việc** cạnh lệnh `$lam-trang cong-ty-a trang-chu`, sau đó bấm **Gửi điều phối**. Agent sẽ dùng liên kết đã lưu ở bước trên.

**Thêm trang** chỉ lưu thông tin. Công việc bắt đầu khi bạn bấm **Gửi điều phối**. Để làm thêm trang khác của cùng website, lặp lại bước 3 trong dự án hiện có.

### 4. Duyệt kết quả và làm tiếp

- Mở **Dự án → cong-ty-a → trang-chu** để theo dõi từng phần của trang (block). Bấm vào một block để xem **Bản phân tích**, ảnh so sánh với Figma và báo cáo khi có.
- Khi thấy **Đang chờ bạn**, bấm **Xem việc đã giao**, chọn lượt mới nhất của `cong-ty-a/trang-chu` rồi bấm **Trả lời tiếp**. Kiểm tra danh sách block, trả lời các câu hỏi và bấm **Gửi trả lời**. Ví dụ “Tôi xác nhận danh sách block. Phần banner dùng ảnh tĩnh. Tiếp tục dựng HTML mẫu.”
- Trước khi nhập dữ liệu vào trang quản trị, bấm **Đọc kế hoạch** và chỉ đồng ý khi đã kiểm tra nội dung. Tự đăng nhập khi cần.
- Nếu phiên cũ đã kết thúc và bạn muốn tiếp tục ở phiên mới, chọn đúng dự án rồi gửi lại `$lam-trang cong-ty-a trang-chu`. Điều phối sẽ đọc tiến độ đã lưu. Mỗi trang chỉ chạy một phiên điều phối tại một thời điểm.

### Nếu dùng cửa sổ chat thay cho giao diện

Sau khi đã tạo dự án và trang, nhập lệnh tương ứng trong phiên Codex hoặc Claude Code mở tại thư mục AgentTools.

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
