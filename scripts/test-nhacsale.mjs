// 📣 Thử tin nhắc nhóm sale (api/src/nhacsale.js): node scripts/test-nhacsale.mjs — D1 giả (node:sqlite), ngay-doi.json giả. Không gửi gì ra ngoài.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE orders (id TEXT, time INTEGER, phone TEXT, total INTEGER, status TEXT, note TEXT, source TEXT, first_source TEXT);
  CREATE TABLE logs (time INTEGER, what TEXT, ref TEXT, result TEXT); CREATE TABLE zb_out (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, gid TEXT, uid TEXT, phone TEXT, text TEXT, img TEXT, due INTEGER, at INTEGER, ref TEXT, status TEXT DEFAULT 'new')`);
const cfg0 = { enabled: true, free_ship: true, free_ship_min: 150000, gift_min: 300000, gift: { label: '1 hũ Ruốc' }, first_n: 11, first_min: 500000, first: { label: '1 hộp Trà' } };
globalThis.fetch = async u => String(u).includes('ngay-doi.json') ? new Response(JSON.stringify(cfg0)) : new Response('{}');
console.error = () => { };
const lib = await import('../api/src/lib.js');
const { snMorning, snDdAfternoon, snTick } = await import('../api/src/nhacsale.js');
const x = { db: DB, env: {} };
const at = (y, m, d, h, mi = 0) => Date.UTC(y, m - 1, d, h - 7, mi); // giờ Việt Nam → ms

// ngày thường không ưu đãi, không dịp → không nhắn
assert.equal(await snMorning(x, at(2026, 12, 16, 8)), '');
// có ưu đãi Marketing → nhắn, có cách gửi + đăng bài
await lib.kvSet(DB, 'mkt_offers', JSON.stringify([{ id: 'a', title: 'Giảm 10% Bữa Ăn VitaGreen', text: 'Đơn từ 2 hộp giảm 10%', until: '2026-12-31' }]));
const t1 = await snMorning(x, at(2026, 12, 16, 8));
assert.match(t1, /Giảm 10% Bữa Ăn VitaGreen: Đơn từ 2 hộp giảm 10% \(đến hết 31\/12\)/); assert.match(t1, /▶ Gửi lần lượt/); assert.match(t1, /📣 Lấy bài hôm nay/);
// Chủ nhật (sale nghỉ) → không nhắn dù có ưu đãi
assert.equal(await snMorning(x, at(2026, 12, 20, 8)), '');
// 31/12 (hôm trước Ngày Đôi 1/1, thứ 5): có dịp gửi khách + ưu đãi Ngày Đôi của ngày mai chưa nằm trong ưu đãi đang chạy
const t2 = await snMorning(x, at(2026, 12, 31, 8));
assert.match(t2, /HÔM NAY GỬI KHÁCH:\n• Ngày Đôi 1\/1 → nhắn khách cũ mời TỰ ĐẶT TRÊN WEB, gửi tới hết 1\/1/);
// 1/1: Ngày Đôi đang chạy nằm trong ưu đãi
const t3 = await snMorning(x, at(2027, 1, 1, 8));
assert.match(t3, /Ngày Đôi Sống Lành 1\/1 \(chỉ khi đặt trên web\)/); assert.match(t3, /gửi tới hết hôm nay/);
// 16h Ngày Đôi: số tới giờ
const d0 = at(2027, 1, 1, 0);
raw.exec(`INSERT INTO orders VALUES ('TDL1', ${d0 + 10 * 3600e3}, '0901', 400000, 'Mới', '🎉 Ngày Đôi 1/1 · 🔗 Đặt qua link của Thu', '', '')`);
raw.exec(`INSERT INTO logs VALUES (${d0 - 3600e3}, 'Gửi lời chúc', '0901', 'Ngày Đôi 1/1 01/01/27'), (${d0 - 3600e3}, 'Gửi lời chúc', '0902', 'Ngày Đôi 1/1 01/01/27')`);
const t4 = await snDdAfternoon(x, at(2027, 1, 1, 16));
assert.match(t4, /Đơn khách tự đặt trên web hôm nay: 1 \(1 đơn qua link sale\)/); assert.match(t4, /còn 11 suất/); assert.match(t4, /Cả nhóm đã nhắn 2 khách, 1 khách đã đặt/);
assert.equal(await snDdAfternoon(x, at(2027, 1, 2, 16)), '');
// cron: đúng giờ xếp 1 tin vào nhóm sale, chạy lại không xếp trùng; trước giờ / chưa chọn nhóm thì thôi
const cfg = { on: true, saleGroup: 'g-sale', saleAt: '08:00' };
await snTick(x, cfg, at(2026, 12, 16, 7, 50)); assert.equal(raw.prepare('SELECT count(*) n FROM zb_out').get().n, 0);
await snTick(x, cfg, at(2026, 12, 16, 8, 5)); await snTick(x, cfg, at(2026, 12, 16, 8, 15));
const rows = raw.prepare('SELECT gid, ref FROM zb_out').all(); assert.equal(rows.length, 1); assert.equal(rows[0].gid, 'g-sale'); assert.equal(rows[0].ref, 'announce');
await snTick(x, { on: true, saleGroup: '' }, at(2026, 12, 17, 8, 5)); assert.equal(raw.prepare('SELECT count(*) n FROM zb_out').get().n, 1);
console.log('test-nhacsale ok\n---\n' + t2 + '\n---\n' + t4);
