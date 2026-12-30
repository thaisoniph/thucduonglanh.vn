// Kiểm web Việt An + trang quản trị. node vietan-web/test.mjs — D1 giả (node:sqlite), CRM giả, không gọi mạng.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import W from './src/worker.js';
import { docInfo, docKeys, valueOf, check, diff, SEED } from './src/store.js';
import { html, clean, lead, hoiDap } from './src/blocks.js';

const mkdb = () => {
  const s = new DatabaseSync(':memory:'), nm = (q, a) => /\?\d/.test(q) ? [Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))] : a, un = r => r && Object.assign({}, r);
  const st = (q, a = []) => ({ bind: (...b) => st(q, b.map(v => { if (v === undefined) throw new Error('D1 không nhận undefined: ' + q); return typeof v === 'boolean' ? +v : v; })), all: async () => ({ results: s.prepare(q).all(...nm(q, a)).map(un) }), first: async () => un(s.prepare(q).get(...nm(q, a))) || null,
    run: async () => { const r = s.prepare(q).run(...nm(q, a)); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }, x() { return /^\s*select/i.test(q) ? { results: s.prepare(q).all(...nm(q, a)).map(un) } : (s.prepare(q).run(...nm(q, a)), { results: [] }); } });
  return { s, prepare: q => st(q), batch: async L => L.map(x => x.x()) };
}, db = mkdb();
const kho = new Map(); globalThis.caches = { default: { match: async r => kho.get(r.url)?.clone(), put: async (r, v) => { kho.set(r.url, v); } } };
// CRM giả: 4 người, giá riêng. giaOn = CRM đã có lệnh gia_web chưa
const T = c => c.repeat(64), USERS = { [T('a')]: { name: 'Sơn', role: 'Quản trị', level: 3 }, [T('b')]: { name: 'Thủy', role: 'Quản lý', level: 2, web: true }, [T('c')]: { name: 'Phương', role: 'Marketing', level: 0, web: true }, [T('d')]: { name: 'Thu', role: 'Sale & CSKH', level: 1, web: false }, [T('e')]: { name: 'Thủy', role: 'Quản lý', level: 2, web: true, va: 'Sơn' } };
let giaOn = true, gia = { 'bacillus-subtilis': 230000 }, goi = [];
const API = { fetch: async (u, o) => { const d = JSON.parse(o.body); goi.push(d); assert.equal(d.type, 'crm'); const U = USERS[d.token], R = j => new Response(JSON.stringify(j));
  if (d.action === 'login') return R({ ok: true }); if (d.action === 'verify') return R(d.code === '123456' ? { ok: true, token: d.email === 'thu@x.vn' ? T('d') : T('c'), user: USERS[d.email === 'thu@x.vn' ? T('d') : T('c')] } : { ok: false, error: 'Mã chưa đúng' });
  if (!U) return R({ ok: false, auth: true, error: 'hết phiên' }); if (d.action === 'guide_me') return R({ ok: true, me: U }); if (d.action === 'logout') return R({ ok: true });
  if (d.action === 'gia_web') { if (!giaOn) return R({ ok: false, error: 'Không rõ thao tác' }); if (d.op === 'set') { const cu = gia[d.slug]; gia[d.slug] = d.price; return R({ ok: true, cu, gia }); } assert.ok(d.ds.length > 5 && d.ds.every(z => z.slug && z.name)); return R({ ok: true, gia }); } return R({ ok: false }); } };
const env = { DB: db, API, ASSET_V: 'v1' }, ctx = { waitUntil() {} }, O = 'https://vietanbio.vn';
const get = async p => { const r = await W.fetch(new Request(O + p, { redirect: 'manual' }), env, ctx); return { s: r.status, h: r.headers, t: await r.text() }; };
const api = async (who, a, d, h) => { const r = await W.fetch(new Request(O + '/admin/api/' + a, { method: 'POST', headers: Object.assign({ Origin: O, 'Content-Type': 'application/json' }, who ? { Cookie: 'va_s=' + T(who) } : {}, h), body: d instanceof Uint8Array ? d : JSON.stringify(d || {}) }), env, ctx); const j = await r.json(); j._s = r.status; j._c = r.headers.get('Set-Cookie'); return j; };

{ // 1. web công khai khi chưa ai sửa gì
  for (const p of ['/', '/san-pham/', '/san-pham/bacillus-subtilis/', '/chan-nuoi/', '/doanh-nghiep/', '/gioi-thieu/', '/kiem-nghiem/', '/lien-he/', '/moi-truong/', '/chinh-sach-bao-mat/']) { const r = await get(p); assert.equal(r.s, 200, p); assert.ok(!/undefined|\[object|NaN/.test(r.t), p); }
  assert.equal((await get('/khong-co/')).s, 404); assert.equal((await get('/san-pham')).h.get('Location'), '/san-pham/'); assert.equal((await get('//evil.com/x')).h.get('Location'), '/evil.com/x/');
  const L = SEED.map(p => `/kien-thuc/${p.slug}/`), sm = (await get('/sitemap.xml')).t, ds = (await get('/kien-thuc/')).t, ll = (await get('/llms.txt')).t; assert.ok(L.length >= 5); for (const u of L) { const r = await get(u); assert.equal(r.s, 200, u); assert.ok(sm.includes(u) && ds.includes(u) && ll.includes(u), u); assert.match(r.t, /"@type":"Article"/); } // bài trong repo tự có trong D1
  assert.deepEqual(L.map(u => ds.indexOf(u)).every((v, i, a) => !i || v > a[i - 1]), true, 'giữ thứ tự trong tệp'); const hd = (await get('/kien-thuc/hoi-dap-nhanh-10-cau-chu-trai-hay-hoi/')).t; assert.equal(hd.match(/<details class="qa" open>/g).length, 10); assert.match(hd, /"@type":"FAQPage"/); assert.match((await get('/robots.txt')).t, /Disallow: \/admin/);
  const dn = (await get('/doanh-nghiep/')).t; assert.ok(!/\d{3}\.000đ/.test(dn), 'trang đại lý không hiện giá'); for (const p of ['/', '/san-pham/', '/doanh-nghiep/']) assert.ok(!/chiết khấu|\d+\s*%[^<]{0,20}giảm|giảm[^<]{0,20}\d+\s*%/i.test((await get(p)).t.replace(/<style.*?<\/style>/gs, '')), 'không có mức chiết khấu: ' + p);
}
{ // 2. mặc định của mọi mục đi qua bộ kiểm vẫn y nguyên, không bị chặn
  for (const k of docKeys()) { const i = docInfo(k), v = valueOf(i, {}), c = check(i, JSON.parse(JSON.stringify(v))); assert.deepEqual(c.err, {}, k); assert.deepEqual(diff(i, c.v), {}, k + ' đổi dù không sửa'); }
  assert.equal(docInfo('p:khong-co'), null); assert.equal(docInfo('__proto__'), null);
}
{ // 3. khối nội dung: không chèn được mã
  const x = html([{ t: 'p', s: [{ x: '<script>alert(1)</script>', a: 'javascript:alert(1)' }, { x: 'ok', a: 'https://a.vn/"onclick=1', b: 1 }] }, { t: 'img', src: 'https://xau.com/a.png' }, { t: 'img', src: '/anh/0123456789abcdef.webp', cap: '"><b>' }, { t: 'script', s: [{ x: 'a' }] }, { t: 'h2', s: [{ x: '  ' }] }]);
  assert.ok(!/<script|javascript:|xau\.com|"onclick|"><b>/.test(x), x); assert.match(x, /figcaption/); assert.equal(clean('x').length, 0); assert.ok(lead([{ t: 'p', s: [{ x: 'a '.repeat(200) }] }]).length <= 161);
}
{ // 4. đăng nhập và quyền
  assert.equal((await api('', 'boot')).auth, 1); assert.equal((await api('d', 'boot')).auth, 1, 'chưa bật ô Sửa website thì không vào được'); assert.equal((await api('c', 'boot', {}, { Origin: 'https://evil.com' }))._s, 403);
  assert.equal((await W.fetch(new Request(O + '/admin/api/boot'), env, ctx)).status, 403);
  let j = await api('', 'verify', { email: 'phuong@x.vn', code: '123456' }); assert.ok(j.ok); assert.match(j._c, /HttpOnly; Secure; SameSite=Strict/); assert.ok(!JSON.stringify(Object.assign({}, j, { _c: '' })).includes(T('c')), 'không trả mã phiên cho trình duyệt');
  goi = []; j = await api('', 'verify', { email: 'thu@x.vn', code: '123456' }); assert.ok(!j.ok && !j._c); assert.ok(goi.some(d => d.action === 'logout'), 'huỷ phiên vừa tạo'); assert.ok(!(await api('', 'verify', { email: 'a@x.vn', code: '1' })).ok);
  j = await api('c', 'boot'); assert.ok(j.ok && !j.user.gia); assert.ok((await api('b', 'boot')).user.gia); j = await api('e', 'doc_luu', { k: 'site', v: {}, ver: 0 }); assert.match(j.error, /chỉ xem/);
}
const sua = async (who, k, f, o) => { const d = await api(who, 'doc', { k }); return api(who, 'doc_luu', Object.assign({ k, v: Object.assign({}, d.v, f), ver: d.ver }, o)); };
{ // 5. sửa thông tin: web đổi ngay, lấy lại bản cũ được, 2 người sửa cùng lúc không đè nhau
  let j = await sua('c', 'site', { hotline: '0988 111 222', zalo: '0988.111.222' }); assert.ok(j.ok, j.error); let t = (await get('/lien-he/')).t; assert.match(t, /tel:0988111222/); assert.match(t, /zalo\.me\/0988111222/); assert.match(t, new RegExp('<!--r:' + j.rev + '-->')); assert.match((await get('/')).t, /\+84988111222/);
  assert.deepEqual(JSON.parse(db.s.prepare("SELECT v FROM doc WHERE k = 'site'").get().v), { hotline: '0988 111 222', zalo: '0988111222' }, 'chỉ lưu ô đã sửa');
  j = await sua('c', 'site', { hotline: '12', email: 'x' }); assert.ok(!j.ok && j.err.hotline && j.err.email); assert.match((await get('/lien-he/')).t, /0988 111 222/);
  const d = await api('c', 'doc', { k: 'site' }); assert.ok((await sua('b', 'site', { tagline: 'Câu mới' })).ok); j = await api('c', 'doc_luu', { k: 'site', v: d.v, ver: d.ver }); assert.ok(!j.ok && j.cu, 'bản cũ không đè bản mới'); assert.match(j.error, /Thủy vừa sửa/);
  const L = (await api('c', 'lich', { k: 'site' })).list; assert.equal(L.length, 2); const c = await api('c', 'lich_xem', { id: L[1].id }); assert.equal(c.v.hotline, '0977 575 804'); assert.ok((await sua('c', 'site', c.v)).ok); assert.match((await get('/lien-he/')).t, /0977 575 804/);
  assert.equal((await sua('c', 'site', {})).khong, 1);
  j = await sua('c', 'faq', { list: [['Hỏi <b>?', 'Đáp']] }); assert.ok(j.ok); assert.match((await get('/')).t, /Hỏi &lt;b&gt;\?/); assert.ok(!(await sua('c', 'faq', { list: [['Hỏi', '']] })).ok);
  const co = (await api('c', 'doc', { k: 'coa' })).v; co.lot = '11/2026'; co.rows[0].short = '112 tỷ CFU/g'; assert.ok((await sua('c', 'coa', co)).ok); for (const p of ['/', '/san-pham/bacillus-subtilis/']) { t = (await get(p)).t; assert.match(t, /112 tỷ CFU\/g/); assert.match(t, /lô 11\/2026/); assert.ok(!t.includes('lô 05/2026')); }
}
{ // 6. giá: chỉ Quản lý trở lên, CRM nhận trước, CRM không nhận thì web giữ nguyên
  const K = 'p:bacillus-subtilis', P = '/san-pham/bacillus-subtilis/'; let j = await sua('c', K, { price: 200000 }); assert.ok(!j.ok); assert.match(j.error, /Quản lý/); assert.ok((await sua('c', K, { short: 'Mô tả mới của Phương' })).ok, 'marketing vẫn sửa được chữ'); assert.match((await get(P)).t, /Mô tả mới của Phương/);
  giaOn = false; j = await sua('b', K, { price: 210000 }); assert.ok(!j.ok); assert.match(j.error, /CRM/); assert.match((await get(P)).t, /230\.000đ/); assert.equal((await api('b', 'boot')).user.gia, false); giaOn = true;
  j = await sua('b', K, { price: 210000 }); assert.ok(j.ok && j.crm, j.error); assert.equal(gia['bacillus-subtilis'], 210000); let t = (await get(P)).t; assert.match(t, /210\.000đ/); assert.match(t, /<s>330\.000đ<\/s>/); assert.match(t, /"price":210000/); assert.match((await get('/san-pham/')).t, /210\.000đ/);
  j = await sua('b', K, { price: 230000 }); assert.ok(j.ok); assert.equal(JSON.parse(db.s.prepare('SELECT v FROM doc WHERE k = ?').get(K).v).price, 230000, 'giá đã đặt thì luôn giữ trong D1'); assert.ok(!(await sua('b', K, { price: 5 })).ok);
  gia['bacillus-subtilis'] = 190000; assert.equal((await api('b', 'boot')).products[0].crm, 190000, 'báo được khi CRM ghi giá khác'); assert.equal((await sua('b', K, {})).khong, 1, 'lưu thường không tự sửa CRM'); assert.equal(gia['bacillus-subtilis'], 190000); assert.ok((await sua('b', K, {}, { dongbo: true })).crm); assert.equal(gia['bacillus-subtilis'], 230000); gia['bacillus-subtilis'] = 190000; await sua('c', K, {}, { dongbo: true }); assert.equal(gia['bacillus-subtilis'], 190000, 'marketing không đẩy giá sang CRM được'); gia['bacillus-subtilis'] = 230000;
  assert.ok((await sua('b', K, { show_price: false })).ok); assert.match((await get(P)).t, /Liên hệ báo giá/); assert.ok((await sua('b', K, { show_price: true, hidden: true })).ok); assert.equal((await get(P)).s, 404); assert.ok((await sua('b', K, { hidden: false })).ok);
}
{ // 7. câu không nên đăng
  let j = await sua('c', 'seg:doanh-nghiep', { lead: 'Mua từ 40 kg giảm 7%, lấy ngay' }); assert.ok(!j.ok && j.soi && !j.epDuoc); assert.ok(!(await sua('c', 'seg:doanh-nghiep', { lead: 'Mua từ 40 kg giảm 7%, lấy ngay' }, { ep: true })).ok, 'marketing không ép được'); assert.ok((await api('a', 'xem', { k: 'seg:doanh-nghiep', v: { lead: 'x', title: 'y', needs: [] } })).html.includes('<h1>y</h1>'));
  j = await sua('c', 'faq', { list: [['Men có chữa bệnh gan tụy không?', 'Có, đặc trị bệnh.']] }); assert.ok(!j.ok && j.epDuoc); assert.ok((await sua('c', 'faq', { list: [['Men có phải thuốc không?', 'Không. Men không chữa bệnh.']] })).ok, 'câu phủ định thì được');
}
{ // 8. bài viết: nháp, đăng, sửa, gỡ, xoá
  const body = [{ t: 'p', s: [{ x: 'Phân gà nặng mùi là do ủ chưa đủ ẩm. Thêm men rồi đảo đều.' }] }, { t: 'h2', s: [{ x: 'Cách làm' }] }, { t: 'ul', i: [[{ x: 'Bước 1' }]] }];
  let j = await api('c', 'post_luu', { st: 'nhap', p: { title: 'Ủ phân gà bớt mùi: Đơn giản', body, cat: 'chan-nuoi', prods: ['bacillus-licheniformis', 'khong-co'] } }); assert.ok(j.ok, j.error); let p = j.p; assert.equal(p.slug, 'u-phan-ga-bot-mui-don-gian'); assert.deepEqual(p.prods, ['bacillus-licheniformis']); const U = '/kien-thuc/' + p.slug + '/';
  assert.equal((await get(U)).s, 404, 'nháp không ai xem được'); assert.ok(!(await get('/')).t.includes(U));
  j = await api('c', 'post_luu', { st: 'dang', p }); assert.ok(j.ok, j.error); p = j.p; let t = (await get(U)).t; assert.ok(!t.includes('adv-mini'), 'không tự ghi tên thầy Thanh'); assert.match(t, /<h2>Cách làm<\/h2>/); assert.match(t, /"@type":"Article"/); assert.match(t, new RegExp('<!--r:' + j.rev)); for (const q of ['/', '/kien-thuc/', '/chan-nuoi/', '/san-pham/bacillus-licheniformis/', '/sitemap.xml']) assert.ok((await get(q)).t.includes(U), q);
  j = await api('b', 'post_luu', { st: 'dang', p: Object.assign({}, p, { title: 'Tên khác hẳn' }) }); assert.ok(j.ok); assert.equal(j.p.slug, p.slug, 'đã đăng thì giữ đường dẫn'); assert.ok((await api('c', 'post_luu', { st: 'dang', p })).cu, 'bản cũ không đè'); p = j.p;
  assert.equal((await api('c', 'lich', { k: 'b:' + p.id })).list.length, 2); j = await api('c', 'post_luu', { st: 'dang', p: Object.assign({}, p, { body: [{ t: 'p', s: [{ x: 'Đại lý được chiết khấu 7% nhé' }] }] }) }); assert.ok(!j.ok && !j.epDuoc);
  assert.ok(!(await api('c', 'post_luu', { st: 'dang', p: { title: 'Rỗng', body: [] } })).ok); j = await api('c', 'post_luu', { st: 'nhap', p: { title: 'Ủ phân gà bớt mùi: đơn giản', body: [] } }); assert.equal(j.p.slug, 'u-phan-ga-bot-mui-don-gian-2');
  assert.ok((await api('c', 'post_st', { id: p.id, op: 'go' })).ok); assert.equal((await get(U)).s, 404); assert.ok((await api('c', 'post_st', { id: p.id, op: 'xoa' })).ok); j = await api('c', 'post_st', { id: p.id, op: 'lai' }); assert.equal(j.p.st, 'nhap');
}
{ // 8b. sửa bài có sẵn; bài nói về bệnh không bị nhắc nhầm; khung hỏi đáp
  const P = (await api('c', 'boot')).posts; for (const g of SEED) { const { p } = await api('c', 'post', { id: P.find(x => x.slug === g.slug).id }); const j = await api('c', 'post_luu', { st: 'dang', p }); assert.ok(j.ok, g.slug + ': ' + JSON.stringify(j.soi)); assert.deepEqual([j.p.body, j.p.lead, j.p.note, j.p.credit, j.p.sum], [g.body, g.lead, g.note, g.credit, g.sum], 'lưu lại không mất gì'); }
  assert.equal(hoiDap([{ t: 'h3', s: [{ x: 'Một câu?' }] }, { t: 'p', s: [{ x: 'a' }] }]).length, 0, '1 câu thì để như thường'); const j = await api('c', 'post_luu', { st: 'dang', p: { title: 'A', body: [{ t: 'p', s: [{ x: 'Bacillus subtilis đặc trị bệnh gan tụy.' }] }] } }); assert.ok(j.soi && j.epDuoc);
}
{ // 9. ảnh
  const png = new Uint8Array(60); png.set([0x89, 0x50, 0x4e, 0x47]); let j = await api('c', 'anh', png, { 'X-W': '800', 'X-H': '600' }); assert.ok(j.ok, j.error); assert.match(j.src, /^\/anh\/[a-f0-9]{16}\.png$/); const r = await get(j.src); assert.equal(r.s, 200); assert.equal(r.h.get('Content-Type'), 'image/png');
  assert.ok(!(await api('c', 'anh', new TextEncoder().encode('<svg onload=1>'))).ok); assert.equal((await api('', 'anh', png)).auth, 1); assert.equal((await get('/anh/0000000000000000.png')).s, 404);
}
{ // 10. D1 hỏng: web vẫn chạy bằng bản đọc gần nhất
  const cu = env.DB; env.DB = { batch: async () => { throw new Error('D1 nghỉ'); }, prepare: () => ({ bind() { return this; }, first: async () => { throw new Error('x'); } }) }; assert.match((await get('/')).t, /230\.000đ/); env.DB = cu;
}
{ // 11. máy chủ vừa bật lên: bảng tạo từ bản cũ tự thêm cột; D1 hỏng thì bài vẫn mở được từ bản gốc
  const W2 = (await import('./src/worker.js?moi')).default, U = O + '/kien-thuc/' + SEED[0].slug + '/', mo = d => W2.fetch(new Request(U), { API, ASSET_V: 'v1', DB: d }, ctx);
  assert.equal((await mo({ batch: async () => { throw new Error('D1 nghỉ'); }, prepare() { throw new Error('D1 nghỉ'); } })).status, 200);
  const d2 = mkdb(); d2.s.exec("CREATE TABLE post (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, st TEXT NOT NULL DEFAULT 'nhap', title TEXT NOT NULL, sum TEXT DEFAULT '', cover TEXT DEFAULT '', cat TEXT DEFAULT 'chung', prods TEXT DEFAULT '[]', body TEXT DEFAULT '[]', day TEXT, ver INTEGER NOT NULL DEFAULT 1, by_name TEXT DEFAULT '', at INTEGER, pub_at INTEGER)");
  const r = await mo(d2); assert.equal(r.status, 200); assert.match(await r.text(), /<!--r:1-->/); assert.equal(d2.s.prepare('SELECT count(*) n FROM post').get().n, SEED.length);
}
{ // 12. hướng dẫn trong /admin: tên nút, tên ô nhắc tới phải có thật trên màn hình
  const { readFileSync } = await import('node:fs'), doc = f => readFileSync(new URL(f, import.meta.url), 'utf8'), js = doc('./admin/app.js'), i = js.indexOf('var GUIDE'), k = js.indexOf('function help('), khac = js.slice(0, i) + js.slice(k) + doc('./src/render.js') + doc('./src/store.js') + doc('./src/admin.js');
  assert.ok(i > 0 && k > i); const L = [...js.slice(i, k).matchAll(/<b>([^<]+)<\/b>/g)].map(m => m[1]); assert.ok(L.length > 15); for (const x of L) assert.ok(khac.includes(x), 'Hướng dẫn nhắc "' + x + '" nhưng màn hình không có');
}
console.log('OK web Việt An + /admin');
