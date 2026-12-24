// 📊 Thử cổng /dmts-so (api/src/dmtsso.js): chỉ mở bằng đúng mã DMTS_SO_KEY; Doanh số hôm nay / từ đầu tháng = đơn văn phòng
// không huỷ / hoàn + sàn (gmv - refund, state ok). node scripts/test-dmtsso.mjs — D1 giả (node:sqlite), không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; },
  async batch(l) { const out = []; for (const s of l) out.push(await s.run()); return out; }, async exec(q) { raw.exec(q); } };
raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8'));
const { dmtsSo } = await import('file://' + ROOT + '/api/src/dmtsso.js');

const NOW = Date.UTC(2026, 11, 13, 5, 0), H = 3600e3; // 12h trưa 13/12/2026 giờ VN
const ord = (t, total, status) => raw.prepare('INSERT INTO orders (id, time, total, status) VALUES (?, ?, ?, ?)').run('o' + t, t, total, status);
ord(NOW - 2 * H, 500000, 'Mới');                  // hôm nay
ord(NOW - 3 * H, 300000, 'Đã giao');               // hôm nay
ord(NOW - 4 * H, 900000, 'Huỷ');                   // không tính
ord(NOW - 5 * H, 700000, 'Đang chuyển hoàn');      // không tính
ord(NOW - 13 * H, 200000, 'Đã giao');              // 12/12 (trước 0h VN 13/12) → chỉ vào tháng
ord(Date.UTC(2026, 10, 30, 10), 999000, 'Đã giao'); // tháng 11 → không tính
raw.exec(`CREATE TABLE san_orders (shop TEXT, id TEXT, day TEXT, status TEXT, state TEXT DEFAULT 'ok', gmv INTEGER DEFAULT 0, refund INTEGER DEFAULT 0, PRIMARY KEY (shop, id))`);
const san = (id, day, gmv, refund, state = 'ok') => raw.prepare('INSERT INTO san_orders (shop, id, day, gmv, refund, state) VALUES (?, ?, ?, ?, ?, ?)').run('shopee', id, day, gmv, refund, state);
san('s1', '2026-12-11', 400000, 50000); san('s2', '2026-12-11', 100000, 0, 'cancel'); san('s3', '2026-11-30', 800000, 0);
// cùng kỳ tháng trước (1–13/11): đơn 05/11 tính, 20/11 không; sàn chỉ tới 11/11 vì sàn tháng này mới có số tới 11/12
ord(Date.UTC(2026, 10, 5, 3), 500000, 'Đã giao'); ord(Date.UTC(2026, 10, 20, 3), 600000, 'Đã giao');
san('s4', '2026-11-10', 200000, 0); san('s5', '2026-11-12', 300000, 0);

const x = { env: { DMTS_SO_KEY: 'khoa-thu-123' }, db: DB };
const call = async (auth, env = x.env, now = NOW) => { const r = await dmtsSo({ env, db: DB }, new Request('https://api.test/dmts-so', { headers: auth ? { authorization: auth } : {} }), now); return [r.status, await r.json()]; };

assert.equal((await call(''))[0], 401, 'không có mã');
assert.equal((await call('Bearer khoa-sai-1234'))[0], 401, 'mã sai');
assert.equal((await call('Bearer ', { DMTS_SO_KEY: '' }))[0], 401, 'máy chủ chưa đặt mã thì đóng hẳn');
const [st, j] = await call('Bearer khoa-thu-123');
assert.equal(st, 200); assert.equal(j.ok, true); assert.equal(j.day, '2026-12-13');
assert.deepEqual(j.today, { ds: 800000, n: 2, vp: 800000, san: 0 }, 'hôm nay: 2 đơn văn phòng, bỏ huỷ / hoàn');
assert.deepEqual(j.month, { ds: 1350000, n: 4, vp: 1000000, san: 350000 }, 'tháng: văn phòng + sàn (gmv - refund, bỏ đơn sàn huỷ, bỏ tháng trước)');
assert.equal(j.sanLast, '2026-12-11', 'ngày có số sàn mới nhất');
assert.ok(!JSON.stringify(j).match(/phone|name|0\d{9}/), 'không có thông tin khách');
assert.deepEqual(j.prev, { ds: 700000, n: 2, vp: 500000, san: 200000, to: '2026-11-13' }, 'cùng kỳ tháng trước: 1–13/11, sàn so tới đúng ngày có số sàn');
assert.equal(j.pl, null, 'chưa có số kế toán thì không gửi lãi (không đoán)');
const [, j31] = await call('Bearer khoa-thu-123', x.env, Date.UTC(2026, 11, 31, 5));
assert.equal(j31.prev.to, '2026-11-30', 'tháng trước ngắn hơn thì so tới hết tháng');
// có số kế toán: giá vốn 30%, chi phí cố định T11 3 triệu / 30 ngày = 100k / ngày → 1–12/12: bán 200k → lãi = 200k / 1,08 × 0,7 − 12 × 100k
raw.prepare('INSERT INTO kv (k, v) VALUES (?, ?)').run('opex_cfg', JSON.stringify({ '2026-11': { kt: { cogs: 300, dt: 1000 }, items: [['Lương nhân viên', 3000000]] } }));
const [, j2] = await call('Bearer khoa-thu-123');
assert.deepEqual(j2.pl, { profit: Math.round(200000 / 1.08 * 0.7 - 1200000), open: true, to: '2026-12-12', note: 'đến 12/12, chưa tính sàn' }, 'lãi tạm tính đúng cách tin Tài chính 8h');
const [, j1] = await call('Bearer khoa-thu-123', x.env, Date.UTC(2026, 11, 1, 5));
assert.equal(j1.pl, null, 'ngày 1 chưa trọn ngày nào thì chưa có lãi');
// 🔴 chỗ đang kẹt (24/12/2026): chỉ đếm số, không đổi dữ liệu
assert.deepEqual(j.ket, { don: 1, don3: 0, khach: 0, khach30: 0 }, 'chỉ đơn Mới 500k chưa gửi');
const D = 24 * H, o2 = (id, t, status, tracking, ship) => raw.prepare('INSERT INTO orders (id, time, total, status, tracking, ship_at) VALUES (?, ?, 0, ?, ?, ?)').run(id, t, status, tracking, ship);
o2('k1', NOW - 4 * D, 'Đã xác nhận', '', null); o2('k2', NOW - 2 * D, 'Đã xác nhận', '', null); // chưa gửi: 1 quá 3 ngày
o2('k3', NOW - 9 * D, 'Đã xác nhận', 'VD123', null); o2('k4', NOW - 9 * D, 'Đã xác nhận', '', NOW - 8 * D); o2('k5', NOW - 9 * D, 'Đang giao', '', null); // đã gửi
const ld = (id, t, status, owner) => raw.prepare('INSERT INTO leads (id, time, status, owner) VALUES (?, ?, ?, ?)').run(id, t, status, owner);
ld('l1', NOW - H, 'Mới hỏi', ''); ld('l2', NOW - 60 * D, 'Mới hỏi', ''); ld('l3', NOW - H, 'Mới hỏi', 'Thu'); ld('l4', NOW - H, 'Không mua', '');
const dump = () => JSON.stringify([raw.prepare('SELECT * FROM orders').all(), raw.prepare('SELECT * FROM leads').all()]), bef = dump();
const [, jk] = await call('Bearer khoa-thu-123');
assert.deepEqual(jk.ket, { don: 3, don3: 1, khach: 2, khach30: 1 }); assert.equal(dump(), bef, 'không đổi đơn hay khách nào');
raw.exec('ALTER TABLE leads RENAME TO leads_x');
const [sx, jx] = await call('Bearer khoa-thu-123');
assert.equal(sx, 200); assert.equal(jx.ket, null, 'đếm lỗi → không gửi'); assert.equal(jx.today.ds, 800000, 'doanh số vẫn có');
// 🎯 mục tiêu tháng của cả công ty (24/12/2026): cộng như Tổng quan → 🎯 Đặt mục tiêu, chỉ đọc
assert.equal(jx.goal, null, 'chưa đặt gì');
raw.prepare('INSERT INTO targets (month, name, amount) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)').run('2026-12', 'Thu', 100e6, '2026-12', 'Trang', 50e6, '2026-11', 'Thu', 999e6);
assert.deepEqual((await call('Bearer khoa-thu-123'))[1].goal, { v: 150e6, m: '2026-12' }, 'ô Sale trống = tổng mục tiêu nhân viên tháng này');
const kvT = v => raw.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run('san_targets', JSON.stringify(v));
kvT({ '2026-12': { Shopee: 20e6, Website: 10e6, _by: 'Sơn', _at: 1 }, '2026-11': { Sale: 1 } });
assert.equal((await call('Bearer khoa-thu-123'))[1].goal.v, 180e6, 'nhân viên + web + sàn, không cộng _at');
kvT({ '2026-12': { Sale: 200e6, Shopee: 20e6 } });
assert.equal((await call('Bearer khoa-thu-123'))[1].goal.v, 220e6, 'có đặt ô Sale thì dùng ô Sale');
raw.exec('ALTER TABLE targets RENAME TO targets_x');
const [sg, jg] = await call('Bearer khoa-thu-123'); assert.equal(sg, 200); assert.equal(jg.goal, null, 'lỗi → không gửi, doanh số vẫn có'); assert.equal(jg.today.ds, 800000);
console.log('✅ test-dmtsso: 29 kiểm tra đạt');
