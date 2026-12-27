// 🚦 Đèn KPI từng bạn sale (26/12/2026, anh Sơn: "Làm cả hai", quy chế lương sale Việt An mục 9). Lệnh CRM: sale_den {op}.
// - Chỉ chạy khi máy chủ có biến KPI_SALE (brands/vietan/wrangler.toml) và giao diện có cfg.kpi_den. Thực Dưỡng Lành không có → mọi thứ như cũ.
// - Mọi số đo từ dữ liệu CRM, không chấm tay. Dòng chưa đo được thì bỏ khỏi phiếu, điểm việc quy về đủ thang 40 từ các dòng đo được (26/12/2026 chiều, anh Sơn "Sửa CRM đi em"; trước đó cho trọn điểm).
// - Lớp 1 (mỗi ngày): gọi số mới trong ngày · gọi lại đúng hẹn · ghi CRM đủ. Đèn = dòng kém nhất. Xét ngày làm việc gần nhất đã hết.
// - Lớp 2 (mỗi tuần): doanh số cộng dồn so với mốc tuần gần nhất đã qua (ngày 7, 14, 21, hết tháng).
// - Bảng riêng, tự tạo: kpi_nguoi (nhóm, tháng bắt đầu, ngày nghỉ của từng người), kpi_hen (lịch hẹn cũ, trigger tự ghi). Không sửa dữ liệu đơn / khách.
import { all, run, first, kvJson, kvSet, DAY, TZ_MS, startOfDay, fmtDate, normPhone, isVoid } from './lib.js';
import { ckOn } from './chamkhach.js';

export const denOn = env => !!(env && env.KPI_SALE);
/** Mặc định: chỉ tỷ lệ, điểm, lịch. Mức TIỀN và số khách (muc, kpi) để trống: Quản trị đặt trong CRM (kv kpi_den_cfg), KHÔNG ghi vào mã nguồn vì repo công khai. */
export const DEN_DEF = {
  kpi: { tele: 0, kd: 0 }, // KPI doanh số: telesale 1 tháng, kinh doanh 1 quý
  muc: { tele: [0, 0, 0], so: [0, 0, 0], kd_dau: [0, 0, 0], kd_quy: 0 }, // tele: mức bán tháng 1, 2, từ tháng 3 · so: số khách phải chia đủ để tính trọn mức · kd_dau: cộng dồn hết tháng 1, 2, 3 (tháng 1 chỉ xem việc) · kd_quy: một quý từ quý hai
  tuan: [0.25, 0.5, 0.75, 1],
  den: { goi: [90, 70], hen: [90, 70], ghi: [95, 75], ds: [100, 70] }, // [xanh từ %, vàng từ %], dưới nữa là đỏ
  viec_it_nhat: 20, // điểm việc = điểm làm được ÷ số điểm đo được × 40; số điểm đo được lấy ít nhất ngần này, để một hai dòng dễ không thành trọn điểm
  goi_qua_gio: 24, hen_qua_ngay: 2, giam_so: [15, 10], it_nhat: 5, // giam_so: chốt dưới % này với ít nhất ngần ấy số trong 14 ngày → gợi ý giảm số
  het_ngay: '17:30', nghi: [0],
  ngay_le: ['2027-01-01', '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-04-16', '2027-04-30', '2027-05-01', '2027-09-02', '2027-09-03'],
  diem: { ds: 60, tele: { goi: [5, 90], hen: [5, 90], chot: [10, 30] }, kd: { moi: [5, 50], gap: [5, 25], bao: [5, 15], don: [5, 5] }, giao: [5, 95, 85], mua: [5, 30], ghi: [5, 95], viec: [5, 90] } // [điểm, mức đạt]; giao: từ % thứ ba trở xuống là 0 điểm
};
/** Ghép cấu hình đã lưu lên mặc định, chỉ nhận đúng khuôn (số ≥ 0, đủ phần tử). */
export function denMerge(def, v) {
  if (Array.isArray(def)) return typeof def[0] === 'string' ? (Array.isArray(v) ? v.filter(d => /^20\d\d-\d\d-\d\d$/.test(d)).slice(0, 60) : def) : def.map((d, i) => denMerge(d, Array.isArray(v) ? v[i] : undefined));
  if (def && typeof def === 'object') { const o = {}; Object.keys(def).forEach(k => { o[k] = denMerge(def[k], v && typeof v === 'object' ? v[k] : undefined); }); return o; }
  if (typeof def === 'string') return /^\d{1,2}:\d{2}$/.test(v || '') ? v : def;
  const n = Number(v); return v === undefined || v === null || v === '' || !isFinite(n) || n < 0 ? def : n;
}
const NOW_MS = "CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)";
const CARE = ['Gọi lại theo hẹn', 'Hỏi nhận hàng', 'Nhắc đặt lại', 'Hỏi thăm sau 1 tuần', 'Xin cảm nhận', 'Giới thiệu sản phẩm', 'Mời quay lại', 'Gọi khách cũ', 'Chăm sóc', 'Ghi nhanh', 'Tư vấn']; // lượt liên hệ phải ghi đủ kết quả + ghi chú (TASK_LOG trong crm/app.js + Tư vấn)
const TAG = { gap: 'Gặp khách', bao: 'Báo giá' };
const TOUCH = CARE.concat(['Trả lời liên hệ', 'Gọi xác minh', TAG.gap, TAG.bao]); // tính là đã liên hệ
const ZL = 'Nhắn Zalo', ZL_OK = 'Đã gửi'; // 🌱 lần chăm bằng Zalo (chamkhach.js, 27/12/2026): tính là giữ đúng hẹn, KHÔNG tính là đã gọi số mới, không tính vào dòng ghi CRM đủ
const OPEN_LD = { 'Mới hỏi': 1, 'Đang tư vấn': 1 };
const MIN = 6e4, SKIP = 10 * MIN; // hẹn sửa lại trong 10 phút = gõ nhầm, không tính
const inList = a => a.map(s => "'" + s.replace(/'/g, "''") + "'").join(', ');

let ok = false;
/** Bảng + trigger giữ lịch hẹn cũ (khách hỏi và khách đã mua). Chỉ gọi khi có KPI_SALE. */
export async function denSchema(x) {
  if (ok || !denOn(x.env)) return;
  const db = x.db;
  await run(db, "CREATE TABLE IF NOT EXISTS kpi_nguoi (email TEXT PRIMARY KEY, grp TEXT DEFAULT 'tele', start TEXT DEFAULT '', shown INTEGER, off TEXT DEFAULT '', by_name TEXT DEFAULT '', at INTEGER)");
  const has = await first(db, "SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'kpi_hen'");
  await run(db, 'CREATE TABLE IF NOT EXISTS kpi_hen (id INTEGER PRIMARY KEY AUTOINCREMENT, src TEXT, phone TEXT, owner TEXT, due INTEGER, at INTEGER)');
  await run(db, 'CREATE INDEX IF NOT EXISTS kpi_hen_at ON kpi_hen(at)');
  for (const t of ['leads', 'customers']) {
    const ins = `BEGIN INSERT INTO kpi_hen (src, phone, owner, due, at) VALUES ('${t}', NEW.phone, coalesce(NEW.owner, ''), NEW.callback, ${NOW_MS}); END`;
    await run(db, `CREATE TRIGGER IF NOT EXISTS ${t}_kpi_hen_i AFTER INSERT ON ${t} WHEN NEW.callback IS NOT NULL ${ins}`);
    await run(db, `CREATE TRIGGER IF NOT EXISTS ${t}_kpi_hen_u AFTER UPDATE OF callback, owner ON ${t} WHEN (NEW.callback IS NOT OLD.callback) OR (NEW.callback IS NOT NULL AND coalesce(NEW.owner, '') != coalesce(OLD.owner, '')) ${ins}`);
  }
  if (!has) { // lần đầu: đọc lịch hẹn cũ từ nhật ký ("hẹn 28/12/2026", "hẹn gọi lại 28/12/2026")
    const L = await all(db, "SELECT time, by_name, ref, what, note FROM logs WHERE note LIKE '%hẹn%' AND time >= ? ORDER BY time", Date.now() - 60 * DAY);
    for (const l of L) { const m = String(l.note).match(/hẹn (?:gọi lại )?(\d{1,2})\/(\d{1,2})\/(20\d\d)\s*$/); if (!m) continue;
      await run(db, 'INSERT INTO kpi_hen (src, phone, owner, due, at) VALUES (?, ?, ?, ?, ?)', l.what === 'Tư vấn' ? 'leads' : 'customers', normPhone(l.ref), l.by_name, Date.UTC(+m[3], +m[2] - 1, +m[1], 2), l.time); }
  }
  ok = true;
}

/* ================================================================ ngày làm việc, tháng */
const iso = t => fmtDate(t, 'yyyy-MM-dd'), mKey = t => iso(t).slice(0, 7);
const mStart = k => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 1) - TZ_MS;
const mAdd = (k, n) => { const m = +k.slice(0, 4) * 12 + +k.slice(5, 7) - 1 + n; return Math.floor(m / 12) + '-' + String(m % 12 + 1).padStart(2, '0'); };
const mDiff = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
/** Lịch làm việc: nghỉ các thứ trong cfg.nghi (0 = Chủ nhật), cfg.ngay_le, ngày nghỉ riêng off. */
export function lich(cfg, off) {
  const O = {}; (cfg.ngay_le || []).concat(off || []).forEach(d => { O[d] = 1; });
  const wd = d => (cfg.nghi || [0]).indexOf(new Date(d + TZ_MS).getUTCDay()) < 0 && !O[iso(d)];
  const next = d => { for (let i = 0; i < 60 && !wd(d); i++) d += DAY; return d; };
  const het = (([h, m]) => (h * 60 + m) * MIN)(String(cfg.het_ngay || '17:30').split(':').map(Number));
  return {
    wd, next, het,
    /** Ngày phải xử lý xong của việc giao lúc t: giao sau giờ làm hoặc ngày nghỉ → ngày làm việc kế tiếp. */
    dayOf: t => { const d = startOfDay(t); return next(t - d >= het ? d + DAY : d); },
    /** Ngày làm việc gần nhất đã hết giờ làm. */
    last: now => { let d = startOfDay(now); if (now - d < het) d -= DAY; for (let i = 0; i < 60 && !wd(d); i++) d -= DAY; return d; },
    /** t + n giờ, bỏ qua ngày nghỉ. */
    plusH: (t, n) => { let e = t + n * 3600e3; for (let d = startOfDay(t); d <= startOfDay(e) && d < t + 60 * DAY; d += DAY) if (!wd(d)) e += DAY; return e; },
    /** Số ngày làm việc từ sau ngày a tới hết ngày b. */
    between: (a, b) => { let n = 0; for (let d = startOfDay(a) + DAY; d <= b; d += DAY) if (wd(d)) n++; return n; },
    count: (a, b) => { let n = 0; for (let d = startOfDay(a); d < b; d += DAY) if (wd(d)) n++; return n; }
  };
}

/* ================================================================ tính đèn (hàm thuần, thử bằng scripts/test-kpiden.mjs) */
const pct = (a, b) => b ? Math.floor(a * 100 / b + 1e-9) : null; // làm tròn xuống: 89,9% không thành xanh
const RANK = { bad: 3, mid: 2, ok: 1, na: 0 };
const worst = L => L.reduce((a, b) => RANK[b] > RANK[a] ? b : a, 'na');
const lvOf = (p, T) => p === null ? 'na' : p >= T[0] ? 'ok' : p >= T[1] ? 'mid' : 'bad';
const tr = v => { const n = Math.round(v / 1e5) / 10; return String(n >= 100 ? Math.round(n) : n).replace('.', ','); };
const tr0 = v => v >= 1e7 ? String(Math.round(v / 1e6)) : tr(v); // số tròn cho dòng ngắn cạnh đèn
/** Lượt liên hệ ghi đủ: không nghe máy, chốt mua thì không cần ghi chú; còn lại phải có chữ ngoài dòng hẹn CRM tự thêm. */
export function ghiDu(l) {
  if (!String(l.result || '').trim() && l.what !== 'Ghi nhanh') return false;
  if (/^(Không nghe máy|Khách chốt mua|Đã đặt lại)$/.test(l.result)) return true;
  return String(l.note || '').replace(/(–\s*)?hẹn (gọi lại )?\d{1,2}\/\d{1,2}(\/\d{4})?\s*$/i, '').trim().length >= 4;
}

/**
 * D: { orders [{seller, time, total, phone, status}], first {phone: lần mua đầu}, leads, logs [{time, by, what, ref, result, note}], days {tên: {iso: 1}} ngày có ghi CRM,
 *      hen [{phone, owner, due, at, src}], cus [{phone, owner, callback}], tasks [{email, due, done}] }
 * P: người { name, email, grp, start, off [] }
 */
export function denCalc(cfg, D, P, now) {
  const n = P.name, C = lich(cfg, P.off), kd = P.grp === 'kd', today = startOfDay(now), cur = mKey(now);
  const idx = P.start ? mDiff(P.start, cur) : null, on = idx !== null && idx >= 0;
  const T = cfg.den, day = C.last(now);
  const ords = D.orders.filter(o => o.seller === n), good = ords.filter(o => !isVoid(o.status));
  const sales = (a, b) => good.reduce((s, o) => s + (o.time >= a && o.time < b ? o.total : 0), 0);
  // ---- khách hỏi đang giữ: ngày giao, lần liên hệ đầu
  const tch = {}; D.logs.forEach(l => { if (l.by === n && TOUCH.indexOf(l.what) >= 0) (tch[l.ref] = tch[l.ref] || []).push(l.time); });
  const zT = {}; D.logs.forEach(l => { if (l.by === n && l.what === ZL && l.result === ZL_OK) (zT[l.ref] = zT[l.ref] || []).push(l.time); });
  const oT = {}; ords.forEach(o => { (oT[o.phone] = oT[o.phone] || []).push(o.time); });
  const touch = (ph, a, b) => (tch[ph] || []).concat(oT[ph] || []).some(t => t >= a && t < b);
  const touchH = (ph, a, b) => touch(ph, a, b) || (zT[ph] || []).some(t => t >= a && t < b); // giữ hẹn: gọi hoặc nhắn Zalo
  const lds = D.leads.filter(l => l.owner === n && !/^File cũ/i.test(l.channel || '')).map(l => {
    const at = l.ownAt || l.time, self = l.by === n && Math.abs(at - l.time) < 5 * MIN;
    const noted = self && (String(l.note || '').trim().length >= 4 || !!l.callback); // tự thêm kèm ghi chú / ngày hẹn = vừa nói chuyện xong
    return { l, at, self, d: C.dayOf(at), done: b => noted || touch(l.phone, at - 5 * MIN, b) || (l.lastAt && l.lastAt >= at && l.lastAt < b) };
  });
  // ---- lịch hẹn: mỗi lần đặt hẹn là 1 lượt; sửa trong 10 phút hoặc chuyển người trước hạn thì bỏ
  const by = {}; D.hen.forEach(h => { const k = h.src + h.phone; (by[k] = by[k] || []).push(h); });
  const hen = []; Object.keys(by).forEach(k => { const L = by[k].sort((a, b) => a.at - b.at || (a.id || 0) - (b.id || 0));
    L.forEach((h, i) => { if (!h.due || h.owner !== n) return; const d = C.next(startOfDay(h.due)), end = d + DAY, nx = L[i + 1];
      if (nx && (nx.at - h.at < SKIP || (nx.owner !== n && nx.at < end))) return;
      hen.push({ d, ok: touchH(h.phone, h.at + SKIP, end) }); }); });
  // hẹn đặt từ trước khi có bảng kpi_hen (hoặc ghi lúc thêm khách) mà ngày hẹn vẫn còn trên khách: cũng là 1 lượt hẹn, để phiếu khớp với đèn "hẹn quá 2 ngày"
  const daCo = {}; D.hen.forEach(h => { if (h.due) daCo[h.phone + startOfDay(h.due)] = 1; });
  lds.filter(z => OPEN_LD[z.l.status]).map(z => ({ c: z.l, at: z.at })).concat(D.cus.filter(c => c.owner === n).map(c => ({ c, at: 0 }))).forEach(z => { if (!z.c.callback) return; const d0 = startOfDay(z.c.callback), k = z.c.phone + d0; if (daCo[k]) return; daCo[k] = 1;
    const d = C.next(d0), end = d + DAY; hen.push({ d, ok: touchH(z.c.phone, z.at ? z.at + SKIP : d0, end) }); });
  const lsOpen = lds.filter(z => OPEN_LD[z.l.status]);
  const qua24 = lsOpen.filter(z => now > C.plusH(z.at, cfg.goi_qua_gio || 24) && !z.done(now)).length;
  const treHen = lsOpen.map(z => z.l).concat(D.cus.filter(c => c.owner === n)).filter(c => c.callback && C.between(C.next(startOfDay(c.callback)), today) > (cfg.hen_qua_ngay || 2) && !touchH(c.phone, startOfDay(c.callback), now)).length;
  const care = D.logs.filter(l => l.by === n && CARE.indexOf(l.what) >= 0);
  const goi = (a, b) => { const L = lds.filter(z => z.d >= a && z.d <= b); return [L.filter(z => z.done(z.d + DAY)).length, L.length]; };
  const henR = (a, b) => { const L = hen.filter(z => z.d >= a && z.d <= b); return [L.filter(z => z.ok).length, L.length]; };
  const ghi = (a, b) => { const L = care.filter(l => l.time >= a && l.time < b); return [L.filter(ghiDu).length, L.length]; };

  // ================ Lớp 1: việc hằng ngày
  const d1 = [], add = (k, t, r, th, bad, none) => { const p = pct(r[0], r[1]); d1.push({ k, t, lv: bad ? 'bad' : lvOf(p, th), p, txt: (r[1] ? r[0] + '/' + r[1] + ' = ' + p + '%' : none) + (bad ? ' · ' + bad : ''), why: bad.replace(' chưa liên hệ', '') || (r[1] ? r[0] + '/' + r[1] : '') }); };
  add('goi', 'Gọi số mới trong ngày', goi(day, day), T.goi, qua24 ? qua24 + ' số quá ' + (cfg.goi_qua_gio || 24) + ' giờ chưa liên hệ' : '', 'Không có số mới');
  add('hen', 'Gọi lại đúng hẹn', henR(day, day), T.hen, treHen ? treHen + ' hẹn quá ' + (cfg.hen_qua_ngay || 2) + ' ngày' : '', 'Không có hẹn đến hạn');
  const wrote = !!(D.days[n] && D.days[n][iso(day)]), gh = ghi(day, day + DAY);
  // "Cả ngày không ghi gì" chỉ báo khi đã làm hẳn (có tháng bắt đầu): bạn còn làm bên công ty kia thì ngày không ghi là bình thường
  add('ghi', 'Ghi kết quả vào CRM', gh, T.ghi, !gh[1] && !wrote && on && day >= mStart(P.start) ? 'cả ngày không ghi gì' : '', 'Không có lượt liên hệ');
  const l1 = worst(d1.map(i => i.lv)), w1 = d1.filter(i => i.lv === l1)[0];
  const SHORT = { goi: 'gọi số mới', hen: 'gọi đúng hẹn', ghi: 'ghi CRM' };
  const day1 = { lv: l1, day, items: d1, t: l1 === 'na' ? 'Không có việc đến hạn' : l1 === 'ok' ? 'Đủ việc' : /\//.test(w1.why) ? SHORT[w1.k] + ' ' + w1.why : w1.why.charAt(0).toUpperCase() + w1.why.slice(1) };

  // ================ Lớp 2: doanh số cộng dồn theo mốc tuần
  const W = cfg.tuan || [0.25, 0.5, 0.75, 1], ends = k => [7, 14, 21].map(q => mStart(k) + q * DAY).concat(mStart(mAdd(k, 1)));
  const tuDo = lds.filter(z => z.self && !/^(quảng cáo|ebook|form website)/i.test(z.l.channel || '') && !(D.first[z.l.phone] && D.first[z.l.phone] < z.l.time - 36e5) && !D.leads.some(q => q !== z.l && q.phone === z.l.phone && q.time < z.l.time));
  const dem = (a, b, what) => { const s = {}; D.logs.forEach(l => { if (l.by === n && l.what === what && l.time >= a && l.time < b) s[l.ref] = 1; }); return Object.keys(s).length; };
  const kdViec = (a, b) => ({ moi: tuDo.filter(z => z.l.time >= a && z.l.time < b).length, gap: dem(a, b, TAG.gap), bao: dem(a, b, TAG.bao) });
  /** Mốc tuần w (0–3) của tháng k: mức cần đạt, số đã bán tính tới lúc `to`. */
  const mark = (k, w, to) => {
    const i = mDiff(P.start, k), m0 = mStart(k), e = ends(k)[w], base = kd ? mStart(mAdd(k, -(((i % 3) + 3) % 3))) : m0, note = [];
    if (kd && i === 0) { // tháng đầu của kinh doanh: xem khách tự thêm, đã gặp, báo giá
      const v = kdViec(m0, to), g = cfg.diem.kd, it = ['moi', 'gap', 'bao'].map(q => ({ q, v: v[q], need: Math.ceil(g[q][1] * W[w]) })), p = Math.min(...it.map(z => pct(z.v, z.need)));
      return { i, w, e, p, lv: lvOf(p, T.ds), t: 'thêm ' + it[0].v + '/' + it[0].need + ', gặp ' + it[1].v + '/' + it[1].need + ', báo giá ' + it[2].v + '/' + it[2].need, act: 1, note };
    }
    let need;
    if (!kd) need = cfg.muc.tele[Math.min(i, cfg.muc.tele.length - 1)] * W[w];
    else if (i < 3) { const q = cfg.muc.kd_dau; need = (i ? q[i - 1] : 0) + (q[i] - (i ? q[i - 1] : 0)) * W[w]; }
    else need = cfg.muc.kd_quy / 3 * (i % 3 + W[w]);
    const base0 = need, t0 = 'chưa đặt mức doanh số'; if (!base0) return { i, w, e, v: sales(base, to), need: 0, base: 0, p: null, lv: 'na', t: t0, note };
    if (!kd && cfg.muc.so[0]) { const so = cfg.muc.so[Math.min(i, cfg.muc.so.length - 1)] * W[w], got = lds.filter(z => z.at >= m0 && z.at < Math.min(e, to)).length; if (got < so) { need *= got / so; note.push('mới có ' + got + '/' + Math.round(so) + ' số'); } }
    const all0 = lich(cfg).count(m0, e), mine = C.count(m0, e); if (mine < all0 && all0) { need -= (kd ? (cfg.muc.kd_quy / 3 * W[w]) : need) * (1 - mine / all0); note.push('nghỉ ' + (all0 - mine) + ' ngày'); }
    need = Math.max(0, need); const v = sales(base, to), p = need >= 1 ? pct(v, need) : v > 0 ? 100 : null;
    return { i, w, e, v, need, base: base0, p, lv: p === null ? 'na' : lvOf(p, T.ds), t: p === null ? 'chưa có số để tính mức' : tr0(v) + '/' + tr0(need) + ' triệu', note };
  };
  const moc = (k, w) => w === 3 ? 'Hết tháng ' + +k.slice(5, 7) : 'Hết tuần ' + (w + 1) + ' (ngày ' + (w + 1) * 7 + '/' + +k.slice(5, 7) + ')';
  let day2;
  if (!P.start) day2 = { lv: 'na', t: 'Chưa bắt đầu', d: 'Chưa đặt tháng bắt đầu nên chưa tính mức doanh số. Đã bán ' + tr(sales(mStart(cur), now)) + ' triệu trong tháng.' };
  else if (!on) day2 = { lv: 'na', t: 'Bắt đầu tháng ' + +P.start.slice(5, 7), d: 'Tính mức doanh số từ tháng ' + +P.start.slice(5, 7) + '/' + P.start.slice(0, 4) + '.' };
  else {
    const E = ends(cur), w = E.filter(e => e <= now).length - 1; // mốc gần nhất đã qua trong tháng
    if (w < 0 && idx === 0) { const f = mark(cur, 0, now); day2 = { lv: 'na', t: 'Tuần 1 chỉ xem · ' + f.t, d: 'Tuần đầu của tháng đầu chỉ xem, chưa báo đỏ.', note: f.note }; }
    else {
      const k = w < 0 ? mAdd(cur, -1) : cur, q = w < 0 ? 3 : w, M = mark(k, q, w < 0 ? ends(k)[3] : now), first1 = M.i === 0 && q === 0;
      const pk = q > 0 ? k : mAdd(k, -1), pq = q > 0 ? q - 1 : 3, prev = mDiff(P.start, pk) >= 0 && !(mDiff(P.start, pk) === 0 && pq === 0) ? mark(pk, pq, ends(pk)[pq]) : null;
      day2 = { lv: first1 && M.lv === 'bad' ? 'mid' : M.lv, t: M.t, p: M.p, moc: moc(k, q), note: M.note, two: M.lv === 'bad' && !first1 && !!prev && prev.lv === 'bad',
        d: moc(k, q) + (M.act ? ': ' + M.t : M.p === null ? ': ' + M.t : ': đã bán ' + tr(M.v) + ' triệu, mức cần đạt ' + tr(M.need) + ' triệu (' + M.p + '%)') + (M.note.length ? '. Mức đã giảm từ ' + tr(M.base || 0) + ' triệu vì ' + M.note.join(', ') : '') + '.' + (first1 ? ' Tuần đầu của tháng đầu chưa báo đỏ.' : '') };
    }
  }

  // ================ Phiếu KPI: từng dòng, tháng này và tháng trước
  const G = cfg.diem, min = cfg.it_nhat || 5;
  const phieu = k => {
    const a = mStart(k), z = mStart(mAdd(k, 1)), b = Math.min(z, now), dEnd = Math.min(z - DAY, day), i = P.start ? mDiff(P.start, k) : null, st = i !== null && i >= 0, it = [];
    const fr = b < z ? Math.max(0.05, C.count(a, today + DAY) / Math.max(1, C.count(a, z))) : 1; // tháng đang chạy: màu của dòng đếm số so với tiến độ tới hôm nay, điểm vẫn tính thật
    const row = (g, k2, t, w, v, need, txt, u, f) => it.push({ g, k: k2, t, w, lv: v === null ? 'na' : lvOf(v / (f || 1), T.ds), txt, sc: v === null ? null : Math.round(w * Math.max(0, Math.min(1, v / 100)) * 10) / 10, na: v === null ? 1 : 0, need: need + (u || '') });
    const rate = (g, k2, t, d, r, m0) => { const e = r[1] >= (m0 || 1); row(g, k2, t, d[0], e ? r[0] * 100 / r[1] * 100 / d[1] : null, d[1], e ? r[0] + '/' + r[1] + ' = ' + pct(r[0], r[1]) + '%' : 'Chưa đủ dữ liệu' + (r[1] ? ' (mới có ' + r[1] + ')' : ''), '%'); };
    // Không ghi thì không phải là chưa đo được: có khách phải gọi / đang tư vấn mà cả kỳ không ghi, không hẹn (đã qua hạn cho phép) → 0 điểm. Khách đã ra đơn thì thôi.
    const cho = cfg.hen_qua_ngay || 2, bo = (g, k2, t, d, txt) => row(g, k2, t, d[0], 0, d[1], txt, '%');
    const treLau = l => l.callback && C.between(C.next(startOfDay(l.callback)), dEnd) > cho; // hẹn đã quá hạn mà vẫn chưa ghi gì
    const giu = () => lds.some(q => C.between(Math.max(q.d, a - DAY), dEnd) >= cho && !(q.self && q.at >= a && String(q.l.note || '').trim().length >= 4 && !treLau(q.l)) && (OPEN_LD[q.l.status] || q.l.lastAt >= b) && !(oT[q.l.phone] || []).some(h => h >= q.at - 5 * MIN && h < b));
    const tuVan = () => D.logs.some(l => l.by === n && l.what === 'Tư vấn' && l.time >= a && /^(Đã tư vấn, khách cân nhắc|Hẹn liên hệ lại)$/.test(l.result) && C.between(l.time, dEnd) >= cho && !D.leads.some(q => q.phone === l.ref && q.owner !== n)
      && !D.logs.some(q => q.ref === l.ref && q.time >= l.time && q.time < b && /^Khách (chốt mua|không mua)$/.test(q.result)) && !(oT[l.ref] || []).some(h => h >= l.time - DAY && h < b));
    const coHen = D.hen.some(h => h.owner === n && h.due && ((h.at >= a && h.at < b) || (h.due >= a && h.due < b))) || lds.some(q => q.l.callback && q.l.callback >= a);
    const q0 = kd && st ? mStart(mAdd(k, -(i % 3))) : a, sv = sales(q0, b), goal = kd ? cfg.kpi.kd : cfg.kpi.tele;
    it.push({ g: 0, k: 'ds', t: kd ? 'Doanh số cộng dồn cả quý' : 'Doanh số trong tháng', w: G.ds, lv: 'na', need: goal ? tr(goal) + ' triệu' : 'chưa đặt', txt: !st ? 'Chưa bắt đầu tính (đã bán ' + tr(sv) + ' triệu)' : goal ? tr(sv) + '/' + tr(goal) + ' triệu' : 'Chưa đặt mức KPI (đã bán ' + tr(sv) + ' triệu)', sc: st && goal ? Math.round(G.ds * Math.min(1, sv / goal) * 10) / 10 : null, na: st && goal ? 0 : 1 });
    if (!kd) {
      rate(1, 'goi', 'Gọi số mới trong ngày', G.tele.goi, dEnd >= a ? goi(a, dEnd) : [0, 0]);
      const hr = dEnd >= a ? henR(a, dEnd) : [0, 0];
      if (!hr[1] && !coHen && tuVan()) bo(1, 'hen', 'Gọi lại đúng hẹn', G.tele.hen, 'Đang có khách tư vấn mà chưa đặt lịch hẹn nào'); else rate(1, 'hen', 'Gọi lại đúng hẹn', G.tele.hen, hr);
      const L = {}, seen = lds.filter(q => q.at >= a && q.at < b && !(D.first[q.l.phone] && D.first[q.l.phone] < q.at - DAY)).filter(q => L[q.l.phone] ? 0 : (L[q.l.phone] = 1));
      rate(1, 'chot', 'Tỷ lệ chốt trong 30 ngày', G.tele.chot, [seen.filter(q => D.orders.some(o => o.phone === q.l.phone && !isVoid(o.status) && o.time >= q.at - DAY && o.time < q.at + 30 * DAY)).length, seen.length], min);
    } else {
      const v = kdViec(a, b), cnt = (k2, t, val, u) => row(1, k2, t, G.kd[k2][0], val * 100 / G.kd[k2][1], G.kd[k2][1], val + '/' + G.kd[k2][1] + ' ' + u, ' ' + u, fr);
      cnt('moi', 'Khách tiềm năng tự thêm', v.moi, 'khách'); cnt('gap', 'Khách đã gặp hoặc gọi video', v.gap, 'khách'); cnt('bao', 'Khách đã gửi báo giá', v.bao, 'khách');
      cnt('don', 'Đơn hàng', good.filter(o => o.time >= a && o.time < b).length, 'đơn');
    }
    const sent = ords.filter(o => o.time >= a && o.time < b && /giao|hoàn|Đổi/i.test(o.status || '')), okN = sent.filter(o => !/hoàn/i.test(o.status)).length, sp = sent.length ? okN * 100 / sent.length : null, S = G.giao;
    row(2, 'giao', 'Giao thành công', S[0], sent.length >= min ? (sp - S[2]) * 100 / (S[1] - S[2]) : null, S[1], sent.length >= min ? okN + '/' + sent.length + ' = ' + pct(okN, sent.length) + '%' : 'Chưa đủ dữ liệu' + (sent.length ? ' (mới có ' + sent.length + ' đơn đã gửi)' : ''), '%');
    const lo = b - 180 * DAY, hi = b - 90 * DAY, f = {}; good.slice().sort((p, q) => p.time - q.time).forEach(o => { if (!f[o.phone] && D.first[o.phone] && Math.abs(o.time - D.first[o.phone]) < DAY && o.time >= lo && o.time < hi) f[o.phone] = o.time; });
    const fk = Object.keys(f); rate(2, 'mua', 'Khách mới mua lại trong 90 ngày', G.mua, [fk.filter(ph => D.orders.some(o => o.phone === ph && !isVoid(o.status) && o.time > f[ph] + 36e5 && o.time <= f[ph] + 90 * DAY)).length, fk.length], min);
    const gr = ghi(a, b); if (!gr[1] && giu()) bo(3, 'ghi', 'Ghi CRM đủ kết quả và ghi chú', G.ghi, 'Đang có khách phải gọi mà chưa ghi lượt liên hệ nào'); else rate(3, 'ghi', 'Ghi CRM đủ kết quả và ghi chú', G.ghi, gr);
    const tk = D.tasks.filter(t => t.email === P.email && t.due >= a && t.due < b); rate(4, 'viec', 'Việc tuần xong đúng hạn', G.viec, [tk.filter(t => t.done).length, tk.length]);
    // Điểm việc: chỉ cộng dòng đo được rồi quy về đủ thang (40). Không dòng nào đo được → 0, không tự cho điểm.
    const r1 = q => Math.round(q * 10 + 1e-9) / 10, V = it.slice(1), M = V.filter(q => !q.na), of = V.reduce((s, q) => s + q.w, 0), w = M.reduce((s, q) => s + q.w, 0), got = r1(M.reduce((s, q) => s + q.sc, 0)), san = Math.min(of, cfg.viec_it_nhat || 0);
    const viec = { got, w, of, base: Math.max(w, san), sc: w ? r1(got / Math.max(w, san) * of) : 0 };
    return { m: k, on: st, tot: st && goal ? r1(it[0].sc + viec.sc) : null, viec, na: V.length - M.length, items: it };
  };

  // ================ quản lý cần làm gì
  const act = [], l14 = lds.filter(q => q.at >= now - 14 * DAY && q.at < now && !(D.first[q.l.phone] && D.first[q.l.phone] < q.at - DAY)), c14 = l14.length >= (cfg.giam_so ? cfg.giam_so[1] : 10) ? pct(l14.filter(q => D.orders.some(o => o.phone === q.l.phone && !isVoid(o.status) && o.time >= q.at - DAY)).length, l14.length) : null;
  if (l1 === 'bad') act.push('Trong hôm nay: gặp riêng, hỏi vướng ở đâu. Tạm ngưng chia số mới tới khi gọi hết số cũ. Sau 2 ngày làm việc xem lại.');
  else if (l1 === 'mid') act.push('Trong hôm nay: nhắc bạn xử lý hết việc còn sót.');
  if (day2.two) act.push('Đỏ hai mốc liền: báo người phụ trách trong 2 ngày làm việc để quyết định kèm thêm một tuần, đổi việc, hoặc dừng nếu đang thử việc.');
  else if (day2.lv === 'bad') act.push('Trong 1 ngày làm việc: ghi kế hoạch kèm một tuần vào tab Việc tuần.');
  else if (day2.lv === 'mid') act.push('Trong 2 ngày làm việc: nghe 5 cuộc gọi, thống nhất một việc cần sửa.');
  if (on && !kd && c14 !== null && c14 < (cfg.giam_so ? cfg.giam_so[0] : 15)) act.push('Hai tuần gần nhất chỉ chốt ' + c14 + '% (' + l14.length + ' số): giảm một nửa số khách chia.');
  if (idx === 0 && now >= mStart(cur) + 21 * DAY) act.push('Trước ngày 30: quyết định ký tiếp hay dừng, vì tháng đầu là tháng thử việc.');
  // 🌱 Khung Chăm khách ra đơn: % chăm đúng hẹn = đúng dòng "Gọi lại đúng hẹn" của phiếu KPI tháng này (đầu tháng chưa có hẹn nào thì lấy tháng trước)
  const chamHen = k => { const a = mStart(k), e = Math.min(mStart(mAdd(k, 1)) - DAY, day), r = e >= a ? henR(a, e) : [0, 0], q = kd ? null : phieu(k).items.find(z => z.k === 'hen');
    return { m: k, ok: r[0], n: r[1], p: pct(r[0], r[1]), lv: q ? q.lv : r[1] ? lvOf(r[0] * 100 / r[1] * 100 / G.tele.hen[1], T.ds) : 'na', bo: q && !r[1] && !q.na ? 1 : 0 }; };
  const h0 = chamHen(cur), h1 = h0.n || h0.bo ? h0 : chamHen(mAdd(cur, -1)), hen0 = h1.n ? h1 : h0;
  return { name: n, email: P.email, grp: P.grp, start: P.start || '', off: P.off || [], hen: hen0, d1: day1, d2: day2, act, kpi: [phieu(cur), phieu(mAdd(cur, -1))], new7: lds.filter(q => q.at >= now - 7 * DAY).length };
}
/** Bạn đỏ lên đầu, rồi vàng; cùng màu thì đèn doanh số đỏ trước. */
export const denSort = L => L.sort((a, b) => Math.max(RANK[b.d1.lv], RANK[b.d2.lv]) - Math.max(RANK[a.d1.lv], RANK[a.d2.lv]) || (RANK[b.d1.lv] + RANK[b.d2.lv]) - (RANK[a.d1.lv] + RANK[a.d2.lv]) || RANK[b.d2.lv] - RANK[a.d2.lv] || (a.name < b.name ? -1 : 1));

/* ================================================================ 🌱 Chăm khách ra đơn (27/12/2026, anh Sơn: khách men vi sinh mua sau khi được chăm, cần thấy bạn nào chăm ra đơn) */
/**
 * % khách mua trong 30 ngày của 1 bạn. Chỉ tính % trên khách ĐÃ đủ 30 ngày kể từ lúc nhận (nhận cách đây 30–90 ngày); khách mới nhận thì đếm riêng, không coi là chưa đạt.
 * Khách mới, khớp đơn, bỏ đơn huỷ / hoàn: cùng luật với dòng "Tỷ lệ chốt trong 30 ngày" ở phiếu KPI. Khác 1 chỗ: khách bạn này trả về Kho chung vẫn là khách bạn đã nhận.
 * D: { orders, first, leads, back [{phone, by, time}] lần về Kho chung, zl {phone: [lúc nhắn]} }
 */
export function chamMua(cfg, D, n, now) {
  const min = cfg.it_nhat || 5, need = cfg.diem.tele.chot[1], L = {};
  const add = (phone, at, het, mo) => { if (at < now - 90 * DAY || at > now || (D.first[phone] && D.first[phone] < at - DAY) || (L[phone] && L[phone].at <= at)) return; L[phone] = { phone, at, het, mo }; };
  D.leads.filter(l => l.owner === n && !/^File cũ/i.test(l.channel || '')).forEach(l => add(l.phone, l.ownAt || l.time, 0, OPEN_LD[l.status]));
  D.back.filter(b => b.by === n).forEach(b => { const l = D.leads.find(q => q.phone === b.phone); if (!l || /^File cũ/i.test(l.channel || '')) return;
    add(b.phone, Math.max(l.time, ...D.back.filter(q => q.phone === b.phone && q.time < b.time).map(q => q.time)), b.time); }); // nhận lúc: khách hỏi, hoặc lần về kho trước đó
  const K = Object.values(L).map(z => { const o = D.orders.filter(q => q.phone === z.phone && !isVoid(q.status) && q.time >= z.at - DAY && q.time < z.at + 30 * DAY && (!z.het || q.time < z.het || q.seller === n)).sort((a, b) => a.time - b.time)[0];
    return { at: z.at, ok: !!o, zl: !!o && (D.zl[z.phone] || []).some(t => t >= z.at && t < o.time), cu: z.at < now - 30 * DAY, con: !o && !!z.mo && z.at >= now - 30 * DAY }; });
  const cu = K.filter(k => k.cu), moi = K.filter(k => !k.cu).sort((a, b) => a.at - b.at), mua = K.filter(k => k.ok), ok = cu.filter(k => k.ok).length, thieu = min - cu.length;
  const out = { n: cu.length, ok, moi: moi.length, moiOk: moi.filter(k => k.ok).length, con: moi.filter(k => k.con).length, zl: mua.filter(k => k.zl).length, need, p: null, lv: 'na', tu: thieu > 0 && moi.length >= thieu ? moi[thieu - 1].at + 30 * DAY : null };
  if (cu.length >= min) { out.p = pct(ok, cu.length); out.lv = lvOf(ok * 100 / cu.length * 100 / need, cfg.den.ds); }
  return out;
}
async function chamLoad(x, D, now) {
  const from = now - 91 * DAY, [ls, lg] = await Promise.all([
    all(x.db, 'SELECT time, phone, channel, status, owner, own_at FROM leads WHERE coalesce(own_at, time) >= ?', from),
    all(x.db, "SELECT time, what, replace(ref, '''', '') AS ref, result FROM logs WHERE time >= ? AND (what = 'Về kho chung' OR (what = ? AND result = ?))", from, ZL, ZL_OK)]), zl = {}, back = [];
  lg.forEach(l => { const p = normPhone(l.ref); if (l.what === ZL) (zl[p] = zl[p] || []).push(Number(l.time)); else back.push({ phone: p, by: l.result || '', time: Number(l.time) }); });
  return { orders: D.orders, first: D.first, leads: ls.map(l => ({ time: Number(l.time) || 0, phone: normPhone(l.phone), channel: l.channel || '', status: l.status, owner: l.owner || '', ownAt: l.own_at ? Number(l.own_at) : null })), back, zl };
}

/* ================================================================ đọc dữ liệu, lệnh CRM */
async function denLoad(x, now) {
  const db = x.db, m1 = mStart(mAdd(mKey(now), -1)), m3 = mStart(mAdd(mKey(now), -3)), o0 = Math.min(now - 185 * DAY, m3), ph = "replace(ref, '''', '')", none = () => [];
  const [os, cf, ls, lg, dy, hn, cb, tk] = await Promise.all([
    all(db, 'SELECT seller, time, total, phone, status FROM orders WHERE time >= ?', o0),
    all(db, "SELECT phone, min(time) AS t FROM orders WHERE coalesce(phone, '') != '' AND status NOT LIKE '%uỷ%' AND status NOT LIKE '%ủy%' AND status NOT LIKE '%oàn%' GROUP BY phone"),
    all(db, "SELECT time, phone, channel, status, owner, last_at, callback, by_name, own_at, substr(note, 1, 60) AS note FROM leads WHERE time >= ? OR own_at >= ? OR status IN ('Mới hỏi', 'Đang tư vấn')", m1 - 31 * DAY, m1 - 31 * DAY),
    all(db, `SELECT time, by_name, what, ${ph} AS ref, result, substr(note, 1, 200) AS note FROM logs WHERE time >= ? AND what IN (${inList(TOUCH.concat(ZL))})`, m1 - 31 * DAY),
    all(db, "SELECT DISTINCT by_name, CAST((time + 25200000) / 86400000 AS INTEGER) AS d FROM logs WHERE time >= ?", now - 40 * DAY),
    all(db, 'SELECT id, src, phone, owner, due, at FROM kpi_hen WHERE at >= ? OR due >= ?', m1 - 31 * DAY, m1),
    all(db, "SELECT phone, owner, callback FROM customers WHERE callback IS NOT NULL AND coalesce(owner, '') != '' AND coalesce(stop, '') = ''"),
    all(db, "SELECT who_email, due, due_t, status, done_at FROM gv_tasks WHERE due >= ? AND status != 'Huỷ'", m1 - DAY).catch(none)]);
  const first1 = {}, days = {}; cf.forEach(r => { first1[r.phone] = Number(r.t); });
  dy.forEach(r => { (days[r.by_name] = days[r.by_name] || {})[iso(r.d * DAY - TZ_MS)] = 1; });
  return {
    orders: os.map(o => ({ seller: o.seller || '', time: Number(o.time) || 0, total: Number(o.total) || 0, phone: normPhone(o.phone), status: o.status || '' })), first: first1,
    leads: ls.map(l => ({ time: Number(l.time) || 0, phone: normPhone(l.phone), channel: l.channel || '', status: l.status, owner: l.owner || '', lastAt: l.last_at, callback: l.callback, by: l.by_name || '', ownAt: l.own_at, note: l.note || '' })),
    logs: lg.map(l => ({ time: Number(l.time), by: l.by_name, what: l.what, ref: normPhone(l.ref), result: l.result || '', note: l.note || '' })), days,
    hen: hn.map(h => Object.assign(h, { phone: normPhone(h.phone) })), cus: cb.map(c => ({ phone: normPhone(c.phone), owner: c.owner, callback: c.callback })),
    tasks: tk.map(t => { const e = t.due_t ? Number(t.due) : startOfDay(Number(t.due)) + DAY; return { email: t.who_email, due: e - 1, done: t.status === 'Xong' && Number(t.done_at) <= e }; })
  };
}
const offs = s => String(s || '').split(',').filter(d => /^20\d\d-\d\d-\d\d$/.test(d));

/** sale_den {op}: list (Quản lý, Quản trị) · cfg {cfg} mức KPI (Quản trị) · set {email, grp, start, shown} (Quản trị) · off {email, day} bật / tắt ngày nghỉ (Quản lý, không tự ghi cho mình) · tag {phone, k: gap | bao} (mọi người bán, bấm lại = bỏ). */
export async function crmSaleDen(x, u, d, log, users, zsCham) { // zsCham: con số Zalo từng người (zsale.js), crm.js đưa vào để khỏi vòng import
  if (!denOn(x.env)) return { ok: false, error: 'Tính năng này chưa bật cho công ty mình.' };
  await denSchema(x); let cfg = denMerge(DEN_DEF, await kvJson(x.db, 'kpi_den_cfg', null)); const op = String(d.op || 'list'), now = Date.now();
  if (op === 'tag') {
    const what = TAG[d.k], phone = normPhone(d.phone); if (!what || !phone) return { ok: false, error: 'Thiếu số điện thoại khách.' };
    if (u.level < 1) return { ok: false, error: 'Bạn không có quyền làm việc này.' };
    const c = await first(x.db, "SELECT name, owner FROM leads WHERE phone = ? ORDER BY CASE WHEN status IN ('Mới hỏi', 'Đang tư vấn') THEN 0 ELSE 1 END, rid DESC LIMIT 1", phone), k = await first(x.db, 'SELECT name, owner FROM customers WHERE phone = ?', phone);
    if (!c && !k) return { ok: false, error: 'Không tìm thấy khách ' + phone };
    if (u.level < 2 && ![c, k].some(v => v && v.owner === u.name)) return { ok: false, error: 'Khách này không do bạn phụ trách.' };
    const del = await run(x.db, "DELETE FROM logs WHERE by_name = ? AND what = ? AND replace(ref, '''', '') = ? AND time >= ?", u.name, what, phone, startOfDay(now)); // bấm nhầm: bấm lại để bỏ lượt hôm nay của chính mình
    if (del.meta.changes) return { ok: true, on: 0 };
    await log(x, u, what, phone, (k || c).name || '', d.k === 'gap' ? 'Đã gặp / gọi video' : 'Đã gửi báo giá', ''); return { ok: true, on: 1, at: now };
  }
  if (u.level < 2) return { ok: false, error: 'Đèn KPI chỉ Quản lý và Quản trị xem.' };
  const cf = {}; (await all(x.db, 'SELECT * FROM kpi_nguoi')).forEach(r => { cf[r.email] = r; });
  if (op === 'set' || op === 'off') {
    const e = String(d.email || '').toLowerCase(), w = users.find(v => v.email === e); if (!w) return { ok: false, error: 'Không tìm thấy nhân sự này.' };
    if (op === 'set' && u.level < 3) return { ok: false, error: 'Chỉ Quản trị đổi được nhóm và tháng bắt đầu.' };
    if (op === 'off' && u.level < 3 && e === u.email) return { ok: false, error: 'Ngày nghỉ của mình thì nhờ Quản trị ghi.' };
    await run(x.db, 'INSERT OR IGNORE INTO kpi_nguoi (email) VALUES (?)', e);
    if (op === 'set') {
      const start = String(d.start || ''); if (start && !/^20\d\d-(0[1-9]|1[0-2])$/.test(start)) return { ok: false, error: 'Tháng bắt đầu chưa đúng.' };
      const grp = d.grp === 'kd' ? 'kd' : 'tele', sh = d.shown === 0 || d.shown === '0' ? 0 : 1;
      await run(x.db, 'UPDATE kpi_nguoi SET grp = ?, start = ?, shown = ?, by_name = ?, at = ? WHERE email = ?', grp, start, sh, u.name, now, e);
      await log(x, u, 'Cài đặt', '-', w.name, 'Đèn KPI: ' + (sh ? (grp === 'kd' ? 'kinh doanh' : 'telesale') + ', bắt đầu ' + (start || 'chưa đặt') : 'không theo dõi'), '');
    } else {
      const day = String(d.day || ''); if (!/^20\d\d-\d\d-\d\d$/.test(day)) return { ok: false, error: 'Chọn ngày nghỉ.' };
      const O = offs((cf[e] || {}).off), i = O.indexOf(day); if (i >= 0) O.splice(i, 1); else O.push(day);
      await run(x.db, 'UPDATE kpi_nguoi SET off = ?, by_name = ?, at = ? WHERE email = ?', O.sort().slice(-120).join(','), u.name, now, e);
      await log(x, u, 'Cài đặt', '-', w.name, (i >= 0 ? 'Bỏ' : 'Ghi') + ' ngày nghỉ ' + day.split('-').reverse().join('/'), 'đèn KPI');
    }
    (await all(x.db, 'SELECT * FROM kpi_nguoi WHERE email = ?', e)).forEach(r => { cf[e] = r; });
  } else if (op === 'cfg') {
    if (u.level < 3) return { ok: false, error: 'Chỉ Quản trị đổi được mức KPI.' };
    cfg = denMerge(cfg, d.cfg);
    for (const k of Object.keys(cfg.den)) if (cfg.den[k][0] <= cfg.den[k][1]) return { ok: false, error: 'Mức xanh phải cao hơn mức vàng.' };
    if (cfg.diem.giao[1] <= cfg.diem.giao[2]) return { ok: false, error: 'Giao thành công: mức đạt phải cao hơn mức 0 điểm.' };
    await kvSet(x.db, 'kpi_den_cfg', JSON.stringify(cfg)); await log(x, u, 'Cài đặt', '-', '', 'Đổi mức KPI sale (đèn KPI)', '');
  } else if (op !== 'list') return { ok: false, error: 'Không rõ thao tác: ' + op };
  const D = await denLoad(x, now), rows = [], idle = [], from = now - 30 * DAY;
  let cham; if (ckOn(x.env) && zsCham) { // 🌱 mỗi người đang bán hoặc đang giữ khách: % đúng hẹn, trả lời Zalo, % mua trong 30 ngày
    const M = await chamLoad(x, D, now), Z = await zsCham(x); cham = {};
    users.filter(v => v.active && (v.level === 1 || v.level === 2 || M.leads.some(l => l.owner === v.name))).forEach(v => { const c = cf[v.email] || {};
      cham[v.name] = { hen: denCalc(cfg, D, { name: v.name, email: v.email, grp: c.grp || 'tele', start: c.start || '', off: offs(c.off) }, now).hen, mua: chamMua(cfg, M, v.name, now), zl: Z(v.name) }; });
  }
  users.filter(v => v.active && (v.level === 1 || v.level === 2 || (cf[v.email] && cf[v.email].shown === 1))).forEach(v => {
    const c = cf[v.email] || {}, n = v.name;
    const act = D.leads.some(l => l.owner === n && (l.ownAt || l.time) >= from) || D.orders.some(o => o.seller === n && o.time >= from) || D.logs.some(l => l.by === n && l.time >= from);
    if (c.shown === 0 || (c.shown == null && !act)) { idle.push({ name: n, email: v.email, grp: c.grp || 'tele', start: c.start || '' }); return; }
    rows.push(denCalc(cfg, D, { name: n, email: v.email, grp: c.grp || 'tele', start: c.start || '', off: offs(c.off) }, now));
  });
  return { ok: true, at: now, today: startOfDay(now), day: lich(cfg).last(now), rows: denSort(rows), idle, cham, can: { set: u.level >= 3, me: u.email }, cfg: u.level >= 3 ? cfg : undefined, noCfg: !cfg.kpi.tele || !cfg.muc.tele[2] ? 1 : 0 };
}
