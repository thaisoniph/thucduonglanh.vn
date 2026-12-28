// 🔗 Thử trang CTV dễ dùng (28/12/2026): đăng ký → duyệt → 1 link tự giảm giá → đơn → trang CTV báo đơn được tính / không tính. node scripts/test-ctvde.mjs — D1 giả (node:sqlite), dữ liệu bịa.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER);
  CREATE TABLE orders (rid INTEGER PRIMARY KEY, id TEXT, phone TEXT, name TEXT, status TEXT, items TEXT, subtotal INTEGER, shipping INTEGER DEFAULT 0, total INTEGER, voucher TEXT DEFAULT '', discount INTEGER DEFAULT 0, time INTEGER, ship_at INTEGER, received_at INTEGER);
  CREATE TABLE customers (phone TEXT PRIMARY KEY, name TEXT, first INTEGER, orders INTEGER DEFAULT 0, owner TEXT DEFAULT ''); CREATE TABLE logs (time INTEGER, by_name TEXT, what TEXT, ref TEXT, name TEXT, result TEXT, note TEXT);
  CREATE TABLE users (email TEXT, name TEXT, phone TEXT, full TEXT, acct TEXT); CREATE TABLE leads (id TEXT, phone TEXT, name TEXT, time INTEGER, channel TEXT, by_name TEXT, owner TEXT); CREATE TABLE contacts (phone TEXT, time INTEGER); CREATE TABLE phone_seen (phone TEXT PRIMARY KEY, at INTEGER, src TEXT);
  CREATE TABLE partners (code TEXT PRIMARY KEY, name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', kind TEXT DEFAULT 'CTV', rate REAL DEFAULT 10, bank TEXT DEFAULT '', idno TEXT DEFAULT '', note TEXT DEFAULT '', vcode TEXT DEFAULT '', active INTEGER DEFAULT 1, created INTEGER, by_name TEXT DEFAULT '');`);
const { voucherSchema, voucherCheck, voucherApply } = await import('../api/src/voucher.js');
const { partnerSchema, crmPartner, ctvMe, ctvApply, refVoucher, orderAttrib } = await import('../api/src/partner.js');
await voucherSchema(DB); await partnerSchema(DB);
const x = { db: DB, env: {}, ip: '1', later(p) { Promise.resolve(p).catch(() => { }); } }, u = { level: 3, name: 'Thử' }, call = (action, d) => crmPartner(x, u, Object.assign({ action }, d), async () => { }, []);
const now = Date.now(), D = 864e5, LIVE = "status NOT LIKE '%uỷ%' AND status NOT LIKE '%oàn%'";
// 1. form chỉ 2 ô + đồng ý
assert.ok((await ctvApply(x, { name: 'Lê Thị Hương', phone: '0912 345 678', agree: true, channel: [], area: '', email: '', bank: '', note: '' })).ok);
const j = await call('partner_app_ok', { id: 1 }), p = j.list.find(q => q.code === j.madeCode); assert.equal(p.code, 'huong678');
// 2. link ?ref= tự mang mã
const VC = (await refVoucher(x, { ref: 'huong678' })).code; assert.equal(VC, p.vcode);
await call('partner_save', { isNew: true, code: 'hotdeal', name: 'Đối Tác', kind: 'Đối tác', rate: 20 });
assert.deepEqual([(await refVoucher(x, { ref: 'hotdeal' })).code, (await refVoucher(x, { ref: 'thuy' })).code, (await refVoucher(x, {})).code, (await refVoucher(x, { ref: "x' OR 1=1" })).code], ['', '', '', '']); // đối tác không mã, link sale, trống, chuỗi lạ
// 3. khách đặt đơn (như saveOrder: áp mã → lưu đơn → gắn CTV)
const buy = async (id, phone, name, rows, o = {}) => {
  const items = rows.map(r => ({ slug: r[0], subtotal: r[2] })), subtotal = rows.reduce((s, r) => s + r[2], 0), data = { voucher: VC, subtotal, shipping: subtotal >= 500000 ? 0 : 30000, total: subtotal + (subtotal >= 500000 ? 0 : 30000), items, customer: { phone } };
  const v = await voucherApply(x, data); if (!v.ok) { data.voucher = ''; data.discount = 0; }
  const isNew = !raw.prepare('SELECT 1 FROM orders WHERE phone = ? AND ' + LIVE).get(phone);
  raw.prepare('INSERT INTO orders (id, phone, name, status, items, subtotal, shipping, total, voucher, discount, time) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, phone, name, 'Mới', rows.map(r => r[1] + ' = ' + r[2] + ' ₫').join('\n'), subtotal, data.shipping, data.total, data.voucher, data.discount || 0, now);
  raw.prepare('INSERT OR IGNORE INTO customers (phone, name, first) VALUES (?, ?, ?)').run(phone, name, now);
  const at = await orderAttrib(x, { id, phone, ref: o.ref === undefined ? 'huong678' : o.ref, refAt: now - 3600e3, voucher: data.voucher, isNew }); return { v, data, at };
};
const TRA = ['tra-hoa-tan-dilvang-dinh-lang-che-vang', 'Trà Hòa Tan DILVANG – Đinh Lăng Chè Vằng (Combo 3 hộp) x1', 435000], RUOC = ['ruoc-rong-bien-vi-suon-non', 'Ruốc Rong Biển Vị Sườn Non Thuần Chay (Hũ 165g) x2', 150000], XD = ['xi-dau-2s-do-den-nguu-bang', 'Xì Dầu 2S Đỗ Đen Ngưu Bàng (Chai 500ml) x1', 169000];
{ const r = await buy('A1', '0900000001', 'Trần Mai', [TRA, RUOC]); assert.equal(r.data.discount, 58000); assert.equal(r.data.total, 527000); assert.ok(r.at.partner); }
{ const r = await buy('A2', '0900000002', 'Vũ Nga', [RUOC, XD]); assert.equal(r.data.discount, 15000); assert.ok(r.at.partner); }
raw.prepare("INSERT INTO phone_seen VALUES ('0900000003', ?, 'file quảng cáo bí mật')").run(now - 90 * D); await buy('B1', '0900000003', 'Phạm Lan', [TRA]); // có trong file quảng cáo
raw.prepare("INSERT INTO leads VALUES ('l', '0900000004', 'Ngô Tú', ?, 'Zalo', 'Sale Bí Mật', 'Sale Bí Mật')").run(now - 40 * D); await buy('B2', '0900000004', 'Ngô Tú', [TRA]); // khách hỏi của sale
raw.prepare("INSERT INTO orders (id, phone, name, status, total, time) VALUES ('CU', '0900000005', 'Đỗ Hà', 'Đã giao', 435000, ?)").run(now - 100 * D);
{ const r = await buy('B3', '0900000005', 'Đỗ Hà', [TRA]); assert.equal(r.v.ok, false); assert.ok(!r.at.partner); } // khách đã mua: không giảm, không tính
await buy('B4', '0912345678', 'Lê Thị Hương', [TRA]); // CTV tự mua
{ const r = await buy('A3', '0900000001', 'Trần Mai', [RUOC]); assert.equal(r.v.ok, false); assert.ok(r.at.partner); } // khách của CTV mua lại: không giảm lần 2, vẫn tính
raw.prepare("INSERT INTO orders (id, phone, name, status, total, time) VALUES ('CU2', '0900000006', 'Hồ Yến', 'Đã giao', 435000, ?)").run(now - 300 * D);
raw.prepare("INSERT INTO customers (phone, name, partner, partner_at) VALUES ('0900000006', 'Hồ Yến', 'huong678', ?)").run(now - 300 * D); await buy('B5', '0900000006', 'Hồ Yến', [TRA]); // quá 6 tháng
await buy('S1', '0900000007', 'Khách Sale', [TRA], { ref: 'thuy' }); // link sale + gõ mã CTV: vẫn thuộc CTV như trước
raw.prepare("UPDATE orders SET status = 'Đã giao', received_at = ? WHERE id = 'A1'").run(now - 2 * D); raw.exec("UPDATE orders SET status = 'Đang giao' WHERE id = 'A2'");
// 4. trang CTV
const me = await ctvMe(x, { key: p.viewKey }), J = JSON.stringify(me);
assert.equal(me.orders.length, 5); const o1 = me.orders.find(o => o.goods === 527000);
assert.deepEqual(o1.items, [['Trà Hòa Tan DILVANG – Đinh Lăng Chè Vằng', 'Combo 3 hộp', 1], ['Ruốc Rong Biển Vị Sườn Non Thuần Chay', 'Hũ 165g', 2]]); assert.equal(o1.comm, 79050); assert.equal(o1.okAt, now + 5 * D);
assert.deepEqual(me.skips.map(s => s.who + ' ' + s.why).sort(), ['H*** Y*** end', 'L*** T*** H*** self', 'N*** T*** old', 'P*** L*** old', 'Đ*** H*** old'].sort());
for (const c of raw.prepare('SELECT phone FROM orders').all()) assert.ok(!J.includes(c.phone), 'không lộ SĐT'); assert.ok(!/Bí Mật|bí mật|quảng cáo|Zalo/.test(J), 'không lộ tên sale, nguồn số'); assert.equal(me.noXd, true);
// quản lý gắn khách lại cho CTV → đơn đó thôi báo không tính; cảnh báo ⚠️ ở thẻ CTV chỉ đếm khách đã có trong CRM như trước (2), không đếm loại nhật ký mới
assert.ok((await call('partner_claim', { code: 'huong678', phone: '0900000003' })).ok); raw.exec("UPDATE customers SET partner_at = 1 WHERE phone = '0900000003'"); raw.prepare("UPDATE customers SET partner_at = ? WHERE phone = '0900000003'").run(now - D);
{ const m2 = await ctvMe(x, { key: p.viewKey }); assert.equal(m2.skips.length, 4); assert.equal(m2.orders.length, 6); }
assert.ok((await call('partner_list')).list.find(q => q.code === 'huong678').warn.some(w => /^2 lần đặt/.test(w)));
// tạm dừng CTV → link thôi mang mã
await call('partner_save', { code: 'huong678', name: p.name, phone: p.phone, vcode: VC, vpct: 10, active: false }); assert.equal((await refVoucher(x, { ref: 'huong678' })).code, '');
console.log('✓ trang CTV dễ dùng: 1 link tự giảm + tính cho CTV, đơn không tính có lý do, không lộ SĐT / tên sale / nguồn số');
