// 🚫 Thử hoa hồng CTV không tính xì dầu (partner.js skipOff, 24/12/2026). node scripts/test-ctvskip.mjs — D1 giả (node:sqlite), dữ liệu bịa.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER);
  CREATE TABLE orders (rid INTEGER PRIMARY KEY, id TEXT, phone TEXT, name TEXT, status TEXT, items TEXT, subtotal INTEGER, shipping INTEGER DEFAULT 0, total INTEGER, voucher TEXT DEFAULT '', discount INTEGER DEFAULT 0, time INTEGER, ship_at INTEGER, received_at INTEGER);
  CREATE TABLE customers (phone TEXT PRIMARY KEY, name TEXT, first INTEGER); CREATE TABLE logs (time INTEGER, by_name TEXT, what TEXT, ref TEXT, name TEXT, result TEXT, note TEXT);
  CREATE TABLE users (email TEXT, name TEXT, phone TEXT, full TEXT, acct TEXT); CREATE TABLE leads (id TEXT, phone TEXT, name TEXT, time INTEGER);
  CREATE TABLE partners (code TEXT PRIMARY KEY, name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', kind TEXT DEFAULT 'CTV', rate REAL DEFAULT 10, bank TEXT DEFAULT '', idno TEXT DEFAULT '', note TEXT DEFAULT '', vcode TEXT DEFAULT '', active INTEGER DEFAULT 1, created INTEGER, by_name TEXT DEFAULT '');
  INSERT INTO partners (code, name, kind, rate) VALUES ('hotdeal', 'Đối tác thử', 'Đối tác', 20), ('cu', 'CTV cũ', 'CTV', 10);`);
const { voucherSchema } = await import('../api/src/voucher.js');
const { partnerSchema, crmPartner, ctvMe, skipOff } = await import('../api/src/partner.js');
await voucherSchema(DB); await partnerSchema(DB); await partnerSchema(DB); // chạy lại không lỗi
raw.exec("INSERT INTO vouchers (code, kind, value, skip, active) VALUES ('TRUXD', 'percent', 10, 'xi-dau-2s-do-den-nguu-bang', 1), ('CAGIO', 'percent', 10, '', 1)");
const x = { db: DB, env: {}, ip: '1', later() { } }, u = { level: 3, name: 'Thử' }, log = async () => { }, call = (action, d) => crmPartner(x, u, Object.assign({ action }, d), log, []);
const now = Date.now(), D = 864e5, T = 'Trà Hoà Tan DILVANG (Combo 3 hộp) x1 = 435.000 ₫', XD = 'Xì Dầu 2S Đỗ Đen Ngưu Bàng (Chai 500ml) x1 = 189.000 ₫';
const put = (id, items, total, o = {}) => {
  const ph = '09' + String(10000000 + Math.floor(Math.random() * 8e7));
  raw.prepare('INSERT INTO customers (phone, name, partner, partner_at) VALUES (?, ?, ?, ?)').run(ph, 'Khách Thử', o.ctv || 'hotdeal', now - 21 * D);
  raw.prepare('INSERT INTO orders (id, phone, name, status, items, shipping, total, voucher, discount, time, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, ph, 'Khách Thử', o.st || 'Đã giao', items, o.ship || 0, total, o.vc || '', o.off || 0, now - 20 * D, now - 15 * D);
};
put('XD', XD, 219000, { ship: 30000 });                                             // chỉ xì dầu → 0
put('XD6', 'Xì Dầu 2S Đỗ Đen Ngưu Bàng (Combo 6 chai) x1 = 949.000 ₫', 949000);      // combo 6 chai → 0
put('LAN', T + '\n' + XD, 624000);                                                   // đơn lẫn → 20% của 435k
put('TRA', T, 465000, { ship: 30000 });                                              // không xì dầu → như cũ
put('GIAMCA', T + '\n' + XD, 561600, { vc: 'CAGIO', off: 62400 });                   // giảm 10% cả đơn → chia đều: 20% của 391.500
put('GIAMTRU', T + '\n' + XD, 581000, { vc: 'TRUXD', off: 43000 });                  // mã không giảm xì dầu → tiền giảm thuộc hết về trà: 20% của 392k
put('SALE', 'xì dầu 2S x1 = 189.000 ₫\nBữa ăn DD 500G x1 = 465.000 ₫\n🎁 Xì Dầu 2S Đỗ Đen Ngưu Bàng (Chai 500ml) x1 = 0 ₫', 654000); // sale gõ tay + hàng tặng
put('HACOD', T + '\n' + XD, 500000);                                                 // Hạ COD → chia theo tỷ lệ
put('TANG', T + '\n🎁 Xì Dầu 2S Đỗ Đen Ngưu Bàng (Chai 500ml) x1 = 0 ₫', 435000);      // xì dầu tặng kèm → trà vẫn đủ
put('SET', 'Set Quà Tết Sum Vầy (Gồm 1 Trà DILVANG + 1 Xì Dầu 2S Đỗ Đen Ngưu Bàng) x1 = 379.000 ₫', 379000); // set quà vẫn tính
put('DAUXB', 'Dầu xoa bóp x1 = 100.000 ₫', 100000);                                  // dầu khác không dính
put('HUY', T + '\n' + XD, 624000, { st: 'Huỷ' });                                    // huỷ → 0
put('CTV10', T + '\n' + XD, 624000, { ctv: 'cu' });                                  // CTV khác: tính cả xì dầu
const want = { XD: 0, XD6: 0, LAN: 87000, TRA: 87000, GIAMCA: 78300, GIAMTRU: 78400, SALE: 93000, HACOD: Math.round((500000 - Math.round(500000 * 189 / 624)) * 0.2), TANG: 87000, SET: 75800, DAUXB: 20000, HUY: 0 };
const L = (await call('partner_orders', { code: 'hotdeal' })).list, by = Object.fromEntries(L.map(o => [o.id, o]));
for (const k of Object.keys(want)) assert.equal(by[k].comm, want[k], k);
for (const o of L) if (!o.void) assert.equal(o.comm, Math.round((o.goods - o.off) * o.rate / 100), 'dòng hiển thị cộng đúng ' + o.id);
assert.equal(by.LAN.off, 189000); assert.equal(by.LAN.offName, 'xì dầu'); assert.equal(by.TRA.off, 0);
assert.equal((await call('partner_orders', { code: 'cu' })).list[0].comm, 62400);
const sum = Object.values(want).reduce((a, b) => a + b, 0), P = await call('partner_list'), h = P.list.find(p => p.code === 'hotdeal');
assert.equal(h.ready, sum); assert.equal(h.skip, 'xì dầu'); assert.equal(P.list.find(p => p.code === 'cu').skip, '');
const me = await ctvMe(x, { key: h.viewKey }); // trang CTV tự xem
assert.equal(me.ready, sum); assert.equal(me.skip, 'xì dầu'); assert.equal(me.orders.reduce((s, o) => s + o.comm, 0), sum); { const J = JSON.stringify(me); for (const c of raw.prepare('SELECT phone FROM customers').all()) assert.ok(!J.includes(c.phone), 'không lộ SĐT khách'); }
assert.equal(skipOff(raw.prepare("SELECT * FROM orders WHERE id = 'LAN'").get()), 189000); // số gửi Tổng quan (pOff)
// đổi cách tính chỉ áp dụng đơn sau; CRM bản cũ không gửi noXd thì giữ nguyên
assert.ok((await call('partner_save', { code: 'hotdeal', name: 'Đối tác thử', kind: 'Đối tác', rate: 20 })).ok); assert.equal(raw.prepare("SELECT skip FROM partners WHERE code = 'hotdeal'").get().skip, 'xi-dau');
await call('partner_save', { code: 'hotdeal', name: 'Đối tác thử', kind: 'Đối tác', rate: 20, noXd: false }); put('SAU', XD, 189000);
const L2 = (await call('partner_orders', { code: 'hotdeal' })).list; assert.equal(L2.find(o => o.id === 'SAU').comm, 37800); assert.equal(L2.find(o => o.id === 'LAN').comm, 87000);
await call('partner_save', { code: 'hotdeal', name: 'Đối tác thử', kind: 'Đối tác', rate: 20, noXd: true });
const N = await call('partner_save', { isNew: true, code: 'moi', name: 'Người Mới' }); { const p = N.list.find(p => p.code === 'moi'); assert.equal(p.skip, 'xì dầu'); assert.equal(p.rate, 15); } // 28/12/2026: người mới 15%, trừ xì dầu
{ const p = (await call('partner_save', { isNew: true, code: 'moi2', name: 'Tích Bỏ', noXd: false })).list.find(p => p.code === 'moi2'); assert.equal(p.skip, ''); } // quản lý bỏ tích thì tính cả xì dầu
raw.exec("INSERT INTO partner_apps (id, at, name, phone, st) VALUES (1, 0, 'Trần Thị Hoa', '0911222333', 'new')");
{ const j = await call('partner_app_ok', { id: 1 }), p = j.list.find(p => p.code === j.madeCode); assert.equal(p.rate, 15); assert.equal(p.skip, 'xì dầu'); assert.equal(p.vpct, 10); // duyệt người đăng ký trên web
  assert.equal(raw.prepare('SELECT skip FROM vouchers WHERE code = ?').get(p.vcode).skip, ''); // khách của CTV vẫn được giảm 10% khi mua xì dầu
  put('M15', T + '\n' + XD, 561600, { ctv: p.code, vc: p.vcode, off: 62400 }); assert.equal((await call('partner_orders', { code: p.code })).list[0].comm, Math.round((561600 - Math.round(561600 * 189 / 624)) * 0.15)); } // tính trên tiền sau giảm giá
{ const y = Object.assign({}, x, { env: { OFF: 'zalo-ai' } }), j = await crmPartner(y, u, { action: 'partner_save', isNew: true, code: 'vanew', name: 'Công Ty Khác' }, log, []), p = j.list.find(p => p.code === 'vanew'); assert.equal(p.rate, 10); assert.equal(p.skip, ''); } // Việt An giữ 10%
{ const c = (await call('partner_cfg', { rate: 12, months: 6, refPct: 10 })).cfg; assert.equal(c.rate, 12); assert.equal(c.noXd, 1); assert.equal(c.appRate, 15); assert.equal((await call('partner_cfg', { rate: 15, months: 6, refPct: 10, noXd: false })).cfg.noXd, 0); } // cài đặt chung
// tiền trả = tổng danh sách
const pay = await call('partner_pay', { code: 'hotdeal', ids: Object.keys(want) }); assert.equal(pay.paid.amount, sum); assert.equal(pay.paid.n, Object.keys(want).length - 1);
console.log('✓ hoa hồng CTV không tính xì dầu · tổng thử', sum);
