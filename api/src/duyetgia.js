// 🔒 Duyệt giá (29/12/2026, anh Sơn, CRM Việt An): đơn giảm sâu hơn bảng chiết khấu thì KHÔNG lưu, thành 1 phiếu xin duyệt; người có quyền bấm Duyệt thì máy chủ mới tạo / sửa đơn.
// - Chỉ chạy khi máy chủ có biến BANG_GIA (JSON {t: bậc [[từ kg, %],…], p: [[tên, quy cách, giá],…]}). scripts/brand.py ghi giá lẻ từ cfg.products của brands/<key>.json.
// - Bậc chiết khấu KHÔNG ghi trong mã nguồn vì repo công khai: nằm ở kv bang_ck, Quản trị sửa ở CRM → Cài đặt, chỉ gửi xuống sau khi đăng nhập (bacCk, 29/12/2026). Thực Dưỡng Lành không có biến → qdCheck trả null, mọi thứ như cũ.
// - Máy chủ tự tính giá niêm yết theo bảng, không tin giá trình duyệt gửi lên. Món không có trong bảng (vd hàng Pet Lành) thì không có gì để so nên không chặn.
// - Quản trị lưu thẳng. Quản lý lưu thẳng đơn của người khác; đơn của chính mình thì người khác duyệt, trừ người được tích 🔓 Tự duyệt giá ở Cài đặt → Nhân sự (users.tdg, 30/12/2026, anh Sơn cho Thủy). TU_DUYET = "1" thì mọi quản lý được tự duyệt.
// - Phiếu nằm ở bảng riêng xin_gia, không phải đơn: không vào doanh số, kho, file J&T.
import { run, all, first, nrm, fmt, fmtDate, esc, kvGet, kvJson, kvSet, DAY, TZ_MS, CRM_URL } from './lib.js';

export const dgOn = env => !!(env && env.BANG_GIA);
const KET = 2 * 60e3; // máy chủ dừng giữa lúc duyệt: sau 2 phút bấm lại được
const LECH = 1000; // làm tròn: lệch tới 1.000đ thì bỏ qua (giống form)
let bang = null, bangKey = '';
const gon = s => nrm(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
/** Số kg ghi trong chữ: "Thùng (20 kg)" → 20, "gói 100 g" → 0.1, không ghi → null. */
function soKg(s) {
  let m = /(\d+(?:[.,]\d+)?)\s*kg/i.exec(s || ''); if (m) return parseFloat(m[1].replace(',', '.'));
  m = /(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram|gam)(?![\p{L}\d])/iu.exec(s || ''); return m ? parseFloat(m[1].replace(',', '.')) / 1000 : null;
}
/** 💰 Giá lẻ nhân sự đặt ở trang quản trị web vietanbio.vn/admin (30/12/2026): kv gia_ban = {mã sản phẩm: {n: tên, p: giá 1 kg}}, phủ lên bảng giá trong repo. */
export const giaDat = async x => dgOn(x.env) ? await kvJson(x.db, 'gia_ban', {}) || {} : {};
const datTheoTen = gd => Object.fromEntries(Object.values(gd || {}).map(r => [gon(r.n), r.p]));
function bangGia(env, gd) {
  const key = env.BANG_GIA + JSON.stringify(gd || {}); if (bangKey === key) return bang;
  const j = JSON.parse(env.BANG_GIA), ten = {};
  const D = datTheoTen(gd);
  j.p.forEach(([n, v, g]) => { const k = gon(n), T = ten[k] || (ten[k] = { k, v: {}, kg: 0 }); T.v[gon(v) + '|' + (soKg(v) || '')] = g; const w = soKg(v) || 1; if (!T.kg || w === 1) T.kg = g / w; });
  Object.values(ten).forEach(T => { const p = D[T.k]; if (!(p > 0) || !T.kg || p === T.kg) return; const k = p / T.kg; Object.keys(T.v).forEach(q => { T.v[q] = Math.round(T.v[q] * k); }); T.kg = p; }); // quy cách lớn (thùng, bao) đổi theo cùng tỷ lệ
  bang = { t: j.t, ten, ds: Object.values(ten).sort((a, b) => b.k.length - a.k.length) }; bangKey = key; return bang;
}
/** Giá niêm yết 1 đơn vị của dòng hàng; 0 = không có trong bảng. Gõ tay không đúng tên trong danh sách ("bacillus subtilis bao 25kg") vẫn nhận ra, tính theo số kg × giá 1 kg. */
export function giaBang(env, i, gd) {
  const B = bangGia(env, gd), k = gon(i.name), T = B.ten[k]; if (T) { const g = T.v[gon(i.variant) + '|' + (soKg(i.variant) || '')]; if (g) return g; }
  const t = ' ' + gon(i.name) + ' ' + gon(i.variant) + ' ', U = T || B.ds.find(z => t.indexOf(' ' + z.k + ' ') >= 0); if (!U) return 0;
  const w = soKg(i.variant) ?? soKg(i.name); return Math.round(U.kg * (w == null ? 1 : w));
}
/** Bậc chiết khấu đang dùng [[từ kg, % giảm],…]. Lần đầu chưa có trong CRM thì chép bậc cũ của BANG_GIA vào (chuyển từ mã nguồn sang CRM). Chưa có bậc nào thì trả [] = so với giá lẻ, đơn giảm giá nào cũng phải duyệt. */
export async function bacCk(x) {
  const t = await kvJson(x.db, 'bang_ck', null); if (Array.isArray(t)) return t;
  const cu = bangGia(x.env).t || []; if (cu.length) await kvSet(x.db, 'bang_ck', JSON.stringify(cu));
  return cu;
}
/** Kiểm bậc Quản trị nhập: số kg và % đều phải tăng dần, giảm tối đa 60%. Trả { t } hoặc { error }. */
export function docBac(a) {
  const t = (Array.isArray(a) ? a : []).slice(0, 8).map(r => [Number(r && r[0]), Number(r && r[1])]);
  if (!t.length) return { error: 'Cần ít nhất 1 mức chiết khấu.' };
  if (t.some(r => !(r[0] > 0) || !(r[1] > 0 && r[1] <= 60))) return { error: 'Số kg phải lớn hơn 0, mức giảm từ trên 0 đến 60%.' };
  if (t.some((r, i) => i && (r[0] <= t[i - 1][0] || r[1] <= t[i - 1][1]))) return { error: 'Mức sau phải nhiều kg hơn và giảm nhiều hơn mức trước.' };
  return { t };
}
/** So tiền hàng với bảng. null = không thấp hơn bảng (hoặc không có gì để so). */
export function qdCheck(env, items, sub, bac, gd) {
  if (!dgOn(env)) return null;
  const L = (items || []).filter(i => !i.gift); let kg = 0, list = 0;
  L.forEach(i => { kg += i.qty * (/(\d+(?:[.,]\d+)?)\s*kg/i.test(i.variant || i.name || '') ? soKg(i.variant || i.name) : 0); list += i.qty * giaBang(env, i, gd); }); // số kg tính như form (qdOf): mọi món trong đơn
  let pct = 0; (bac || []).forEach(r => { if (kg >= r[0]) pct = r[1]; });
  const want = Math.round(list * (1 - pct / 100)); if (!list || sub >= want - LECH) return null;
  return { kg: Math.round(kg * 10) / 10, pct, list, want, paid: sub, lack: want - sub, off: Math.round((list - sub) * 1000 / list) / 10 };
}
/** Đọc lại dòng hàng đã lưu của đơn. */
export function docHang(text) {
  return String(text || '').split('\n').map(l => { const gift = /^🎁/.test(l), m = l.replace(/^🎁\s*/, '').match(/^(.*?)(?: \((.*)\))? x(\d+) = ([\d.,]+)/); return m ? { name: m[1], variant: m[2] || '', qty: +m[3], gift } : null; }).filter(Boolean);
}
const hangKey = L => L.filter(i => !i.gift).map(i => gon(i.name) + '|' + gon(i.variant) + '|' + (soKg(i.variant) || '') + '|' + i.qty).sort().join('\n');
/** Sửa đơn: hàng giữ nguyên và tiền hàng không giảm thêm → không phải xin lại (đơn cũ, đơn đã duyệt sửa địa chỉ vẫn lưu được). */
export const giuGia = (o, items, sub) => hangKey(docHang(o.items)) === hangKey(items) && sub >= Number(o.total) - (Number(o.shipping) || 0) - LECH;

const tuDuyet = (env, u) => env.TU_DUYET === '1' || !!u.tdg;
const luuThang = (env, u, seller) => u.level >= 3 || (u.level === 2 && (seller !== u.name || tuDuyet(env, u)));
const duocDuyet = (env, u, r) => u.level >= 3 || (u.level === 2 && (r.by_name !== u.name || tuDuyet(env, u)));

/** Chạy 1 lần (kv tdg_mig, 30/12/2026, anh Sơn yêu cầu): bật 🔓 Tự duyệt giá cho quản lý tên Thủy. Không đúng 1 người thì không bật cho ai, Quản trị tự tích ở Cài đặt → Nhân sự. h.nameKey phân biệt Thủy ≠ Thùy. */
let migOk = null;
export async function tdgMig(x, h) {
  if (migOk === x.db || !dgOn(x.env)) return;
  if (!(await kvGet(x.db, 'tdg_mig'))) {
    const ql = await all(x.db, 'SELECT email, name FROM users WHERE active = 1 AND role = ?', 'Quản lý'); if (!ql.length) return; // chưa có quản lý nào: để lần sau
    const L = ql.filter(r => h.nameKey(r.name).split(' ').pop() === h.nameKey('Thủy')), one = L.length === 1;
    if (one) await run(x.db, "UPDATE users SET tdg = 'Có' WHERE email = ?", L[0].email);
    await kvSet(x.db, 'tdg_mig', one ? '1' : '0'); x._users = null;
    await h.crmLog(x, { name: 'Duyệt giá (tự động)', email: '', level: 3, role: 'Hệ thống' }, 'Nhân sự', '-', one ? L[0].name : '', one ? 'Bật 🔓 Tự duyệt giá' : 'Chưa bật được 🔓 Tự duyệt giá, Quản trị tích ở Cài đặt → Nhân sự', 'anh Sơn yêu cầu 30/12/2026');
  }
  migOk = x.db;
}

let coBang = null; // D1 đã tạo bảng
async function schema(x) {
  if (coBang === x.db) return;
  await run(x.db, "CREATE TABLE IF NOT EXISTS xin_gia (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, by_name TEXT, email TEXT, kind TEXT, oid TEXT DEFAULT '', phone TEXT, name TEXT, items TEXT, kg REAL, pct REAL, list INTEGER, want INTEGER, paid INTEGER, ly TEXT DEFAULT '', mst TEXT DEFAULT '', note TEXT DEFAULT '', st TEXT DEFAULT 'wait', who TEXT DEFAULT '', who_at INTEGER, why TEXT DEFAULT '', res TEXT DEFAULT '', was TEXT DEFAULT '', d TEXT)");
  await run(x.db, 'CREATE INDEX IF NOT EXISTS xin_gia_st ON xin_gia (st, who_at)'); coBang = x.db;
}
/** Bị từ chối: gửi lại hàng + địa chỉ để sale mở form lên lại, khỏi gõ từ đầu. */
function hangCu(r) { try { const d = JSON.parse(r.d); return { its: (d.items || []).map(i => ({ name: i.name, variant: i.variant || '', qty: i.qty })), addr: (d.customer || {}).address || '' }; } catch (e) { return {}; } }
const out = (env, u) => r => ({ id: r.id, at: r.at, by: r.by_name, kind: r.kind, oid: r.oid, phone: r.phone, name: r.name, items: r.items, kg: r.kg, pct: r.pct, list: r.list, want: r.want, paid: r.paid, ly: r.ly, mst: r.mst, note: r.note, st: r.st, who: r.who, whoAt: r.who_at, why: r.why, res: r.res, ...(r.st === 'no' && r.kind === 'new' && r.by_name === u.name ? hangCu(r) : {}), can: (r.st === 'wait' || r.who_at < Date.now() - KET) && (r.st === 'wait' || r.st === 'run') && duocDuyet(env, u, r) ? 1 : 0 });
/** Phiếu để hiện trên CRM: đang chờ + đã trả lời trong 3 ngày. Sale chỉ thấy phiếu của mình. undefined = công ty không bật / vai trò không dùng. */
export async function dgList(x, u) {
  if (!dgOn(x.env) || u.level < 1) return undefined;
  await schema(x);
  return (await all(x.db, "SELECT * FROM xin_gia WHERE (st IN ('wait', 'run') OR who_at > ?)" + (u.level < 2 ? ' AND by_name = ?' : '') + ' ORDER BY id DESC LIMIT 100', Date.now() - 3 * DAY, ...(u.level < 2 ? [u.name] : []))).map(out(x.env, u));
}

export const LY_DO = ['Khách là doanh nghiệp', 'Khách mua đều', 'Khách so giá nơi khác', 'Gửi bù, hàng lỗi', 'Lý do khác'];
/** Gọi ngay trước khi ghi đơn. null = lưu được. Khác null = trả nguyên cho trình duyệt: báo không lưu được, hoặc đã gửi xin duyệt (khi có d.xin).
 *  p: { kind: new | edit | adj, seller, phone, name, oid, was, items, sub, text }. done = phiếu đã duyệt (chỉ mã nội bộ truyền vào, không lấy từ trình duyệt). */
export async function dgGuard(x, u, d, p, h, done) {
  if (done || !dgOn(x.env)) return null;
  const low = qdCheck(x.env, p.items, p.sub, await bacCk(x), await giaDat(x)); if (!low) return null;
  if (luuThang(x.env, u, p.seller)) { const z = d.xin || {}; x.dgLow = Object.assign(low, { why: [LY_DO.indexOf(z.ly) >= 0 ? z.ly : '', String(z.note || '').trim().slice(0, 300)].filter(Boolean).join(' · ') }); return null; }
  if (!d.xin) return { ok: false, qd: low, error: 'Đơn chưa lưu: tiền hàng ' + fmt(low.paid) + ' thấp hơn bảng giá ' + fmt(low.want) + '. Chọn lý do ở khung vàng dưới ô Số tiền thu khách, rồi bấm Gửi duyệt giá. Không thấy khung vàng thì tải lại trang CRM rồi lên đơn lại.' }; // câu cuối cho máy còn mở trang CRM cũ (29/12/2026: Thủy mở trang từ sáng, trưa CRM mới có khung này nên không thấy chỗ chọn lý do)
  const ly = LY_DO.indexOf(d.xin.ly) >= 0 ? d.xin.ly : '', mst = String(d.xin.mst || '').replace(/[^\d-]/g, '').slice(0, 14), note = String(d.xin.note || '').trim().slice(0, 300);
  if (!ly) return { ok: false, qd: low, error: 'Chọn lý do giảm giá để quản lý duyệt.' };
  if (ly === LY_DO[0] && mst.replace(/\D/g, '').length < 10) return { ok: false, qd: low, error: 'Ghi mã số thuế của doanh nghiệp để quản lý kiểm tra.' };
  if (ly === LY_DO[4] && !note) return { ok: false, qd: low, error: 'Ghi rõ lý do để quản lý duyệt.' };
  await schema(x);
  const body = Object.assign({}, d); delete body.token; delete body.xin; delete body.opId; delete body.type; delete body.action;
  await run(x.db, "UPDATE xin_gia SET st = 'back', who = ?, who_at = 0, why = 'Gửi lại phiếu mới' WHERE st = 'wait' AND by_name = ? AND phone = ? AND kind = ? AND oid = ?", u.name, u.name, p.phone, p.kind, p.oid || ''); // sửa số rồi gửi lại: chỉ giữ phiếu mới nhất
  const r = await run(x.db, 'INSERT INTO xin_gia (at, by_name, email, kind, oid, phone, name, items, kg, pct, list, want, paid, ly, mst, note, was, d) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    Date.now(), u.name, u.email, p.kind, p.oid || '', p.phone, p.name, p.text, low.kg, low.pct, low.list, low.want, low.paid, ly, mst, note, p.was || '', JSON.stringify(body));
  await h.crmLog(x, u, 'Xin duyệt giá', p.oid || p.phone, p.name, fmt(low.want) + ' → ' + fmt(low.paid), [ly, mst ? 'MST ' + mst : '', note].filter(Boolean).join(' · '));
  const row = await first(x.db, 'SELECT * FROM xin_gia WHERE id = ?', r.meta.last_row_id || (await first(x.db, 'SELECT max(id) AS m FROM xin_gia WHERE by_name = ?', u.name)).m);
  x.later((async () => { for (const m of await h.crmUsers(x)) if (m.active && m.tg && duocDuyet(x.env, m, row)) await h.telegramTo(x.env, m.tg, '🔒 <b>' + esc(u.name) + '</b> xin duyệt giá cho <b>' + esc(p.name) + '</b>\n' + esc(p.text) + '\nBảng giá ' + fmt(low.want) + ', khách trả <b>' + fmt(low.paid) + '</b> (thấp hơn ' + fmt(low.lack) + ')\nLý do: ' + esc(ly) + (note ? ' – ' + esc(note) : '') + '\n\n' + CRM_URL); })().catch(e => console.error('dg tg', e.message)));
  return { ok: true, wait: true, xin: out(x.env, u)(row) };
}
/** Quản trị / quản lý lưu thẳng đơn dưới bảng: vẫn ghi nhật ký để tra lại. */
export async function dgSaved(x, u, id, name, h) { const l = x.dgLow; if (!l) return; x.dgLow = null; await h.crmLog(x, u, 'Duyệt giá', id, name, fmt(l.want) + ' → ' + fmt(l.paid), 'Tự lưu đơn dưới bảng giá ' + fmt(l.lack) + (l.why ? ' · ' + l.why : '')); }

const thang = t => { const v = new Date(t + TZ_MS); return v.getUTCFullYear() * 12 + v.getUTCMonth(); };
/** Lệnh của phiếu: list · ok · no · back (sale rút lại) · bac (Quản trị đổi bậc chiết khấu). h: hàm của crm.js. */
export async function crmXinGia(x, u, d, h) {
  if (!dgOn(x.env) || u.level < 1) return { ok: false, error: 'Tính năng này chưa bật cho công ty mình.' };
  await schema(x);
  if (d.op === 'list') return { ok: true, list: await dgList(x, u) };
  if (d.op === 'bac') {
    if (u.level < 3) return { ok: false, error: 'Chỉ Quản trị đổi được mức chiết khấu.' };
    const m = docBac(d.bac); if (m.error) return { ok: false, error: m.error };
    const chu = t => t.map(r => 'từ ' + r[0] + ' kg giảm ' + r[1] + '%').join(', ') || 'chưa có', cu = await bacCk(x);
    await kvSet(x.db, 'bang_ck', JSON.stringify(m.t)); await h.crmLog(x, u, 'Cài đặt', '-', '', 'Đổi mức chiết khấu theo số kg', chu(cu) + ' → ' + chu(m.t)); return { ok: true, bacCk: m.t };
  }
  const r = await first(x.db, 'SELECT * FROM xin_gia WHERE id = ?', Number(d.id) || 0); if (!r) return { ok: false, error: 'Không tìm thấy phiếu này.' };
  const xong = async () => { const z = await first(x.db, 'SELECT * FROM xin_gia WHERE id = ?', r.id), T = { ok: 'đã duyệt', no: 'đã không duyệt', back: 'đã rút lại', run: 'đang được xử lý' }[z.st]; return { ok: false, late: 1, error: 'Phiếu này ' + (T || 'đã xử lý') + (z.who ? ' (' + z.who + ')' : '') + '.' }; };
  if (d.op === 'back') {
    if (r.by_name !== u.name) return { ok: false, error: 'Chỉ người gửi rút lại được phiếu.' };
    const c = await run(x.db, "UPDATE xin_gia SET st = 'back', who = ?, who_at = 0 WHERE id = ? AND st = 'wait'", u.name, r.id); if (!c.meta.changes) return xong();
    await h.crmLog(x, u, 'Xin duyệt giá', r.oid || r.phone, r.name, 'Rút lại', ''); return { ok: true, list: await dgList(x, u) };
  }
  if (d.op !== 'ok' && d.op !== 'no') return { ok: false, error: 'Không rõ thao tác' };
  if (!duocDuyet(x.env, u, r)) return { ok: false, error: u.level >= 2 ? 'Đơn của chính bạn thì người khác duyệt.' : 'Chỉ quản lý duyệt được giá.' };
  const why = String(d.why || '').trim().slice(0, 300), bao = t => { if (r.by_name !== u.name) x.later(h.telegramUser(x, r.by_name, t).catch(() => { })); };
  if (d.op === 'no') {
    if (!why) return { ok: false, error: 'Ghi lý do để bạn sale biết trả lời khách.' };
    const c = await run(x.db, "UPDATE xin_gia SET st = 'no', who = ?, who_at = ?, why = ? WHERE id = ? AND st = 'wait'", u.name, Date.now(), why, r.id); if (!c.meta.changes) return xong();
    await h.crmLog(x, u, 'Duyệt giá', r.oid || r.phone, r.name, 'Không duyệt ' + fmt(r.paid), why);
    bao('✕ <b>' + esc(u.name) + '</b> không duyệt giá ' + fmt(r.paid) + ' cho ' + esc(r.name) + ': ' + esc(why)); return { ok: true, list: await dgList(x, u) };
  }
  const c = await run(x.db, "UPDATE xin_gia SET st = 'run', who = ?, who_at = ? WHERE id = ? AND (st = 'wait' OR (st = 'run' AND who_at < ?))", u.name, Date.now(), r.id, Date.now() - KET); if (!c.meta.changes) return xong(); // 2 người cùng bấm: chỉ 1 người được
  const tra = async e => { await run(x.db, "UPDATE xin_gia SET st = 'wait', who = '', who_at = NULL WHERE id = ? AND st = 'run'", r.id); return { ok: false, error: e }; };
  try {
    const s = (await h.crmUsers(x)).find(y => y.active && y.email === r.email) || (await h.crmUsers(x)).find(y => y.active && y.name === r.by_name); if (!s) return tra('Tài khoản ' + r.by_name + ' không còn dùng, không tạo đơn được.');
    if (r.kind !== 'new') { const o = await first(x.db, 'SELECT total, items FROM orders WHERE id = ? ORDER BY rid LIMIT 1', r.oid); if (!o || o.total + '|' + o.items !== r.was) return tra('Đơn ' + r.oid + ' đã đổi sau khi ' + r.by_name + ' xin duyệt. Nhờ ' + r.by_name + ' gửi lại.'); }
    const body = JSON.parse(r.d), now = Date.now(), done = { at: thang(r.at) === thang(now) ? r.at : now, id: r.id }; // đơn tính giờ sale chốt với khách, trừ khi đã sang tháng khác (số tháng cũ có thể đã chốt)
    if (r.kind === 'new' && r.st === 'wait') body.force = true; // sale đã xác nhận đơn trùng lúc gửi; phiếu kẹt từ lần duyệt dở thì để máy chủ kiểm trùng lại
    const j = await { new: h.create, edit: h.edit, adj: h.adj }[r.kind](x, s, body, done);
    if (!j || !j.ok) return tra((j && j.error) || 'Chưa lưu được đơn, bấm lại nhé.');
    const id = r.kind === 'new' ? j.id : r.oid;
    await run(x.db, "UPDATE xin_gia SET st = 'ok', who = ?, who_at = ?, why = ?, res = ?, d = '' WHERE id = ?", u.name, now, why, id, r.id);
    await h.crmLog(x, u, 'Duyệt giá', id, r.name, fmt(r.want) + ' → ' + fmt(r.paid), r.by_name + ' xin ' + fmtDate(r.at, 'HH:mm dd/MM') + ' · ' + r.ly + (r.note ? ' · ' + r.note : ''));
    bao('✓ <b>' + esc(u.name) + '</b> đã duyệt giá ' + fmt(r.paid) + ' cho ' + esc(r.name) + '. Đơn ' + esc(id) + ' đã lưu.');
    return { ok: true, id, list: await dgList(x, u) };
  } catch (e) { await tra(''); throw e; }
}
/** 💰 Web Việt An hỏi / đặt giá lẻ (vietan-web/src/admin.js gọi, kèm phiên đăng nhập của người bấm). get: giá CRM đang dùng của từng sản phẩm. set: Quản lý trở lên. */
export async function crmGiaWeb(x, u, d, h) {
  if (!dgOn(x.env)) return { ok: false, error: 'Tính năng này chưa bật cho công ty mình.' };
  if (u.level < 2) return { ok: false, error: 'Chỉ Quản lý trở lên xem và đổi được giá ở đây.' };
  const gd = await giaDat(x);
  if (d.op === 'get') return { ok: true, gia: Object.fromEntries((Array.isArray(d.ds) ? d.ds : []).slice(0, 200).map(r => [String(r.slug), giaBang(x.env, { name: String(r.name || '') }, gd)]).filter(r => r[1])) };
  if (d.op !== 'set') return { ok: false, error: 'Không rõ thao tác' };
  const slug = String(d.slug || ''), n = String(d.name || '').slice(0, 120), p = Number(d.price), T = bangGia(x.env, gd).ten[gon(n)];
  if (!/^[a-z0-9-]{2,80}$/.test(slug) || !T) return { ok: false, error: 'CRM không có sản phẩm này.' };
  if (!Number.isInteger(p) || p < 1000 || p > 5e7) return { ok: false, error: 'Giá chưa đúng.' };
  const cu = T.kg; gd[slug] = { n, p }; await kvSet(x.db, 'gia_ban', JSON.stringify(gd));
  await h.crmLog(x, u, 'Cài đặt', '-', '', 'Đổi giá bán lẻ từ trang quản trị web', n + ': ' + fmt(cu) + ' → ' + fmt(p)); return { ok: true, cu, gia: p };
}
