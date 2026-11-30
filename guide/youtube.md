---
title: Trợ lý YouTube
nav: Trợ lý YouTube
group: marketing
short: Trợ lý trả lời bình luận YouTube
order: 7
updated: 2026-11-30
description: Trợ lý An Lành đọc bình luận kênh YouTube, soạn sẵn câu trả lời để bạn duyệt, ghi khách để lại số. Cách duyệt và cách nối kênh.
roles: [mkt, ql]
---
Trang này dành cho bạn **làm marketing**, **quản lý** và **anh Sơn** (phần nối kênh ở cuối trang).

> **Một câu dễ nhớ:** Trợ lý đọc bình luận và soạn sẵn câu trả lời. Bạn **đọc lại rồi bấm Gửi**. Khách để số thì trợ lý tự ghi vào Khách hỏi.

## Telegram báo gì thì làm gì

| Telegram báo | Bạn làm |
| --- | --- |
| ▶️ N bình luận YouTube chờ duyệt câu trả lời | Mở tab **▶️ Trợ lý YouTube**, đọc câu trợ lý soạn, sửa nếu cần rồi bấm **✅ Gửi lên YouTube** |
| ▶️ KHÁCH ĐỂ LẠI SỐ QUA YOUTUBE | Trợ lý đã ghi Khách hỏi (kênh YouTube), ẩn bình luận để giữ kín số và trả lời người xem. Sale gọi / nhắn Zalo khách như khách fanpage |

## Trợ lý làm gì?

Trợ lý đọc **bình luận mới trên mọi video của kênh YouTube Thực Dưỡng Lành** 10 phút / lần (7h–22h) và soạn sẵn câu trả lời theo tài liệu sản phẩm. Câu soạn xong cũng qua **người gác cổng** như Fanpage.

- Mặc định **chờ duyệt**: trợ lý chỉ soạn, bạn bấm gửi. Telegram báo khi có bình luận chờ.
- Bình luận có **số điện thoại**: trợ lý tự ghi vào **Khách hỏi**, ẩn bình luận (để người khác không thấy số) và trả lời người xem. Bạn không phải làm gì thêm.
- Bình luận rác, quảng cáo của người khác, chỉ có emoji: trợ lý tự **bỏ qua**.
- YouTube không có tin nhắn riêng, nên trợ lý mời người xem nhắn **Zalo 0966 326 522** khi cần tư vấn kỹ.

## Duyệt câu trả lời

1. Mở tab **▶️ Trợ lý YouTube** (máy tính: menu bên trái; điện thoại: nút **Thêm**).
2. Mỗi thẻ có **💬 bình luận của người xem** và ô **Câu trả lời** trợ lý đã soạn. Bấm 🎬 tên video để xem bình luận trên YouTube.
3. Câu chưa đúng ý: **sửa chữ ngay trong ô**. Trợ lý học từ câu bạn sửa cho các lần sau.
4. Bấm **✅ Gửi lên YouTube**. Bình luận không cần trả lời thì bấm **⏭ Bỏ qua**.
5. Ô trả lời để trống: người gác cổng đã chặn câu trợ lý định viết (thường là câu nói về bệnh, giá chưa chắc). Bạn tự viết câu trả lời.

Khi trợ lý trả lời đúng ý khoảng 1–2 tuần, Quản lý có thể bấm **🤖 Cho tự gửi**: trợ lý gửi luôn, không chờ duyệt. Muốn quay lại thì bấm **⏳ Chuyển sang chờ duyệt**.

## Nối kênh

Cần đăng nhập bằng **tài khoản Google chủ kênh YouTube Thực Dưỡng Lành** (hoặc người quản lý tài khoản thương hiệu của kênh). Quyền "Người chỉnh sửa" trong YouTube Studio **không đủ** để trợ lý trả lời thay kênh.

1. Mở [console.cloud.google.com](https://console.cloud.google.com), chọn dự án đang dùng (hoặc tạo dự án mới tên **Thực Dưỡng Lành**).
2. Ô tìm kiếm trên cùng gõ **YouTube Data API v3** → bấm **Bật** (Enable). Đã bật rồi thì bỏ qua.
3. Ô tìm kiếm gõ **Google Auth Platform** → **Thương hiệu** (Branding): tên ứng dụng **Trợ lý Thực Dưỡng Lành**, email hỗ trợ là email của anh → Lưu.
4. **Đối tượng** (Audience): chọn **Bên ngoài** (External), rồi bấm **Xuất bản ứng dụng** (Publish app) để trạng thái là **Đang sản xuất** (In production). Để "Thử nghiệm" (Testing) thì 7 ngày sau Google tự ngắt kết nối.
5. **Ứng dụng khách** (Clients) → **Tạo ứng dụng khách** → loại **Ứng dụng web** → ô **URI chuyển hướng được phép** dán đúng: `https://api.thucduonglanh.vn/yt/cb` → **Tạo**.
6. Google hiện **Client ID** và **Client Secret**. Mở CRM → tab **▶️ Trợ lý YouTube** → ô **🔗 Nối kênh YouTube**, dán vào ô ① và ② → **💾 Lưu**. Không gửi 2 mã này qua Zalo hay chat.
7. Bấm **③ 🔗 Đăng nhập Google bằng tài khoản chủ kênh** → chọn tài khoản → chọn **kênh Thực Dưỡng Lành** nếu Google hỏi.
8. Google báo **"Google chưa xác minh ứng dụng này"**: đây là ứng dụng của chính công ty mình, bấm **Nâng cao** → **Đi tới api.thucduonglanh.vn** → **Tiếp tục** / **Cho phép**.
9. Trang báo **✅ Đã nối kênh …** là xong. Quay lại CRM bấm **Tải lại**. Trợ lý chỉ trả lời bình luận **mới hơn lúc nối**.

Google báo lỗi hoặc ô trạng thái hiện ⚠️ "Google đã thu hồi quyền": làm lại bước 7–8.
