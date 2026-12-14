/* ================================================================ 📣 Trợ lý Zalo nhắc chương trình trong NHÓM SALE (14/12/2026, anh Sơn)
 * Nick trợ lý đã ở trong nhóm Zalo của sale. Nhóm sale KHÔNG nằm trong cfg.groups (nhóm khách) → trợ lý không chào, không trả lời, không lọc tin rác ở đó;
 * chỉ đăng tin nhắc (bảng zb_out, kind 'post', ref 'announce' để không đo tương tác như bài khách). Cài ở CRM → 🤖 Trợ lý Zalo → ⚙️ Cài đặt → 📣 Nhóm sale.
 *   ☀️ 8h (cfg.saleAt) thứ 2–7: ưu đãi đang chạy + dịp gửi khách hôm nay / ngày mai (zday.js saleDays) + cách gửi khách + nhắc đăng bài. Không có gì để nhắc thì không gửi.
 *      Chủ nhật (sale nghỉ) chỉ gửi khi hôm nay / mai là Ngày Đôi.
 *   🎉 16h đúng Ngày Đôi: đơn web tới giờ, suất quà còn, cả nhóm đã nhắn bao nhiêu khách → nhắc ai chưa gửi tranh thủ trước 21h.
 * Không ghi tên từng sale, không số tiền từng người (Tin vui PA A: không so người trong nhóm chung). */
import { run, kvGet, kvSet, fmtDate, TZ_MS, DAY, CRM_URL } from './lib.js';
import { offersLive } from './salemkt.js';
import { saleDays, isDdDay, addDay } from './zday.js';
import { ddOcc, ddStats, ddStatus } from './ngaydoi.js';

const WD = ['Chủ nhật', 'thứ 2', 'thứ 3', 'thứ 4', 'thứ 5', 'thứ 6', 'thứ 7'];
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
const dm = d => +d.slice(6, 8) + '/' + +d.slice(4, 6);
const vn = t => new Date(t + TZ_MS);
const hm = t => { const v = vn(t); return v.getUTCHours() * 60 + v.getUTCMinutes(); };

/** ☀️ Tin 8h: '' nếu hôm nay không có gì để nhắc */
export async function snMorning(x, now) {
  const day = fmtDate(now, 'yyyyMMdd'), tmr = addDay(day, 1), sun = vn(now).getUTCDay() === 0;
  const occ = (await ddOcc(x, saleDays(day, 2)).catch(() => [])).filter(o => o.k !== 'sn' && o.from <= tmr && o.to >= day);
  const send = occ.filter(o => o.from <= day), soon = occ.filter(o => o.from > day);
  const offers = await offersLive(x, now, true).catch(() => []); // true: hôm trước Ngày Đôi có luôn ưu đãi của ngày mai
  if (sun && !(isDdDay(day) || isDdDay(tmr))) return '';
  if (!offers.length && !occ.length) return '';
  const L = ['☀️ Chào cả nhà sale! Nhắc chương trình ' + WD[vn(now).getUTCDay()] + ' ' + dm(day) + ' 🌿'];
  if (offers.length) L.push('', '🎁 ƯU ĐÃI ĐANG CHẠY (nói đúng như sau với khách):', ...offers.slice(0, 6).map(o => '• ' + cut(o.title, 80) + (o.text ? ': ' + cut(o.text, 320) : '') + (o.until ? ' (đến hết ' + o.until.split('-').reverse().slice(0, 2).join('/') + ')' : '')));
  if (send.length) L.push('', '📲 HÔM NAY GỬI KHÁCH:', ...send.map(o => '• ' + o.n + (o.dd ? ' → nhắn khách cũ mời TỰ ĐẶT TRÊN WEB, gửi tới hết ' + (o.to === day ? 'hôm nay' : dm(o.to)) : o.k === 'qua' ? ' (gợi ý quà, khách đồng ý nhận ưu đãi)' : ' (lời chúc, không chào bán)')));
  if (soon.length) L.push('', '📅 NGÀY MAI: ' + soon.map(o => o.n).join(' · ') + '. Chuẩn bị trước nha.');
  L.push('', '👉 CÁCH GỬI KHÁCH (vài phút):',
    '1. Mở CRM → tab Hôm nay → khung 🎉 Dịp chúc khách → ▶ Gửi lần lượt. CRM tự điền tên khách + LINK RIÊNG của mình (khách đặt qua link, đơn tính cho mình).',
    '2. Ưu đãi khác: tab Khách đã mua → lọc khách → 📣 Gửi ưu đãi → chọn ưu đãi.',
    '3. Bấm 📋 Copy tin & mở Zalo → dán, gửi → quay lại bấm ✅ Đã gửi.',
    '', '📣 ĐĂNG BÀI: tab Hôm nay → 📣 Lấy bài hôm nay → Copy bài + Lưu ảnh → đăng Facebook / Zalo cá nhân, làm theo bước bình luận có link riêng.',
    '', CRM_URL);
  return L.join('\n');
}

/** 🎉 Tin 16h đúng Ngày Đôi: số tới giờ + nhắc gửi nốt. '' nếu hôm nay không phải ngày đôi / Ngày Đôi tắt */
export async function snDdAfternoon(x, now) {
  const day = fmtDate(now, 'yyyyMMdd'); if (!isDdDay(day)) return '';
  const st = await ddStatus(x, now).catch(() => ({ on: false })); if (!st.on) return '';
  const r = (await ddStats(x, now))[0]; if (!r || r.day.split('/')[0] !== String(+day.slice(6, 8))) return '';
  return ['🎉 Ngày Đôi ' + dm(day) + ': cập nhật lúc 16h',
    '• Đơn khách tự đặt trên web hôm nay: ' + r.web.n + (r.web.sale ? ' (' + r.web.sale + ' đơn qua link sale)' : ''),
    st.n ? '• Quà "' + st.n + ' đơn đầu tiên": còn ' + st.left + ' suất' : null,
    '• Cả nhóm đã nhắn ' + r.sent + ' khách' + (r.sent ? ', ' + r.bought + ' khách đã đặt' : ''),
    '', '⏰ Ưu đãi chỉ tới hết hôm nay. Ai chưa gửi thì tranh thủ trước 21h: CRM → Hôm nay → 🎉 Dịp chúc khách → ▶ Gửi lần lượt. Khách ngại thao tác thì hướng dẫn khách bấm link, chọn món, Đặt hàng (quà tự vào đơn).',
    '', CRM_URL].filter(s => s !== null).join('\n');
}

/** Cron (trong zbotTick): tới giờ thì xếp tin vào hàng chờ của trợ lý, mỗi tin 1 lần / ngày (kv sn_<ngày>_<loại>) */
export async function snTick(x, cfg, now) {
  if (!cfg.on || !cfg.saleGroup || cfg.saleRemind === false) return;
  const day = fmtDate(now, 'yyyyMMdd'), at = String(cfg.saleAt || '08:00'), m0 = +at.slice(0, 2) * 60 + +at.slice(3, 5), m = hm(now);
  for (const [k, from, make] of [['sang', m0, snMorning], ['dd', 16 * 60, snDdAfternoon]]) {
    if (m < from || m > from + 120) continue; // trễ quá 2 tiếng (máy chủ lỗi) thì thôi, không nhắc muộn
    const key = 'sn_' + day + '_' + k; if (await kvGet(x.db, key)) continue;
    await kvSet(x.db, key, '1', 3 * DAY);
    const text = await make(x, now);
    if (text) await snQueue(x, cfg.saleGroup, text, now);
  }
}
export async function snQueue(x, gid, text, now) {
  await run(x.db, "INSERT INTO zb_out (kind, gid, text, img, due, at, ref) VALUES ('post', ?, ?, '', ?, ?, 'announce')", gid, text.slice(0, 3800), now, now);
}
