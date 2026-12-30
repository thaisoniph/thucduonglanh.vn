// 🏢 Thử hẹn tin vào nhóm Zalo nội bộ (30/12/2026, api/src/zbot.js zb_send noibo): SQLite trong máy, chương trình Zalo giả. Không gửi gì ra ngoài.
// Chạy: node scripts/test-zbnoibo.mjs
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const sq = new DatabaseSync(':memory:');
const DB = { prepare(sql) { return { _a: [], bind(...a) { this._a = a.map(v => v === undefined ? null : typeof v === 'boolean' ? Number(v) : v); return this; },
  async all() { return { results: sq.prepare(sql).all(...this._a) }; }, async first() { return sq.prepare(sql).get(...this._a) || null; }, async run() { const r = sq.prepare(sql).run(...this._a); return { meta: { changes: Number(r.changes) } }; } }; } };
DB.batch = async L => Promise.all(L.map(s => s.all()));
sq.exec('CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE logs (rid INTEGER PRIMARY KEY, time INTEGER, by_name TEXT, what TEXT, ref TEXT, name TEXT, result TEXT, note TEXT); CREATE TABLE orders (time INTEGER, source TEXT, first_source TEXT, total INTEGER, status TEXT, note TEXT, id TEXT, phone TEXT)');
globalThis.fetch = async () => new Response('[]', { headers: { 'content-type': 'application/json' } });
let T = Date.UTC(2026, 11, 31, 3, 0); Date.now = () => T; // 10h 31/12 giờ VN
const vn = (d, m, h, mi = 0) => Date.UTC(m === 1 ? 2027 : 2026, m - 1, d, h - 7, mi);
const { kvSet } = await import('../api/src/lib.js'), { crmLog } = await import('../api/src/crm.js'), Z = await import('../api/src/zbot.js');
const x = { db: DB, env: { ZBOT_KEY: 'k' }, later() { } }, u = { name: 'Thái Sơn', email: 'a@b.vn', level: 3, role: 'Quản trị' };
await Z.zbotSchema(DB);
const groups = [{ id: 'gK', name: 'Nhóm khách', total: 403, admin: true }, { id: 'gNB', name: 'Nhóm nội bộ', total: 21 }];
const poll = () => Z.zbot(x, { key: 'k', ev: 'poll', me: { name: 'Trợ lý' }, groups, ver: '2026-12-06a' });
const crm = (action, d) => Z.crmZbot(x, u, { action, ...d }, crmLog);
await kvSet(DB, 'zb_cfg', JSON.stringify({ on: true, groups: ['gK'], slots: [{ id: 'sang', at: '07:30', on: false }, { id: 'toi', at: '19:15', on: false }] }));
await poll();
const text = 'Cả nhà ơi, tối nay mình đăng bài nhé.\n\nhttps://thucduonglanh.vn/qua-tet/cung-dang/';

let r = await crm('zb_send', { text, at: '2026-12-31T14:00', noibo: 1 }); assert.match(r.error, /Chưa chọn nhóm nội bộ/);
await crm('zb_cfg', { cfg: { saleGroup: 'gNB' } });
r = await crm('zb_send', { text, at: '2026-12-31T09:00', noibo: 1 }); assert.match(r.error, /đã qua/);
r = await crm('zb_send', { text, at: '2026-12-31T22:00', noibo: 1 }); assert.match(r.error, /21:45/);
const a = await crm('zb_send', { text, at: '2026-12-31T14:00', noibo: 1 }); assert.ok(a.ok);
r = await crm('zb_send', { text, at: '2026-12-31T14:00', noibo: 1 }); assert.match(r.error, /đã hẹn/); // bấm 2 lần không gửi 2 tin
const b = await crm('zb_send', { text: 'Tin huỷ thử', at: '2026-12-31T14:00', noibo: 1 });
const c = await crm('zb_send', { text: 'Nhắc bài 2', at: '2027-01-02T19:00', noibo: 1 });
assert.ok((await crm('zb_cancel', { id: b.id })).ok);
// danh sách trong CRM + không lẫn vào bài khách
let v = await crm('zb_view'); assert.ok(v.ok);
let m = Object.fromEntries(v.manual.map(i => [i.id, i]));
assert.equal(m[a.id].wait, 1); assert.equal(m[a.id].due, vn(31, 12, 14)); assert.equal(m[a.id].nb, 'Nhóm nội bộ'); assert.equal(m[a.id].by, 'Thái Sơn'); assert.equal(m[b.id].status, 'skip');
assert.equal(sq.prepare('SELECT count(*) n FROM zb_posts').get().n, 0);
// 13:59 chưa gửi · 14:00 gửi đúng 1 lần, đúng nhóm, nguyên văn (không gắn mã link)
T = vn(31, 12, 13, 59); assert.equal((await poll()).jobs.length, 0);
T = vn(31, 12, 14) + 20e3; let j = (await poll()).jobs; assert.equal(j.length, 1); assert.equal(j[0].gid, 'gNB'); assert.equal(j[0].text, text); assert.equal((await poll()).jobs.length, 0);
await Z.zbot(x, { key: 'k', ev: 'ack', id: j[0].id, ok: true, msgs: [{ m: '1', c: '2' }] });
v = await crm('zb_view'); m = v.manual.find(i => i.id === a.id); assert.ok(m.sent_at && m.can && !m.wait);
r = await crm('zb_cancel', { id: a.id }); assert.match(r.error, /không huỷ được/);
// thu hồi
assert.ok((await crm('zb_recall', { id: a.id })).ok); j = (await poll()).jobs; assert.equal(j[0].kind, 'undo'); assert.equal(j[0].gid, 'gNB');
await Z.zbot(x, { key: 'k', ev: 'ack', id: j[0].id, ok: true }); v = await crm('zb_view'); assert.ok(v.manual.find(i => i.id === a.id).undone);
// trợ lý mất kết nối quá 2 tiếng → không nhắc muộn
T = vn(2, 1, 21, 5); assert.equal((await poll()).jobs.length, 0); v = await crm('zb_view'); assert.equal(v.manual.find(i => i.id === c.id).status, 'miss');
// tin nhóm khách vẫn như cũ
r = await crm('zb_send', { text: 'Chào cả nhà', kind: 'TIN' }); assert.ok(r.ok); j = (await poll()).jobs; assert.equal(j.length, 1); assert.equal(j[0].gid, 'gK');
console.log('test-zbnoibo ok');
