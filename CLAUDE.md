# Dự án website thucduonglanh.vn (Thực Dưỡng Lành – VitaGreen Nutrition)

Chủ: anh Sơn (thaisoniph@gmail.com), không chuyên kỹ thuật, hay làm từ điện thoại. Trả lời tiếng Việt, ngắn, dễ đọc trên màn hình nhỏ. Việc gì làm được thì chủ động làm, chỉ hỏi khi cần anh quyết định.

## Đọc gì trước khi sửa (file này cố ý để ngắn, vì nó bị đọc lại ở mọi tin nhắn)
- **Sửa phần nào thì đọc đoạn đó trong `docs/HE-THONG.md` + mục liên quan trong `HUONG-DAN.md`** (dài, tìm mục bằng `grep -n '^#' HUONG-DAN.md`).
- Thêm tính năng: ghi chi tiết vào `docs/HE-THONG.md` + HUONG-DAN.md; ở đây chỉ thêm tối đa 1 dòng.

## Mục lục (chi tiết ở docs/HE-THONG.md)
- **Repo**: GitHub `thaisoniph/thucduonglanh.vn`, CÔNG KHAI → không bao giờ ghi token, mật khẩu, dữ liệu khách thật.
- **Website**: `build.py` → `dist/`; nội dung `content/`, `data/site.json`, `data/config.json`; JS `assets/js/main.js`; /admin Sveltia (`admin/config.yml`).
- **CRM** crm.thucduonglanh.vn: `crm/` → `dist-crm/`; hướng dẫn nhân sự `guide/*.md` (đổi tính năng CRM / admin thì sửa luôn `guide/`).
- **Máy chủ api** (Workers + D1): `api/src/` (đơn web, CRM API, cron đồng bộ Sheet, MCP `/mcp`).
- **Apps Script**: `backend/google-apps-script.gs` (cách đăng ở docs/HE-THONG.md mục "Khi sửa Apps Script").
- **Việc tuần**: `api/src/giaoviec.js`, tab `giao-viec`. **Insight & nội dung**: `api/src/insight.js`, `inskill.js`. **Học từ người sửa**: `edlearn.js`, `learn.js`.
- **Phạm vi**: CRM chỉ cho Thực Dưỡng Lành / VitaGreen (ngoại lệ marketing đa dự án Pet Lành / Việt An, `vdmau.js`); trang cá nhân làm ở repo dinhminhthaison.com.
- **Đo lường, tên miền, ảnh từ điện thoại**: docs/HE-THONG.md.
- **Web Việt An vietanbio.vn**: thư mục `vietan-web/` riêng, KHÔNG còn build.py; nhân sự sửa bài, chữ, giá ở vietanbio.vn/admin (đọc `vietan-web/README.md` trước khi sửa).

## Luật dùng chung (bắt buộc)
- **Làm trên bản mới nhất**: GitHub `main` là bản gốc. Đầu phiên hook chạy `scripts/sync-latest.sh`; báo ⚠️ hoặc không thấy thì chạy lại trước khi sửa. File sửa dở không rõ của ai thì hỏi anh, không tự xoá. Sửa xong đẩy lên ngay.
- **Deploy**: `python3 build.py` (lỗi thì không push) → `git pull --rebase origin main` → push `main` → GitHub Actions đăng (web / CRM / api, ~1–2 phút). Phiên web/điện thoại: nhánh `claude/...` + PR, tự merge nếu có quyền, không thì nhắc anh Merge. Báo anh link cần xem. Quay lại bản trước: `git revert` (HUONG-DAN.md 8a, 8b).
- **Apps Script**: mỗi lần sửa nói rõ "chỉ cần Lưu" hay "phải Triển khai phiên bản mới"; CRM web phải chạy được cả với Apps Script bản cũ.
- **Đơn hàng & CRM**: dữ liệu thật ở D1 (tab "CRM · …" trên Sheet chỉ là bản sao). Báo đơn / liên hệ / ứng tuyển chỉ qua Telegram (không email, 25/12/2026), bot @thucduonglanh_donhang_bot, **không bật webhook cho bot này**. Đăng nhập mã email, quyền ở bảng `users` (thaisoniph@gmail.com luôn Quản trị). Ship 30.000đ, miễn phí từ 500.000đ, QR VCB, hotline/Zalo 0966 326 522.
- **Cookie**: GA4, Clarity, Meta Pixel chỉ tải sau khi khách đồng ý (Luật 91/2025); không bỏ thông báo cookie.
- **Nội dung thực phẩm**: chỉ ghi công dụng đúng hồ sơ công bố; không dùng "chữa/điều trị/khỏi bệnh"; thực phẩm bổ sung phải có dòng "không phải là thuốc…". Thông tin SP lấy từ skill vtg (không có thì `content/products/*.json`, không bịa). Bài viết theo Insight → Tension → Phễu; trợ lý AI mới phải có học từ người sửa + số đo.
- **CRM không đặt trùng tên**: grep `function tên(` / `.tên` trong `crm/app.js`, `crm/app.css` trước khi thêm; class đặt theo tính năng (`dash-…`), không dùng `cols`, `row`, `box`, `sub`. Dữ liệu gửi `api(action, {...})` không dùng tên `token`, `type`, `action`.
- **Hai dự án**: tính năng hay ở đây dùng được cho dinhminhthaison.com (hoặc ngược lại) thì cuối việc đề xuất 1–2 dòng; chưa đồng ý thì không sửa bên kia.
