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
