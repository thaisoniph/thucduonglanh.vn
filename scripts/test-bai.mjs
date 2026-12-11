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
