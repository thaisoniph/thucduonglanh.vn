// 🎟 Thử điều kiện mã giảm của khách CTV (28/12/2026): đơn từ 100.000đ, không giảm xì dầu. node scripts/test-ctvma.mjs — D1 giả (node:sqlite), dữ liệu bịa.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER);
  CREATE TABLE orders (rid INTEGER PRIMARY KEY, id TEXT, phone TEXT, name TEXT, status TEXT, items TEXT, subtotal INTEGER, shipping INTEGER DEFAULT 0, total INTEGER, voucher TEXT DEFAULT '', discount INTEGER DEFAULT 0, time INTEGER, ship_at INTEGER, received_at INTEGER);
  CREATE TABLE customers (phone TEXT PRIMARY KEY, name TEXT, first INTEGER); CREATE TABLE logs (time INTEGER, by_name TEXT, what TEXT, ref TEXT, name TEXT, result TEXT, note TEXT);
  CREATE TABLE users (email TEXT, name TEXT, phone TEXT, full TEXT, acct TEXT); CREATE TABLE leads (id TEXT, phone TEXT, name TEXT, time INTEGER);
  CREATE TABLE partners (code TEXT PRIMARY KEY, name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', kind TEXT DEFAULT 'CTV', rate REAL DEFAULT 10, bank TEXT DEFAULT '', idno TEXT DEFAULT '', note TEXT DEFAULT '', vcode TEXT DEFAULT '', active INTEGER DEFAULT 1, created INTEGER, by_name TEXT DEFAULT '');`);
const { voucherSchema, voucherCheck, voucherApply, makeRefCode, crmVoucher } = await import('../api/src/voucher.js');
const { partnerSchema, crmPartner, ctvMe } = await import('../api/src/partner.js');
await voucherSchema(DB); await partnerSchema(DB);
const x = { db: DB, env: {}, ip: '1', later() { } }, u = { level: 3, name: 'Thử' }, log = async () => { }, call = (action, d, y) => crmPartner(y || x, u, Object.assign({ action }, d), log, []);
const XD = 'xi-dau-2s-do-den-nguu-bang', V = c => raw.prepare('SELECT * FROM vouchers WHERE code = ?').get(c);
let ph = 911000000; const newPh = () => '0' + (++ph);
/** giỏ [[slug, tiền], ...] → { check (bấm Áp dụng), apply (lúc đặt hàng) } */
const cart = async (code, rows, ship = 30000, y = x) => { const items = rows.map(([slug, subtotal]) => ({ slug, subtotal })), subtotal = rows.reduce((s, r) => s + r[1], 0), phone = newPh();
  const check = await voucherCheck(y, { code, subtotal, phone, items }), data = { voucher: code, subtotal, shipping: ship, items, customer: { phone } }, apply = await voucherApply(y, data); assert.equal(check.ok, apply.ok); return { check, apply, data }; };
raw.exec("INSERT INTO partner_apps (id, at, name, phone, st) VALUES (1, 0, 'Trần Thị Hoa', '0911222333', 'new')");
const j = await call('partner_app_ok', { id: 1 }), p = j.list.find(q => q.code === j.madeCode), M = p.vcode;
assert.deepEqual([V(M).value, V(M).min_sub, V(M).skip, V(M).new_only, V(M).once], [10, 100000, XD, 1, 1]); assert.equal(p.vterm, 'cho đơn từ 100.000 ₫, trừ xì dầu');
{ const me = await ctvMe(x, { key: p.viewKey }); assert.equal(me.vterm, p.vterm); assert.equal(me.vpct, 10); }
const out = [], show = (t, r) => out.push(t + ': ' + (r.check.ok ? 'giảm ' + r.data.discount + ', khách trả ' + r.data.total + ' (ship ' + r.data.shipping + ')' : 'từ chối "' + r.check.error + '"'));
{ const r = await cart(M, [[XD, 189000]]); show('1 chai xì dầu', r); assert.equal(r.check.ok, false); assert.match(r.check.error, /không áp dụng cho sản phẩm trong đơn/); assert.equal(r.check.ref, p.code); }
{ const r = await cart(M, [['tra', 435000], [XD, 189000]], 0); show('trà 435k + xì dầu 189k', r); assert.equal(r.data.discount, 43000); assert.equal(r.data.total, 581000); assert.equal(r.check.off, 43000); }
{ const r = await cart(M, [['ruoc', 75000]]); show('1 hũ ruốc 75k', r); assert.equal(r.check.ok, false); assert.match(r.check.error, /đơn từ 100\.000/); assert.equal(r.check.low.min_sub, 100000); assert.equal(r.check.ref, p.code); }
{ const r = await cart(M, [['ruoc', 99000]]); show('đơn 99k', r); assert.equal(r.check.ok, false); }
{ const r = await cart(M, [['mon', 100000]]); show('đơn đúng 100k', r); assert.equal(r.data.discount, 10000); assert.equal(r.data.total, 120000); assert.equal(r.check.ref, p.code); }
{ const r = await cart(M, [['ruoc', 75000], [XD, 189000]]); show('ruốc 75k + xì dầu 189k', r); assert.equal(r.data.discount, 7000); } // mức 100k tính cả đơn, tiền giảm chỉ trên ruốc
{ const r = await cart(M, [['set-qua-tet-sum-vay', 379000]]); show('set quà có xì dầu', r); assert.equal(r.data.discount, 37000); }
// sửa CTV không đổi 2 điều kiện quản lý đã chỉnh tay ở 🎟 Mã ưu đãi
await crmVoucher(x, u, { action: 'voucher_save', code: M, kind: 'percent', value: 10, min_sub: 50000, once: true, skip: [] }, log);
assert.ok((await call('partner_save', { code: p.code, name: p.name, vcode: M, vpct: 12 })).ok); assert.deepEqual([V(M).value, V(M).min_sub, V(M).skip], [12, 50000, '']);
// ⚙️ Cài đặt chung: bản CRM cũ không gửi thì giữ nguyên; đổi mức chỉ áp cho mã tạo sau
{ const b = { rate: 15, months: 6, refPct: 10 }; let c = (await call('partner_cfg', b)).cfg; assert.deepEqual([c.codeMin, c.codeXd], [100000, 1]);
  assert.equal((await call('partner_cfg', Object.assign({ codeMin: -1 }, b))).ok, false);
  c = (await call('partner_cfg', Object.assign({ codeMin: 0, codeXd: false }, b))).cfg; assert.deepEqual([c.codeMin, c.codeXd], [0, 0]);
  const q = (await call('partner_save', { isNew: true, code: 'khong', name: 'Không Điều Kiện', vpct: 10 })).list.find(z => z.code === 'khong'); assert.deepEqual([V(q.vcode).min_sub, V(q.vcode).skip, q.vterm], [0, '', '']); }
raw.exec('DELETE FROM kv');
// Việt An: mã không có điều kiện, như trước
{ const y = Object.assign({}, x, { env: { OFF: 'zalo-ai' } }), q = (await call('partner_save', { isNew: true, code: 'vanew', name: 'Công Ty Khác', vpct: 10 }, y)).list.find(z => z.code === 'vanew'); assert.deepEqual([V(q.vcode).min_sub, V(q.vcode).skip, q.vterm], [0, '', '']);
  const r = await cart(q.vcode, [['men', 60000]], 0, y); assert.equal(r.data.discount, 6000); }
// mã giới thiệu của khách cũ: như trước (mọi đơn, cả xì dầu), không gắn CTV
raw.exec("INSERT INTO customers (phone, name) VALUES ('0988000111', 'Khách Cũ'); INSERT INTO orders (id, phone, name, status, total, time) VALUES ('CU', '0988000111', 'Khách Cũ', 'Đã giao', 435000, 1)");
{ const g = await makeRefCode(x, '0988000111', 'Website', 10), r = await cart(g.code, [[XD, 189000]]), s = await cart(g.code, [['ruoc', 75000]]); assert.equal(r.data.discount, 18000); assert.equal(s.data.discount, 7000); assert.equal(r.check.ref, undefined); }
// mã sai không lộ gì
assert.equal((await voucherCheck(x, { code: 'KHONGCO', subtotal: 1e5, items: [] })).ref, undefined);
console.log(out.join('\n')); console.log('✓ mã giảm của khách CTV: đơn từ 100.000đ, trừ xì dầu');
