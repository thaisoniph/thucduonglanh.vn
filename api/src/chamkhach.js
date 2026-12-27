// 🌱 Chăm khách hỏi chưa mua: nối cuộc gọi với Zalo của khách (27/12/2026, anh Sơn, CRM Việt An: đa số khách mua sau vài lần được chăm).
// - Chỉ chạy khi máy chủ có biến CHAM_KHACH (brands/vietan/wrangler.toml) và giao diện có cfg.cham_khach (brands/vietan.json: lịch chăm, câu gợi ý). Thực Dưỡng Lành không có → mọi thứ như cũ.
// - Nguyên tắc: khách hỏi đang mở, đã liên hệ thì LUÔN có ngày chăm tiếp. Giao diện gửi ngày theo lịch; quên gửi thì máy chủ tự đặt sau 2 ngày.
// - CRM không gửi tin, không đọc tin: sale mở Zalo của chính mình (zalo.me/<số>), dán tin đã chép sẵn, tự bấm gửi rồi bấm "Đã gửi".
// - 3 cột thêm vào leads (chỉ ở công ty bật): care_n = số lần đã chăm được khách · nhom = khách nuôi / trồng gì · zalo = 1 nhắn được, -1 không có Zalo.
import { run, all, first, kvGet, kvSet, DAY, TZ_MS, startOfDay } from './lib.js';

export const ckOn = env => !!(env && env.CHAM_KHACH);
export const CK_LOG = 'Nhắn Zalo', CK_SENT = 'Đã gửi', CK_NONE = 'Khách không có Zalo';

/** Mẫu tin Zalo cho khách men vi sinh chưa mua. [cột "Khi nào", cột "Mục đích", nội dung]; sửa ở Cài đặt → Mẫu tin. Không ghi phòng / trị bệnh, không hứa ngày giao hàng, không ghi số chưa có trong tài liệu. */
export const CK_WHEN = 'Chưa mua';
export const CK_TPL = [
  ['gọi nhỡ', 'Dạ em chào [Tên], em là [NV] bên Việt An, chuyên men vi sinh cho chăn nuôi, thủy sản và trồng trọt. Em vừa gọi mà chưa gặp được [Tên]. [Tên] rảnh lúc nào thì nhắn em một tiếng, em gọi lại ạ.'],
  ['lần 1 · Chăn nuôi', 'Dạ em là [NV] bên Việt An, vừa nói chuyện với [Tên] về men vi sinh cho đàn vật nuôi ạ. Em gửi [Tên] liều tham khảo để mình xem trước:\n• Bacillus: 20–40 g cho 1 tấn thức ăn\n• Trộn men với một ít cám trước, rồi mới trộn vào cả mẻ cho đều\n[Tên] nhắn em loại vật nuôi, số con và lượng cám mỗi ngày, em tính giúp mình cần bao nhiêu men nhé.'],
  ['lần 1 · Thủy sản', 'Dạ em là [NV] bên Việt An, vừa nói chuyện với [Tên] về men vi sinh cho ao nuôi ạ. Em gửi [Tên] liều tham khảo để mình xem trước:\n• Tạt ao: 1 kg Bacillus cho 8.000–10.000 m³ nước, khoảng 7 ngày một lần\n• Đánh men buổi sáng, bật quạt nước, không dùng cùng lúc với thuốc diệt khuẩn\n[Tên] nhắn em diện tích ao và độ sâu nước, em tính giúp mình cần bao nhiêu men nhé.'],
  ['lần 1 · Trồng trọt', 'Dạ em là [NV] bên Việt An, vừa nói chuyện với [Tên] về vi sinh cho đất và cây trồng ạ. Em gửi [Tên] cách dùng tham khảo để mình xem trước:\n• Pha 100 g hỗn hợp vi sinh với 200 lít nước sạch không có clo, dùng hết trong 24 giờ\n• Tưới gốc 0,5–2 lít mỗi gốc, 7–15 ngày một lần\n[Tên] nhắn em loại cây và diện tích, em tính giúp mình cần bao nhiêu nhé.'],
  ['lần 1 · Đại lý, nhà máy', 'Dạ em là [NV] bên Việt An, vừa nói chuyện với [Tên] về nguyên liệu men vi sinh ạ. Bên em có đủ dòng Bacillus, nấm men, enzyme, mỗi lô có phiếu kiểm nghiệm. Giá tính theo tổng số kg mỗi đơn: từ 25 kg giảm 10%, từ 100 kg giảm 20%.\n[Tên] nhắn em chủng đang cần và lượng dùng mỗi tháng, em làm báo giá gửi mình nhé.'],
  ['lần 1', 'Dạ em là [NV] bên Việt An, vừa nói chuyện với [Tên] về men vi sinh ạ. Bên em có men cho chăn nuôi, thủy sản và trồng trọt, cách dùng từng loại em để ở đây: https://vietanbio.vn\n[Tên] nhắn em mình đang nuôi hay trồng gì, quy mô bao nhiêu, em gửi đúng loại và tính lượng dùng cho mình nhé.'],
  ['lần 2', 'Dạ em [NV] bên Việt An đây ạ. Mua men vi sinh thì nên xem số vi khuẩn sống trong mỗi gam, nên lô nào bên em cũng có phiếu kiểm nghiệm. [Tên] muốn xem phiếu của loại nào, em gửi ngay cho mình ạ. Mình đang dùng loại khác thì cứ gửi em ảnh nhãn, em so giúp số vi khuẩn và liều dùng.'],
  ['lần 3', 'Dạ em cảm ơn [Tên] đã nghe máy ạ. Để mình dễ tính, [Tên] nhắn em quy mô hiện tại (số con và lượng cám mỗi ngày, hoặc diện tích ao và độ sâu nước), em tính ra số kg men cần dùng và chi phí cho một tháng. Mình xem con số rồi quyết sau cũng được ạ.'],
  ['lần 4', 'Dạ [Tên] ơi, nếu mình còn phân vân thì không cần mua nhiều ngay ạ. Bacillus bên em chia lẻ từ 1 kg. Mình dùng thử ở một ao hoặc một ô chuồng, bên còn lại giữ như cũ, ghi lại vài tuần rồi so hai bên. [Tên] muốn thử ở đâu trước, em tính lượng cho mình nhé.'],
  ['lần 5', 'Dạ em gửi [Tên] mức giá theo số kg mỗi đơn để mình tiện tính cho đợt tới ạ:\n• Dưới 25 kg: giá niêm yết\n• Từ 25 kg: giảm 10%\n• Từ 100 kg: giảm 20%\n[Tên] cho em biết đợt tới mình bắt đầu khi nào và cần khoảng bao nhiêu kg, em làm báo giá gửi mình ạ.'],
  ['lần 6', 'Dạ em [NV] bên Việt An ạ. Lâu rồi em chưa hỏi thăm, dạo này việc nuôi trồng bên mình thế nào rồi [Tên]? Mình cần hỏi gì về men vi sinh, cách trộn hay liều dùng thì cứ nhắn em, chưa mua cũng không sao ạ.'],
  ['mỗi tháng', 'Dạ em [NV] bên Việt An chào [Tên] ạ. Mình sắp vào đợt nuôi hay vụ mới chưa ạ? Khi nào [Tên] chuẩn bị, nhắn em trước vài hôm, em tính sẵn lượng men và gửi báo giá để mình chủ động nhé.']
];

let ok = false;
/** Cột thêm + mẫu tin (mỗi thứ 1 lần). Chạy trước khi tải dữ liệu nên phải gọi bằng await. */
export async function ckSchema(x) {
  if (ok || !ckOn(x.env)) return;
  const has = {}; (await all(x.db, 'PRAGMA table_info(leads)')).forEach(c => { has[c.name] = 1; });
  for (const [c, def] of [['care_n', 'INTEGER DEFAULT 0'], ['nhom', "TEXT DEFAULT ''"], ['zalo', 'INTEGER DEFAULT 0']]) if (!has[c]) { try { await run(x.db, 'ALTER TABLE leads ADD COLUMN ' + c + ' ' + def); } catch (e) { if (!/duplicate/i.test(e.message)) throw e; } }
  if (!has.care_n) await run(x.db, "UPDATE leads SET care_n = (SELECT count(*) FROM logs g WHERE replace(g.ref, '''', '') = leads.phone AND g.what = 'Tư vấn' AND g.result != 'Không nghe máy' AND g.time >= leads.time - 60000) WHERE last_at IS NOT NULL"); // khách đang chăm dở: tính cả các lần đã gọi
  if (!await kvGet(x.db, 'ck_tpl_seed')) {
    for (const [p, t] of CK_TPL) if (!await first(x.db, 'SELECT 1 FROM templates WHERE when_txt = ? AND purpose = ?', CK_WHEN, p)) await run(x.db, 'INSERT INTO templates (when_txt, purpose, text) VALUES (?, ?, ?)', CK_WHEN, p, t);
    await kvSet(x.db, 'ck_tpl_seed', '1');
  }
  ok = true;
}
export const ckOut = r => r.care_n === undefined ? null : { careN: Number(r.care_n) || 0, nhom: r.nhom || '', zl: Number(r.zalo) || 0 };
/** Ngày chăm mặc định (9h sáng) khi giao diện không gửi: sau n ngày, trúng Chủ nhật thì sang thứ Hai. */
export function ckNext(now, n) { let d = startOfDay(now) + n * DAY; if (new Date(d + TZ_MS).getUTCDay() === 0) d += DAY; return d + 9 * 3600e3; }

/**
 * lead_zalo {id, op}: sent = đã gửi tin Zalo (step 1 = đây là 1 lần chăm trong lịch → đếm lần, đặt ngày tiếp; không có step = nhắn thêm sau cuộc gọi, chỉ ghi nhật ký)
 *   · none = khách không có Zalo · hen {callback} = đổi ngày chăm tiếp · nhom {nhom} = khách nuôi / trồng gì.
 * Khách chưa ai gọi lần nào thì nhắn Zalo không được tính là đã liên hệ (vẫn nằm trong danh sách phải gọi).
 */
export async function ckZalo(x, u, d, T) {
  if (!ckOn(x.env)) return { ok: false, error: 'Tính năng này chưa bật.' };
  const ld = await T.leadGet(x, d.id); if (!ld) return { ok: false, error: 'Không tìm thấy khách hỏi.' };
  const g = await T.guardLead(x, u, ld); if (g) return { ok: false, error: g };
  const now = Date.now(), f = {}, open = ld.status === 'Mới hỏi' || ld.status === 'Đang tư vấn';
  if (d.op === 'nhom') f.nhom = String(d.nhom || '').slice(0, 40);
  else if (d.op === 'hen') { const cb = T.dateOrBlank(d.callback); if (!cb) return { ok: false, error: 'Chọn ngày chăm tiếp giúp em.' }; if (!open) return { ok: false, error: 'Khách này đã chốt hoặc không mua nên không đặt hẹn nữa.' }; f.callback = cb; }
  else if (d.op === 'none') { f.zalo = -1; await T.crmLog(x, u, CK_LOG, ld.phone, ld.name, CK_NONE, ''); }
  else if (d.op === 'sent') {
    f.zalo = 1;
    if (d.step && open && ld.last_at) { f.last_at = now; f.care_n = (Number(ld.care_n) || 0) + 1; f.status = 'Đang tư vấn'; f.callback = T.dateOrBlank(d.callback) || ckNext(now, 2); }
    await T.crmLog(x, u, CK_LOG, ld.phone, ld.name, CK_SENT, String(d.tin || '').slice(0, 120));
  } else return { ok: false, error: 'Lệnh không đúng.' };
  await T.leadUpdate(x, d.id, f);
  const r = await T.leadGet(x, d.id);
  return Object.assign({ ok: true, at: now, status: r.status, lastAt: r.last_at, callback: r.callback, owner: r.owner || '' }, ckOut(r));
}
