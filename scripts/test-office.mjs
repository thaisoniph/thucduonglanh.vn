// 🏢 Thử đơn bán tại văn phòng (kt_office) + 🔁 đơn đổi hàng từ file Best (recon_apply sw), 03/12/2026 (Trang kế toán góp ý).
// node scripts/test-office.mjs — D1 giả (node:sqlite), Telegram giả. Không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; },
  async batch(l) { const out = []; for (const s of l) out.push(await s.all()); return out; }, async exec(q) { raw.exec(q); } };
const tg = []; console.error = () => { };
globalThis.fetch = async (url, init) => { if (String(url).includes('api.telegram.org')) tg.push(JSON.parse(init.body)); return new Response('{"ok":true,"result":{}}'); };
const later = [], x = { env: { DB, TELEGRAM_TOKEN: 't', TELEGRAM_CHAT_IDS: '-1' }, db: DB, later: p => later.push(p) };
const C = await import('file://' + ROOT + '/api/src/crm.js');
raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(DB);
const exp = Date.now() + 3600e3, tok = c => c.repeat(64);
for (const [e, n, r, t, k] of [['trang@x.vn', 'Trang', 'Kế toán', '', 'a'], ['luong@x.vn', 'Lương', 'Sale & CSKH', '95', 'b']]) {
  raw.prepare("INSERT INTO users (email, name, role, active, tg) VALUES (?, ?, ?, 1, ?)").run(e, n, r, t);
  raw.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(tok(k), e, exp);
}
const call = (k, action, d) => C.crmApi(x, Object.assign({ action, token: tok(k) }, d), {}, {});
const it = [{ name: 'Trà DILVANG', variant: '30 gói', price: 200000, qty: 2 }];

// 1. sale không được ghi đơn văn phòng
assert.equal((await call('b', 'kt_office', { customer: { phone: '0912345678', name: 'Cô Lan' }, items: it, total: 400000 })).ok, false, 'sale bị chặn');
// 2. kế toán ghi đơn tiền mặt: Đã giao, người bán "Bán tại văn phòng", tiền đã về, khách không bị gán cho ai
let r = await call('a', 'kt_office', { customer: { phone: '0912 345 678', name: 'Cô Lan' }, items: it, total: 380000, payment: 'cash' });
assert.ok(r.ok && /^VP\d{6}-01$/.test(r.id), JSON.stringify(r));
let o = raw.prepare('SELECT * FROM orders WHERE id = ?').get(r.id);
assert.equal(o.status, 'Đã giao'); assert.equal(o.seller, 'Bán tại văn phòng'); assert.equal(o.carrier, 'Tại văn phòng');
assert.equal(o.total, 380000); assert.equal(o.payment, 'Tiền mặt'); assert.equal(o.cash_amt, 380000); assert.ok(o.cash_at > 0); assert.equal(o.cash_acct, 'Tiền mặt');
assert.equal(raw.prepare("SELECT owner FROM customers WHERE phone = '0912345678'").get().owner || '', '', 'không gán khách cho người bán giả');
// 3. bấm lưu 2 lần → báo trùng; force → đơn thứ 2 mã -02
r = await call('a', 'kt_office', { customer: { phone: '0912345678', name: 'Cô Lan' }, items: it, total: 380000 });
assert.ok(!r.ok && r.dupOf, 'báo trùng');
r = await call('a', 'kt_office', { customer: { phone: '0912345678', name: 'Cô Lan' }, items: it, total: 380000, force: true, payment: 'bank' });
assert.ok(r.ok && /-02$/.test(r.id));
o = raw.prepare('SELECT * FROM orders WHERE id = ?').get(r.id); assert.equal(o.payment, 'Chuyển khoản'); assert.equal(o.cash_at, null, 'chuyển khoản chờ khớp sao kê');
// 4. ngày tương lai → hôm nay; thiếu tiền → lỗi
assert.equal((await call('a', 'kt_office', { customer: { phone: '0912345679', name: 'A' }, items: it, total: 0 })).ok, false);

// 4b. 🙋 khách lẻ không cho số: không cần SĐT / tên, không tạo hồ sơ khách
r = await call('a', 'kt_office', { noPhone: true, customer: { phone: '', name: '' }, items: it, total: 400000 });
assert.ok(r.ok, JSON.stringify(r));
o = raw.prepare('SELECT * FROM orders WHERE id = ?').get(r.id); assert.equal(o.phone, ''); assert.equal(o.name, 'Khách lẻ'); assert.equal(o.status, 'Đã giao');
assert.equal(raw.prepare("SELECT count(*) n FROM customers WHERE phone = ''").get().n, 0, 'không có hồ sơ khách rỗng');
assert.ok(!(await call('a', 'kt_office', { noPhone: true, customer: {}, items: it, total: 400000 })).ok, 'khách lẻ cùng tiền cùng ngày → hỏi lại');

// 5. 🔁 đổi hàng: đơn sale đã ghi đổi hàng chưa có mã mới → lưu mã; đơn chưa ghi → nhắn Telegram sale
const ins = raw.prepare("INSERT INTO orders (id, phone, name, time, total, status, seller, adj_type, adj_trk) VALUES (?, ?, ?, ?, 500000, ?, 'Lương', ?, '')");
ins.run('Luong1', '0908164462', 'Văn Mai', Date.now() - 10 * 864e5, 'Đổi hàng', 'Đổi hàng');
ins.run('Luong2', '0911000111', 'Chị Hà', Date.now() - 10 * 864e5, 'Đã giao', '');
const rid = id => raw.prepare('SELECT rid FROM orders WHERE id = ?').get(id).rid;
r = await call('a', 'recon_apply', { src: 'BEST Express', items: [], sw: [{ row: rid('Luong1'), id: 'Luong1', wb: '84859887150846', rec: true }, { row: rid('Luong2'), id: 'Luong2', wb: '84859887150999' }] });
assert.ok(r.ok, JSON.stringify(r));
assert.equal(raw.prepare("SELECT adj_trk FROM orders WHERE id = 'Luong1'").get().adj_trk, '84859887150846');
assert.equal(raw.prepare("SELECT status FROM orders WHERE id = 'Luong2'").get().status, 'Đã giao', 'không đổi trạng thái đơn gốc');
assert.ok(tg.some(m => m.chat_id == '95' && /Luong2/.test(m.text) && /đổi hàng/.test(m.text)), 'nhắn sale Lương: ' + JSON.stringify(tg));
await Promise.allSettled(later);
console.log('✅ test-office: đơn văn phòng + đơn đổi hàng đều đúng');
