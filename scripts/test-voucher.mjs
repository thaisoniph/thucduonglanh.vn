// 🎟 Thử mã ưu đãi loại trừ sản phẩm (voucher.js skip, 24/12/2026). node scripts/test-voucher.mjs — D1 giả (node:sqlite), không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE orders (rid INTEGER PRIMARY KEY, id TEXT, phone TEXT, status TEXT, voucher TEXT, discount INTEGER, total INTEGER);
  CREATE TABLE vouchers (code TEXT PRIMARY KEY, kind TEXT, value REAL, max_off INTEGER, min_sub INTEGER, exp TEXT, max_uses INTEGER, once INTEGER, phone TEXT, note TEXT, active INTEGER, created INTEGER, by_name TEXT, ref_phone TEXT DEFAULT '', partner TEXT DEFAULT '', new_only INTEGER DEFAULT 0)`);
globalThis.fetch = async () => new Response(JSON.stringify({ ship: 30000, items: { xd: { n: 'Xì dầu', p: 189000, v: {} }, ruoc: { n: 'Ruốc', p: 75000, v: {} } } }));
const { voucherSchema, voucherCheck, voucherApply, crmVoucher } = await import('../api/src/voucher.js');
const x = { db: DB, env: {}, ip: '1' }, u = { level: 3, name: 'Thử' }, log = async () => { };
await voucherSchema(DB); await voucherSchema(DB); // bảng cũ thêm cột skip, chạy lại không lỗi
const save = d => crmVoucher(x, u, Object.assign({ action: 'voucher_save', kind: 'percent', value: 10, once: false }, d), log);
assert.ok((await save({ code: 'THU10', isNew: true, skip: ['xd', 'BẬY BẠ'] })).ok);
assert.ok((await save({ code: 'CU10', isNew: true })).ok);
const L = await crmVoucher(x, u, { action: 'voucher_list' }, log);
assert.deepEqual(L.list.find(v => v.code === 'THU10').skip, ['xd']); assert.deepEqual(L.list.find(v => v.code === 'CU10').skip, []);
assert.equal(L.prods.find(p => p.slug === 'xd').name, 'Xì dầu');
const it = (slug, subtotal) => ({ slug, subtotal, price: subtotal, qty: 1 });
const order = async (voucher, items, shipping = 0) => { const subtotal = items.reduce((a, i) => a + i.subtotal, 0), d = { voucher, items, subtotal, shipping, customer: { phone: '0912345678' } }; return Object.assign(d, { r: await voucherApply(x, d) }); };
let o = await order('THU10', [it('ruoc', 300000)]); assert.equal(o.total, 270000); assert.equal(o.shipping, 0); // vẫn miễn ship
o = await order('THU10', [it('ruoc', 300000), it('xd', 189000)]); assert.equal(o.discount, 30000); assert.equal(o.total, 459000);
o = await order('THU10', [it('set-qua', 379000)]); assert.equal(o.discount, 37000); // set quà vẫn được giảm (làm tròn xuống nghìn)
o = await order('THU10', [it('xd', 349000)]); assert.equal(o.r.ok, false);
o = await order('CU10', [it('xd', 349000)]); assert.equal(o.discount, 34000); // mã cũ không đổi
let c = await voucherCheck(x, { code: 'thu10', subtotal: 489000, phone: '', items: [it('ruoc', 300000), it('xd', 189000)] }); assert.equal(c.off, 30000); assert.deepEqual(c.skip, ['xd']);
c = await voucherCheck(x, { code: 'THU10', subtotal: 189000, items: [it('xd', 189000)] }); assert.equal(c.ok, false);
c = await voucherCheck(x, { code: 'THU10', subtotal: 300000 }); assert.equal(c.off, 30000); // web bản cũ chưa gửi items
raw.exec("INSERT INTO orders (id, phone, status, voucher, discount, total) VALUES ('T1', '0912345678', 'Đã giao', 'THU10', 30000, 270000)");
o = await order('THU10', [it('ruoc', 300000)]); assert.ok(o.r.ok, 'dùng nhiều lần');
await save({ code: 'THU10', value: 10 }); assert.deepEqual((await crmVoucher(x, u, { action: 'voucher_list' }, log)).list.find(v => v.code === 'THU10').skip, ['xd'], 'CRM bản cũ sửa mã không làm mất skip');
console.log('✓ mã ưu đãi loại trừ sản phẩm');
