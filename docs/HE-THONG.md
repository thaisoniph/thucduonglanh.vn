# Bản đồ hệ thống chi tiết (chuyển nguyên văn từ CLAUDE.md ngày 12/12/2026)

CLAUDE.md giờ chỉ giữ mục lục ngắn để Claude đỡ tốn hạn mức (file đó bị đọc lại ở mọi tin nhắn).
Sửa phần nào thì đọc đoạn đó ở đây + mục liên quan trong HUONG-DAN.md.
Thêm tính năng mới: ghi chi tiết vào đây, CLAUDE.md chỉ thêm tối đa 1 dòng.

---

# Dự án website thucduonglanh.vn (Thực Dưỡng Lành – VitaGreen Nutrition)

Chủ dự án: anh Sơn (thaisoniph@gmail.com). Anh Sơn không chuyên kỹ thuật và thường làm việc từ app Claude trên điện thoại. Vì vậy:
- Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu. Câu trả lời cần đọc được trên màn hình nhỏ: ít bảng rộng, ít khối code dài.
- Việc gì làm được thì chủ động làm. Chỉ hỏi khi thật sự cần anh quyết định hoặc cung cấp thông tin.
- Đọc `HUONG-DAN.md` (tài liệu kỹ thuật đầy đủ) trước khi sửa.

## Luôn làm trên bản mới nhất
- Anh sửa từ nhiều nơi (Claude trên Mac, Claude trên điện thoại, Gemini/Antigravity), nhân sự sửa qua /admin. Bản trên GitHub `main` là bản gốc.
- Đầu phiên, hook SessionStart tự chạy `scripts/sync-latest.sh` và báo ✅/⚠️. Nếu báo ⚠️ hoặc không thấy thông báo thì chạy lại script đó trước khi sửa file. Có file sửa dở không rõ của ai thì hỏi anh, không tự xoá.
- Sửa xong thì đẩy lên ngay (Mac: push `main`; điện thoại: PR + nhắc anh Merge). Không để phần sửa dở nằm lại trên máy.

## Repo này là gì
- GitHub `thaisoniph/thucduonglanh.vn`, **công khai**. Không bao giờ ghi token, mật khẩu, dữ liệu khách thật vào repo.
- Site tĩnh, build bằng `build.py` (Python) ra `dist/` (website) và `dist-crm/` (CRM nhân sự).
  - Nội dung: `content/products/*.json`, `content/combos/*.json`, `content/posts|pages/*.md`, `data/site.json` (hotline, ngân hàng, phí ship), `data/config.json` (GA4, Clarity, order_endpoint).
  - JS/CSS: `assets/js/main.js` (giỏ hàng, checkout, nhận diện địa chỉ, tracking có consent), `assets/css/`.
  - CMS: Sveltia tại `/admin` (`admin/config.yml`); trang tạo link UTM `/admin/utm`.
  - CRM web: `crm/` → crm.thucduonglanh.vn.
  - Hướng dẫn nhân sự: `guide/*.md` → crm.thucduonglanh.vn/huong-dan/. **Đổi tính năng CRM hoặc /admin thì sửa luôn `guide/`.**
- `backend/google-apps-script.gs`: code Apps Script (đơn hàng + CRM, gắn với Google Sheet). Token Telegram nằm trong Script Properties (`TELEGRAM_TOKEN`), không có trong code.
- `api/`: máy chủ Cloudflare Workers + D1 (api.thucduonglanh.vn) chạy chính thức từ 10/2026 (bản `2026-10-07d`). Nhận đơn web, phục vụ toàn bộ CRM API (hôm nay, khách hàng, đơn hàng, khách hỏi, hiệu quả, mức dùng CRM, góp ý...), nhận webhook Viettel Post, và đồng bộ 2 chiều với Google Sheet / file sale qua cron. Có cổng MCP `/mcp` (`api/src/mcp.js`, đăng nhập OAuth bằng mã email CRM) để ChatGPT / Gemini / Claude hỏi số liệu CRM. Apps Script (`backend/google-apps-script.gs`) làm cầu nối Google (gửi email, cấp quyền đọc Sheet, dọn trigger cũ). 📊 `GET /dmts-so` (dmtsso.js, khoá secret `DMTS_SO_KEY`): Doanh số hôm nay / tháng cho Bàn làm việc cá nhân anh Sơn (13/12/2026), + cùng kỳ tháng trước `prev` và lãi tạm tính từ đầu tháng `pl` (fin.js plMtd, như tin Tài chính 8h; 16/12/2026).

- **CRM và trợ lý Fanpage chỉ dùng cho Thực Dưỡng Lành / VitaGreen** (anh Sơn 06/11/2026). **Ngoại lệ 10/12/2026:** Pet Lành và men vi sinh (công ty Việt An) cũng chung anh Sơn + anh Hiếu → phần marketing đa dự án (đầu tiên là 🎞 Kho mẫu video, `api/src/vdmau.js`) chạy trên CRM này và chia theo dự án; người của dự án khác là *thành viên dự án* (kv `vm_mem`, không thêm vào bảng `users`), chỉ dùng lệnh `vm_*`. Trang dự án cá nhân (Trà Đỉnh, các page sau này) và phần marketing của chúng làm ở hệ thống Solo của repo `thaisoniph/dinhminhthaison.com` (solo.dinhminhthaison.com), không thêm vào repo này.

## Đăng lên (deploy)
- Push lên nhánh `main` → GitHub Actions build → Cloudflare (website `thucduonglanh`, CRM `thucduonglanh-crm`, máy chủ api Worker + D1). Mỗi phần một workflow riêng (`deploy.yml`, `deploy-crm.yml`, `deploy-api.yml`), chỉ chạy khi phần đó đổi. Khoảng 1–2 phút sau là live.
- Trước khi push: chạy `pip install -r requirements.txt` (nếu chưa cài) rồi `python3 build.py`. Build lỗi thì không push.
- Nhân sự sửa nội dung qua /admin cũng commit thẳng vào `main`, nên luôn `git pull --rebase origin main` trước khi push.
- Phiên Claude trên web/điện thoại push lên nhánh riêng (`claude/...`), không vào thẳng `main`. Khi anh Sơn nói "đăng lên", "cho live", "deploy": pull/rebase `main`, build thử, push nhánh, tạo Pull Request vào `main` rồi gửi anh link PR. Nhắc anh: mở link → **Merge pull request** → **Confirm merge** (làm được trong app GitHub hoặc trình duyệt điện thoại). Nếu phiên có quyền merge thì tự merge luôn.
- Sau khi đăng, báo anh link trang cần xem và nhắc anh chờ 1–2 phút.
- Trên máy Mac có thêm script `deploy-github.sh` (cần GH_TOKEN). Phiên Claude trên web/điện thoại không cần script này.
- Anh dùng cả Antigravity trên Mac (đẩy thẳng `main`) lẫn app Claude trên điện thoại. Lưu ý + cách quay lại bản trước: HUONG-DAN.md mục 8a, 8b.
- Anh nói "quay lại bản trước" / web hoặc CRM lỗi sau khi đăng: `git revert` commit (hoặc merge commit, `-m 1`) gây lỗi trên nhánh mới, build thử, tạo PR và tự merge nếu có quyền. Revert có đổi Apps Script thì workflow tự triển khai lại.

## Khi sửa Apps Script (`backend/google-apps-script.gs`)
Nếu đã cài **tự triển khai** (workflow `.github/workflows/apps-script.yml`, secrets `CLASPRC_JSON` + `APPS_SCRIPT_ID`, xem HUONG-DAN.md): merge vào `main` là GitHub tự Lưu + Triển khai phiên bản mới (~1–2 phút), báo anh xem tab Actions có ✅. Nếu chưa cài hoặc workflow báo bỏ qua/lỗi thì làm tay như dưới.
Làm tay: sau khi sửa và push, hướng dẫn anh Sơn từng bước:
1. Mở file trên GitHub, bấm biểu tượng Copy (sao chép toàn bộ nội dung). Nên làm trên máy tính, hoặc bật "Trang web cho máy tính" trên điện thoại.
2. Vào script.google.com → dự án Apps Script của Sheet "Đơn hàng website Thực Dưỡng Lành" → chọn hết code cũ → dán đè → Lưu.
3. Nếu có sửa `doPost` hoặc bất kỳ hàm `crm…` nào thì phải Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản mới → Triển khai. Nếu chỉ sửa hàm chạy theo lịch thì Lưu là đủ.
4. Nếu đổi `CRM_VERSION` thì CRM web sẽ kiểm tra số phiên bản này.
Mỗi lần sửa, nói rõ cho anh: lần này "chỉ cần Lưu" hay "phải Triển khai phiên bản mới".
Nếu CRM web (`crm/`) cần Apps Script bản mới mới chạy được thì phải báo trước khi anh merge. Code CRM web cũng phải chạy được với Apps Script bản cũ, vì anh có thể chưa kịp dán code (thường dán khi về tới máy tính).

## Đơn hàng & CRM
- Sheet "Đơn hàng website Thực Dưỡng Lành": từ 12/10/2026 chỉ còn "📖 Hướng dẫn" + các tab "CRM · …" (bản sao từ D1, 6 tiếng/lần, sửa trên Sheet không có tác dụng). Dữ liệu thật nằm ở D1.
- Báo đơn, liên hệ web, hồ sơ ứng tuyển chỉ qua Telegram, không gửi email (25/12/2026, anh Sơn ít đọc email) (bot @thucduonglanh_donhang_bot, nhóm "Đơn hàng Thực Dưỡng Lành"). Tin "CSKH hôm nay" gửi lúc 8h sáng. **Không bật webhook cho bot này** (nút Kết nối Telegram đọc tin bằng getUpdates).
- ✅ Việc tuần (14–15/11/2026: 3 việc trọng tâm, nhịp T3 9h · T5 21h · CN 21h, minh chứng, báo cáo họp thứ Hai, Notion song song một chiều): bot Telegram RIÊNG, webhook `/gv/tg/<secret>`, code `api/src/giaoviec.js`, tab CRM `giao-viec`, áp dụng mọi nhân sự (HUONG-DAN.md mục 6, "Giao việc qua Telegram"). Thử: `node scripts/test-giaoviec.mjs`.
- CRM: đăng nhập bằng mã email; quyền lấy từ bảng `users` trong D1, sửa ở CRM → Cài đặt (thaisoniph@gmail.com luôn là Quản trị).
- 🧭 Gom theo việc, giai đoạn 1 (anh Sơn duyệt 20/12/2026): menu Quản trị 4 mục Tổng quan · Tiền & hàng · Marketing & AI · Đội (`SX_CEO`, `sxList`, `sxNav`, `sxStrip` trong `crm/app.js`); đầu mỗi tab có dải chuyển nhanh sang tab cùng mục; 6 màn trợ lý AI (`AI_VIEWS`) là 1 mục 🤖 Trợ lý AI cho mọi vai trò; ô ✨ hỏi số liệu ở đầu Tổng quan (`dashAskBar`). Chỉ đổi menu, link `#ten-tab` cũ vẫn mở được; CRM Việt An (`BR_OFF`) và menu sale không đổi. Giai đoạn 2–3 (sale, gộp Khách) chờ anh duyệt riêng.
- ⇄ Chuyển CRM Thực Dưỡng Lành ⇄ Việt An ngay trong ứng dụng điện thoại (25/12/2026): mỗi tên miền CRM có sẵn bản CRM bên kia ở thư mục con (`/viet-an/`, `/thuc-duong-lanh/`), `build.py build_crm` + `xb…` / `xc…` trong `crm/app.js`, `api/src/xcrm.js`. Lưu gì trên máy trong app.js phải qua `LS` / `SS` để 2 công ty không lẫn dữ liệu. Chi tiết HUONG-DAN.md mục 6l. Thử: `node scripts/test-xcrm.mjs`, `node scripts/test-xcapp.mjs`.
- Phí ship 30.000đ, miễn phí từ 500.000đ. Chuyển khoản qua QR VCB. Hotline/Zalo: 0966 326 522. Chữ đã lưu trong D1 (mẫu tin, bài hẹn / nháp, tài liệu trợ lý) được đổi 1 lần bằng api/src/shipmig.js (24/12/2026; bản cũ ở kv ship500_bak_*, kết quả ở Nhật ký ref ship500).

## Đo lường
- GA4 G-X40P3S7FZ8, Clarity yoto1kqbmx và Meta Pixel 2205980853628210 (BM Thucduonglanh1, thay mã cũ 28/10/2026) chỉ tải sau khi khách đồng ý cookie (Luật BVDLCN 91/2025, hiệu lực 01/01/2026). Không bỏ thông báo cookie (anh Sơn chọn 15/10/2026, xem HUONG-DAN.md mục 5).
- Đếm tổng lượt truy cập không cần đồng ý: Cloudflare Web Analytics (không cookie). 📈 7 ngày qua so 7 ngày trước (24/12/2026): `api/src/webtuan.js` (chép y hệt ở repo dinhminhthaison.com `worker/webtuan.js`), `cfweb.js cfWeek` (kv `cfwk3`, 1 tiếng; kv `cfwk_ngay` = số đếm đủ từng ngày tự lưu, cron 8h, vì Cloudflare chỉ giữ số đếm đủ 7 ngày, cũ hơn là mẫu ~10%) → ô đầu khối 🌐 Website (`wkBox`) và `web` trong `/dmts-so` cho Bàn làm việc anh Sơn (chờ tối đa 2,5 giây). Mọi câu hỏi Cloudflare lọc đúng tên miền web (`HOSTS`), không lẫn crm. / kho. Chưa nối → `off`, chưa có lượt → `none`, không ghi 0. Thử: `node scripts/test-webtuan.mjs`.
- Chưa có TikTok Pixel, chờ anh Sơn gửi mã.

## Tên miền
- DNS ở Cloudflare (zone thucduonglanh.vn). Đã dùng hết 10 redirect rule của gói miễn phí. `quatang` trỏ về LadiPage. Không đăng nhập Tenten bằng mật khẩu.

## Nguyên tắc nội dung
- Chỉ ghi công dụng đúng hồ sơ công bố. Không dùng các từ "chữa/điều trị/khỏi bệnh". Thực phẩm bổ sung phải có dòng "không phải là thuốc…".
- Mọi nội dung (bài web, nhóm Zalo, Fanpage, kịch bản video, quảng cáo) theo quy trình **Insight → Tension → Phễu TOFU/MOFU/BOFU** (anh Sơn 10/11/2026, khoá content Tuấn Hà): mỗi bài nhắm 1 nhóm khách + 1 tension (điều họ mong ↔ điều đang cản họ), đúng 1 tầng phễu, có 1 lối ra. Ngân hàng insight ở CRM → 🎯 Insight & nội dung (kv `ins_bank`, code `api/src/insight.js`, HUONG-DAN.md mục 6c). Quy trình viết theo **4Is** (Issue → Insight → Idea → Implementation); tension gắn nhãn sản phẩm `[SP: dilvang]`, không nhãn = dùng chung. Skill của khoá (tìm insight, viết offer, kịch bản video) tải lên ở CRM → 🧩 Công cụ từ khoá học (`api/src/inskill.js`, kv `ins_skill_*`). Thêm trợ lý viết nội dung mới thì dùng `insPick` (truyền `{ prod }` nếu bài nói về 1 sản phẩm) + `insBlock` + `insParse` của insight.js.
- **Trợ lý AI học từ người sửa + luôn đo lường, cải tiến** (anh Sơn 12/11/2026): mọi bài đăng / câu trả lời của trợ lý AI (nhóm Zalo, Fanpage, website, bài FB cá nhân của sale, chat An Lành) khi nhân sự sửa thì lưu cả bản AI viết lẫn bản người sửa, và đưa các cặp gần nhất vào lần viết sau để trợ lý chỉnh văn phong (`api/src/edlearn.js`; Zalo bài đăng: `edPairs` trong zbot.js). Mỗi tính năng nội dung phải có số đo (tương tác, đơn, lượt đọc) và vòng học bài tốt / bài kém (`learn.js`): cái hiệu quả thì phát huy, cái chưa hiệu quả thì rút kinh nghiệm. Làm trợ lý viết nội dung mới thì phải có cả 2 phần này.
- **Chủ động đề xuất mang phần hay nhất qua lại** (anh Sơn 12/11/2026): tính năng làm tốt ở thucduonglanh.vn (ERP/CRM, trợ lý AI, content, đo lường) mà dùng được cho web cá nhân dinhminhthaison.com (Solo, `~/Documents/Website DMTS/`), hoặc ngược lại, thì cuối việc đề xuất 1–2 dòng để anh chọn. Chưa được đồng ý thì không tự sửa bên kia; port thì viết lại gọn theo kiến trúc bên đó, không trộn code.
- Thông tin sản phẩm lấy từ skill vtg (trước tên là vitagreen-company-info), nếu phiên làm việc có skill này. Nếu không có thì dựa vào `content/products/*.json` và không tự bịa thông tin.

## Ảnh từ điện thoại
- Ảnh anh gửi trong cuộc trò chuyện được lưu ở `~/.claude/uploads/`. Ảnh chụp màn hình lỗi hay mẫu thiết kế thì chỉ cần xem. Ảnh cần đưa lên web thì nén WebP (rộng tối đa 1200px) rồi lưu vào `assets/uploads/`, đây cũng là thư mục ảnh của /admin.
- Ảnh và PDF gốc của công ty nằm trên máy Mac, ngoài repo. Phiên trên cloud không thấy các file này.

## Sửa CRM: không đặt trùng tên
- `crm/app.js` và `crm/app.css` là file lớn dùng chung. Trước khi thêm hàm hoặc class CSS mới phải grep xem tên đã có chưa (`function tên(`, `.tên`). Trùng tên thì cái sau đè cái trước và làm hỏng tab khác (10/10/2026: `.cols` làm vỡ thẻ khách ở Hôm nay/Khách hỏi, `webSrc` làm tab Đơn hàng không mở được).
- Đặt tên class mới theo tính năng (vd `dash-…`, `gift-…`), không dùng tên chung chung như `cols`, `row`, `box`, `sub`.
- Dữ liệu gửi kèm lệnh `api(action, {...})` không được dùng tên `token`, `type`, `action`: các tên này ghi đè mã phiên / loại lệnh (10/10/2026: mã Facebook gửi tên `token` làm CRM đăng xuất).
- `build.py` tự dừng nếu `app.js` có hàm trùng tên. CSS thì không có bước kiểm tra tự động, phải tự kiểm tra.


---

# Phần 2: CLAUDE.md ở thư mục ngoài `Website TDL/` (chuyển nguyên văn ngày 13/12/2026)

# Dự án website thucduonglanh.vn (Thực Dưỡng Lành – VitaGreen Nutrition)

Chủ dự án: anh Sơn (thaisoniph@gmail.com). Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu cho người không chuyên kỹ thuật. Việc gì làm được thì chủ động làm, chỉ hỏi khi thật sự cần anh quyết định hoặc cung cấp thông tin.

## Cấu trúc
- `website/` là git repo (GitHub `thaisoniph/thucduonglanh.vn`). Nó chứa site tĩnh, được build bằng `build.py` (Python), ra thư mục `dist/`.
  - Nội dung: `content/products/*.json`, `content/posts|pages/*.md`, `data/site.json` (hotline, ngân hàng, phí ship), `data/config.json` (GA4, Clarity, order_endpoint).
  - JS/CSS: `assets/js/main.js` (giỏ hàng, checkout, nhận diện địa chỉ, tracking có consent), `assets/css/`.
  - CMS: Sveltia tại `/admin` (`admin/config.yml`), nhân sự đăng nhập bằng email như CRM (quyền: ô 🌐 Sửa website ở CRM → Cài đặt → Nhân sự; xem `api/src/cms.js`). Có trang tạo link UTM tại `/admin/utm`.
- `website/backend/google-apps-script.gs` là code Apps Script (đơn hàng + CRM). File này chỉ để ở máy (gitignored vì chứa token Telegram). Khi sửa code, anh Sơn tự dán vào Apps Script: đổi doPost thì phải Deploy phiên bản mới; đổi hàm chạy theo lịch thì chỉ cần Lưu.
- `website/HUONG-DAN.md` là tài liệu kỹ thuật đầy đủ. Đọc file này trước khi sửa.
- Hướng dẫn cho nhân sự: `website/guide/*.md` → crm.thucduonglanh.vn/huong-dan/ (tab Bắt đầu / CRM / Website, sửa được trong /admin → Hướng dẫn nội bộ). Khi đổi tính năng CRM hoặc /admin thì sửa luôn file hướng dẫn.
- Ảnh, PDF, tài liệu gốc: đọc thẳng từ Google Drive (đã cài trên Mac), không chép về máy:
  `~/Library/CloudStorage/GoogleDrive-thaisoniph@gmail.com/Drive của tôi/03_CÔNG VIỆC/02_VITAGREEN/`
  - Đọc file `00_MỤC LỤC` (Google Doc ID 1Zbwx4KrsRbFP0WmhgyYAfFIB8z_EoAZ6xx7-OuZfnTg, ở gốc thư mục) trước: mỗi thư mục chứa gì + link file hay dùng. Sắp xếp lại 14/10/2026, nhật ký ở `_nhat_ky_sap_xep_*.txt`.
  - `01_Pháp lý & Hồ sơ công bố/02_Hồ sơ công bố sản phẩm/<01–09 tên SP>/`: tra trước khi viết công dụng
  - `02_Sản phẩm/<01–09 tên SP>/` gồm `01_Ảnh sản phẩm`, `02_Mockup & thiết kế`, `03_Tài liệu bán hàng`, `04_Feedback khách hàng`
  - `04_Nhà máy & Nhà cung cấp/` (chỉ giấy tờ nhà máy ISO/GMP, hoá đơn & COA nguyên liệu)
  - `03_Marketing & Truyền thông/03_Logo & Thương hiệu/`, `.../04_Landing page & Website/` (có cẩm nang sống khoẻ bản có khoá), `.../06_Sự kiện & Khuyến mãi/`
  - `00_Tổng quan công ty/Hồ sơ thương hiệu & Câu chuyện Thực Dưỡng Lành/01_Bản hiện hành/` (catalog, brochure, hồ sơ năng lực)
  - `08_Website, CRM & Tự động hoá/` (Sheet Đơn hàng website, workflow n8n TDL)
  - Quy ước tên file: `Năm-Tháng-Ngày_Nội dung` hoặc `<Sản phẩm> - <loại giấy tờ>`. File mới thì xếp đúng chỗ và đặt tên theo quy ước.
  - Ảnh nào đưa lên web thì tối ưu rồi lưu vào `website/` (có trên GitHub). Claude Code bản web/điện thoại không đọc được Drive.

## Luôn làm trên bản mới nhất
- Bản gốc là `main` trên GitHub, vì anh sửa từ Mac, điện thoại và Gemini. Đầu phiên, hook SessionStart (`.claude/settings.json`) tự chạy `website/scripts/sync-latest.sh`. Nếu nó báo ⚠️ thì xử lý xong (gộp, hoặc hỏi anh về file sửa dở) rồi mới sửa. Sửa xong thì đẩy lên ngay.

## Triển khai
- Push lên GitHub, GitHub Actions build, rồi deploy lên Cloudflare Pages (project `thucduonglanh`). Sau khoảng 1–2 phút là site live.
- Lệnh: `cd website && GH_TOKEN=... ./deploy-github.sh "mô tả"`. Script này pull các sửa đổi của nhân sự từ CMS trước khi push. Token do anh Sơn cung cấp khi cần; không lưu token vào file.
- DNS ở Cloudflare (zone thucduonglanh.vn). Đã dùng hết 10 redirect rule của gói miễn phí. `quatang` trỏ về LadiPage.
- Test local: `cd website && python3 build.py`, rồi serve `dist/` ở cổng 8765.

## Đơn hàng & CRM
- Sheet "Đơn hàng website Thực Dưỡng Lành" có các tab Đơn hàng, Khách hàng, Chu kỳ dùng, Mẫu tin nhắn CSKH, Liên hệ.
- Báo đơn, liên hệ web, hồ sơ ứng tuyển chỉ qua Telegram, không gửi email (25/12/2026, anh Sơn ít đọc email) (bot @thucduonglanh_donhang_bot, nhóm "Đơn hàng Thực Dưỡng Lành"). Tin "CSKH hôm nay" gửi lúc 8h sáng.
- CRM web cho nhân sự: `website/crm/` → crm.thucduonglanh.vn (Cloudflare Pages project `thucduonglanh-crm`). Cùng CRM đó còn có địa chỉ theo vai trò (10/11/2026): quantri. (Quản trị), mkt. (Marketing), kho. (Kho), ketoan. (Kế toán) – bảng `HOSTS` trong `crm/app.js`, workflow deploy-crm.yml tự gắn tên miền. Đăng nhập bằng mã email; quyền lấy từ tab "Nhân sự CRM" trong Sheet (thaisoniph@gmail.com luôn là Quản trị). Thao tác ghi vào tab "Nhật ký CSKH".
- CRM tab Marketing tự tính ngân sách quảng cáo tối đa (tiền khách mới cần × % chi phí marketing tối đa) và giá trần 1 số điện thoại (đơn đầu × tỷ lệ chốt × %), cảnh báo khi vượt (16/12/2026, `api/src/mkcap.js`).
- Phí ship 30.000đ, miễn phí từ 500.000đ. Chuyển khoản qua QR VCB. Hotline/Zalo: 0966 326 522.

## Đo lường
- GA4 G-X40P3S7FZ8, Clarity yoto1kqbmx và Meta Pixel 2205980853628210 (BM Thucduonglanh1, thay mã cũ 28/10/2026) chỉ tải sau khi khách đồng ý cookie (Luật BVDLCN 91/2025, hiệu lực 01/01/2026: im lặng không tính là đồng ý). Không bỏ thông báo cookie (anh Sơn chọn 15/10/2026). Đếm tổng lượt truy cập bằng Cloudflare Web Analytics (không cookie).
- Chưa có TikTok Pixel, chờ anh Sơn gửi mã.

## Nguyên tắc nội dung
- Chỉ ghi công dụng đúng hồ sơ công bố. Không dùng các từ "chữa/điều trị/khỏi bệnh". Thực phẩm bổ sung phải có dòng "không phải là thuốc…". Thông tin sản phẩm lấy từ skill vtg (trước tên là vitagreen-company-info).
- Không đăng nhập Tenten bằng mật khẩu.

## Việc còn chờ
- 🆓 AI miễn phí (14/12/2026, HUONG-DAN.md mục 🆓): đủ 3 khoá Groq / Gemini / OpenRouter trên worker api từ 14/12; chờ anh chấm 🧪 so sánh Soạn bài Fanpage.
- Ảnh cho 4 sản phẩm: Trà Mâm Xôi, Bột Đậu Xanh Rau Má, Gafo Fucoidan, Fucoidan Progomax.
- Brochure PDF: trang 32 còn hotline cũ, trang 19 có câu về công dụng DILVANG cần xem lại.
- Google Doc hướng dẫn cũ (1tlyHeqy6JQ59ZBG0n-q1vI3pvHeAZCeFRo6GB9e1hG4) đã thay bằng trang web; anh Sơn cần thay nội dung Doc bằng link trang mới.

## Website Việt An vietanbio.vn (19/12/2026)
- Từ 30/12/2026 web dựng tại chỗ và có trang quản trị **vietanbio.vn/admin** (đăng nhập bằng email CRM Việt An): bài viết, sản phẩm, giá, thông tin. Không còn `vietan-web/build.py`. Đọc `vietan-web/README.md` trước khi sửa.
- **Đổi giá lẻ ở vietanbio.vn/admin** (Quản lý trở lên có ô 🌐 Sửa website): web gọi lệnh `gia_web` của CRM Việt An (`api/src/duyetgia.js`), CRM lưu vào kv `gia_ban` rồi web mới đổi. Form lên đơn (`giaWeb` trong `crm/app.js`) và bảng duyệt giá lấy theo ngay, thùng và bao đổi cùng tỷ lệ. Đã đổi ở /admin thì sửa `brands/vietan.json` không còn tác dụng với giá món đó. Kiểm: `scripts/test-duyetgia.mjs`.
- Giá bán lẻ, quy cách đọc chung từ `brands/vietan.json` (CRM Việt An), sửa 1 chỗ là web và form lên đơn đổi cùng lúc (anh Sơn chốt 26/12/2026). **Web chỉ công khai giá lẻ** (29/12/2026, anh Sơn): không đưa mức chiết khấu, ngưỡng số kg hay máy tính giá lên web, chỉ có nút "Nhận báo giá theo số lượng" dẫn tới form; trang `/doanh-nghiep/` không hiện giá nào. Mức chiết khấu chỉ dùng ở form lên đơn CRM, giảm sâu hơn CRM nhắc quản lý duyệt. Kiểm bằng `node scripts/test-chietkhau.mjs`. Sản phẩm bật `show_price` trong `vietan-web/data/products.json` thì hiện giá, còn lại ghi "Liên hệ báo giá". `list_price` ở cùng file = giá niêm yết ban đầu, web gạch ngang cạnh giá bán khi cao hơn giá bán (28/12/2026, anh Sơn), chỉ để hiển thị: CRM vẫn tính trên giá bán. Thông tin thêm từng sản phẩm `vietan-web/data/products.json`, 4 nhóm khách (chăn nuôi, thủy sản, trồng trọt, doanh nghiệp & đại lý) `vietan-web/data/segments.json`, hotline / Zalo / công ty `vietan-web/data/site.json` (ô trống thì web tự ẩn).
- Đo lượt vào: Cloudflare Web Analytics tự gắn sẵn trên vietanbio.vn (không cookie). CRM Việt An tắt tab Marketing nên khối 🌐 Website hiện ngay ở Tổng quan → 📈 Kinh doanh, đo bằng khách để lại số thay cho đơn web, không dùng Google Analytics (`gaOff`). Quản trị dán mã Cloudflare 1 lần ở đó.
- CRM Việt An: 🌱 chăm khách chưa mua, gọi xong sang Zalo (27/12/2026): `api/src/chamkhach.js`, khối `ck…` trong `crm/app.js`, HUONG-DAN.md mục 6l. Khung **Chăm khách ra đơn** (khối `cr…`): ô 2–4 tính ở `kpiden.js` (`hen`, `chamMua`) và `zsale.js` (`zsCham`), về cùng lệnh `sale_den` list; cách đo ở guide/quan-ly.md.
- Form "Nhận báo giá" gửi `type: 'contact'` tới api.vietanbio.vn → khách tiềm năng trong CRM Việt An (chỉ chạy trên vietanbio.vn vì máy chủ chỉ nhận tên miền này).
- Đăng: `.github/workflows/deploy-vietan-web.yml`. main → Worker `vietan-web` (vietanbio.vn + www); nhánh `claude/vietan-web*` → bản xem thử Worker `vietan-web-xemthu` (*.workers.dev). `deploy.yml` của web Thực Dưỡng Lành bỏ qua `vietan-web/**`.
- Nội dung: không ghi phòng / trị bệnh; liều là liều tham khảo nhà sản xuất (Hano 11/2026), số kiểm nghiệm từ COA lô 05/2026 (Drive 00_TỔNG HỢP men vi sinh).
- Câu chuyện thương hiệu (29/12/2026): đầu trang `/gioi-thieu/`, sửa ở /admin → Thông tin → Trang Giới thiệu; bản mặc định `vietan-web/data/about.json`, ảnh Quảng Trị lấy từ `assets/uploads/cau-chuyen/` lúc đăng.

## 🎄 Hiệu ứng ngày lễ trên web cho khách (25/12/2026)
- Anh Sơn: "vào giáng sinh thì có bông tuyết rơi, năm mới thì có pháo hoa… để cho website thêm sinh động". File `assets/js/le-hoi.js` (canvas, tự vẽ, không thư viện, không dịch vụ ngoài), gắn ở cuối `layout()` trong `build.py` (`data-z` = lớp, `data-off` = trang không chạy).
- Dịp: Giáng sinh 22–25/12 tuyết · năm mới 31/12–2/1 pháo hoa · Tết 23 tháng Chạp – mùng 5 hoa đào, hoa mai (giao thừa – mùng 3 thêm pháo hoa) · rằm hằng tháng trăng + cánh sen. Giờ Việt Nam, ngày âm tính ngay trong file. Đổi ngày: hàm `dip()`; đổi mật độ, tốc độ: `KIND`.
- Chạy khoảng 13 giây sau khi trang tải xong rồi tự gỡ. Trang chủ mỗi lần mở, trang khác 1 lần mỗi lượt vào. Không nhận chạm, nằm dưới menu / giỏ / hộp thoại; dừng khi khách gõ form; bỏ qua máy bật giảm chuyển động, tiết kiệm dữ liệu, mạng 2G; máy yếu tự dừng.
- Xem thử trên trang thật: thêm `?le=noel`, `?le=nam-moi`, `?le=tet`, `?le=ram` (tắt: `?le=tat`).
- Web Việt An dùng chung file này (`vietan-web/build.mjs` chép sang lúc dựng; sửa riêng file này thì web Việt An chỉ nhận ở lần đăng kế tiếp của nó). Bản giống hệt ở repo dinhminhthaison.com, sửa thì sửa cả hai; bài kiểm tra ngày nằm ở repo đó (`worker/lehoi.test.mjs`).
