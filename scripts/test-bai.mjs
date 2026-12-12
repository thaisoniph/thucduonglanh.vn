// 👁 Trang đọc / duyệt bài web /bai/<ngày> (11/12/2026): giống bài thật, bài trước – nút duyệt sau, có nguồn dẫn, không chạy mã lạ. Chạy: node scripts/test-bai.mjs
import assert from 'node:assert/strict';
const { _test: { view, page } } = await import('../api/src/blog.js');
const md = '---\ntitle: "x"\n---\nMở bài <script>alert(1)</script>.\n\n## Mục\nTheo [Viện Dinh dưỡng](https://viendinhduong.vn/a) và [sản phẩm](https://thucduonglanh.vn/san-pham/dilvang/).';
const p = { day: '2026-12-15', status: 'wait', title: 'Bài thử', topic: 'Chủ đề', funnel: 'TOFU', md, at: 5, meta: JSON.stringify({ excerpt: 'Tóm tắt', cover: '/assets/a.webp', checks: ['✅ ok'] }) };
const h = view(p, '');
assert.ok(h.indexOf('class="prose post"') < h.indexOf('id="acts"'), 'bài trước, nút duyệt sau');
assert.match(h, /name="act" value="ok"/); assert.match(h, /Nguồn bài dẫn \(1\)/); assert.doesNotMatch(h, /<script>/);
assert.match(h, /post-cover" src="https:\/\/thucduonglanh\.vn\/assets\/a\.webp"/);
const html = await page('Bài thử', h).text();
assert.match(html, /thucduonglanh\.vn\/assets\/css\/style\.css/);
assert.doesNotMatch(view(Object.assign({}, p, { status: 'published' }), ''), /name="act"/, 'bài đã đăng không còn nút duyệt');
console.log('✅ trang đọc bài /bai giống bài thật, nút duyệt ở cuối');

// ⏱ đọc thật (11/12/2026): bl_ev v=read cộng theo bài + ngày, giây ngoài 10–7200 bỏ, 1 lượt tối đa 600 giây; rdStats gộp với 👍 có ích
const { blogHelp, rdStats, rdSec, rdDone } = await import('../api/src/blog.js');
const { DatabaseSync } = await import('node:sqlite');
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; }, async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; } }; return o; } };
raw.exec('CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)');
const xx = { env: {}, db: DB };
assert.equal((await blogHelp(xx, { slug: 'bai-a', v: 'read', s: 5 })).ok, false, 'dưới 10 giây không tính');
for (const [s, e] of [[120, 1], [3000, 0]]) assert.equal((await blogHelp(xx, { slug: 'bai-a', v: 'read', s, e })).ok, true);
await blogHelp(xx, { slug: 'bai-a', v: 'yes' }); await blogHelp(xx, { slug: 'bai-b', v: 'no' });
const st = await rdStats(xx, Date.now() - 86400e3);
assert.deepEqual(st['bai-a'], { n: 2, sec: 720, done: 1, yes: 1, no: 0 }); assert.equal(st['bai-b'].no, 1);
assert.equal(rdSec(st['bai-a']), 360); assert.equal(rdDone(st['bai-a']), 50);
console.log('✅ đếm thời gian đọc thật theo bài, gộp nút có ích');

// 🖼 ảnh bài web (12/12/2026): ảnh nhân sự gửi đặt đúng chỗ, ảnh AI vẽ thay chỗ giữ, ảnh vẽ lỗi thì bỏ dòng, cắt ảnh AI trả sai thì giữ nguyên, trang duyệt hiện ảnh chưa lên web
const { placeImgs, illMarks, illPut, cropParse, crmBlog, _test: { mdHtml } } = await import('../api/src/blog.js');
const own = [{ n: 1, path: '/assets/uploads/bai-1.webp' }, { n: 2, path: '/assets/uploads/bai-2.jpg' }, { n: 3, path: '/assets/uploads/bai-3.jpg' }];
const pb = placeImgs('Mở bài\n\n## A\n[ẢNH 2: bát cháo hạt]\nchữ\n[ẢNH 1: bìa]', own, 'Tiêu đề');
assert.match(pb, /!\[bát cháo hạt\]\(\/assets\/uploads\/bai-2\.jpg\)/); assert.doesNotMatch(pb, /bai-1\.webp/, 'ảnh bìa không lặp trong bài');
assert.match(pb, /!\[Tiêu đề\]\(\/assets\/uploads\/bai-3\.jpg\)$/, 'ảnh AI quên đặt thì để cuối bài');
const il = illMarks('## A\n[MINH HOẠ: a bowl of soup | Bát canh rau]\nx\n## B\n[MINH HỌA: hands | Bàn tay]\n## C\n[MINH HOẠ: third]', '/assets/uploads/bai', 'T');
assert.equal(il.gens.length, 2, 'tối đa 2 ảnh minh hoạ'); assert.equal(il.gens[0].path, '/assets/uploads/bai-m1.jpg');
const ib = illPut(il.body + '\nchữ [ẢNH 9: lạc] còn', il.gens, [il.gens[1]]);
assert.doesNotMatch(ib, /@@G|MINH HO|bai-m1/, 'ảnh vẽ lỗi → bỏ dòng'); assert.match(ib, /!\[Bàn tay\]\(\/assets\/uploads\/bai-m2\.jpg\)/); assert.doesNotMatch(ib, /ẢNH 9/);
assert.deepEqual(cropParse('{"rot":90,"box":[10,5,80,90],"about":"hộp DILVANG"}'), { rot: 90, box: [10, 5, 80, 90], about: 'hộp DILVANG' });
assert.deepEqual(cropParse('{"rot":45,"box":[0,0,10,10]}').box, [0, 0, 100, 100]); assert.equal(cropParse('không đọc được').rot, 0);
const mh = mdHtml('Chữ\n\n![Bát canh](/assets/uploads/bai-m2.jpg)\n\n![x](/assets/a.webp)', { '/assets/uploads/bai-m2.jpg': 'data:image/jpeg;base64,QUJD' });
assert.match(mh, /<img src="data:image\/jpeg;base64,QUJD" alt="Bát canh"/); assert.match(mh, /src="https:\/\/thucduonglanh\.vn\/assets\/a\.webp"/);
assert.match(view(Object.assign({}, p, { meta: JSON.stringify({ cover: '/assets/uploads/bai-1.webp' }) }), '', { '/assets/uploads/bai-1.webp': 'data:image/webp;base64,QQ' }), /post-cover" src="data:image\/webp;base64,QQ"/);
// Viết sớm kèm ảnh: lưu ảnh theo ngày, ảnh lạ bị từ chối
for (const t of ['CREATE TABLE crm_log (id INTEGER PRIMARY KEY, at INTEGER, by_email TEXT, by_name TEXT, kind TEXT, target TEXT, sale TEXT, action TEXT, note TEXT)']) try { raw.exec(t); } catch (e) { }
const me = { active: 1, level: 3, name: 'Thử', email: 'a@b.c' }, d2 = new Date(Date.now() + 5 * 86400e3 + 7 * 3600e3).toISOString().slice(0, 10);
assert.equal((await crmBlog(xx, me, { action: 'bl_early', day: d2, imgs: ['data:text/html;base64,PGI+'] })).ok, false, 'không nhận tệp không phải ảnh');
assert.equal((await crmBlog(xx, me, { action: 'bl_early', day: d2, imgs: ['data:image/webp;base64,QUJD', 'data:image/jpeg;base64,REVG'], abouts: ['bát cháo'] })).ok, true);
assert.deepEqual(raw.prepare('SELECT n, mt, about FROM bl_img WHERE day = ? ORDER BY n').all(d2).map(r => [r.n, r.mt, r.about]), [[1, 'image/webp', 'bát cháo'], [2, 'image/jpeg', '']]);
console.log('✅ ảnh bài web: ảnh gửi kèm, ảnh AI vẽ, tự cắt ảnh, trang duyệt hiện ảnh');
