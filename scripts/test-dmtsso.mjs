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

const x = { env: { DMTS_SO_KEY: 'khoa-thu-123' }, db: DB };
const call = async (auth, env = x.env) => { const r = await dmtsSo({ env, db: DB }, new Request('https://api.test/dmts-so', { headers: auth ? { authorization: auth } : {} }), NOW); return [r.status, await r.json()]; };

assert.equal((await call(''))[0], 401, 'không có mã');
assert.equal((await call('Bearer khoa-sai-1234'))[0], 401, 'mã sai');
assert.equal((await call('Bearer ', { DMTS_SO_KEY: '' }))[0], 401, 'máy chủ chưa đặt mã thì đóng hẳn');
const [st, j] = await call('Bearer khoa-thu-123');
assert.equal(st, 200); assert.equal(j.ok, true); assert.equal(j.day, '2026-12-13');
assert.deepEqual(j.today, { ds: 800000, n: 2, vp: 800000, san: 0 }, 'hôm nay: 2 đơn văn phòng, bỏ huỷ / hoàn');
assert.deepEqual(j.month, { ds: 1350000, n: 4, vp: 1000000, san: 350000 }, 'tháng: văn phòng + sàn (gmv - refund, bỏ đơn sàn huỷ, bỏ tháng trước)');
assert.equal(j.sanLast, '2026-12-11', 'ngày có số sàn mới nhất');
assert.ok(!JSON.stringify(j).match(/phone|name|0\d{9}/), 'không có thông tin khách');
console.log('✅ test-dmtsso: 9 kiểm tra đạt');
