// Kiểm ⇄ chuyển qua lại 2 CRM (api/src/xcrm.js, 16/12/2026). Giả 2 máy chủ A (Thực Dưỡng Lành) và B (Việt An), mỗi bên 1 D1 (sqlite trong bộ nhớ). Chạy: node scripts/test-xcrm.mjs
import assert from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { xcCheck, xcHas, xcPeer, xcGo, xcIn, xcOrigin } from '../api/src/xcrm.js';

function d1() { // giả D1: prepare().bind().first/run/all
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE sessions (token TEXT PRIMARY KEY, email TEXT, exp INTEGER, seen INTEGER, at INTEGER, ua TEXT)');
  return { raw: db, prepare: sql => ({ bind: (...a) => ({ first: async () => db.prepare(sql).get(...a) || null, run: async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: r.changes } }; }, all: async () => ({ results: db.prepare(sql).all(...a) }) }) }) };
}
function server(name, peerApi, users) {
  const x = { db: d1(), env: { PARTNER_API: peerApi, PARTNER_URL: 'https://crm.' + name, PARTNER_NAME: 'CRM ' + name }, ua: '' };
  const loginUser = async (x, e) => users[String(e).toLowerCase()] || null;
  let n = 0; const newSession = async (x, email) => { const t = String(++n).padStart(64, name === 'A' ? 'a' : 'b'); x.db.raw.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(t, email, Date.now() + 864e5); return t; };
  const pub = u => ({ email: u.email, name: u.name });
  const api = async d => d.action === 'xc_check' ? xcCheck(x, d) : d.action === 'xc_has' ? xcHas(x, d, loginUser) : d.action === 'xc_in' ? xcIn(x, d, loginUser, newSession, pub) : { ok: false };
  return { x, api, loginUser, newSession, pub };
}
const both = { email: 'thu@x.vn', name: 'Thu' }, onlyA = { email: 'mai@x.vn', name: 'Mai' };
const A = server('A', 'https://api.B/api', { 'thu@x.vn': both, 'mai@x.vn': onlyA });
const B = server('B', 'https://api.A/api', { 'thu@x.vn': both });
globalThis.fetch = async (url, o) => { const s = url.includes('api.A') ? A : url.includes('api.B') ? B : null; const j = await s.api(JSON.parse(o.body)); return { json: async () => j }; };

// 1. nút chỉ hiện với người có tài khoản cả 2 bên
let p = await xcPeer(A.x, both); assert.equal(p.name, 'CRM A'.replace('A', 'A')); assert.ok(p.url);
p = await xcPeer(A.x, onlyA); assert.ok(!p.name, 'Mai không có tài khoản bên B → không có nút');
assert.equal(A.x.db.raw.prepare("SELECT v FROM kv WHERE k = 'xch_mai@x.vn'").get().v, '0');
// 2. bấm nút → sang B đăng nhập sẵn
let g = await xcGo(A.x, both); const t = g.url.split('#xc=')[1]; assert.match(t, /^[a-f0-9]{64}$/);
let r = await B.api({ action: 'xc_in', t }); assert.ok(r.ok, r.error); assert.equal(r.user.email, 'thu@x.vn'); assert.ok(r.token); assert.equal(r.xc, 'CRM B', 'xc_in trả tên bên vừa rời');
// 3. vé dùng 1 lần
r = await B.api({ action: 'xc_in', t }); assert.ok(!r.ok);
// 4. vé bịa / vé kiểu 'p' không đăng nhập được
r = await B.api({ action: 'xc_in', t: 'f'.repeat(64) }); assert.ok(!r.ok);
await xcPeer(A.x, { email: 'zz@x.vn' }); const pt = A.x.db.raw.prepare("SELECT k FROM kv WHERE k LIKE 'xct_%'").all(); assert.equal(pt.length, 0, 'vé hỏi đã dùng thì xoá');
// 5. người chỉ có bên A bấm (gọi thẳng) → B từ chối, không tạo phiên
g = await xcGo(A.x, onlyA); r = await B.api({ action: 'xc_in', t: g.url.split('#xc=')[1] }); assert.ok(!r.ok); assert.match(r.error, /chưa được cấp quyền/);
// 6. đang đăng nhập sẵn đúng người ở B → giữ phiên cũ
const keep = B.x.db.raw.prepare("SELECT token FROM sessions WHERE email = 'thu@x.vn'").get().token;
g = await xcGo(A.x, both); r = await B.api({ action: 'xc_in', t: g.url.split('#xc=')[1], keep }); assert.equal(r.token, keep);
assert.equal(B.x.db.raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
// 7. vé hết hạn (quá 2 phút)
g = await xcGo(A.x, both); const t7 = g.url.split('#xc=')[1]; A.x.db.raw.prepare('UPDATE kv SET exp = ? WHERE k = ?').run(Date.now() - 1, 'xct_' + t7);
r = await B.api({ action: 'xc_in', t: t7 }); assert.ok(!r.ok);
// 8. 👁 Xem như / bản xem thử / thiếu biến: không có nút
assert.ok(!(await xcPeer(A.x, Object.assign({ viewAs: 'Thu' }, both))).name);
assert.ok(!(await xcGo(A.x, Object.assign({ viewAs: 'Thu' }, both))).ok);
const D = server('D', 'https://api.B/api', {}); D.x.env.DEMO = '1'; assert.ok(!(await xcPeer(D.x, both)).name);
const E0 = server('E', '', {}); assert.ok(!(await xcGo(E0.x, both)).ok);
// 9. bên kia không trả lời → không có nút, không nhớ
globalThis.fetch = async () => { throw new Error('down'); };
const F = server('F', 'https://api.B/api', {}); assert.ok(!(await xcPeer(F.x, both)).name); assert.ok(!F.x.db.raw.prepare("SELECT v FROM kv WHERE k = 'xch_thu@x.vn'").get());
// 10. tên miền CRM bên kia được gọi máy chủ này; web bán hàng, tên miền giả, http thì không
const O = (o, env = { PARTNER_API: 'https://api.vietanbio.vn/api', PARTNER_URL: 'https://crm.vietanbio.vn' }) => xcOrigin(env, o);
for (const o of ['https://crm.vietanbio.vn', 'https://quantri.vietanbio.vn', 'https://kho.vietanbio.vn', 'https://ketoan.vietanbio.vn', 'https://kinhdoanh.vietanbio.vn']) assert.ok(O(o), o);
for (const o of ['', null, 'https://vietanbio.vn', 'https://www.vietanbio.vn', 'http://crm.vietanbio.vn', 'https://crm.vietanbio.vn.evil.com', 'https://crm.evilvietanbio.vn', 'https://crm.vietanbio.vn:8443', 'https://xcrm.vietanbio.vn', 'https://crm.x.vietanbio.vn']) assert.ok(!O(o), String(o));
assert.ok(!O('https://crm.vietanbio.vn', {})); assert.ok(!O('https://crm.vietanbio.vn', { PARTNER_API: 'a', PARTNER_URL: 'https://crm.vietanbio.vn', DEMO: '1' })); assert.ok(!xcOrigin(null, 'https://crm.vietanbio.vn'));
console.log('✅ xcrm: nút chỉ cho người có cả 2 bên, vé 1 lần, hết hạn, giữ phiên cũ, tắt khi xem như / demo, chỉ nhận tên miền CRM bên kia');
