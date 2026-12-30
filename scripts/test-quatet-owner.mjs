// 🎁 Khách quà Tết công ty / hội mua chung tự giao cho người phụ trách (crm.js quaTetOwner, 30/12/2026). node scripts/test-quatet-owner.mjs: gọi thẳng cổng nhận form của máy chủ, D1 giả, dữ liệu bịa, không gửi tin thật.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:'), sent = [];
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; return o; },
  async batch(L) { const r = []; for (const s of L) r.push(await s.run()); return r; } };
globalThis.fetch = async (u, o) => { sent.push(String(u) + ' ' + String(o && o.body || '')); return new Response(JSON.stringify({ ok: true, result: {} })); };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE contacts (time INTEGER, name TEXT, phone TEXT, email TEXT, message TEXT, page TEXT);
  CREATE TABLE users (email TEXT, name TEXT, role TEXT, active INTEGER, recv TEXT, tg TEXT, alias TEXT, prefix TEXT, web TEXT, phone TEXT, full TEXT, acct TEXT, ord INTEGER);
  CREATE TABLE customers (phone TEXT PRIMARY KEY, name TEXT, owner TEXT, phones TEXT);
  CREATE TABLE phone_alias (phone TEXT PRIMARY KEY, main TEXT, at INTEGER, by_name TEXT);
  CREATE TABLE leads (rid INTEGER PRIMARY KEY, id TEXT, time INTEGER, name TEXT, phone TEXT, channel TEXT, interest TEXT, status TEXT, owner TEXT, last_at INTEGER, callback INTEGER, reason TEXT, note TEXT, order_id TEXT, by_name TEXT, ref_phone TEXT, ref_name TEXT, own_at INTEGER, how TEXT);
  INSERT INTO users (email, name, role, active, tg, ord) VALUES ('a@x', 'Thu Thuỷ', 'Quản lý', 1, '111', 1), ('b@x', 'Bùi Thị Thùy', 'Sale', 1, '222', 2), ('c@x', 'Sale Nghỉ', 'Sale', 0, '333', 3);
  INSERT INTO customers (phone, name, owner) VALUES ('0900000002', 'Khách cũ', 'Bùi Thị Thùy'), ('0900000003', 'Khách của người nghỉ', 'Sale Nghỉ');`);
const W = (await import('../api/src/index.js')).default, jobs = [];
async function form(phone, message) {
  const r = await W.fetch(new Request('https://api.test/', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: 'https://thucduonglanh.vn' }, body: JSON.stringify({ type: 'contact', name: 'Khách Thử', phone, message, page: '' }) }), { DB, TELEGRAM_TOKEN: 't', TELEGRAM_CHAT_IDS: '-1' }, { waitUntil: p => jobs.push(p) });
  const j = await r.json(); assert.ok(j.ok, JSON.stringify(j)); await Promise.allSettled(jobs.splice(0));
  return raw.prepare('SELECT * FROM leads WHERE phone = ? ORDER BY rid DESC').get(phone);
}
const CT = '🎁 QUÀ TẾT DOANH NGHIỆP – 20 SET\n🏢 Công ty Thử', CLB = '🧧 QUÀ TẾT MUA CHUNG (hội / CLB / đạo tràng)\n📦 Số set: 30';
let l = await form('0900000001', CT); assert.equal(l.owner, 'Thu Thuỷ'); assert.equal(l.channel, 'Form website'); assert.ok(l.own_at); // đúng tên tài khoản, khác vị trí dấu vẫn nhận
assert.ok(sent.some(s => s.includes('111')), 'nhắn riêng người phụ trách'); assert.ok(!sent.some(s => s.includes('"222"')), 'không nhắn nhầm người khác');
assert.equal((await form('0900000004', '🎁 QUÀ TẾT DOANH NGHIỆP – XIN BÁO GIÁ')).owner, 'Thu Thuỷ');
assert.equal((await form('0900000005', CLB)).owner, 'Thu Thuỷ');
assert.equal((await form('0900000002', CT)).owner, 'Bùi Thị Thùy');           // khách đang có sale giữ → vẫn của sale đó
assert.equal((await form('0900000003', CT)).owner, 'Thu Thuỷ');               // người giữ đã nghỉ → về người phụ trách
assert.equal((await form('0900000006', 'Tôi muốn hỏi quà Tết')).owner, '');   // liên hệ thường: như cũ, chờ quản lý giao
l = await form('0900000006', CT); assert.equal(l.owner, 'Thu Thuỷ'); assert.equal(raw.prepare("SELECT count(*) n FROM leads WHERE phone = '0900000006'").get().n, 1); // đang có lượt mở chưa ai giữ → nối vào, giao luôn
raw.exec("UPDATE users SET active = 0 WHERE email = 'a@x'"); assert.equal((await form('0900000007', CT)).owner, '');  // tài khoản nghỉ → chờ quản lý giao
console.log('✅ khách quà Tết công ty / hội → người phụ trách; khách của sale khác, liên hệ thường giữ như cũ');
