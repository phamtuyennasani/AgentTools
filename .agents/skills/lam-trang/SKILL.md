---
name: lam-trang
description: "Quy trình điều phối đầy đủ để chuyển một trang Figma thành trang chạy thật trên basecode - phân tích, vẽ và duyệt HTML mẫu, cấu hình backend, nhập dữ liệu admin, code từng block, test và fix. Dùng khi người dùng đưa link Figma và muốn làm một trang mới, hoặc muốn chạy tiếp một trang đang dở."
---

<!-- TỰ SINH từ .claude/skills/lam-trang/SKILL.md — không sửa tay. Sửa bản gốc rồi chạy: node pipeline/tools/sync-codex.mjs -->

# Làm một trang từ Figma

Yêu cầu của người dùng: phần họ gõ kèm khi gọi quy trình này (sau `$lam-trang`); không có gì đi kèm thì lấy từ tin nhắn gần nhất của họ.

Bạn là agent điều phối (xem `AGENTS.md`). Làm lần lượt các bước dưới đây. Mọi lệnh chạy từ thư mục điều khiển (nơi có `AGENTS.md`), không phải từ thư mục source của dự án. Viết tắt: `state` = `node pipeline/tools/state.mjs`, `project` = `node pipeline/tools/project.mjs`.

Mỗi lần gọi agent con, luôn đưa cả tên dự án và tên trang.

```
1 Phân tích ──► 2 Khung trang ──► 3 Vẽ + duyệt HTML ──► 4 Duyệt cả trang HTML ─┐
                     │                                                         ├─► 7 Code–Test–Fix ─► 8 Test cả trang ─► 9 Báo cáo
                     └──────────► 5 Backend ──► 6 Chuẩn bị + nhập dữ liệu ─────┘
```

## 0. Chuẩn bị

- **Xác định dự án trước tiên.** `project list`. Người dùng nêu tên dự án hoặc đường dẫn source thì dùng dự án đó. Không nêu và có từ hai dự án trở lên: hỏi, không tự chọn. Trang thuộc một bộ code chưa đăng ký: chạy `$khao-sat-basecode` trước, hoặc nếu người dùng chỉ muốn làm HTML mẫu khi chưa có source thì `project add <dự-án>` không kèm source.
- Cần link Figma trỏ tới đúng frame của trang (có `node-id`) và tên trang dạng chữ thường không dấu có gạch nối (`trang-chu`). Thiếu link thì hỏi. Thiếu tên thì tự đặt theo tên frame và nói cho người dùng biết.
- `state status <dự-án>/<trang>`. Trang đã tồn tại thì không tạo lại: đọc trạng thái và nhảy tới bước đang dở.
- Nếu công cụ báo spec chưa đồng bộ, chạy `state sync <dự-án>/<trang>`, đọc lại `state status` rồi tiếp tục từ bước cần làm lại. Sau mỗi lần agent phân tích chỉnh spec cũng làm như vậy. Giữ nguyên các block đã đạt không bị ảnh hưởng. Kiểm tra dữ liệu hiện có trước khi lập kế hoạch nhập lại.
- Trang mới: `state init <dự-án>/<trang> --figma "<url>"`.
- Nói rõ với người dùng đang làm trang nào của dự án nào trước khi bắt đầu.
- Kiểm tra `pipeline/projects/<dự-án>/guide.md`. Chưa có thì nói với người dùng: bước 1–4 (HTML mẫu) vẫn làm được, bước 5 trở đi cần chạy `$khao-sat-basecode` cho dự án này trước. Hỏi họ muốn khảo sát trước hay làm HTML trước.

## 1. Phân tích

1. `state stage <dự-án>/<trang> analyze doing`, gọi `design-analyst` với tên trang, phạm vi "cả trang".
2. Xong: kiểm tra `spec/spec.json` tồn tại, `state sync <dự-án>/<trang>`, `state stage <dự-án>/<trang> analyze done`.
3. **Dừng, trình người dùng:** các viewport, danh sách block theo thứ tự, toàn bộ `spec/questions.md`. Hỏi họ xác nhận và trả lời.
4. Có chỉnh sửa: gọi lại `design-analyst`, rồi `sync` lại.
5. Người dùng xác nhận: `state stage <dự-án>/<trang> spec-approved done`.

Từ đây hai nhánh chạy song song: giao diện (bước 2–4) và dữ liệu (bước 5–6).

## 2. Khung trang

1. `state stage <dự-án>/<trang> html-base doing`, gọi `html-builder` chế độ `base`.
2. Báo thiếu font: dừng, hỏi người dùng file font.
3. Xong: `state stage <dự-án>/<trang> html-base done`.

## 3. Vẽ và duyệt từng block

Đọc `pipeline/config.json` (người dùng chỉnh qua giao diện): `parallelBlocks` là số block được làm cùng lúc (mặc định 3), `maxRounds` là số vòng tối đa (mặc định 3). Lệnh `state round` in số vòng dạng `n/tối-đa`; "vòng cuối" bên dưới là khi n bằng tối đa.

Chạy tối đa `parallelBlocks` block cùng lúc. Với mỗi block:

```
state set <dự-án>/<trang> <block> html doing
gọi html-builder: "block <block>"
lặp:
    state round <dự-án>/<trang> <block> html     → số vòng n; thoát mã 2 nghĩa là đã escalated, dừng block này
    state set <dự-án>/<trang> <block> html review
    gọi html-reviewer: trang, block, vòng n        (không kèm lời giải thích của builder)
    đọc dòng VERDICT, đối chiếu review/<block>/check.json
    PASS          → state set ... html done, xong block
    FAIL ở vòng cuối → state set ... html escalated, dừng block này
    FAIL          → state set ... html changes
                    gọi html-builder: "fix <block>" kèm đường dẫn review/<block>/round-<n>.md
                    (tiếp tục được đúng agent đã vẽ block này thì dùng lại nó)
```

- Builder cần sửa `base.css`: gom yêu cầu, chờ các builder đang chạy xong, gọi `html-builder base` một lần, rồi cho duyệt lại những block đã `done` bị ảnh hưởng.
- Builder hoặc reviewer cho rằng spec sai so với Figma: gọi `design-analyst` kiểm tra lại riêng block đó. Figma là chuẩn.

## 4. Duyệt cả trang HTML

Khi mọi block `done` (block `escalated` thì để lại và ghi rõ):

1. `node pipeline/tools/assemble.mjs <dự-án>/<trang>`, `state stage <dự-án>/<trang> html-page review`, gọi `html-reviewer` với block `_page`, vòng 1.
2. FAIL: tìm block gây ra từng điểm lệch, đưa về vòng lặp bước 3, rồi duyệt lại `_page`. Tối đa 3 lần.
3. PASS và mọi block đã đạt HTML thì `state stage <dự-án>/<trang> html-page done`. Nếu còn block escalated, ghi rõ giới hạn của lần duyệt và giữ kết quả toàn trang ở trạng thái chưa hoàn tất.

## 5. Backend (song song với bước 2–4)

Cần `pipeline/projects/<dự-án>/guide.md`. Chưa có thì bỏ qua nhánh này và báo ở bước 9.

1. `state stage <dự-án>/<trang> backend doing`; với mỗi block `state set <dự-án>/<trang> <block> data doing`.
2. Gọi `backend-config` với tên trang, phạm vi "cả trang". Một agent cho cả trang, không chia block.
3. Agent hỏi chạy migration hoặc lệnh thay đổi cơ sở dữ liệu: **dừng hỏi người dùng** trước khi cho chạy.
4. Xong: kiểm tra mỗi block có `backend/<block>.json`, đọc `backend/_page.md`, đặt URL trang: `state url <dự-án>/<trang> <url>`. Rồi `state stage <dự-án>/<trang> backend done`.

## 6. Dữ liệu

1. `state stage <dự-án>/<trang> data-prepare doing`, gọi `asset-data` chế độ `prepare`. Xong: `data-prepare done`.
2. Nếu có `missing`: giải quyết trước (hỏi người dùng, hoặc `design-analyst` bổ sung spec).
3. **Dừng, đưa người dùng `data/plan.md`:** sẽ nhập gì, vào URL admin nào, bao nhiêu bản ghi và ảnh. Chờ họ đồng ý rõ ràng. Admin cần đăng nhập thì nhờ họ tự đăng nhập trước.
4. Đồng ý: `state stage <dự-án>/<trang> data-enter doing`, gọi `asset-data` chế độ `enter`.
5. Với mỗi block đã nhập và xác nhận: `state set <dự-án>/<trang> <block> data done`. Xong hết: `data-enter done`.

## 7. Code, test, fix từng block

Điều kiện chung: site local đang chạy và mở được URL của trang (`state status` có dòng Site). Chưa chạy thì nhờ người dùng chạy theo mục 1 của guide.

Làm từng block một, theo thứ tự từ trên xuống, trừ khi mục 1 của guide ghi làm song song là an toàn. Chỉ làm block có `html = done` và `data = done`; block chưa đủ điều kiện thì bỏ qua và ghi lại.

```
state set <dự-án>/<trang> <block> code doing
gọi block-coder: trang, block
state set <dự-án>/<trang> <block> code done
lặp:
    state round <dự-án>/<trang> <block> test     → số vòng n; thoát mã 2 nghĩa là đã escalated
    state set <dự-án>/<trang> <block> test review
    gọi block-tester: trang, block, vòng n, danh sách block đã test đạt      (không kèm lời của coder)
    đọc dòng VERDICT, đối chiếu test/<block>/check.json
    PASS          → state set ... test done, sang block kế
    FAIL ở vòng cuối → state set ... test escalated, sang block kế
    FAIL          → state set ... test changes
                    đọc "Nguyên nhân có thể" của từng lỗi trong test/<block>/round-<n>.md và giao theo bảng trong AGENTS.md:
                      code            → block-fixer kèm đường dẫn báo cáo
                      dữ liệu         → asset-data (hỏi người dùng trước khi nhập lại)
                      config          → backend-config, rồi asset-data
                      HTML mẫu        → html-builder fix + html-reviewer, rồi block-fixer
```

- Tester báo block khác bị hồi quy: giao `block-fixer` cho block vừa làm (nó gây ra), kèm tên block bị ảnh hưởng. Block bị ảnh hưởng chỉ được tính lại là đạt khi tester chạy lại xác nhận.
- Agent báo guide thiếu hoặc sai: gọi `basecode-surveyor` cập nhật đúng mục đó trước khi làm block kế.

## 8. Test cả trang

Khi mọi block đủ điều kiện đã `test = done`:

1. `state stage <dự-án>/<trang> site-page review`, gọi `block-tester` với block `_page`, vòng 1 và danh sách các block đã test đạt để đo chung.
2. FAIL: tìm block gây lỗi, đưa về vòng lặp bước 7, rồi test lại `_page`. Tối đa 3 lần.
3. PASS và mọi block đã test đạt thì `state stage <dự-án>/<trang> site-page done`. Nếu còn block bị bỏ qua, giữ kết quả toàn trang ở trạng thái chưa hoàn tất và ghi rõ ở bước 9.

## 9. Báo cáo

- Bảng block: kết quả từng nhánh (html, data, code, test), số vòng, % lệch từng viewport trên site.
- Chỗ để xem: URL trang trên site local, và `pipeline/projects/<dự-án>/pages/<trang>/html/index.html` (HTML mẫu).
- Danh sách file source đã tạo/sửa (gộp từ `code/*.json`), tách riêng thay đổi ở file dùng chung.
- Block `escalated` hoặc bị bỏ qua: điểm còn vướng, ảnh so sánh, và lựa chọn cho người dùng.
- Điểm đã cập nhật trong guide trong lúc làm.
- Không commit hay đẩy code. Người dùng tự xem lại và quyết định.
