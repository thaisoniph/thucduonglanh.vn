// 🎉 Ngày Đôi Sống Lành (10/11/2026, anh Sơn): các ngày 1/1, 2/2 … 12/12 (giờ Việt Nam), đơn ĐẶT TRÊN WEB được:
//   miễn ship đơn từ free_ship_min (0 = mọi đơn) + đơn từ gift_min tặng quà + first_n đơn đầu tiên trong ngày (từ first_min) tặng thêm quà.
//   24/12/2026 anh Sơn: miễn ship từ 500k như ngày thường (11/11/2026: 150k); đơn dùng mã giảm tiền / % (discount > 0) vẫn miễn ship nhưng KHÔNG kèm quà (không cộng dồn).
// Không cần mã: máy chủ tự trừ ship, tự thêm quà vào đơn (dòng 🎁, giá 0) và ghi chú "🎉 Ngày Đôi d/m: …" để kho gói kèm.
// Cài đặt: /admin → Cài đặt chung → 🎉 Ngày Đôi (data/site.json → double_day) → build.py ghi https://thucduonglanh.vn/ngay-doi.json.
// Máy chủ đọc file đó (giữ 10 phút, bản đọc được gần nhất lưu kv dd_cfg); chưa đọc được lần nào thì dùng DEF.
// Đếm suất "N đơn đầu": kv dd_<YYYY-MM-DD> (tăng 1 cho mỗi đơn đủ điều kiện, đơn huỷ không trả suất).
import { first, kvGet, kvSet, fmt } from './lib.js';

const DEF = { enabled: true, name: 'Ngày Đôi Sống Lành', free_ship: true, free_ship_min: 500000, // 24/12/2026 anh Sơn: miễn ship từ 500k như ngày thường (trước 150k) · từ 300k tặng Ruốc · 11 đơn đầu từ 500k tặng thêm Trà
  gift_min: 300000, gift: { name: 'Ruốc Rong Biển Vị Sườn Non Thuần Chay', variant: 'Hũ 165g', label: '1 hũ Ruốc Rong Biển 165g' },
  gift2_min: 0, gift2: null, // bậc 2 (quà thay quà 1 khi đơn đủ mức): đang tắt từ 11/11/2026 trưa cho chương trình đơn giản // gift2: quà bậc 2, đủ mức thì nhận THAY quà 1
  first_n: 11, first_min: 500000, first: { name: 'Trà Hòa Tan DILVANG – Đinh Lăng Chè Vằng', variant: 'Hộp lẻ 75g (15 gói x 5g)', label: '1 hộp Trà DILVANG' },
  gift_skip: ['xi-dau-2s-do-den-nguu-bang'], gift_skip_names: ['Xì dầu'] }; // 14/12/2026: tiền Xì dầu (giá vốn ~65–70%) không tính vào mức quà
const VN = 7 * 3600e3;
let mem = null;

/** Hôm nay (giờ VN) có phải ngày đôi không → { key: '2026-11-11', label: '11/11', d, m } | null */
export function ddDay(t) {
  const d = new Date((t || Date.now()) + VN), day = d.getUTCDate(), m = d.getUTCMonth() + 1;
  return day === m ? { key: d.toISOString().slice(0, 10), label: day + '/' + m, d: day, m } : null;
}
export async function ddCfg(x) {
  if (mem && Date.now() - mem.t < 600e3) return mem.d;
  let d = null;
  try {
    const r = await fetch('https://thucduonglanh.vn/ngay-doi.json', { cf: { cacheTtl: 300, cacheEverything: true } });
    if (r.ok) { const j = await r.json(); d = Object.assign({}, DEF, j); const s = JSON.stringify(j); if (x && (!mem || mem.s !== s)) await kvSet(x.db, 'dd_cfg', s); mem = { t: Date.now(), d, s }; return d; }
  } catch (e) { console.error('ngay-doi.json', e.message); }
  try { const s = x && await kvGet(x.db, 'dd_cfg'); if (s) d = Object.assign({}, DEF, JSON.parse(s)); } catch (e) { }
  d = d || DEF; mem = { t: Date.now() - 480e3, d }; // đọc lỗi: thử lại sau 2 phút
  return d;
}
const num = v => Math.max(0, Math.round(Number(v) || 0));
const k = v => Math.round(num(v) / 1000) + 'K';
const skipT = c => (c.gift_skip_names || []).length ? 'tiền ' + c.gift_skip_names.join(', ') + ' không tính vào mức quà' : '';

/** Câu mô tả ưu đãi (CRM → Ưu đãi đang chạy, bài trợ lý Zalo) */
export function ddText(c, label) {
  const g = [c.gift && num(c.gift_min) ? 'đơn từ ' + k(c.gift_min) + ' tặng ' + c.gift.label : '', c.gift2 && num(c.gift2_min) ? 'đơn từ ' + k(c.gift2_min) + ' tặng ' + c.gift2.label + (c.gift && num(c.gift_min) ? ' (thay cho quà trên)' : '') : '', c.first && num(c.first_n) ? num(c.first_n) + ' đơn đầu tiên' + (num(c.first_min) ? ' từ ' + k(c.first_min) : '') + ' tặng thêm ' + c.first.label : ''].filter(Boolean);
  return [c.free_ship ? 'miễn phí ship ' + (num(c.free_ship_min) ? 'đơn từ ' + k(c.free_ship_min) : 'mọi đơn') : '', ...g].filter(Boolean).join('; ') + (g.length ? ' (quà không áp dụng cùng mã giảm giá' + (skipT(c) ? '; ' + skipT(c) : '') + ')' : '');
}
/** Ưu đãi ảo cho danh sách "Ưu đãi đang chạy" vào đúng ngày đôi (at = mốc thời gian, mặc định bây giờ) */
export async function ddOffer(x, at) {
  const day = ddDay(at); if (!day) return null;
  const c = await ddCfg(x); if (!c.enabled) return null;
  const L = [c.free_ship ? '✅ ' + (num(c.free_ship_min) ? 'Đơn từ ' + k(c.free_ship_min) + ' miễn ship' : 'Miễn ship mọi đơn') : '', c.gift && num(c.gift_min) ? '🎁 Đơn từ ' + k(c.gift_min) + ' tặng ' + c.gift.label : '',
    c.gift2 && num(c.gift2_min) ? '🎁 Đơn từ ' + k(c.gift2_min) + ' tặng ' + c.gift2.label + (c.gift && num(c.gift_min) ? ' (thay quà trên)' : '') : '', c.first && num(c.first_n) ? '⚡ ' + num(c.first_n) + ' đơn đầu tiên' + (num(c.first_min) ? ' từ ' + k(c.first_min) : '') + ' tặng thêm ' + c.first.label : '', (c.gift && num(c.gift_min)) || (c.first && num(c.first_n)) ? (skipT(c) ? '(' + skipT(c)[0].toUpperCase() + skipT(c).slice(1) + ')' : '') : ''].filter(Boolean);
  const msg = 'Dạ em chào [Tên] ạ 🌿 Hôm nay ' + day.label + ' nhà Thực Dưỡng Lành có ' + (c.name || 'Ngày Đôi') + ', chỉ trong hôm nay thôi ạ:\n' + L.join('\n') +
    '\nNếu nhà mình sắp dùng hết [Sản phẩm] thì đặt hôm nay là lợi nhất ạ. [Tên] bấm link này đặt trên web là quà tự vào đơn: [Link]\nNếu [Tên] ngại thao tác, cứ nhắn em tên, số điện thoại, địa chỉ, em đặt giúp luôn ạ.';
  return { id: 'ngaydoi', auto: 1, msg, title: '🎉 ' + (c.name || 'Ngày Đôi') + ' ' + day.label + ' (chỉ khi đặt trên web)', prod: '',
    text: 'Chỉ trong ngày ' + day.label + ', khách tự đặt trên web thucduonglanh.vn: ' + ddText(c, day.label) + '. Không cần mã, quà tự ghi vào đơn. Đặt qua sale / gọi điện không áp dụng.', until: day.key, by: 'Tự động', at: 0 };
}

/** Web gọi: còn bao nhiêu suất quà "N đơn đầu" hôm nay */
export async function ddStatus(x, at) { // at: mốc thời gian (mặc định bây giờ; nhacsale.js truyền giờ chạy)
  const day = ddDay(at); if (!day) return { on: false };
  const c = await ddCfg(x); if (!c.enabled) return { on: false };
  const used = Number(await kvGet(x.db, 'dd_' + day.key)) || 0, n = num(c.first_n);
  return { on: true, label: day.label, n, left: Math.max(0, n - used) };
}

/** Đơn web vào ngày đôi: bỏ phí ship, thêm quà vào data.items, ghi chú. Trả { label, ship, gifts, rank } để trang cảm ơn hiện cho khách. */
export async function ddApply(x, data) {
  const day = ddDay(); if (!day) return null;
  const c = await ddCfg(x); if (!c.enabled) return null;
  const sub = num(data.subtotal), cu = data.customer || (data.customer = {}), items = Array.isArray(data.items) ? data.items : (data.items = []);
  const sk = Array.isArray(c.gift_skip) ? c.gift_skip : [], skv = items.filter(i => i && !i.gift && sk.includes(String(i.slug || ''))).reduce((a, i) => a + (Number(i.subtotal) || (Number(i.price) || 0) * (Number(i.qty) || 1)), 0);
  const gsub = Math.max(0, sub - skv); // 14/12/2026 anh Sơn: tiền SP lãi mỏng (Xì dầu) không tính vào mức quà, vẫn tính vào mức miễn ship
  const out = { label: day.label, ship: false, gifts: [] }, why = [], n = num(c.first_n);
  if (c.free_ship && sub >= num(c.free_ship_min)) { const sh = num(data.shipping); if (sh) { data.total = Math.max(0, (Number(data.total) || 0) - sh); data.shipping = 0; } out.ship = true; why.push('miễn ship'); }
  const low = Math.min(c.gift && c.gift.name && num(c.gift_min) ? num(c.gift_min) : Infinity, c.gift2 && c.gift2.name && num(c.gift2_min) ? num(c.gift2_min) : Infinity, c.first && c.first.name && n ? num(c.first_min) : Infinity);
  if (num(data.discount) > 0 && gsub >= low) { out.noGift = true; why.push('không kèm quà vì đơn đã dùng mã giảm ' + fmt(data.discount)); } // không cộng dồn quà với mã giảm giá
  else {
  const give = (g, txt) => { items.push({ name: g.name, variant: g.variant || '', qty: 1, price: 0, subtotal: 0, gift: true }); out.gifts.push(g.label); why.push('🎁 ' + g.label + ' (' + txt + ')'); };
  if (c.gift2 && c.gift2.name && num(c.gift2_min) && gsub >= num(c.gift2_min)) give(c.gift2, 'đơn từ ' + fmt(c.gift2_min)); // bậc 2 thay bậc 1
  else if (c.gift && c.gift.name && num(c.gift_min) && gsub >= num(c.gift_min)) give(c.gift, 'đơn từ ' + fmt(c.gift_min));
  if (c.first && c.first.name && n && gsub >= num(c.first_min)) {
    const r = await first(x.db, "INSERT INTO kv (k, v, exp) VALUES (?, '1', ?) ON CONFLICT(k) DO UPDATE SET v = CAST(v AS INTEGER) + 1 RETURNING v", 'dd_' + day.key, Date.now() + 40 * 864e5);
    const i = Number(r && r.v) || 0;
    if (i && i <= n) { out.rank = i; out.n = n; give(c.first, 'đơn thứ ' + i + '/' + n + ' hôm nay'); }
  }
  }
  if (skv && sub >= low && gsub < low && !out.noGift) why.push((c.gift_skip_names || []).join(', ') + ' không tính vào mức quà');
  if (!why.length) return null; // đơn nhỏ hơn mức miễn ship, không có quà: đơn bình thường
  cu.note = (cu.note ? cu.note + ' · ' : '') + '🎉 Ngày Đôi ' + day.label + ': ' + why.join(', ');
  return out;
}

/** 🧧 Quà Tết 2027 đặt sớm (anh Sơn chốt 11/11/2026, kế hoạch V-2026-11-024): đơn web có set Quà Tết (slug set-qua-tet-*) từ 849.000đ trở lên,
 *  đặt trước 16/12/2026 (giờ Việt Nam) → tặng 1 hũ Ruốc Rong Biển Vị Sườn Non: thêm dòng quà vào đơn (giá 0) + ghi chú cho kho. Cộng dồn được với mã giảm giá và Ngày Đôi. */
export const QT_EARLY_END = Date.UTC(2026, 11, 15, 17, 0, 0); // 00:00 ngày 16/12/2026 giờ Việt Nam
export function qtetApply(data, now) {
  if ((now || Date.now()) >= QT_EARLY_END) return null;
  const items = Array.isArray(data.items) ? data.items : [];
  const v = items.filter(i => i && !i.gift && /^set-qua-tet-/.test(String(i.slug || ''))).reduce((a, i) => a + (Number(i.subtotal) || (Number(i.price) || 0) * (Number(i.qty) || 1)), 0);
  if (v < 849000) return null;
  items.push({ name: 'Ruốc Rong Biển Vị Sườn Non', variant: 'Hũ 165g', qty: 1, price: 0, subtotal: 0, gift: true });
  const cu = data.customer || (data.customer = {});
  cu.note = (cu.note ? cu.note + ' · ' : '') + '🧧 Quà Tết đặt sớm (trước 16/12): tặng 1 hũ ruốc rong biển, nhớ đóng kèm';
  return '1 hũ Ruốc Rong Biển Vị Sườn Non';
}

/** 📣 Dịp sale nhắn khách (zday.js saleDays, id dd1…dd12): điền {UD} = điều kiện ưu đãi hiện tại; Ngày Đôi tắt thì bỏ (14/12/2026) */
export async function ddOcc(x, L) {
  if (!L.some(o => o.dd)) return L;
  const c = await ddCfg(x);
  return L.filter(o => !o.dd || c.enabled).map(o => o.dd ? Object.assign({}, o, { t: o.t.replace('{UD}', ddText(c)) }) : o);
}

/** 📊 Kết quả 3 Ngày Đôi gần nhất (CRM → Marketing → Ưu đãi): đơn web trong ngày (có quà Ngày Đôi, qua link sale, từ bài nhóm Zalo / Fanpage),
 *  so với mọi đơn trong ngày; sale đã nhắn bao nhiêu khách (nhật ký "Gửi lời chúc" của dịp), bao nhiêu khách đó đặt đơn trong ngày. */
export async function ddStats(x, at) {
  const now = at || Date.now(), v = new Date(now + VN), out = [];
  const ok = "status NOT LIKE '%uỷ%' AND status NOT LIKE '%ủy%' AND status NOT LIKE '%oàn%'";
  for (let y = v.getUTCFullYear(), m = v.getUTCMonth() + 1; out.length < 3; m--) {
    if (!m) { m = 12; y--; }
    const t0 = Date.UTC(y, m - 1, m) - VN; if (t0 > now) continue; // ngày đôi tháng này chưa tới
    const t1 = t0 + 864e5, mm = String(m).padStart(2, '0'), camp = 'Ngày Đôi ' + m + '/' + m + ' ' + mm + '/' + mm + '/' + String(y).slice(2); // tên dịp như zday.js saleDays
    const [w, a, s] = await Promise.all([
      first(x.db, `SELECT count(*) n, coalesce(sum(total), 0) t, sum(note LIKE '%🎉 Ngày Đôi%') dd, sum(note LIKE '%🔗 Đặt qua link%') sale,
        sum(source LIKE 'zalo / nhom%' OR first_source LIKE 'zalo / nhom%') zl, sum(source LIKE 'facebook / fanpage%' OR first_source LIKE 'facebook / fanpage%') fp
        FROM orders WHERE time >= ? AND time < ? AND id LIKE 'TDL%' AND ${ok}`, t0, t1),
      first(x.db, `SELECT count(*) n, coalesce(sum(total), 0) t FROM orders WHERE time >= ? AND time < ? AND ${ok}`, t0, t1),
      first(x.db, `SELECT count(DISTINCT replace(ref, '''', '')) n, (SELECT count(DISTINCT o.phone) FROM orders o WHERE o.time >= ? AND o.time < ? AND ${ok.replace(/status/g, 'o.status')}
        AND o.phone IN (SELECT replace(ref, '''', '') FROM logs WHERE what = 'Gửi lời chúc' AND result = ?)) b FROM logs WHERE what = 'Gửi lời chúc' AND result = ?`, t0, t1, camp, camp)]);
    out.push({ day: m + '/' + m + '/' + y, web: { n: w.n || 0, t: w.t || 0, dd: w.dd || 0, sale: w.sale || 0, zl: w.zl || 0, fp: w.fp || 0 }, all: { n: a.n || 0, t: a.t || 0 }, sent: s.n || 0, bought: s.b || 0 });
  }
  return out;
}
