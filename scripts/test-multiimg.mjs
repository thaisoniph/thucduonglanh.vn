// 🖼 Thử bài đăng kèm nhiều ảnh (30/11/2026): Zalo (zImgSave), Fanpage đăng album (fb.js publish), Kho bài sale (spf_save). SQLite trong máy, Facebook giả.
// Chạy: node scripts/test-multiimg.mjs
import { DatabaseSync } from 'node:sqlite';
const sq = new DatabaseSync(':memory:');
const D1 = { prepare(sql) { return { _a: [], bind(...a) { this._a = a.map(v => v === undefined ? null : typeof v === 'boolean' ? Number(v) : v); return this; },
  async all() { return { results: sq.prepare(sql).all(...this._a) }; }, async first() { return sq.prepare(sql).get(...this._a) || null; }, async run() { const r = sq.prepare(sql).run(...this._a); return { meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; } }; } };
D1.batch = async L => Promise.all(L.map(s => s.all()));
sq.exec("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE logs (what TEXT, by_name TEXT, result TEXT, time INTEGER); CREATE TABLE zb_imgs (id TEXT PRIMARY KEY, data TEXT, at INTEGER)");
const graph = []; let fbid = 0;
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes('graph.facebook.com')) { const b = init && init.body ? JSON.parse(init.body) : {}; graph.push({ path: url.split('?')[0].replace(/^.*v\d+\.\d+\//, ''), b }); return new Response(JSON.stringify(b.published === false ? { id: 'ph' + (++fbid) } : { id: 'post' + (++fbid), post_id: 'pg_post' + fbid })); }
  return new Response('[]', { headers: { 'content-type': 'application/json' } });
};
const ok = (c, m) => { if (!c) { console.error('❌', m); process.exitCode = 1; } else console.log('✅', m); };
const Z = await import('../api/src/zbot.js');
const x = { db: D1, env: { DB: D1, MOCK_GOOGLE: 1 }, later() { } }, now = Date.now();
const pic = 'data:image/jpeg;base64,' + Buffer.from('anh').toString('base64'), web = 'https://thucduonglanh.vn/assets/uploads/a.jpg';

let r = await Z.zImgSave(x, [web, pic], now);
ok(!r.error && Z.imgList(r.img).length === 2 && Z.imgList(r.img)[0] === web && /\/zb-img\//.test(Z.imgList(r.img)[1]), 'Zalo: 1 ảnh kho + 1 ảnh từ máy → 2 link, giữ thứ tự');
r = await Z.zImgSave(x, web, now); ok(r.img === web, 'Zalo: 1 ảnh như cũ');
r = await Z.zImgSave(x, '', now); ok(r.img === '', 'Zalo: bỏ ảnh');
r = await Z.zImgSave(x, Array(11).fill(web), now); ok(r.error, 'Zalo: quá 10 ảnh → báo lỗi');
r = await Z.zImgSave(x, [web, 'https://la.com/x.jpg'], now); ok(r.error, 'Zalo: có link lạ → từ chối cả bài');
r = await Z.zImgSave(x, web + '\n' + web, now); ok(Z.imgList(r.img).length === 2, 'Zalo: chuỗi nhiều dòng (bài cũ lưu lại) vẫn nhận');

// Fanpage: đăng album
const F = await import('../api/src/fb.js');
const u = { email: 'qt@x.vn', name: 'QT', level: 3, role: 'Quản trị' }, log = async () => { };
await F.fbSchema(D1); // tạo bảng
sq.exec("INSERT INTO fp_pages (id, name, token, active, cfg) VALUES ('p1', 'Trang thử', 'tk', 1, '{}')");
sq.prepare("INSERT INTO fp_posts (id, page, day, slot, topic, text, status, at) VALUES (?, 'p1', '20261201', '11:30', 'Thử', 'Bài thử', 'draft', ?)").run('b1', now);
r = await F.crmFp(x, u, { action: 'fp_img', id: 'b1', img: [web, pic, web.replace('a.jpg', 'b.jpg')] }, log);
ok(r.ok && Z.imgList(r.img).length === 3, 'Fanpage: lưu 3 ảnh');
graph.length = 0; r = await F.crmFp(x, u, { action: 'fp_now', id: 'b1' }, log);
const ups = graph.filter(g => g.path.endsWith('/photos')), feed = graph.find(g => g.path.endsWith('/feed'));
ok(ups.length === 3 && ups.every(g => g.b.published === false), 'Fanpage: tải 3 ảnh lên dạng chưa đăng');
ok(feed && feed.b.attached_media && feed.b.attached_media.length === 3 && feed.b.message.startsWith('Bài thử'), 'Fanpage: đăng 1 bài gắn album 3 ảnh');
ok(sq.prepare("SELECT status FROM fp_posts WHERE id = 'b1'").get().status === 'sent', 'Fanpage: bài chuyển sang Đã đăng');
sq.prepare("INSERT INTO fp_posts (id, page, day, slot, topic, text, status, at, img) VALUES ('b2', 'p1', '20261201', '19:30', 'Thử', 'Bài 1 ảnh', 'draft', ?, ?)").run(now, web);
graph.length = 0; await F.crmFp(x, u, { action: 'fp_now', id: 'b2' }, log);
ok(graph.length === 1 && graph[0].path.endsWith('/photos') && graph[0].b.url === web && graph[0].b.message, 'Fanpage: 1 ảnh đăng như cũ (bài ảnh)');

// Kho bài sale
const P = await import('../api/src/spost.js');
await P.crmSpf(x, u, { action: 'spf_list' }, log).catch(() => { });
sq.exec("INSERT INTO sp_posts (at, by_name, f, text, cmt, reply, to_k, status) VALUES (1, 'AI', 'TOFU', 'Bài kho', 'cmt', 'rep [LINK]', 'qua', 'draft')");
const id = sq.prepare('SELECT max(id) id FROM sp_posts').get().id;
r = await P.crmSpf(x, u, { action: 'spf_save', id, img: ['/assets/uploads/a.jpg', pic] }, log);
ok(r.ok && Z.imgList(r.post.img).length === 2 && Z.imgList(r.post.img)[0] === '/assets/uploads/a.jpg', 'Kho bài: lưu 2 ảnh (1 ảnh web, 1 ảnh từ máy)');
r = await P.crmSpf(x, u, { action: 'spf_save', id, img: '' }, log);
ok(r.ok && r.post.img === '', 'Kho bài: bỏ hết ảnh');
console.log(process.exitCode ? 'CÓ LỖI' : 'Tất cả đều ổn');
