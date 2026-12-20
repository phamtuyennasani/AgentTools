# Hợp đồng giữa các agent

Mọi agent đọc file này trước khi làm. Agent không nói chuyện trực tiếp với nhau: mỗi agent đọc file của bước trước, ghi file của mình, rồi trả kết quả ngắn cho agent điều phối.

## Dự án

Người dùng làm việc với nhiều bộ code. Mỗi bộ code là một **dự án**, tách biệt hoàn toàn với dự án khác:

```
pipeline/projects/<dự-án>/
  project.json     tên, thư mục source, dự án cùng basecode (basedOn) nếu có
  guide.md         quy ước của bộ code này
  pages/<trang>/   các trang đang làm trên bộ code này
```

- `project.json` do công cụ `project.mjs` ghi. Trường `source` là thư mục source duy nhất mà agent được đụng tới khi làm dự án này.
- `guide.md` do agent khảo sát viết từ source thật của dự án và người dùng duyệt. Mọi agent đụng tới source (backend, ảnh và dữ liệu, code, test, fix) bắt buộc đọc; không có file này thì dừng và báo điều phối. Các mục được đánh số cố định từ 1 đến 10 để agent dẫn chiếu.
- **Không trộn dự án.** Agent nhận tên dự án từ điều phối và chỉ dùng guide, source, URL của đúng dự án đó. Quy ước nhớ được từ dự án khác — kể cả dự án cùng basecode — không có giá trị ở đây cho đến khi guide của dự án này ghi nó.

## Thư mục của một trang

```
pipeline/projects/<dự-án>/pages/<trang>/
  state.json            trạng thái — CHỈ agent điều phối ghi, qua pipeline/tools/state.mjs
  log.txt               nhật ký thay đổi trạng thái (tự sinh)
  spec/                 agent phân tích ghi
    spec.json           viewport, token, danh sách block
    blocks/<block>.md   mô tả chi tiết từng block
    ref/<viewport>/_page.png     ảnh cả trang xuất từ Figma, tỉ lệ 1x
    ref/<viewport>/<block>.png   ảnh từng block (công cụ refs.mjs cắt ra)
    questions.md        điểm chưa rõ cần hỏi người dùng
  html/                 agent vẽ HTML ghi
    _template.html      khung trang: thẻ head, font, chỗ đánh dấu @css @blocks @js
    css/base.css        biến màu, font, reset dùng chung
    blocks/<block>.html mảnh HTML của block (không có html/head/body)
    css/<block>.css     CSS riêng của block
    js/<block>.js       JS riêng của block (nếu cần)
    assets/<block>/     ảnh, icon tải từ Figma
    <block>.html, index.html     file SINH RA bởi công cụ, không sửa tay
  review/<block>/       agent duyệt ghi
    check.json, <viewport>.*.png, <viewport>.measure.json   kết quả công cụ check.mjs
    round-<n>.md        báo cáo duyệt vòng n
  backend/              agent backend ghi
    <block>.json        ánh xạ trường: tên trong spec → tên, kiểu, cú pháp đọc trong basecode
    _page.md            trang khai báo ở đâu, URL trên site local, việc cần làm tay
  data/                 agent ảnh và dữ liệu ghi
    assets/<block>/     ảnh sẽ tải lên admin
    <block>.json        giá trị từng trường
    plan.md             kế hoạch nhập, để người dùng duyệt trước khi nhập
    <block>.entered.md  kết quả sau khi nhập
  code/                 agent code và agent fix ghi
    <block>.json        selector của block trên site, file source đã sửa, thay đổi ở file dùng chung
  test/<block>/         agent test ghi
    check.json, <viewport>.*.png, <viewport>.measure.json   kết quả check.mjs --site
    round-<n>.md        báo cáo test vòng n
```

Code giao diện thật nằm trong source của dự án (trường `source` trong `project.json`), không nằm trong `pipeline/`.

`<dự-án>`, `<trang>` và `<block>` chỉ dùng chữ thường, số, gạch nối. Mọi công cụ nhận trang dưới dạng `<dự-án>/<trang>`, ví dụ `cong-ty-a/trang-chu`. Id block có số thứ tự đứng đầu theo thứ tự từ trên xuống: `01-header`, `02-hero`, `03-gioi-thieu`.

## spec.json

```json
{
  "page": "trang-chu",
  "figma": { "fileKey": "..." },
  "viewports": [
    { "name": "desktop", "width": 1440, "nodeId": "1:2" },
    { "name": "mobile", "width": 375, "nodeId": "5:6" }
  ],
  "tokens": {
    "fonts": [{ "family": "Inter", "weights": [400, 600, 700], "source": "Google Fonts | file do người dùng cấp | chưa rõ" }],
    "colors": { "primary": "#0B5FFF", "text": "#1A1A1A" },
    "typography": { "h1": { "family": "Inter", "size": 48, "weight": 700, "lineHeight": 56, "letterSpacing": 0 } },
    "container": { "desktop": { "maxWidth": 1200, "padding": 120 }, "mobile": { "padding": 16 } }
  },
  "blocks": [
    {
      "id": "02-hero",
      "name": "Hero",
      "shared": false,
      "frames": {
        "desktop": { "nodeId": "1:23", "y": 80, "height": 720 },
        "mobile": { "nodeId": "5:67", "y": 56, "height": 640 }
      }
    }
  ]
}
```

- `viewports[].width` phải đúng bằng chiều rộng frame trong Figma; `nodeId` là frame cả trang ở viewport đó.
- `blocks[].frames.<viewport>.y` và `height` tính bằng px từ mép trên của frame trang. Các block phải phủ kín chiều cao trang, không hở, không chồng (trừ khi design thật sự chồng — ghi rõ trong file block).
- `shared: true` cho block dùng lại ở nhiều trang (header, footer).
- Ngưỡng lệch (% điểm ảnh lệch tối đa cho mỗi block ở mỗi viewport) lấy từ `threshold` trong `pipeline/config.json`, người dùng chỉnh qua giao diện. Chỉ thêm `"threshold"` vào `spec.json` khi người dùng yêu cầu ngưỡng riêng cho trang này.

## Công cụ

Chạy từ thư mục điều khiển (nơi có `AGENTS.md`), không phải từ thư mục source của dự án.

| Lệnh | Ai dùng | Việc |
|---|---|---|
| `node pipeline/tools/project.mjs add\|source\|list\|show ...` | chỉ điều phối | tạo dự án, gắn thư mục source, liệt kê dự án |
| `node pipeline/tools/state.mjs ...` | chỉ điều phối | tạo trang, đổi trạng thái, đếm vòng lặp, xem tiến độ |
| `node pipeline/tools/refs.mjs <dự-án>/<trang>` | phân tích | kiểm tra ảnh trang và cắt ảnh tham chiếu từng block |
| `node pipeline/tools/assemble.mjs <dự-án>/<trang> [block]` | vẽ HTML, điều phối | ghép mảnh thành trang xem được |
| `node pipeline/tools/check.mjs <dự-án>/<trang> <block\|_page>` | vẽ HTML (tự kiểm), duyệt | chụp HTML, so với Figma, xuất số đo |
| `node pipeline/tools/check.mjs <dự-án>/<trang> <block> --zoom <viewport>:<y>:<cao>` | duyệt | cắt một dải ở kích thước thật để nhìn kỹ |
| `node pipeline/tools/check.mjs <dự-án>/<trang> <block\|_page> [id-khác ...] --site` | code, fix (tự kiểm), test | mở trang thật một lần mỗi viewport và ghi kết quả riêng vào `test/<id>/` |
| `node pipeline/tools/selftest.mjs` | điều phối, người dùng | tạo dự án và trang giả trong thư mục tạm riêng, tự dọn sau khi đo |
| `node --test pipeline/tools/locking.test.mjs pipeline/tools/state.test.mjs ui/polling.test.mjs` | điều phối, người dùng | kiểm tra ghi đồng thời, chuyển bước và cập nhật tiến độ trên trình duyệt |
| `node ui/server.mjs` | người dùng | giao diện web cục bộ: văn phòng 3D, tiến độ, ảnh so sánh, cấu hình |
| `node pipeline/tools/sync-codex.mjs [--check]` | điều phối, người dùng | sinh bản cho Codex (`.codex/agents/`, `.agents/skills/`) từ bản gốc trong `.claude/`; `--check` chỉ kiểm tra |
| `node pipeline/tools/codex.mjs [tham số của codex]` | người dùng (qua `mo-codex.cmd`) | sinh lại bản cho Codex rồi mở Codex tại thư mục điều khiển, kèm quyền ghi vào source của các dự án đã đăng ký |

`pipeline/config.json` (ngưỡng lệch, số vòng tối đa, số block làm cùng lúc) do người dùng chỉnh qua giao diện; agent chỉ đọc. `pipeline/events.jsonl` do hook của Claude Code hoặc Codex tự ghi (mỗi dòng có `via` là `claude` hoặc `codex`); agent không đụng tới.

Bộ này chạy được bằng Claude Code và Codex. Định nghĩa agent và quy trình chỉ sửa ở bản gốc trong `.claude/`; bản trong `.codex/agents/` và `.agents/skills/` là tự sinh. Hướng dẫn điều phối dùng chung nằm ở `AGENTS.md` (`CLAUDE.md` chỉ nạp file đó). Mọi thứ trong `pipeline/projects/` là chung cho cả hai công cụ.

`--site` cần URL của trang (điều phối đặt bằng `state.mjs url <dự-án>/<trang> <url>`) và site local đang chạy. Khi kiểm tra hồi quy, truyền tất cả id cần kiểm tra trong cùng một lệnh. Chỉ dùng `--zoom` với một đích.

Mã thoát 0 cho biết máy đo đã chạy xong. Đọc `pass` và từng phần tử `viewports` trong `check.json` để kết luận. Lỗi console hoặc ngoại lệ JavaScript chưa xử lý nằm trong `consoleErrors` và làm trượt phép đo dù ảnh khớp. Nếu lệnh báo lỗi vận hành, không dùng báo cáo cũ để kết luận.

## Trạng thái

Mỗi block có bốn nhánh: `html` (vẽ và duyệt HTML mẫu), `data` (config và dữ liệu admin), `code` (dựng trên source), `test` (kiểm tra trên site). Số vòng lặp được đếm riêng cho `html` và `test`. Mỗi nhánh có một trong các trạng thái:

| Trạng thái | Nghĩa |
|---|---|
| `pending` | chưa bắt đầu |
| `doing` | đang làm |
| `review` | làm xong, chờ duyệt/test |
| `changes` | bị trả về, cần sửa |
| `done` | đã đạt |
| `escalated` | hết số vòng cho phép (`maxRounds` trong `pipeline/config.json`) vẫn chưa đạt, chờ người dùng quyết |

Lệnh ghi của `state.mjs` giữ khóa riêng cho từng trang trong suốt lúc đọc, cập nhật, thay file JSON và ghi nhật ký. Chỉ dùng `round` cho `html` và `test`. Sau `escalated`, cần người dùng đồng ý trước khi `reset` nhánh đó.

- Chạy `sync` sau mỗi lần thay đổi `spec.json` hoặc `spec/blocks/<id>.md`. Tiếp theo là `analyze done`, xác nhận của người dùng rồi `spec-approved done`. Khi đó có thể chạy song song `html-base` và `backend`.
- `html` cần `html-base done`. Bắt đầu `data` khi backend đang làm. Hoàn tất backend và `data-prepare` trước khi bắt đầu `data-enter`. Chỉ ghi `data done` khi đã xác nhận dữ liệu từng block trong bước nhập.
- `code` cần `html` và `data` đạt. `test` cần thêm `code` đạt và URL site. Chỉ ghi `html-page`, `data-enter` hoặc `site-page` là `done` khi mọi block đã xong nhánh tương ứng.
- Mở lại một bước hoặc `reset` một nhánh sẽ đưa các kết quả phụ thuộc về `pending`. Sửa lỗi trong cùng vòng lặp vẫn giữ số vòng đã dùng. Đổi URL cần test lại trên site.
- `sync` so sánh nội dung đầu vào với lần đồng bộ trước. Đổi kích thước một block cần duyệt lại HTML, code và test của block đó cùng kết quả toàn trang. Đổi mô tả chi tiết còn cần xác nhận lại dữ liệu. Đổi thông tin dùng chung như viewport hay token cần làm lại khung HTML. Trang cũ chưa có dấu đối chiếu sẽ cần kiểm tra lại các nhánh sau lần đồng bộ đầu tiên. Các file và dữ liệu đã nhập vẫn được giữ.

## Tiêu chí HTML mẫu "khớp design"

Một block đạt khi, ở mọi viewport có trong design:

1. Kích thước ảnh chụp HTML bằng kích thước ảnh Figma (đúng chiều rộng và chiều cao).
2. Tỉ lệ điểm ảnh lệch không quá ngưỡng lệch (mặc định 1%; công cụ `check.mjs` in ra ngưỡng đang áp dụng).
3. Mọi file ảnh, font đều tải được; font trong `tokens.fonts` được nạp thật, không dùng font thay thế.
4. Số đo khớp tuyệt đối với Figma: họ font, cỡ chữ, độ đậm, chiều cao dòng, giãn chữ, màu, khoảng cách, bo góc, viền, đổ bóng, kích thước ảnh.
5. Nội dung chữ đúng từng ký tự.
6. Không có lỗi console hoặc ngoại lệ JavaScript chưa xử lý.

Ngoại lệ duy nhất cho điều 2: nếu lệch từ trên `threshold` đến 3 lần `threshold` và toàn bộ điểm lệch chỉ là viền nét chữ do trình duyệt và Figma vẽ chữ khác nhau (chữ không lệch vị trí, không khác kích thước), trong khi điều 1, 3, 4, 5, 6 đều đúng, agent duyệt được cho đạt và phải ghi rõ lý do trong báo cáo.

## Tiêu chí block trên site đạt

Một block đạt khi, trên site đang chạy với dữ liệu đã nhập từ admin:

1. Máy đo (`check.mjs --site`) đạt ở mọi viewport, theo cùng tiêu chí và ngoại lệ như HTML mẫu.
2. Số đo của từng phần tử khớp với HTML mẫu đã duyệt.
3. Mọi trường trong `backend/<block>.json` được in ra từ dữ liệu admin; không có nội dung viết cứng; danh sách lặp là vòng lặp trên dữ liệu.
4. Không có lỗi console, không có file cùng site bị tải hỏng.
5. Trạng thái và tương tác trong spec hoạt động.
6. Code theo đúng quy ước trong guide, không đụng vùng cấm.
7. Các block đã đạt trước đó vẫn đạt.

Ngoại lệ thêm cho điều 1: ảnh nội dung bị admin nén lại làm lệch nhẹ điểm ảnh bên trong ảnh, trong khi vị trí, kích thước và cách cắt ảnh đều đúng, thì được cho đạt và ghi rõ trong báo cáo.

## Quy tắc chung

- Chỉ ghi vào phần thư mục của mình. Cần thay đổi ở phần của agent khác thì báo lại cho điều phối, không tự sửa.
- Các bộ code là code nội bộ của công ty: không suy ra quy ước từ framework khác hay từ dự án khác. Chỉ dựa vào `pipeline/projects/<dự-án>/guide.md` và source thật của đúng dự án đang làm. Guide thiếu hoặc sai thì làm theo source và báo điều phối để cập nhật guide.
- Không gõ mật khẩu, không chạy lệnh xoá hay đặt lại cơ sở dữ liệu, không đụng môi trường ngoài local/staging ghi trong guide.
- Không đoán. Thiếu thông tin thì ghi vào `spec/questions.md` hoặc báo trong kết quả trả về.
- Kết quả trả về cho điều phối: ngắn, nêu đã làm gì, file nào, còn vướng gì.
