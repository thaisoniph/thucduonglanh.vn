// 📣 Ai đã xem, copy, đăng bài quà Tết (api/src/cungdang.js, 31/12/2026). node scripts/test-cungdang.mjs: gọi cổng nhận của máy chủ + lệnh CRM, D1 giả, tên bịa.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return o; },
  async batch(L) { const r = []; for (const s of L) r.push(await s.all()); return r; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER);
  CREATE TABLE users (email TEXT, name TEXT, role TEXT, active INTEGER, recv TEXT, tg TEXT, alias TEXT, prefix TEXT, web TEXT, phone TEXT, full TEXT, acct TEXT, ord INTEGER);
  INSERT INTO users (email, name, role, active, ord) VALUES ('a@x', 'Đỗ Thử Một', 'Sale & CSKH', 1, 1), ('b@x', 'Người Thử Hai', 'Quản lý', 1, 2), ('c@x', 'Người Đã Nghỉ', 'Sale & CSKH', 0, 3), ('d@x', 'Không Có Bài', 'Kho', 1, 4);`);
const { CD, cdMa, cdEv, cdView } = await import('../api/src/cungdang.js'), W = (await import('../api/src/index.js')).default;
const J = JSON.parse(readFileSync(new URL('../data/tet-cung-dang.json', import.meta.url), 'utf8'));
assert.deepEqual(CD.nguoi.slice().sort(), Object.keys(J.nguoi).sort()); assert.deepEqual(CD.dem, J.ngay.map(n => n[0])); // máy chủ và trang cùng danh sách
assert.equal(await cdMa('  đỗ THỬ một '), await cdMa('Do Thu Mot'));
const a = await cdMa('Đỗ Thử Một'), b = await cdMa('Người Thử Hai'), c = await cdMa('Người Đã Nghỉ'); CD.nguoi = [a, b, c, 'ffffffffffffffff'];
const T = Date.UTC(2026, 11, 31, 13), env = { DB }, x = () => ({ env, db: DB }), D1 = '2026-12-31', D2 = '2027-01-02', ev = (m, d, v, on, t) => cdEv(x(), { m, d, a: v, on }, t || T);
const xem = async (u, t) => cdView(x(), u, t || T), QL = { level: 2 }, o = (V, ten) => V.rows.find(r => r.ten === ten).dem.map(k => k[0]);

assert.equal((await xem({ level: 1 })).ok, false); assert.equal((await xem({ level: 0 })).ok, false);             // sale, marketing, kho không xem được
let V = await xem(QL); assert.deepEqual(V.rows.map(r => r.ten), ['Đỗ Thử Một', 'Người Thử Hai']); assert.equal(V.thieu, 2); // người nghỉ + mã lạ không hiện
assert.deepEqual(o(V, 'Đỗ Thử Một'), [0, 0, 0, 0]);
assert.ok((await ev(a, D1, 'mo', 1)).ok); assert.deepEqual(o(await xem(QL), 'Đỗ Thử Một'), [1, 0, 0, 0]);
assert.ok((await ev(a, D1, 'anh', 1)).ok); assert.ok((await ev(a, D2, 'bai', 1)).ok); assert.deepEqual(o(await xem(QL), 'Đỗ Thử Một'), [2, 2, 0, 0]);
assert.ok((await ev(a, D1, 'dang', 1)).ok); assert.deepEqual(o(await xem(QL), 'Đỗ Thử Một'), [3, 2, 0, 0]);
assert.ok((await ev(a, D1, 'dang', 0)).ok); assert.deepEqual(o(await xem(QL), 'Đỗ Thử Một'), [2, 2, 0, 0]);      // bấm nhầm, bỏ
assert.ok((await ev(a, D1, 'dang', 1)).ok); assert.ok((await ev(a, D1, 'dang', 1)).ok); assert.deepEqual(o(await xem(QL), 'Đỗ Thử Một'), [3, 2, 0, 0]);
assert.deepEqual(o(await xem(QL), 'Người Thử Hai'), [0, 0, 0, 0]);
{ const n = JSON.stringify((await xem(QL)).rows); for (const v of ['mo', 'bai', 'dang']) assert.ok((await ev('thu', D1, v, 1)).ok); const V2 = await xem(QL); assert.equal(JSON.stringify(V2.rows), n); assert.equal(V2.thieu, 2); } // ?thu=1: ghi được, không tính cho ai
for (const r of [await ev('0000000000000000', D1, 'mo', 1), await ev(a, '2026-12-30', 'mo', 1), await ev(a, D1, 'xoa', 1), await ev(a, D2, 'dang', 1), await ev(a, D1, 'mo', 1, CD.het + 1), await cdEv({ env: { DB, OFF: 'x' }, db: DB }, { m: a, d: D1, a: 'mo' }, T)]) assert.equal(r.ok, false); // mã lạ, tối lạ, việc lạ, báo đăng trước ngày, hết đợt, CRM công ty khác

// đi qua cổng thật của máy chủ: trả lời không lộ tên, không cho đọc bảng khi chưa đăng nhập
const goi = async (body, ip) => (await W.fetch(new Request('https://api.test/api', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: 'https://thucduonglanh.vn', 'CF-Connecting-IP': ip || '1.1.1.1' }, body: JSON.stringify(body) }), env, { waitUntil() { } })).text();
assert.deepEqual(JSON.parse(await goi({ type: 'cd_ev', m: b, d: D1, a: 'mo', on: 1 })), { ok: true, on: 1 });
assert.ok(!/Thử/.test(await goi({ type: 'cd_ev', m: b, d: D1, a: 'bai', on: 1 })));
assert.ok(!/Thử|"rows"/.test(await goi({ type: 'cd_view' }))); { const r = JSON.parse(await goi({ type: 'crm', action: 'cd_view', token: 'sai' })); assert.equal(r.ok, false); assert.ok(!r.rows); }
raw.exec("CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, email TEXT, exp INTEGER, seen INTEGER, ua TEXT)"); const TK1 = 'a'.repeat(64), TK2 = 'b'.repeat(64);
raw.exec(`INSERT INTO sessions (token, email, exp) VALUES ('${TK1}', 'b@x', 99999999999999), ('${TK2}', 'a@x', 99999999999999)`);
{ const r = JSON.parse(await goi({ type: 'crm', action: 'cd_view', token: TK1 })); assert.ok(r.ok, r.error); assert.equal(r.rows.length, 2); }
assert.equal(JSON.parse(await goi({ type: 'crm', action: 'cd_view', token: TK2 })).ok, false);
raw.exec("INSERT INTO kv (k, v, exp) VALUES ('rl_cd_ev_9.9.9.9', '600', 99999999999999)"); assert.equal(JSON.parse(await goi({ type: 'cd_ev', m: b, d: D1, a: 'mo', on: 1 }, '9.9.9.9')).ok, false); // chặn gửi dồn dập
console.log('✅ ghi đúng người, đúng tối, bỏ báo đăng được; chỉ quản lý xem được bảng; cổng công khai không trả tên');
