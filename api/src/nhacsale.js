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
const sent1 = t => { t = cut(t, 400); const i = t.search(/[.!?](\s|$)/); return i > 0 && i < 260 ? t.slice(0, i + 1) : cut(t, 220); }; // câu đầu = phần quan trọng của ưu đãi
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
  const until = o => o.until ? ' (tới ' + o.until.split('-').reverse().slice(0, 2).join('/') + ')' : '';
  const L = ['☀️ ' + WD[vn(now).getUTCDay()][0].toUpperCase() + WD[vn(now).getUTCDay()].slice(1) + ' ' + dm(day) + ' – việc gửi khách hôm nay'];
  if (offers.length) L.push('', '🎁 Ưu đãi:', ...offers.slice(0, 4).map(o => '• ' + cut(o.title, 60) + until(o) + (o.text ? '\n   ' + sent1(o.text) : '')));
  if (send.length) L.push('', '📲 Gửi khách:', ...send.map(o => '• ' + o.n + (o.dd ? ' → mời khách cũ tự đặt trên web' : o.k === 'qua' ? ' → gợi ý quà' : ' → chỉ chúc, không bán')));
  if (soon.length) L.push('', '📅 Mai: ' + soon.map(o => o.n).join(', '));
  L.push('', '👉 Cách gửi:',
    send.length ? '1. CRM → Hôm nay → 🎉 Dịp chúc khách → ▶ Gửi lần lượt' : '1. CRM → Khách đã mua → 📣 Gửi ưu đãi',
    '2. Copy tin → dán Zalo → ✅ Đã gửi',
    '(Tin có sẵn link riêng của bạn, khách đặt là đơn của bạn)',
    '', '📣 Đăng bài: Hôm nay → 📣 Lấy bài hôm nay',
    '', CRM_URL);
  return L.join('\n');
}

/** 🎉 Tin 16h đúng Ngày Đôi: số tới giờ + nhắc gửi nốt. '' nếu hôm nay không phải ngày đôi / Ngày Đôi tắt */
export async function snDdAfternoon(x, now) {
  const day = fmtDate(now, 'yyyyMMdd'); if (!isDdDay(day)) return '';
  const st = await ddStatus(x, now).catch(() => ({ on: false })); if (!st.on) return '';
  const r = (await ddStats(x, now))[0]; if (!r || r.day.split('/')[0] !== String(+day.slice(6, 8))) return '';
  return ['🎉 Ngày Đôi ' + dm(day) + ' – 16h',
    '• Đơn web: ' + r.web.n + (r.web.sale ? ' (' + r.web.sale + ' qua link sale)' : ''),
    st.n ? '• Quà đơn đầu: còn ' + st.left + ' suất' : null,
    '• Đã nhắn ' + r.sent + ' khách' + (r.sent ? ', ' + r.bought + ' đã đặt' : ''),
    '', '⏰ Chưa gửi thì gửi trước 21h:',
    'CRM → Hôm nay → 🎉 Dịp chúc khách → ▶ Gửi lần lượt',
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
