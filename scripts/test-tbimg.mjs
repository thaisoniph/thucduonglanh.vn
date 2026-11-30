// 📢 Thử ảnh kèm thông báo nội bộ (api/src/thongbao.js tbSave/tbList, 30/11/2026) bằng SQLite trong máy. Chạy: node scripts/test-tbimg.mjs
import { DatabaseSync } from 'node:sqlite';
const sq = new DatabaseSync(':memory:');
const D1 = { prepare(sql) { return { _a: [], bind(...a) { this._a = a.map(v => v === undefined ? null : typeof v === 'boolean' ? Number(v) : v); return this; },
  async all() { return { results: sq.prepare(sql).all(...this._a) }; }, async first() { return sq.prepare(sql).get(...this._a) || null; }, async run() { const r = sq.prepare(sql).run(...this._a); return { meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; } }; } };
sq.exec("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); INSERT INTO kv VALUES ('tb_1411_mig', '1', NULL)");
globalThis.fetch = async () => new Response('{}', { headers: { 'content-type': 'application/json' } });
const T = await import('../api/src/thongbao.js');
const ok = (c, m) => { if (!c) { console.error('❌', m); process.exitCode = 1; } else console.log('✅', m); };
const x = { db: D1, env: { DB: D1, MOCK_GOOGLE: 1 }, later() { }, _users: [{ email: 'ql@x.vn', name: 'Quản lý', active: 1 }, { email: 'sale@x.vn', name: 'Sale', active: 1 }] }, u = { email: 'ql@x.vn', name: 'Quản lý', level: 2 };
const pic = 'data:image/jpeg;base64,' + Buffer.from('anh-thu').toString('base64');
const save = d => T.crmTb(x, u, { action: 'tb_save', kind: '📢 Thông báo', title: 'Thử ảnh', body: 'abc', tg: 0, ...d });

let r = await save({ imgs: [pic, pic] }), p = r.tb && r.tb.posts[0];
ok(r.ok && p.imgs.length === 2 && p.imgs.every(s => /\/zb-img\/u[a-z0-9]+$/.test(s)), 'đăng kèm 2 ảnh từ máy → 2 link /zb-img/');
ok(sq.prepare('SELECT count(*) n FROM zb_imgs').get().n === 2, 'ảnh lưu vào kho chung zb_imgs');
r = await save({ id: p.id, title: 'Sửa chữ' }); // máy cũ không gửi imgs → giữ ảnh
ok(r.tb.posts[0].imgs.length === 2, 'sửa không gửi ảnh (máy cũ) → giữ nguyên ảnh');
r = await save({ id: p.id, imgs: [p.imgs[1]] });
ok(r.tb.posts[0].imgs.join() === p.imgs[1], 'bỏ 1 ảnh, giữ link ảnh cũ không lưu lại');
r = await save({ imgs: Array(11).fill(pic) });
ok(!r.ok && /10 ảnh/.test(r.error), 'quá 10 ảnh → báo lỗi');
r = await save({ imgs: ['https://la.com/x.jpg'] });
ok(!r.ok, 'link ảnh lạ → từ chối');
r = await save({});
ok(r.ok && r.tb.posts[0].imgs.length === 0, 'thông báo không ảnh vẫn đăng được');
console.log(process.exitCode ? 'CÓ LỖI' : 'Tất cả đều ổn');
