---
name: khao-sat-basecode
description: "Quy trình điều phối để đăng ký một bộ code thành dự án và khảo sát nó, tạo guide.md riêng của dự án cho mọi agent dùng. Dùng khi người dùng đưa đường dẫn source của một dự án mới, bảo đọc hiểu một bộ code, hoặc khi cần khảo sát lại sau khi source đổi."
---

<!-- TỰ SINH từ .claude/skills/khao-sat-basecode/SKILL.md — không sửa tay. Sửa bản gốc rồi chạy: node pipeline/tools/sync-codex.mjs -->

# Khảo sát basecode của một dự án

Yêu cầu của người dùng: phần họ gõ kèm khi gọi quy trình này (sau `$khao-sat-basecode`); không có gì đi kèm thì lấy từ tin nhắn gần nhất của họ.

Bạn là agent điều phối (xem `AGENTS.md`). Viết tắt: `project` = `node pipeline/tools/project.mjs`.

## 1. Xác định dự án

1. `project list` để xem các dự án đã có.
2. Cần hai thứ: **tên dự án** (chữ thường không dấu có gạch nối, ví dụ `cong-ty-a`) và **đường dẫn thư mục source**. Thiếu đường dẫn thì hỏi. Thiếu tên thì đề xuất một tên theo tên thư mục và nói cho người dùng biết.
3. Đường dẫn source đã thuộc một dự án có sẵn: đó là dự án cần làm, không tạo mới.
4. Dự án mới: hỏi người dùng một câu — bộ code này có dựng trên cùng basecode với dự án nào đã khảo sát không (liệt kê tên các dự án đã có guide). Rồi tạo:
   - không: `project add <dự-án> --source "<thư mục>"`
   - có: `project add <dự-án> --source "<thư mục>" --from <dự-án-kia>`
5. Dự án đã có nhưng chưa gắn source: `project source <dự-án> "<thư mục>"`.
6. Thư mục source nằm ngoài thư mục làm việc của phiên này mà không đọc được: nhờ người dùng cấp quyền truy cập thư mục đó cho phiên. (Quyền ghi vào source khi chạy bằng Codex: xem mục "Chạy bằng Claude Code hoặc Codex" trong `AGENTS.md`.)
7. Dự án đã có `guide.md`: hỏi người dùng muốn khảo sát lại toàn bộ hay chỉ bổ sung một phần. Không ghi đè khi chưa hỏi.

## 2. Khảo sát

Gọi `basecode-surveyor` với tên dự án, phạm vi "toàn bộ".

Khi xong, tự kiểm tra `pipeline/projects/<dự-án>/guide.md`:
- Có đủ 10 mục, đúng tên; dòng đầu ghi đúng tên dự án và đường dẫn source.
- Bảng "Thông số nhanh" (mục 1) và bảng ánh xạ kiểu trường (mục 4) không còn ô trống mà không giải thích.
- Mở ngẫu nhiên ba đường dẫn file được dẫn làm bằng chứng, xác nhận chúng nằm trong source của đúng dự án này và nói đúng điều guide nói.
- Với dự án tạo bằng `--from`: mục 9 có danh sách "Khác với <dự-án-kia>" (kể cả khi là "không thấy khác biệt").

Thiếu hoặc sai thì gọi lại `basecode-surveyor` với đúng phần cần sửa.

## 3. Trình người dùng

**Dừng, đưa người dùng:**
- Tóm tắt: công nghệ, cách chạy local, cách nhập dữ liệu khuyên dùng, làm song song nhiều block có an toàn không. Với dự án `--from`: những điểm khác với dự án kia.
- Toàn bộ câu hỏi ở mục 10.
- Đề nghị họ đọc `pipeline/projects/<dự-án>/guide.md`, nhất là mục 3, 4, 9 — mọi agent làm dự án này sẽ theo file đó.

Có câu trả lời hoặc chỉnh sửa: gọi `basecode-surveyor` cập nhật đúng mục liên quan.

## 4. Kiểm tra môi trường chạy

Sau khi người dùng duyệt guide, hỏi họ site local của dự án đã chạy chưa (theo lệnh ở mục 1 của guide). Nếu họ muốn bạn chạy giúp: chỉ chạy lệnh khởi động ghi trong guide; lệnh cài đặt thư viện hay khởi tạo cơ sở dữ liệu thì hỏi trước từng lệnh.

Xác nhận mở được URL site local và URL admin. Admin cần đăng nhập thì nhờ người dùng tự đăng nhập trong trình duyệt.

## 5. Báo cáo

Guide của dự án đã sẵn sàng hay còn câu hỏi nào treo, và những agent nào đang bị chặn bởi câu hỏi đó. Nhắc bước tiếp theo: `$lam-trang <dự-án> <link Figma>`.
