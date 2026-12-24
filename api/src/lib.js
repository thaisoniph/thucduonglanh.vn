// Hàm dùng chung: số điện thoại, tiền, ngày giờ Việt Nam, băm MD5, đọc/ghi D1.

export const TZ_MS = 7 * 3600e3; // Việt Nam UTC+7, không đổi giờ mùa hè
export const DAY = 864e5;
export const CRM_URL = 'https://crm.thucduonglanh.vn';
export const MKT_URL = 'https://mkt.thucduonglanh.vn'; // cùng trang CRM, mở thẳng tab Marketing – link gửi cho nhân sự marketing
/** 10/11/2026 (anh Sơn): mỗi vai trò một địa chỉ, đều là cùng CRM – crm. (Sale & CSKH, Quản lý), quantri. (Quản trị), mkt., kho., ketoan. Trùng bảng HOSTS / roleHost trong crm/app.js. */
export const ROLE_URL = role => role === 'Quản trị' ? 'https://quantri.thucduonglanh.vn' : role === 'Marketing' ? MKT_URL : role === 'Kho' ? 'https://kho.thucduonglanh.vn' : role === 'Kế toán' ? 'https://ketoan.thucduonglanh.vn' : role === 'Quản lý' ? 'https://kinhdoanh.thucduonglanh.vn' : CRM_URL;

/** Khách trả lời câu "cho em xin tên": nhận ra tên người (1–5 chữ), câu hỏi / câu khác → ''. (29/11/2026, trợ lý Fanpage) */
export function tenKhach(s) {
  const t = String(s || '').normalize('NFC').replace(/[.!,~:;()\-]+|\p{Extended_Pictographic}|\uFE0F|\u200D/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(dạ|vâng|ok|oke) /i, '')
    .replace(/^((mình|em|chị|anh|cô|chú|bác|tôi) )?tên (của )?((mình|em|chị|anh|cô|chú|bác|tôi) )?(là )?/i, '')
    .replace(/^(mình|em|tôi) là /i, '')
    .replace(/( (nhé|nha|nhe|ạ|em))+$/i, '').trim();
  const w = t.split(' ');
  if (!/^[\p{L} ]{2,40}$/u.test(t) || w.length > 5) return '';
  const low = w.map(z => z.toLowerCase());
  if (low.some(z => ('ok oke vâng dạ cảm ơn cám thanks giá bao nhiêu không ko chưa có được đc rồi sản phẩm tư vấn mua ship hỏi gửi cho xin quà sách chào hello hi alo gì nào sao uống ăn dùng bệnh đau muốn cần nhóm zalo số địa chỉ đặt hàng bận đúng thôi biết').split(' ').includes(z))) return '';
  if (low.every(z => ['chị', 'anh', 'cô', 'chú', 'bác', 'em', 'mình', 'tôi'].includes(z))) return '';
  return w.map(z => z.charAt(0).toUpperCase() + z.slice(1)).join(' ');
}
export function normPhone(p) { p = String(p == null ? '' : p).replace(/\D/g, ''); if (p.indexOf('84') === 0 && p.length >= 11) p = '0' + p.slice(2); return p; }
export function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); } // 25/11/2026: thêm " ' – chữ đặt trong value="…" không thoát ra chèn mã được (mcp.js trang đăng nhập)
export function fmt(n) { return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫'; }
/** 0h ngày 1 tháng này (giờ VN). */
export function monthStartVN(t) { const d = new Date(Number(t) + TZ_MS); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - TZ_MS; }
export function startOfDay(t) { t = typeof t === 'number' ? t : new Date(t).getTime(); return Math.floor((t + TZ_MS) / DAY) * DAY - TZ_MS; }
/** Định dạng ngày giờ theo giờ Việt Nam: yyyy, yy, MM, dd, HH, mm, ss. */
export function fmtDate(t, f) {
  const d = new Date(Number(t) + TZ_MS), p = n => (n < 10 ? '0' : '') + n;
  return f.replace('yyyy', d.getUTCFullYear()).replace('yy', String(d.getUTCFullYear()).slice(2)).replace('MM', p(d.getUTCMonth() + 1)).replace('dd', p(d.getUTCDate()))
    .replace('HH', p(d.getUTCHours())).replace('mm', p(d.getUTCMinutes())).replace('ss', p(d.getUTCSeconds()));
}
/** "2026-09-30" → 9h sáng ngày đó (giờ VN), '' nếu trống. */
export function dateOrBlank(s) { if (!s) return null; const t = new Date(String(s) + 'T09:00:00+07:00').getTime(); return isNaN(t) ? null : t; }
/** Mã link giới thiệu (?ref=…): tên bỏ dấu, viết liền (Thủy → thuy, Văn Hiếu → vanhieu). Trùng công thức refCode trong crm/app.js. */
export const refCode = name => nrm(name).replace(/[^a-z0-9]/g, '');
export function nrm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim(); }
/** 21/11/2026: ghép địa chỉ + phường + tỉnh, bỏ phần lặp (địa chỉ đã ghi sẵn phường / tỉnh, hoặc đã bị lặp từ trước) – giống fullAddr ở crm/app.js */
export function addrJoin(address, ward, province) {
  const seg = String(address || '').split(',').map(t => t.trim()).filter(Boolean);
  // chỉ bỏ cụm ≥ 2 đoạn lặp liền nhau (", P. X, Tỉnh Y, P. X, Tỉnh Y"); 1 đoạn trùng thì giữ: "Cao Bằng, Cao Bằng" = thành phố + tỉnh, "Xuân Lộc, Xuân Lộc" = xã + huyện
  for (let ch = 1; ch;) { ch = 0; for (let k = Math.floor(seg.length / 2); k >= 2 && !ch; k--) for (let i = 0; i + 2 * k <= seg.length && !ch; i++) if (seg.slice(i, i + k).every((t, j) => nrm(t) === nrm(seg[i + k + j]))) { seg.splice(i + k, k); ch = 1; } }
  let ad = nrm(seg.join(', ')); [ward, province].forEach(v => { const k = nrm(v), i = ad.indexOf(k); if (v && !(i >= 0 && !/[a-z0-9]/.test(ad.charAt(i + k.length)))) { seg.push(String(v).trim()); ad += ', ' + k; } });
  return seg.join(', ');
}
/** Tiền tố mã đơn ngắn ≤3 chữ (14/11/2026, anh Hiệp kho: phiếu Misa ghi mã đơn ở Ghi chú, tên dài chiếm 2 dòng): phụ âm đầu + chữ cuối,
 *  Phuong → Phg, Chang → Chg, Thuy → Thy, Luong → Lng (thiếu thì lấy 2 chữ cuối), Thu → Thu. Quản trị đặt riêng ở Cài đặt → Nhân sự → ô Tiền tố thì dùng ô đó. Giống codePre trong crm/app.js. */
export function codePre(n) {
  const s = slugName(n); if (s.length <= 3) return s;
  const h = (s.match(/^(ngh|ng|ph|th|tr|ch|kh|gh|gi|nh|qu|[^aeiouy])/i) || [s.charAt(0)])[0];
  let t = h + s.slice(-1); if (t.length < 3) t = h + s.slice(-2);
  return t.slice(0, 3);
}
/** Tiền tố mã đơn = tên đầy đủ, bỏ dấu, viết liền (24/12/2026, anh Sơn chọn cho CRM Việt An: Thủy và Thùy bỏ dấu, rút gọn đều ra Thy):
 *  Thu Thủy → ThuThuy, Lê Thị Thùy → LeThiThuy. Dài quá 15 chữ (Nguyễn Thị Kiều Trang) thì lấy 2 chữ cuối (KieuTrang) để còn chỗ cho ngày + số thứ tự. */
export function codeFull(n) {
  const w = String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').split(/[^A-Za-z0-9]+/).filter(Boolean).map(t => t.charAt(0).toUpperCase() + t.slice(1));
  const s = w.join(''); return (s.length > 15 ? w.slice(-2).join('') : s).slice(0, 15) || 'NV';
}
/** Tiền tố tự đặt của công ty đang chạy: biến CODE_NAME = "full" trong wrangler (chỉ CRM Việt An) → tên đầy đủ; không đặt (Thực Dưỡng Lành) → rút gọn 3 chữ như cũ. */
export const autoPre = (env, n) => env && env.CODE_NAME === 'full' ? codeFull(n) : codePre(n);
export function slugName(n) { const s = String(n || 'NV').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').split(/\s+/).pop(); return s.charAt(0).toUpperCase() + s.slice(1); }
export function isVoid(st) { return /huỷ|hủy|hoàn/i.test(String(st || '')); } // đơn huỷ / hoàn: không tính doanh thu, không tính vào khách
export function randHex(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); }

/* ---------- MD5 (giống Utilities.computeDigest MD5 của Apps Script, chuỗi UTF-8) để mã đơn tự tạo khớp với dữ liệu cũ */
export function md5hex(str) {
  const bytes = new TextEncoder().encode(String(str)), n = bytes.length, words = new Uint32Array((((n + 8) >> 6) + 1) * 16);
  for (let i = 0; i < n; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8); words[words.length - 2] = n * 8;
  const K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < words.length; o += 16) {
    let A = a0, B = b0, Cc = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g; const r = i >> 4;
      if (r === 0) { F = (B & Cc) | (~B & D); g = i; } else if (r === 1) { F = (D & B) | (~D & Cc); g = (5 * i + 1) % 16; } else if (r === 2) { F = B ^ Cc ^ D; g = (3 * i + 5) % 16; } else { F = Cc ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + words[o + g]) >>> 0; A = D; D = Cc; Cc = B;
      const s = S[r * 4 + (i % 4)]; B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + Cc) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0].map(v => [0, 8, 16, 24].map(s => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}
export function hashKey(s) { return md5hex(s).slice(0, 12); } // 6 byte đầu, như bản Apps Script
/** Mã băm như Apps Script cũ (trước 07/10/2026) thật sự tạo ra: Utilities.computeDigest đổi mọi chữ ngoài ASCII thành "?" ("Thu Phương" → "Thu Ph??ng").
 *  Dùng để nhận ra đơn / khách hỏi đã nhập từ thời Apps Script, tránh nhập trùng. */
export function hashKeyLegacy(s) { return hashKey(String(s).normalize('NFC').replace(/[^\x00-\x7f]/g, '?')); }

/* ---------- D1 */
export async function all(db, sql, ...args) { return (await db.prepare(sql).bind(...args).all()).results || []; }
export async function first(db, sql, ...args) { return await db.prepare(sql).bind(...args).first(); }
export async function run(db, sql, ...args) { return await db.prepare(sql).bind(...args).run(); }
/** Ghi nhiều dòng 1 lần qua JSON (D1 giới hạn 100 tham số / câu lệnh). */
export async function insertMany(db, table, cols, rows, extra) {
  if (!rows.length) return;
  const sel = cols.map(c => `json_extract(value,'$.${c}')`).join(',');
  const sql = `INSERT INTO ${table} (${cols.join(',')}) SELECT ${sel} FROM json_each(?) WHERE true ${extra || ''}`;
  for (let i = 0; i < rows.length; i += 300) await db.prepare(sql).bind(JSON.stringify(rows.slice(i, i + 300))).run();
}
/** 11/11/2026 (anh Sơn): hoa hồng sale tự tìm / khách cũ giới thiệu / CTV chỉ tính khi số CHƯA từng có trong CRM trước lúc người đó mang về.
 *  Trả lần đầu tiên số này có trong CRM trước mốc `before` (ms): { at, what } hoặc null. Nguồn: khách hỏi (mọi kênh, mọi sale, kể cả Kho chung), đơn cũ (cả đơn huỷ / hoàn),
 *  form liên hệ, file số quảng cáo (bảng phone_seen giữ mọi dòng, không giới hạn 100 ngày). skip = id khách hỏi của chính lượt mang về (không tính). */
export async function crmSeen(db, phone, before, skip) {
  if (!phone || !before) return null;
  const sk = JSON.stringify((skip || []).filter(Boolean).map(String)), q = (sql, ...a) => db.prepare(sql).bind(...a).first().catch(() => null);
  const [l, o, c, a] = await Promise.all([
    q("SELECT time t, coalesce(nullif(channel, ''), nullif(by_name, ''), '') w, coalesce(owner, '') ow FROM leads WHERE phone = ? AND time < ? AND id NOT IN (SELECT value FROM json_each(?)) ORDER BY time LIMIT 1", phone, before, sk),
    q('SELECT time t FROM orders WHERE phone = ? AND time < ? ORDER BY time LIMIT 1', phone, before),
    q('SELECT time t FROM contacts WHERE phone = ? AND time < ? ORDER BY time LIMIT 1', phone, before),
    q('SELECT at t, src w FROM phone_seen WHERE phone = ? AND at < ?', phone, before)]);
  const hits = [l && { at: l.t, what: 'khách hỏi' + (l.w ? ' ' + l.w : '') + (l.ow ? ' (' + l.ow + ')' : '') }, o && { at: o.t, what: 'đơn cũ' }, c && { at: c.t, what: 'form liên hệ web' },
    a && { at: a.t, what: 'file số quảng cáo' + (a.w ? ' – ' + a.w : '') }].filter(h => h && h.at);
  return hits.length ? hits.sort((x, y) => x.at - y.at)[0] : null;
}
/** Thay toàn bộ bảng (xoá + ghi lại) trong 1 lần batch của D1 = 1 giao dịch: lỗi giữa chừng thì không mất dữ liệu cũ (16/10/2026, trước đây xoá xong mới ghi). */
export async function replaceRows(db, table, cols, rows) {
  const sel = cols.map(c => `json_extract(value,'$.${c}')`).join(',');
  const sql = `INSERT INTO ${table} (${cols.join(',')}) SELECT ${sel} FROM json_each(?) WHERE true`, st = [db.prepare(`DELETE FROM ${table}`)];
  for (let i = 0; i < rows.length; i += 300) st.push(db.prepare(sql).bind(JSON.stringify(rows.slice(i, i + 300))));
  await db.batch(st);
}
/** Chạy câu lệnh có "IN (danh sách)" theo từng phần. */
export async function allIn(db, sql, list, ...args) {
  const out = [];
  for (let i = 0; i < list.length; i += 500) out.push(...await all(db, sql, JSON.stringify(list.slice(i, i + 500)), ...args));
  return out;
}

/* ---------- kv: cài đặt nhỏ, mã tạm (có hạn) */
export async function kvGet(db, k) {
  const r = await first(db, 'SELECT v, exp FROM kv WHERE k = ?', k); if (!r) return null;
  if (r.exp && r.exp < Date.now()) { await run(db, 'DELETE FROM kv WHERE k = ?', k); return null; }
  return r.v;
}
export async function kvSet(db, k, v, ttlMs) { await run(db, 'INSERT INTO kv (k, v, exp) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp', k, String(v), ttlMs ? Date.now() + ttlMs : null); }
/** Cộng 1 nguyên tử (25/11/2026): đọc rồi ghi ở 2 bước thì gửi dồn dập cùng lúc đều thấy số cũ (lách giới hạn). Hết hạn thì đếm lại từ 1. Trả số sau khi cộng. */
export async function kvIncr(db, k, ttlMs) {
  const now = Date.now(), r = await first(db, "INSERT INTO kv (k, v, exp) VALUES (?, '1', ?) ON CONFLICT(k) DO UPDATE SET v = CASE WHEN kv.exp IS NOT NULL AND kv.exp < ? THEN '1' ELSE CAST(CAST(kv.v AS INTEGER) + 1 AS TEXT) END, exp = CASE WHEN kv.exp IS NOT NULL AND kv.exp < ? THEN excluded.exp ELSE kv.exp END RETURNING v", k, now + ttlMs, now, now);
  return Number(r && r.v) || 1;
}
export async function kvDel(db, k) { await run(db, 'DELETE FROM kv WHERE k = ?', k); }
export async function kvJson(db, k, dflt) { const v = await kvGet(db, k); if (v == null) return dflt; try { return JSON.parse(v); } catch (e) { return dflt; } }
/** ✏️ Điều chỉnh tiền đơn (11/11/2026): sale ghi Hạ COD / Ký 1 phần / Đổi hàng → total = tiền thực thu, adj_from = tiền ban đầu. */
export const adjOut = r => r.adj_type ? { t: r.adj_type, from: r.adj_from || 0, down: r.adj_down || 0, up: r.adj_up || 0, trk: r.adj_trk || '', at: r.adj_at || null, by: r.adj_by || '', note: r.adj_note || '', kAt: r.adj_kho_at || null, kBy: r.adj_kho_by || '', kNote: r.adj_kho_note || '', out: r.adj_out || '', back: r.adj_back || '', kSent: r.adj_kho_sent || null, kSentBy: r.adj_kho_sent_by || '' } : null;
/** Tiền thực thu sau điều chỉnh. Đổi hàng (12/11/2026, kế toán): down = giá trị hàng cũ khách trả lại (kế toán giảm hoá đơn cũ), không trừ doanh số → thực thu = ban đầu + thu thêm. Trùng adjTot trong crm/app.js. */
export const adjTot = (t, from, down, up) => t === 'Đổi hàng' ? from + up : from - down + up;
