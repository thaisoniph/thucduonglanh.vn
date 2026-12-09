---
title: Kế toán
nav: Kế toán
group: kho-ke-toan
short: Đối soát tiền, công nợ, lãi lỗ, KPI
order: 4.6
updated: 2026-12-03
description: Ghi tiền về tài khoản (tải file đối soát COD Best / Viettel Post hoặc tích tay), đối soát Shopee từng đơn, ghi công nợ nhà cung cấp, tự chấm KPI tháng, xem tiền còn treo ở hãng vận chuyển, nhập chi phí, xem lãi lỗ theo ngày / tuần / tháng. Có hình từng bước.
roles: [kt]
---

Trang này dành cho **kế toán**. Đọc khoảng 5 phút là làm được.

> **Một câu dễ nhớ:** Bạn **tải file**, máy **tự khớp tiền**, bạn **xem lại rồi bấm Lưu**. Không cần ghi Sổ chi cho khoản chuyển khoản. Làm đều tay thì anh Sơn xem được lãi lỗ và tiền thật gần như ngay lúc đó.

**Cách xem hình:** ô khoanh đỏ có số **1, 2, 3** trên hình chính là **bước 1, 2, 3** viết ngay bên dưới hình.

## Lịch việc của bạn

Mở tab **💼 Kế toán**: khung **👉 Việc hôm nay** trên cùng đã xếp sẵn việc cần làm hôm nay. Làm lần lượt từ trên xuống, bấm nút bên cạnh từng việc. Bên dưới là lịch đầy đủ để bạn nắm.

**Mỗi ngày:**

1. Đọc tin Telegram **💼 Tài chính** lúc 8h.
2. Tải **sao kê VCB / MB** từng tài khoản → [Sao kê](#tai-sao-ke-vcb-mb-may-tu-khop-tien-ve-xep-khoan-chi)
3. Có chuyển khoản không có file: [ghi tiền về bằng tay](#ghi-tien-ve-bang-tay-chuyen-khoan-vcb-hoac-khong-co-file).
4. Có khách mua trực tiếp ở văn phòng: [ghi đơn bán tại văn phòng](#don-ban-tai-van-phong).

**Thứ 2, 4, 6** (ngày hãng chuyển tiền): tải **phiếu đối soát** Best / Viettel Post → [Phiếu đối soát](#phieu-doi-soat-cho-tien-ve-thu-2-4-6)

**Mỗi tuần:** tải **file Shopee** → [Shopee](#shopee-don-nao-shopee-da-tra-tien-thay-cho-vlookup)

**Khi nhận hoá đơn nhập hàng:** ghi vào **🧾 Công nợ nhà cung cấp** → [Công nợ](#cong-no-nha-cung-cap)

**Đầu tháng (ngày 1–15, cho tháng trước):**

1. [Chốt doanh số theo sale](#chot-doanh-so-thang-theo-sale), xem [đơn hạ COD / ký 1 phần / đổi hàng](#don-ha-cod-ky-1-phan-doi-hang).
2. [Tự chấm KPI](#kpi-thang-tu-cham-quan-ly-cham-lai).
3. [Làm bảng lương](#bang-luong-thang) rồi trình duyệt.

**Khi cần:** [cập nhật trạng thái đơn bằng file Best](#cap-nhat-trang-thai-don-bang-file-best) · [đối soát lại cả tháng](#tai-file-chi-tiet-don-ca-thang-khi-can-doi-soat-lai) · [nhập chi phí, xem lãi lỗ](#nhap-chi-phi-va-xem-lai-lo) · [giá trị tồn kho](#hang-ton-kho-tinh-bang-tien)

## Tài khoản Kế toán thấy gì?

- Chỉ có tab **💼 Kế toán** và **Cài đặt**.
- Thấy đơn hàng: mã đơn, ngày, sale bán, sản phẩm, số tiền, trạng thái, hãng, mã vận đơn, **tên khách và 4 số cuối SĐT**.
- Thấy **số hàng tồn kho** (chỉ xem, do người kho ghi trên CRM) và giá trị tồn kho tính bằng tiền.
- **Không thấy** SĐT đầy đủ, địa chỉ, ghi chú chăm sóc. Không chăm sóc khách, không nhận khách mới.
- 8h sáng nhận tin **💼 Tài chính** qua Telegram: tiền còn treo ở hãng, tiền về hôm qua, chuyển khoản chờ xác nhận, nợ nhà cung cấp sắp tới hạn, lãi lỗ. Nối Telegram ở **Cài đặt → 📲 Thông báo Telegram riêng** (làm 1 lần, 30 giây).

## Màn hình 💼 Kế toán

Trên cùng luôn là **👉 Việc hôm nay**. Bên dưới là ô chọn kỳ (Hôm nay, Tháng này, Tháng trước…) và **các thẻ chia 3 nhóm theo khi nào làm** (từ 19/11/2026). Mỗi lần xem 1 thẻ, đầu thẻ có ô xanh **📌 Dùng để** + các bước:

| Nhóm | Thẻ | Dùng để |
|---|---|---|
| **💵 Mỗi ngày** | 💵 Tiền công ty | 4 ô tiền (bảng dưới) |
| | 🧾 Phiếu đối soát | Phiếu chờ tiền, tiền treo theo từng hãng, ghi tiền về bằng tay, xem tiền ra đã lưu |
| | 🟠 Shopee | Tiền Shopee về từng đơn |
| **🧾 Khi có hoá đơn** | 🧾 Nhà cung cấp | Công nợ, hoá đơn, đối chiếu, chứng từ |
| | 📦 Hàng tồn kho | Hàng còn trong kho tính bằng tiền |
| **📅 Cuối tháng** | 📅 Việc cuối tháng | Chốt doanh số theo sale, đơn hạ COD, bảng lương, KPI |
| | 📊 Lãi lỗ | Lãi lỗ, tiền & công nợ, chi phí lớn, báo cáo nhiều tháng |
| | ⚙️ Cài đặt | Ngày bắt đầu theo dõi tiền về |

Bấm nút trong 👉 Việc hôm nay thì máy tự mở đúng thẻ. Máy nhớ thẻ bạn xem lần trước.

![Việc hôm nay (1), việc đã xong (2), nút làm việc (3), 4 ô tiền (4)](/huong-dan/img/ke-toan-tab.webp)

1. **👉 Việc hôm nay**: danh sách việc cần làm hôm nay, có số thứ tự. Góc phải ghi **Còn mấy việc**. Hết việc thì hiện **🎉 Xong hết**.
2. Làm xong việc nào (lưu thành công), máy tự đổi số thành **✓ xanh** và ghi **✅ Đã làm hôm nay**. Sáng mai danh sách tự làm mới.
3. Mỗi việc có **1 nút** ngay bên cạnh: bấm là mở đúng chỗ cần làm. Nút **xanh đậm** = việc nên làm ngay.
4. Thẻ **💵 Tiền công ty**: 4 ô tiền (bấm ô để xem từng đơn):

| Ô | Nghĩa là |
|---|---|
| ✅ **Đã về tài khoản** | Tiền đã ghi nhận về tài khoản trong kỳ đang xem (tính theo **ngày tiền về**) |
| 💤 **Hãng chưa trả** | Đơn thu hộ (COD) đã giao, hãng chưa trả tiền. Ô đỏ khi có đơn quá **10 ngày** |
| 🏦 **Chuyển khoản chờ tích** | Đơn khách chuyển khoản, kế toán chưa đối chiếu sao kê |
| 🚚 **Tiền sắp về** | Đơn thu hộ còn đang giao |


**Việc hôm nay gồm những gì?**

- **Mỗi ngày:** 📦 cập nhật trạng thái đơn Best, 🏦 tải sao kê ngân hàng.
- **Thứ 2, 4, 6:** 📥 tải phiếu tiền thu hộ. Ngày khác dòng này màu xám, ghi "Hôm nay không cần".
- **Khi có việc phát sinh** (tự hiện, xong thì tự mất): phiếu chờ tiền về, đơn chuyển khoản chờ tích, đơn hãng chưa trả quá 10 ngày, đơn hãng thu khác tiền chưa ghi lý do, nợ nhà cung cấp quá hạn hoặc đến hạn trong 3 ngày.
- **Ngày 25 đến ngày 5 tháng sau:** 📅 chốt sổ tháng.

Dấu ✅ lưu trên máy bạn đang dùng. Làm trên máy khác thì máy này chưa hiện ✅, không sao cả.

## Phiếu đối soát chờ tiền về (thứ 2, 4, 6)

Hãng gom nhiều đơn vào **1 phiếu** rồi chuyển **1 khoản tiền** về tài khoản. Kế toán chỉ cần xem khoản đó đã về chưa, không phải tích từng đơn.

Lấy file phiếu trên trang của hãng (mỗi phiếu 1 file):

- **Best**: **Đối soát COD** → bấm vào **mã phiếu NO…** → **Xuất Excel**.
- **Viettel Post**: **Tiền hàng đã trả** → bấm **mã bảng kê PCOD…** → xuất **Báo cáo chi tiết bảng kê**.

Bấm **📥 Tải file đối soát COD** → **Chọn tệp** → chọn **cùng lúc** mọi file phiếu vừa tải. Máy cho xem từng phiếu: số đơn, tiền thu hộ, cước hãng trừ và **số tiền sẽ về tài khoản**. File Viettel Post không ghi mã bảng kê: gõ mã **PCOD-…** (xem trên trang Tiền hàng đã trả) vào ô trống. Bấm **💾 Lưu … phiếu vào danh sách chờ tiền về**.

![Tải file phiếu (1), số tiền phải về (2), bấm Đã về (3), phiếu chờ quá lâu (4)](/huong-dan/img/ke-toan-phieu.webp)

1. Nút **📥 Tải file đối soát COD**: chọn file phiếu ở đây.
2. **Số tiền phải về tài khoản** của phiếu. Best: đã trừ cước và **5.000đ phí chuyển khoản**, đúng bằng số hiện trên sao kê.
3. Mở sao kê VCB. Thấy **đúng số tiền** đó thì bấm **✅ Đã về** (hoặc tải sao kê VCB như mục dưới để máy tự khớp), chọn **ngày tiền về** và **tài khoản nhận**, bấm **Ghi tiền về**. Mọi đơn có thu hộ trong phiếu được ghi tiền về một lần.
4. Phiếu **tô đỏ** = tạo quá 3 ngày mà chưa thấy tiền: gọi hỏi hãng. Dòng **"… mã không có trong CRM"** = đơn sale chưa lên CRM hoặc chưa ghi mã vận đơn: báo sale.

Ghi chú:

- Số tiền về trên sao kê khác số phiếu: gõ số thật vào ô **Số tiền thực về**. Máy báo lệch, vẫn ghi được. Nên hỏi lại hãng.
- Bấm nhầm: mở **✅ Phiếu đã về gần đây** → **↩ Bỏ ghi**. Tải nhầm phiếu: bấm 🗑 để xoá (chỉ xoá được phiếu chưa về).
- Tải lại cùng phiếu không sao: máy cập nhật, không tạo trùng.
- Dòng quà tặng, đổi hàng (thu hộ 0đ) không ghi tiền về, nhưng máy vẫn ghi **phí ship thật** cho đơn đó.
- 8h sáng tin Telegram **💼 Tài chính** báo số phiếu đang chờ tiền và phiếu quá 3 ngày.
- **Lưu phiếu xong, máy tự chuyển các đơn trong phiếu sang Đã giao** (hãng đã thu tiền khách tức là đã giao xong). Sale thấy ngay, không ai phải bấm tay.

## Tải file chi tiết đơn cả tháng (khi cần đối soát lại)

Cách cũ vẫn dùng được, hợp khi cần rà lại cả tháng:

- **Best**: trang Best → **Đối soát COD** → Chi tiết đơn → **Xuất Excel** (chọn cả tháng).
- **Viettel Post**: Quản lý vận đơn → **Xuất danh sách vận đơn** (file có cột **Trạng thái thanh toán**).

![Chọn file (1), số tiền hãng đã trả (2), đơn lệch tiền (3), bấm Ghi tiền về (4)](/huong-dan/img/ke-toan-cod.webp)

1. Bấm **📥 Tải file đối soát COD**. Chọn **tiền của file này về tài khoản nào** (Công ty, Anh Sơn…), rồi bấm **Chọn tệp** → chọn file vừa tải.
2. Máy đọc file ngay, chia 3 ô: **✅ Hãng đã trả, chưa ghi**, **💤 Hãng chưa trả**, **❓ Không thấy trong CRM**.
3. Đơn **tô đỏ** = hãng thu khác số tiền trên đơn. Máy vẫn ghi theo số hãng thu. Ghi xong, chọn lý do lệch ở mục **⚠️ Đơn hãng thu khác tiền trên đơn** (xem phần Chốt doanh số bên dưới). Đơn nào không muốn ghi thì bỏ tích.
4. Bấm **✅ Ghi tiền về … đơn**. Xong.

Ghi chú:

- Tải lại cùng file cũng không sao: đơn đã ghi rồi thì máy bỏ qua.
- Máy ghi luôn **ngày hãng trả tiền**, **mã phiếu thanh toán** (Best) và **phí ship thật** của đơn.
- **❓ Không thấy trong CRM**: đơn chưa lên CRM hoặc sai mã. Mở dòng đó xem mã vận đơn rồi báo sale.
- Hãng báo giao thành công mà CRM còn ghi "Đang giao": bấm **📦 Cập nhật trạng thái đơn (file Best)** (mục ngay dưới).

## Cập nhật trạng thái đơn bằng file Best

Đơn **Viettel Post** tự cập nhật, không cần làm gì. Đơn **Best** thì kế toán tải file của Best để cập nhật, **mỗi ngày 1 lần** (hoặc thứ 2, 4, 6 cùng lúc tải phiếu đối soát). Sale nhờ đó thấy ngay đơn đã giao, đơn đang hoàn, đơn giao chưa được.

![Nút Cập nhật trạng thái đơn (1)](/huong-dan/img/ke-toan-trang-thai-nut.webp)

Lấy file trên trang Best: **Quản lý đơn hàng → Hàng gửi → Xuất ra Excel** (chọn khoảng 30 ngày gần nhất).

![Chọn file (1), kết quả khớp (2), bấm Cập nhật (3)](/huong-dan/img/ke-toan-trang-thai.webp)

1. Bấm **📦 Cập nhật trạng thái đơn (file Best)** ở tab 💼 Kế toán, rồi **Chọn tệp** → chọn file vừa tải.
2. Máy đọc file, khớp từng vận đơn với đơn trên CRM (theo mã đơn hoặc mã vận đơn), cho xem trước: bao nhiêu đơn **cần đổi trạng thái**, bao nhiêu đơn **không có trong CRM**. Chưa đổi gì cho tới khi bấm nút.
3. Bấm **✅ Cập nhật vào CRM**. Máy đổi trạng thái (Đã giao / Đang chuyển hoàn), ghi **phí ship thật** và cảnh báo **giao chưa được** để sale gọi khách.

- Đơn sale **chưa ghi mã vận đơn**: máy vẫn tự khớp theo **4 số cuối SĐT + tên người nhận** (trong 10 ngày, chỉ khi ra đúng 1 đơn), rồi ghi luôn mã vận đơn vào đơn. Phiếu đối soát COD cũng vậy, kể cả khi hãng thu khác số tiền.
- Đơn **không có trong CRM**: sale chưa lên đơn trên CRM. Báo sale.
- Đơn hãng báo **hoàn**: chuyển sang **Đang chuyển hoàn**. Kho nhận đủ hàng về mới thành **Hoàn**.
- Tải lại cùng file không sao: đơn đã đúng thì máy bỏ qua.

**🔁 Đơn đổi hàng** (từ 03/12/2026): dòng có cột **Loại hình nghiệp vụ = Đơn đổi hàng** máy để riêng ở mục **🔁 Đơn đổi hàng trên file**, không đổi trạng thái đơn cũ của khách. Mỗi dòng cho biết:

- **✅ Sale đã ghi đổi hàng ở đơn …**: không phải làm gì. Bấm Cập nhật để máy lưu mã vận đơn mới vào đơn (nếu sale chưa ghi).
- **⚠️ Đơn gốc … sale chưa ghi đổi hàng**: bấm **Cập nhật**, máy nhắn Telegram cho sale đó ghi đổi hàng (hàng gửi, hàng lấy về, mã vận đơn mới). Sale ghi xong thì đơn hiện ở [Đơn hạ COD, ký 1 phần, đổi hàng](#don-ha-cod-ky-1-phan-doi-hang).
- **❓ Không tìm thấy đơn gốc**: hỏi sale đơn của khách nào.

## Đơn bán tại văn phòng

Khách đến văn phòng mua trực tiếp thì ghi đơn ở CRM (từ 03/12/2026). Đơn **tính vào doanh thu công ty**, **tự trừ kho**, nhưng **không tính vào doanh số của sale nào** (người bán ghi là *Bán tại văn phòng*).

1. Ở **👉 Việc hôm nay**, dòng **🏢 Khách mua tại văn phòng**, bấm **➕ Ghi đơn** (hoặc thẻ 💵 Tiền công ty → **🏢 Ghi đơn bán tại văn phòng**).
2. Gõ **số điện thoại**, **tên khách**, chọn **sản phẩm + số lượng**. Máy tự điền tiền theo giá niêm yết; khách trả khác thì sửa ô **Số tiền khách trả**.
3. Chọn **💵 Tiền mặt** hoặc **🏦 Chuyển khoản**, ngày bán (mặc định hôm nay), bấm **💾 Lưu đơn**.

- **Tiền mặt**: máy ghi luôn là tiền đã về (tài khoản *Tiền mặt*).
- **Chuyển khoản**: đơn nằm ở **🏦 Chuyển khoản chờ tích**; tải sao kê là máy tự khớp như đơn khác.
- **🙋 Khách lẻ không cho số điện thoại**: tích ô này ở bước 2, tên khách không bắt buộc (để trống máy ghi *Khách lẻ*). Đơn vẫn tính doanh thu và trừ kho, nhưng không có hồ sơ khách nên không ai chăm sóc lại sau.
- Mã đơn có dạng **VP031226-01**. Bảng **📋 Chốt doanh số theo sale** có cột riêng **Bán tại văn phòng**.

## Tải sao kê VCB / MB: máy tự khớp tiền về, xếp khoản chi

![Nút Tải sao kê VCB (1)](/huong-dan/img/ke-toan-sao-ke.webp)

Lấy file Excel, để nguyên không cần đổi:

- **VCB**: **VCB DigiBiz** → **Lịch sử giao dịch** → chọn ngày → **Xuất Excel** (file `.xls`).
- **MB**: **MB BIZ** → **Sao kê chi tiết tài khoản** → chọn ngày → **Xuất Excel** (file `.xlsx`). Tài khoản MB chủ yếu trả quảng cáo Facebook: máy để nhóm **Quảng cáo Facebook** (không trừ lần 2), dòng phí nhỏ đi kèm mỗi lần trừ thẻ thì để nhóm **Phí ngân hàng**.

1. Bấm **🏦 Tải sao kê VCB / MB**. Chọn **sao kê này của tài khoản nào** (Công ty, Anh Sơn…), rồi chọn file.

Máy đọc **tiền vào**, **tiền ra** và **số dư cuối ngày**. Vì vậy **không cần ghi trang Số dư ngân hàng** trong file Google Sheet nữa (có thể xoá trang đó). Nhớ tải sao kê **đủ mọi tài khoản**, tài khoản nào chưa tải thì số dư tài khoản đó không có trong CRM. Tiền vào chia thành:

- **🧾 Phiếu hãng đã chuyển tiền**: tiền Best về có ghi mã phiếu **NO…** nên máy khớp đúng phiếu. Tiền Viettel Post về (ghi "VTP NDUG…") khớp phiếu có **đúng số tiền**. Dòng tô đỏ = số tiền về khác số trên phiếu: hỏi lại hãng.
- **⚠️ Khoản hãng chuyển nhưng chưa có phiếu trong CRM**: tải file phiếu đó (theo mã NO… hoặc ngày Viettel Post chuyển) ở mục trên, rồi tải lại sao kê.
- **🏦 Đơn khách chuyển khoản**: khoản tiền khớp đúng số tiền một đơn chuyển khoản đang chờ, đặt trong khoảng 15 ngày trước ngày tiền vào. Dòng **tô đỏ, chưa tích** = có nhiều đơn cùng số tiền, máy đoán đơn gần ngày nhất: đọc tên trong nội dung chuyển khoản, đúng thì mới tích.
- **❔ Khoản tiền vào khác**: không khớp đơn nào. Đúng là tiền đơn thì ghi tay ở **🏦 Chuyển khoản chờ xác nhận**.

**💸 Tiền ra**: mỗi khoản chi 1 dòng, máy **tự chọn nhóm** theo nội dung chuyển khoản (lương, BHXH, tiền điện, thuê nhà, trả tiền hàng nhà cung cấp, chuyển nội bộ, rút séc, thuế, phí ngân hàng…).

- Dòng **tô đỏ** = máy chưa đoán được: chọn nhóm trong ô bên phải. Lần sau gặp cùng người nhận, máy tự xếp theo nhóm bạn đã chọn.
- Thấy nhóm máy chọn chưa đúng thì đổi luôn trong ô.
- Nhóm quyết định cách tính lãi lỗ: **lương, bảo hiểm, thuê nhà, điện nước, internet, ship** chia đều mỗi ngày; **trả nhà cung cấp, nhập hàng, chuyển nội bộ, rút tiền mặt, thuế** không phải chi phí; **quảng cáo Facebook, phí sàn** máy đã tự lấy; còn lại (tiếp khách, mua sắm, phí ngân hàng…) trừ đúng ngày.

Bấm **✅ Lưu …**: máy ghi tiền về cho các phiếu / đơn đã tích, lưu các khoản chi và số dư cuối ngày (hiện ở **🏦 Tiền & công nợ**).

Tải lại cùng sao kê (hoặc sao kê có ngày trùng) không sao: khoản đã ghi rồi máy bỏ qua, nhóm bạn đã chọn được giữ nguyên.

**Sửa nhóm sau khi đã lưu:** bấm **💸 Tiền ra đã lưu** (cạnh nút tải sao kê). Khoản chưa chọn nhóm nằm trên cùng, đổi nhóm là lãi lỗ tính lại ngay.

**Tiền mặt:** khoản rút ra rồi chi bằng tiền mặt không có trên sao kê, nên ghi vào trang **Sổ chi** trong file Google Sheet kế toán (mục dưới).

## Ghi tiền về bằng tay (chuyển khoản VCB, hoặc không có file)

![Tìm đơn (1), tích đơn (2), ngày tiền về (3), bấm Đã nhận tiền (4)](/huong-dan/img/ke-toan-ck.webp)

Bấm ô **🏦 Chuyển khoản chờ xác nhận** (hoặc nút **✅ Ghi tiền về bằng tay** cho đơn COD). Mở sao kê VCB bên cạnh.

1. Gõ **mã đơn**, **mã vận đơn**, **tên** hoặc **4 số cuối SĐT** để tìm nhanh. Nội dung chuyển khoản thường có mã đơn hoặc tên khách.
2. Thấy tiền về **đúng số tiền** thì tích ✓ đơn đó. Tích được nhiều đơn một lúc.
3. Chọn **ngày tiền về** (mặc định hôm nay) và **tài khoản nhận tiền**.
4. Bấm **✅ Đã nhận tiền**.

**Ghi nhầm?** Bấm ô **✅ Đã về** → tích đơn ghi nhầm → **↩ Bỏ ghi tiền về**. Đơn quay lại danh sách chờ tiền.

## Shopee: đơn nào Shopee đã trả tiền (thay cho VLOOKUP)

Ở tab 💼 Kế toán, bấm thẻ **🟠 Shopee** (nhóm 💵 Mỗi ngày). Máy tự ghép file đơn hàng với file tiền Shopee trả **theo mã đơn**, kế toán không phải VLOOKUP nữa.

[[steps:kt-shopee]]

**Tải file (1 tuần 1 lần, hoặc cuối tháng):** bấm **📤 Tải file Shopee**, chọn **cùng lúc** các file xuất từ Kênh Người Bán Shopee:

| File | Lấy ở đâu trên Shopee | Tên file thường bắt đầu bằng |
|---|---|---|
| 📦 Đơn hàng | Đơn hàng → tab **Tất cả** → chọn ngày → Xuất | `Order.all` |
| 💵 Số dư TK Shopee | Tài Chính → **Số dư TK Shopee** → Xuất | `my_balance_transaction_report` |
| 💵 Doanh thu (thay được file Số dư) | Tài Chính → **Doanh Thu** → tab Đã thanh toán → Xuất | `Income` |
| 🤝 Tiếp thị liên kết (không bắt buộc) | Marketing → Tiếp thị liên kết → **Báo cáo chuyển đổi** → Xuất | `SellerConversionReport` |

Máy đọc file và cho xem trước rồi mới bấm **Nhập**. Tải lại file trùng ngày không sao: máy cập nhật, không cộng đôi.

**Đọc kết quả:** các ô theo **ngày đặt đơn** trong kỳ chọn ở đầu trang.

| Ô | Nghĩa là | Kế toán làm gì |
|---|---|---|
| ✅ **Shopee đã trả** | Đơn đã có tiền vào Số dư TK Shopee: số tiền, ngày trả | Không phải làm gì |
| 🔴 **Quá hạn, chưa thấy tiền** | Đơn đã hoàn thành trước ngày cuối của file tiền về hơn 3 ngày mà vẫn chưa có tiền | **Hỏi Shopee** (Kênh Người Bán → Hỗ trợ) |
| ⏳ **Chờ Shopee trả** | Đơn mới hoàn thành, file tiền về chưa tới ngày đó | Chờ, tuần sau tải file mới |
| 🚚 **Đang giao** | Đơn chưa hoàn thành theo file đơn hàng mới nhất | Chờ |

Bấm vào ô hoặc nút nhóm để xem từng đơn. Các nhóm khác:

- **⚠️ Tiền về thấp**: Shopee trả dưới 50% giá bán (phí sàn, voucher, hoa hồng quá cao). Xem lại đơn đó.
- **✏️ Có điều chỉnh**: Shopee trừ hoặc cộng thêm sau khi đã trả (hoàn tiền, phí trả hàng, khấu trừ hoa hồng tiếp thị liên kết).
- **🤝 Qua tiếp thị liên kết**: đơn có hoa hồng cho đối tác (KOL, CreatorX…), hiện tên đối tác, kênh và đã trừ hay chưa.
- **↩️ Hoàn / huỷ**.

Bấm **📋 Chép bảng** rồi dán vào Google Sheet nếu cần nộp file đối soát.

**Hạch toán từng đơn (giống màn Tiền treo của Best / Viettel Post):** bấm **🧾 Xem kết quả & hạch toán từng đơn**. Tải file xong máy cũng tự mở màn này.

1. Nhóm **🧾 Đã trả, chưa hạch toán**: đơn Shopee đã trả tiền. Mỗi dòng có: ngày đặt, ngày hoàn thành, **ngày Shopee trả**, giá bán, **Shopee trừ bao nhiêu** (phí sàn, voucher, hoa hồng), điều chỉnh, hoa hồng tiếp thị liên kết. Số bên phải là **tiền thực nhận**.
2. Hạch toán xong đơn nào thì **tích** đơn đó (hoặc **Chọn hết**), bấm **✅ Đã hạch toán**. Đơn chuyển sang nhóm **✅ Đã hạch toán**, có ngày và tên người bấm.
3. Bấm nhầm: vào nhóm **✅ Đã hạch toán**, tích đơn, bấm **↩ Bỏ hạch toán**.
4. **📋 Chép**: chép các đơn đang tích (không tích thì chép cả nhóm), dán vào Google Sheet / Excel / Misa với đủ cột giá bán, Shopee trừ, thực nhận.

Màn này lấy mọi đơn Shopee đặt từ **ngày bắt đầu theo dõi** (⚙️ Cài đặt kế toán), không theo ô thời gian đầu trang. Ô 🔍 tìm theo mã đơn Shopee hoặc tên đối tác.

**Khi tải file Số dư**, máy báo luôn **tiền rút về ngân hàng** (để so với sao kê VCB) và **tiền trừ nạp quảng cáo Shopee**.

Máy báo **"… đơn có tiền về nhưng chưa có trong CRM"**: đó là các đơn đặt ngoài khoảng ngày của file đơn hàng. Tải thêm file đơn hàng các tháng đó rồi tải lại file tiền về.

Tin Telegram 8h sáng có dòng 🟠 khi có đơn Shopee quá hạn chưa thấy tiền.

## Chốt doanh số tháng theo sale

Mục **📋 Chốt doanh số theo sale** thay cho tab "Tổng kết" trong file đối soát. Máy tự cộng, không cần gõ tay. Chọn **Tháng trước** ở thanh thời gian trên cùng để chốt tháng vừa xong.

Mỗi sale 1 cột, cột cuối là **Tổng**. Các dòng:

- **Doanh số (sale nhập)**: đơn đặt trong tháng, trừ đơn hoàn và huỷ. Cùng số với Tổng quan.
- **Chia theo cách thu tiền**: Best, Viettel Post, Xe ôm / tự giao, Chuyển khoản.
- **− Hãng thu khác tiền đơn**: phần hạ COD hoặc lệch tiền (có số sau khi tải file đối soát COD).
- **= Thực thu**: doanh số trừ phần lệch.
- **trong đó còn đang giao**: đơn chưa giao xong, tiền chưa chắc về.
- **↩️ Đơn hoàn / huỷ** và **Doanh số gồm cả hoàn**: để so với file Google Sheet của sale (file thường chưa trừ hoàn).
- **✅ Đã giao thành công**: số dùng tính hoa hồng, giống cách kế toán chốt lương.
- **Chia theo loại khách**: Khách mới, Khách tối + CN, Khách cũ, Lễ Tết (theo Loại đơn sale chọn).
- **Tiền về tài khoản**: tiền đã về từng tài khoản, và tiền chưa về.

Bấm **📋 Chép bảng** rồi dán vào Google Sheet nếu cần gửi file.

**🛠 Đơn cần sale kiểm tra** (ngay dưới bảng, từ 08/12/2026): thay cho việc mở file Google Sheet từng sale để dò. Máy liệt kê đơn trong tháng:

- **chưa ghi mã vận đơn** (Best / Viettel Post): máy khó khớp với file của hãng;
- **vẫn ghi Mới / Đã xác nhận / Đang giao sau 10 ngày**: giao xong chưa, hay hoàn;
- **ghi Đã giao hơn 20 ngày mà hãng chưa trả tiền**: dễ là đơn hoàn mà sale chưa sửa;
- **⏳ chờ quản lý duyệt loại đơn** (sale lùi giờ chốt thành Khách tối / Lễ, hoặc chọn khác gợi ý CRM): trong lúc chờ, đơn tính tạm là Khách mới / Khách cũ. Nhắn chị Thủy duyệt trước khi chốt lương.

Bấm **📋 Chép danh sách** rồi gửi vào nhóm Zalo sale. Sale sửa xong trên CRM thì đơn tự biến khỏi danh sách. Danh sách trống là chốt lương được.

**⚠️ Đơn hãng thu khác tiền trên đơn** (ngay dưới bảng): mỗi đơn có ô **Chọn lý do**: Hạ COD hỗ trợ ship, Sale nhập sai tiền, Khách trả thiếu, Giảm giá thêm cho khách, Khác. Chọn là lưu luôn. Lý do là **Sale nhập sai tiền** thì nhắn sale sửa lại số tiền trên đơn.

## Đơn hạ COD, ký 1 phần, đổi hàng

Mục **✏️ Đơn hạ COD / ký 1 phần / đổi hàng** (dưới bảng Chốt doanh số) thay cho file Google Sheet sale tự điền. Sale ghi ngay trong từng đơn, kế toán chỉ cần xem.

- Mỗi dòng có: ngày đơn, mã đơn, khách (4 số cuối SĐT), sale, loại, **tiền ban đầu**, **tiền hạ**, **thu thêm**, **thực thu**, **hoá đơn mới**, mã vận đơn cũ → mới, ngày xử lý, người xử lý, ghi chú.
- **Hạ COD, ký 1 phần**: xuất hoá đơn theo cột **Thực thu**. Hạ COD không có mã vận đơn mới.
- **Đổi hàng**: dòng ghi rõ **📤 hàng gửi khách** và **📥 hàng lấy về**. Cột **Hạ** là **giá trị hàng cũ khách trả lại**: giảm hoá đơn cũ đúng số này. Cột **Hoá đơn mới** = giá trị hàng cũ trả lại + tiền thu thêm (thu qua COD của mã vận đơn mới). Doanh số = tiền ban đầu + thu thêm.
- Danh sách lấy đơn **đặt** hoặc **xử lý** trong khoảng thời gian chọn ở trên cùng (Tháng này, Tháng trước…).
- Bấm **📋 Chép bảng** rồi dán vào Google Sheet nếu cần gửi file. Các cột giống file cũ.
- Doanh số, tiền treo ở hãng đã tính theo thực thu. Tải file đối soát COD thì đơn đã ghi ở đây **không** bị báo lệch tiền.

Thấy đơn hãng thu ít hơn mà sale chưa ghi (nằm ở **⚠️ Đơn hãng thu khác tiền trên đơn**) thì nhắn sale mở đơn ghi hạ COD / ký 1 phần.

## Công nợ nhà cung cấp

Ghi công nợ ngay trên CRM, **không cần trang Công nợ trong file Google Sheet nữa**. Tiền trả qua tài khoản VCB / MB máy tự trừ khi tải sao kê.

![Tổng nợ (1), khoản sao kê chưa rõ (2), từng nhà cung cấp (3), ghi hoá đơn (4), ghi trả tiền mặt (5)](/huong-dan/img/ke-toan-cong-no.webp)

Mục **🧾 Công nợ nhà cung cấp** trên tab 💼 Kế toán:

1. **Còn nợ / Quá hạn / Tới hạn 7 ngày**: ô đỏ = có khoản quá hạn, cần trả ngay hoặc gọi hẹn lại.
2. **⚠️ Khoản trả nhà cung cấp trên sao kê máy chưa biết trả cho ai**: bấm vào, chọn nhà cung cấp cho từng khoản. Máy nhớ chữ trong nội dung chuyển khoản, lần sau tự nhận ra. Khoản không phải trả nhà cung cấp thì chọn **✖ Không phải trả nhà cung cấp**.
3. **Từng nhà cung cấp**: số còn nợ, hạn gần nhất. Bấm vào để xem từng hoá đơn (còn nợ bao nhiêu, hạn ngày nào) và các lần đã trả. Bấm 1 hoá đơn để sửa hoặc xoá khi ghi nhầm.
4. **＋ Hoá đơn nhập hàng**: mỗi lần nhận hoá đơn thì ghi: chọn nhà cung cấp, số tiền, số hoá đơn, ngày hoá đơn. **Hạn trả máy tự tính** = ngày hoá đơn + số ngày được nợ. Hoá đơn ghi hạn khác thì sửa ô Hạn trả.
5. **＋ Ghi đã trả (tiền mặt)**: chỉ ghi khoản trả bằng **tiền mặt** hoặc tài khoản không tải sao kê. Khoản chuyển từ VCB / MB **không ghi ở đây** (máy đã tự lấy, ghi thêm là trừ 2 lần).

**Làm lần đầu:**

- Bấm **＋ Nhà cung cấp** cho từng nơi nhập hàng: tên, **được nợ bao nhiêu ngày**, người liên hệ. Ô **Chữ nhận ra trên sao kê** để trống cũng được.
- **Nợ cũ** đang còn: ghi 1 hoá đơn, ghi chú "Nợ cũ", số tiền = số còn nợ hôm nay, hạn trả = ngày phải trả. Máy chỉ tự trừ khoản trả trên sao kê **từ ngày hoá đơn đầu tiên** của nhà cung cấp đó trở đi.
- Nếu file kế toán đã có trang **Công nợ**: bấm **📥 Chép vào sổ CRM** (hiện khi sổ còn trống), rồi mở từng nhà cung cấp sửa số ngày được nợ.

**Máy trừ tiền trả vào hoá đơn nào?** Hoá đơn có **hạn sớm nhất** trước, không phải chọn. Trả dư thì hiện **đã trả trước**, trừ vào hoá đơn sau.

**Khoản sao kê bị trừ nhầm nhà cung cấp:** mở nhà cung cấp đó, ở dòng đã trả bấm **↩ Không phải**.

### Nhà cung cấp gửi công nợ: đối chiếu trước khi xác nhận

**Quy định: ngày 10 hằng tháng** xin từng nhà cung cấp còn nợ gửi bảng công nợ rồi đối chiếu. Từ ngày 10, nhà cung cấp nào chưa đối chiếu trong tháng sẽ hiện chữ đỏ **🔍 chưa đối chiếu**, có trong tin Telegram 8h sáng và trong mục 👉 Cần anh xử lý của anh Sơn.

Khi nhà cung cấp gửi bảng công nợ, **không xác nhận và không chuyển tiền theo số của họ ngay**. Bấm **🔍 Nhà cung cấp gửi công nợ** (hoặc mở nhà cung cấp → **🔍 Đối chiếu**):

![Gõ số nhà cung cấp báo (1), máy báo lệch và khoản gây lệch (2), chép tin gửi lại / in biên bản / lưu (3)](/huong-dan/img/ke-toan-doi-chieu-ncc.webp)

1. Chọn nhà cung cấp, chọn **ngày cuối trên bảng họ gửi**, gõ **số họ báo còn nợ**.
2. Máy tính số của sổ CRM tới đúng ngày đó. **Khớp** thì hiện ✅. **Lệch** thì hiện số lệch và đoán khoản gây lệch, vd "nhà cung cấp chưa trừ khoản đã trả 40.000.000đ ngày 21/10". Xem thêm danh sách **các khoản đã trả gần nhất**: kiểm tra từng khoản có trong bảng họ gửi chưa.
3. **📋 Chép tin gửi NCC**: chép sẵn tin nhắn (số họ báo, số mình, các khoản đã trả) để dán vào Zalo, gửi kèm ảnh chứng từ chuyển khoản. **🖨 In biên bản**: in biên bản đối chiếu công nợ để hai bên ký. **Lưu kết quả**: bấm cả khi khớp lẫn khi lệch để máy ghi là đã đối chiếu tháng này.

Khi nhà cung cấp đã sửa lại số: mở nhà cung cấp → mục **🔍 Đối chiếu với nhà cung cấp** → bấm **✅ Đã giải quyết**, ghi cách xử lý. Lệch chưa giải quyết thì hiện đỏ ở tab Kế toán và ở Tổng quan của anh Sơn.

### Nhà cung cấp gửi giấy tờ: chụp / tải lên, AI đọc giúp

Nhà cung cấp gửi qua Zalo **hoá đơn, phiếu xuất kho, đơn đặt hàng, bảng công nợ, ảnh chuyển khoản**: bấm giữ ảnh → Lưu vào máy, rồi ở mục Công nợ nhà cung cấp bấm **📷 Nhà cung cấp gửi giấy tờ?**

1. Chọn ảnh hoặc PDF (PDF tối đa 1,4 MB; ảnh máy tự nén).
2. Bấm **✨ AI đọc & điền giúp**: AI cho biết đây là giấy gì, của nhà cung cấp nào, số tiền bao nhiêu. **Kiểm tra lại số** rồi bấm nút tiếp theo:
   - Bảng công nợ → mở **🔍 Đối chiếu** đã điền sẵn số họ báo.
   - Hoá đơn / phiếu xuất kho → mở **＋ Hoá đơn** đã điền sẵn.
   - Đơn đặt hàng → mở **🛒 Đơn đặt**. Hỗ trợ VAT / khuyến mại → mở **🎁 Hàng hỗ trợ**.
   - Ảnh chuyển khoản → chỉ lưu làm chứng từ. Tiền trả tự trừ khi tải sao kê.
3. Không cần AI thì bấm **💾 Chỉ lưu**. Giấy tờ đã lưu xem lại ở từng nhà cung cấp → mục **📎 Chứng từ**.

**☁️ Chép lên Google Drive:** **mỗi thứ Hai** máy tự chép chứng từ mới vào Drive công ty: `05_Tài chính & Kế toán / Chứng từ nhà cung cấp / Tên nhà cung cấp / Năm-Tháng`. Tên file: `Năm-Tháng-Ngày_Loại - Nhà cung cấp`. Cần ngay thì bấm **☁️ Chép ngay**.

### Đơn đặt hàng và hàng hỗ trợ

Bấm **🛒 Đơn đặt / 🎁 Hàng hỗ trợ**:

- **🛒 Đơn đặt**: ghi hàng gì, **tổng tiền gồm VAT**, ngày hẹn về. Chọn **sản phẩm trong kho** + số lượng thì kho thấy hàng đang về. Khi kho ghi **📥 Hàng về** theo lần đặt đó (hoặc kế toán bấm **✅ Hàng đã về**), máy **tự ghi hoá đơn vào công nợ**, hạn trả tự tính. Không phải ghi hoá đơn lần nữa.
- **🎁 Hàng hỗ trợ**: nhà cung cấp còn nợ mình **bằng hàng** (vd hỗ trợ 50% VAT tháng 9–10 = 11.328.000đ). **Không cộng vào công nợ.** Máy nhắc ở Việc hôm nay và tin 8h tới khi bấm **✅ Đã nhận**.

**📒 Sổ chi tiết** (trong từng nhà cung cấp): từng dòng mua hàng / đã trả và số còn nợ sau mỗi dòng, giống bảng nhà cung cấp gửi. Đặt cạnh bảng của họ để so từng dòng, thiếu dòng nào là chỗ lệch. Có nút 📋 Chép bảng và 🖨 In biên bản.

**Trước khi trả tiền:** so hoá đơn với **📥 Hàng về kho** (mục Hàng tồn kho bên dưới) xem kho đã nhận đủ chưa.

Đây là **chỗ duy nhất** xem từng khoản nợ (từ 26/11/2026). Ô **🧾 Nợ nhà cung cấp** ở 🏦 Tiền & công nợ chỉ hiện tổng nợ + nút sang đây và tin Telegram 8h sáng (khoản quá hạn, tới hạn 7 ngày). Nút **📋 Chép bảng công nợ** chép cả sổ để dán vào Google Sheet khi cần gửi báo cáo.

## KPI tháng: tự chấm, quản lý chấm lại

Mỗi tháng kế toán tự chấm 7 nhóm việc. Sau đó quản lý (chị Thủy) hoặc anh Sơn chấm lại và **chốt**. Điểm đã chốt được lưu để đánh giá cuối năm và xét điều chỉnh lương.

![Chọn tháng (1), mở phiếu của bạn (2)](/huong-dan/img/ke-toan-kpi.webp)

Mục **📋 KPI tháng của kế toán** trên tab 💼 Kế toán:

1. **Chọn tháng.** Từ ngày 1 đến ngày 15, máy tự mở tháng trước. Bấm **‹ ›** để đổi tháng.
2. **Phiếu KPI của bạn:** bấm vào để tự chấm.

![Xem thời hạn (1), chọn mức (2), ghi bằng chứng (3), tổng điểm (4), lưu (5)](/huong-dan/img/ke-toan-kpi-cham.webp)

Trong phiếu, làm từng nhóm việc:

1. Bấm **Thời hạn & kết quả cần đạt** để xem nhóm đó cần làm gì, hạn ngày nào.
2. **Chọn mức:**
   - **100%**: đúng hạn, số đúng.
   - **80%**: trễ 1–2 ngày làm việc, hoặc có 1 lỗi tự phát hiện và đã sửa.
   - **50%**: trễ quá 2 ngày, lỗi do người khác phát hiện, hoặc lặp lại lỗi tháng trước.
   - **0%**: công ty bị phạt hoặc mất tiền do lỗi kế toán.
3. **Ghi bằng chứng:** link bảng đối soát, báo cáo hoặc biên nhận; nếu trễ thì ghi vì sao.
4. **Tổng điểm** máy tự cộng, kèm xếp loại và lương tháng của bạn.
5. Bấm **Lưu tự chấm**. Chưa chốt thì bạn sửa lại được.

**Điểm cộng (tối đa 5):** dành cho việc phát hiện rủi ro (của hệ thống hoặc bộ phận khác), hoặc đề xuất cải tiến được duyệt. Ghi rõ việc gì, ngày nào.

> 💡 Nếu bạn **báo trước hạn** rằng sẽ trễ (ví dụ thiếu dữ liệu từ người khác) và được đồng ý lùi hạn, thì vẫn tính **đúng hạn (100%)**.

**Xếp loại:** từ 90 điểm là **A**; 75–89 điểm là **B**; 60–74 điểm là **C**; dưới 60 điểm thì họp riêng để xem lại. Không được loại A nếu nhóm 1, 5 hoặc 7 đạt dưới 70%, hoặc nếu tháng đó công ty bị phạt / mất tiền.

**Lương** = lương cơ bản + lương hiệu quả theo xếp loại (chưa tính bảo hiểm). Tháng chấm thử: lương không thấp hơn mức đang nhận.

### Quản lý chấm lại và chốt

Chị Thủy (Quản lý) mở tab **Hiệu quả** → thẻ **🧰 Báo cáo**. Anh Sơn (Quản trị) mở tab **💼 Kế toán** → thẻ **📅 Việc cuối tháng**. Bấm tên người kế toán.

![Điểm kế toán tự chấm (1), chọn mức của quản lý (2), tổng điểm (3), chốt (4)](/huong-dan/img/ke-toan-kpi-chot.webp)

1. Dòng **🙋 Kế toán tự chấm** cho biết kế toán chọn mức nào và ghi chú gì.
2. Phiếu mở sẵn theo mức kế toán tự chấm. Thấy khác thì chọn lại, ghi nhận xét.
3. Xem tổng điểm, xếp loại và lương.
4. Bấm **✅ Chốt tháng**. Sau khi chốt, kế toán không sửa được nữa. Cần sửa thì bấm **🔓 Mở lại để sửa**.

Chưa xong thì bấm **Lưu nháp**. Các tháng đã chốt nằm ở **📈 Các tháng đã chốt**. Anh Sơn sửa mức lương theo xếp loại ở **⚙️ Mức lương theo xếp loại**.

## Bảng lương tháng

Mục **👥 Bảng lương tháng** trên tab 💼 Kế toán. Bạn chỉ nhập ngày công, nghỉ, đi muộn, thưởng / phạt và tạm ứng. Máy tự cộng trừ ra **thực lĩnh** của từng người.

![Chọn tháng (1), nhập công (2), lấy tạm ứng từ file (3), bấm tên xem phiếu lương (4), trình duyệt (5), mức lương từng người (6)](/huong-dan/img/ke-toan-luong.webp)

**Làm 1 lần:** bấm **⚙️ Nhân sự & mức lương** (6). Mỗi người điền:

- **Cách tính:** *Sale* (lương cứng theo bậc doanh thu + hoa hồng, máy tự tính theo Phụ lục 01), *Theo KPI* (kế toán: lấy lương từ phiếu KPI đã chốt), hoặc *Lương cố định*.
- Lương cơ bản (đủ công), lương đóng bảo hiểm, chuyên cần, phụ cấp xăng / ăn / điện thoại mỗi công, phụ cấp khác.
- Sale: ô lương cơ bản là **mức hỗ trợ** khi doanh thu chưa tới bậc đầu.
- Người không có trong CRM thì gõ tên ở ô cuối rồi bấm **➕ Thêm**. Người nghỉ việc thì bỏ tích.
- Không ghi số tài khoản ngân hàng ở đây.

**Mỗi cuối tháng:**

1. **Chọn tháng.** Từ ngày 1 đến ngày 15, máy tự mở tháng trước.
2. Bấm **✏️ Nhập công & thưởng / phạt**.

![Công thực tế (1), nghỉ không phép (2), đã tạm ứng (3), ghi chú (4), lưu (5)](/huong-dan/img/ke-toan-luong-nhap.webp)

   - **Công thực tế** (1): để trống là đủ công.
   - **Nghỉ không phép** (2), nghỉ có phép quá số buổi cho phép, hoặc đi muộn quá số lần cho phép thì máy tự bỏ chuyên cần.
   - **Đã tạm ứng** (3), thưởng, phạt, thuế TNCN.
   - **Ghi chú** (4) sẽ hiện trên phiếu lương, ví dụ "thưởng top doanh số".
   - Bấm **Lưu** (5).
3. Đã có file **Bảng tạm ứng lương** thì bấm **📥 Lấy tạm ứng từ file**. Máy đọc đúng tab của tháng và tự điền ô Đã tạm ứng.
4. Xem bảng. Dòng có **⚠️** thì bấm vào tên để xem lý do, ví dụ chưa nhập công hay KPI chưa chốt.
5. Bấm **📨 Trình duyệt**. Anh Sơn và chị Thủy nhận tin Telegram.
6. Khi bảng đã **✅ Duyệt**, bấm **📤 Tải Excel** để làm lệnh chuyển khoản.

**Phiếu lương:** bấm vào tên một người, rồi bấm **📋 Copy gửi Zalo** để dán vào tin nhắn riêng cho người đó.

![Copy phiếu lương gửi Zalo (1)](/huong-dan/img/ke-toan-luong-phieu.webp)

**Hoa hồng sale** do máy tự tính từ đơn hàng, **chỉ đơn đã giao thành công** (từ 08/12/2026). Đơn tính vào tháng đặt; đơn giao xong **sau ngày 10 tháng sau** thì tính vào tháng giao xong. Vì vậy nên **duyệt bảng lương từ ngày 10**, sau khi đã tải file Best mới nhất và sale đã sửa hết đơn ở mục 🛠 Đơn cần sale kiểm tra. Bạn không thấy đủ đơn nên máy lấy số khi anh Sơn hoặc chị Thủy mở mục này. Nếu dòng sale báo "chưa có hoa hồng", nhắn anh / chị mở CRM 1 lần.

**Thưởng giới thiệu đại lý** (sale giới thiệu được đại lý, 3% tiền đại lý nhập trong 3 tháng đầu) máy cũng tự cộng vào cột **Hoa hồng**, phiếu lương ghi rõ dòng "Thưởng giới thiệu đại lý". Bạn không cần nhập vào ô Thưởng nữa. Khi bảng lương được duyệt, số này được chốt lại.

### Lương thực trả từ file Tính lương

Bạn vẫn tính lương trong file Google Sheet **Quản lý Nội Bộ** (tab **Tính lương**) như cũ. Mỗi tháng sau khi chi lương (ngày 10), cho CRM đọc file 1 lần:

1. Ở mục **👥 Bảng lương tháng**, bấm **📥 Đọc file Tính lương** (hoặc **↻ Đọc lại file**).
2. Dán link file (lần sau máy nhớ link), bấm **📥 Đọc file**. File cần để chế độ chia sẻ **Bất kỳ ai có đường liên kết đều xem được**.
3. Xem bảng **👤 Ai là ai trong CRM**: máy tự khớp tên. Ai chưa có tài khoản CRM (vd người chạy quảng cáo) thì chọn đúng **Nhóm** (Marketing, Kho, Khác…). Lần sau máy nhớ.
4. Bấm **Lưu vào CRM**.

CRM chỉ lấy số tiền: lương cơ bản thực nhận, KPI, hoa hồng, phụ cấp, bảo hiểm, tạm ứng. **Không lấy số tài khoản ngân hàng.** Anh Sơn dùng số này để xem 💎 Giá trị từng nhân sự. Bạn giữ nguyên tên cột trong file (*Nhân sự*, *Tổng thu nhập (Chưa BH)*, *Phụ cấp Bảo Hiểm*…) để máy đọc đúng; thêm cột mới không sao.

**Công chuẩn, % bảo hiểm, quy định chuyên cần, tiền trừ đi muộn** sửa ở **📏 Quy định tính lương**.

### Quản lý duyệt bảng lương

Chị Thủy mở tab **Hiệu quả** → thẻ **🧰 Báo cáo**. Anh Sơn mở tab **💼 Kế toán** → thẻ **📅 Việc cuối tháng**. Xem bảng, bấm từng tên nếu cần, rồi bấm **✅ Duyệt bảng lương**. Sau khi duyệt, kế toán không sửa được nữa. Cần sửa thì bấm **🔓 Mở lại để sửa**. Bấm **↻ Lấy lại hoa hồng sale** khi vừa sửa đơn của tháng đó.

## Nhập chi phí và xem lãi lỗ

Lãi lỗ ở tab này **cùng số** với Tổng quan của anh Sơn.

![Chọn kỳ xem](/huong-dan/img/ke-toan-ky.webp)

1. Chọn kỳ muốn xem: **Hôm nay**, **Tuần này**, **Tháng này**, **Tháng trước**… hoặc **📅 Khác** để tự chọn ngày.

![Lãi lỗ từng ngày (2), nhập chi phí (3), tải file kế toán (4)](/huong-dan/img/ke-toan-lai-lo.webp)

2. **💵 Lãi lỗ thật**: hôm nay, từ đầu tháng, dự kiến cả tháng; cột đỏ / xanh từng ngày; mỗi ngày cần bán bao nhiêu để hoà vốn. Bấm **Xem từng ngày** để xem bảng.
   - Máy tính **giống cách kế toán**: doanh số bỏ thuế VAT 8%, giá vốn theo tỷ lệ trong file kế toán tháng gần nhất, quảng cáo Facebook cộng 5% thuế + phí thẻ, Shopee trừ đủ phí sàn (gồm quảng cáo, tiếp thị liên kết) theo file kế toán.
   - Xem **Tháng trước** khi đã tải file kế toán: ô **📑 Kế toán chốt** là **số chính**. Ô CRM tạm tính chỉ để xem ngày nào lãi, ngày nào lỗ.
3. Mở **🧮 Lãi lỗ sau mọi chi phí** → **✏️ Nhập chi phí tháng …**: gõ từng khoản (thuê văn phòng, lương, điện, nước, tiền ship trả hãng…), bấm Lưu.
4. Hoặc **📎 Tải file kế toán** (file báo cáo tháng) và **👥 Tải bảng lương**: máy tự đọc các khoản chi phí.

**📊 Báo cáo 3 · 6 · 12 tháng & 🎯 KPI sale** (ngay dưới 🧮): lãi lỗ, doanh số từng tháng, mức cần bán để hoà vốn và KPI sale đề xuất. Số lãi lỗ lấy từ file báo cáo bạn tải lên ở bước 4, nên **mỗi tháng nhớ tải file ngay khi chốt sổ**; tháng nào thiếu file sẽ ghi *chưa có số kế toán*.

5. **Khoản chi chuyển khoản** máy lấy từ sao kê (mục 🏦 Tải sao kê VCB / MB ở trên). **Khoản chi tiền mặt** ghi vào trang **Sổ chi** trong file Google Sheet kế toán: 1 dòng **đúng ngày chi**. Lãi lỗ ngày đó trừ đúng số tiền đó.

### Khoản chi (sao kê + Sổ chi) tính vào lãi lỗ thế nào

| Loại khoản | Máy làm gì |
|---|---|
| Lương, bảo hiểm, thuê nhà / kho, điện nước, internet, phần mềm, ship trả hãng | **Chia đều mỗi ngày** theo chi phí cả tháng (bước 3, 4). Ghi vào Sổ chi vẫn được, máy không trừ lần 2. |
| Khoản phát sinh khác (tiếp khách, mua đồ, sửa chữa, quà, hỗ trợ marketing, chạy TikTok…) | Mỗi ngày tính **trung bình** theo file kế toán tháng gần nhất (vì nhiều khoản trả tiền mặt). Sổ chi + sao kê cộng dồn trong tháng **vượt** trung bình thì phần vượt trừ đúng ngày đó. Tháng đã có file kế toán thì lấy đủ theo file. |
| Quảng cáo Facebook, phí sàn | Máy tự lấy, **không trừ lần 2**. |
| Trả nợ / nhập hàng nhà cung cấp, chuyển tiền nội bộ, thuế | **Không phải chi phí** (giá vốn đã tính theo hàng bán ra). |

- Bảng **Xem từng ngày**, cột **Chi phí**: ngày có 📒 là Sổ chi vượt trung bình nên trừ thêm (rê chuột vào số để xem từng khoản). Ngày có **~** là chưa có sao kê / Sổ chi tới ngày đó nên máy tạm tính trung bình. Vì vậy **tải sao kê mỗi ngày** để anh Sơn xem số đúng.
- Khoản chuyển khoản lỡ ghi cả Sổ chi (cùng ngày, cùng số tiền) thì máy chỉ tính 1 lần.
- Cột **Nhóm** trong Sổ chi nên ghi rõ (ví dụ "Tiếp khách", "Lương nhân viên", "Trả nợ nhà cung cấp") để máy xếp đúng loại.
- Máy đọc lại file 3 tiếng 1 lần. Muốn thấy ngay thì bấm **↻ Lấy số mới** ở mục 🏦 Tiền & công nợ.

Ghi chú:

- Tháng này chưa nhập chi phí thì máy **tạm lấy theo tháng gần nhất** đã có, ghi rõ trên màn hình.
- Quảng cáo máy tự lấy, không cần nhập.
- **💰 Giá vốn sản phẩm** (giá nhập từng sản phẩm) sửa ở **Cài đặt**. Có giá vốn thì máy mới tính được lãi.
- **🏦 Tiền & công nợ** (thẻ 📊 Lãi lỗ): bấm **🔗 Nối link** để nối file Google Sheet kế toán (Sổ chi). Số dư ngân hàng lấy từ sao kê, không cần trang Số dư. Công nợ nhà cung cấp ghi ở mục **🧾 Công nợ nhà cung cấp**. Máy tự đọc lại 3 tiếng 1 lần.
  - **🏦 Tài sản ròng** (từ 22/11/2026, dưới 4 ô tiền): tiền ngân hàng + tiền đơn sắp về + hàng trong kho (số còn ở tab Kho × 💰 Giá vốn) − nợ nhà cung cấp. Dòng 💧 cho biết nếu trả hết nợ nhà cung cấp hôm nay thì ngân hàng còn bao nhiêu. Sản phẩm kho chưa có giá vốn thì chưa được cộng (máy ghi số sản phẩm thiếu): nhập ở ⚙️ Cài đặt → 💰 Giá vốn.

## Hàng tồn kho tính bằng tiền

Số lượng hàng do **người lo kho** ghi trên tab 📦 Kho (hàng về, lấy ra, đếm kho cuối tuần). Kế toán **không đếm lại**, chỉ xem số tiền.

![Chọn ngày (1), giá trị tồn kho (2), sản phẩm chưa có giá (3), hàng về kho (4)](/huong-dan/img/ke-toan-ton-kho.webp)

Bấm thẻ **📦 Hàng tồn kho** (nhóm 🧾 Khi có hoá đơn) ở tab 💼 Kế toán:

1. Chọn **Hôm nay**, hoặc **Cuối tháng …** khi chốt sổ cuối tháng.
2. **Giá trị hàng tồn** = số hộp còn × giá nhập. Đây là số ghi vào báo cáo cuối tháng.
3. Dòng **chưa có giá**: vào **Cài đặt → 💰 Giá vốn sản phẩm** thêm giá nhập. Dòng **chưa đếm**: nhắc người kho đếm sản phẩm đó.
4. Bấm **📥 Hàng về kho** để xem từng lần hàng về (ngày, số lượng, người ghi). **Trước khi trả tiền nhà cung cấp**, so số trên hoá đơn với số ở đây. Hoá đơn ghi nhiều hơn số kho nhận thì hỏi người kho và nhà cung cấp trước khi trả.

## Theo dõi từ ngày nào?

Thẻ **⚙️ Cài đặt** (nhóm 📅 Cuối tháng): chọn **ngày bắt đầu theo dõi tiền về** rồi bấm Lưu. Đơn đặt trước ngày này không tính vào tiền treo (thường là đơn đã đối soát xong ở sổ sách cũ). Mặc định: 01/10/2026.

Cũng ở đây: **Tài khoản nhận tiền**, mỗi dòng 1 tài khoản (mặc định: Công ty, Anh Sơn, Hộ kinh doanh). Sửa xong bấm **Lưu tài khoản**.

## Quản trị cấp quyền Kế toán (làm 1 lần)

![Chọn quyền Kế toán (1), bấm Lưu nhân sự (2)](/huong-dan/img/ke-toan-quyen.webp)

Quản trị vào **Cài đặt → Nhân sự được vào CRM**, thêm email của kế toán (hoặc tìm dòng có sẵn), rồi:

1. Ở ô **Quyền**, chọn **Kế toán**.
2. Bấm **Lưu nhân sự**.

Kế toán mở **[ketoan.thucduonglanh.vn](https://ketoan.thucduonglanh.vn)**, đăng nhập bằng email đó (mã 6 số gửi về email) là vào thẳng tab **💼 Kế toán**. Đưa ra màn hình điện thoại sẽ có biểu tượng **Kế toán TDL**. Quản trị muốn xem tab này: bấm **••• Thêm** → **Kế toán**.

## Câu hỏi hay gặp

**Doanh số khác tiền về thế nào?**
Doanh số tính lúc **lên đơn**. Tiền về là tiền **đã vào tài khoản công ty**. Đơn đã giao nhưng hãng chưa trả tiền vẫn có doanh số, nhưng chưa có tiền về.

**Vì sao tiền hãng trả ít hơn tiền thu hộ?**
Hãng trừ phí ship trước khi chuyển tiền. Máy ghi số **tiền thu hộ** vào đơn, phần phí ship ghi riêng vào phí ship thật của đơn.

**Sàn Shopee / TikTok Shop thì sao?**
Tiền sàn không đi qua hãng vận chuyển của công ty nên không nằm ở đây. Số sàn đã có trong lãi lỗ (lấy từ tab Sàn).
