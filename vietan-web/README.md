# Web Việt An (vietanbio.vn)

**Từ 30/12/2026 không còn `build.py`.** Worker `vietan-web` dựng trang ngay lúc khách mở (`src/render.js`), nên nhân sự lưu ở https://vietanbio.vn/admin/ là web đổi liền, không phải đăng lại.

| Muốn sửa | Sửa ở đâu |
|---|---|
| Bài viết, chữ, số điện thoại, giá, phiếu kiểm nghiệm | **/admin** (D1 `vietan-web`). Ô nào đã sửa ở /admin thì bản trong D1 thắng, sửa tệp trong repo không có tác dụng |
| Bố cục, trang mới, hồ sơ thầy Thanh | `src/render.js`, `assets/style.css` |
| Bản mặc định của các ô | `data/*.json`; giá, quy cách: `brands/vietan.json` |
| Thêm bài viết bằng tệp | thêm vào `data/kien-thuc.json`, web tự chép bài mới vào D1. Sửa bài đã có thì làm ở /admin |

- **Tệp**: `src/worker.js` (đường dẫn, ảnh), `src/render.js` (trang), `src/store.js` (dữ liệu, ô nào sửa được, kiểm dữ liệu), `src/blocks.js` (nội dung bài lưu thành khối, không lưu HTML), `src/admin.js` (máy chủ của /admin), `admin/` (giao diện), `thu/` (thử giao diện, chỉ có ở bản xem thử).
- **Đăng nhập**: mã email của CRM Việt An (Worker `vietan-api`, service binding `API`). Vào được: Quản trị hoặc người bật ô 🌐 Sửa website (CRM Việt An → Cài đặt → Nhân sự). Đổi giá: thêm điều kiện Quản lý trở lên.
- **Giá**: lưu giá thì gọi lệnh `gia_web` của CRM trước, CRM nhận rồi web mới đổi. CRM chưa có lệnh này thì ô giá tự khoá.
- **Luật nội dung máy tự soát**: mức chiết khấu theo số lượng không lên web (chặn); câu nói men chữa bệnh (nhắc, vẫn lưu được).
- **D1 `vietan-web`**: `doc` (ô đã sửa), `post` (bài), `anh` (ảnh), `lich` (40 bản trước của mỗi mục). Không có dữ liệu khách.
- **Hướng dẫn cho nhân sự** nằm ngay trong /admin (mục Hướng dẫn, màn đăng nhập, nút Cách làm khi đang sửa): biến `GUIDE` trong `admin/app.js`. Đổi tên nút thì sửa ở đó.
- **Kiểm**: `node vietan-web/test.mjs`. GitHub Actions chạy bài này trước khi đăng.
- **Xem thử**: đẩy nhánh `claude/vietan-web*` → https://vietan-web-xemthu.thaisoniph.workers.dev (D1 riêng); `/thu/` là giao diện quản trị chạy trong trình duyệt, không lưu.
