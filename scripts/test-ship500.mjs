// 🚚 Thử đổi mức miễn phí ship trong chữ đã lưu (api/src/shipmig.js, 24/12/2026). node scripts/test-ship500.mjs — D1 giả (node:sqlite), không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { shipFix, shipLeft, ship500, ship500Pub, shipBare, ruocFix, ruoc320, dd500 } from '../api/src/shipmig.js';
const doi = [
  ['Miễn phí ship đơn từ 300.000đ · Đổi trả 7 ngày', 'Miễn phí ship đơn từ 500.000đ · Đổi trả 7 ngày'],
  ['đơn từ 300.000đ được miễn phí giao hàng.', 'đơn từ 500.000đ được miễn phí giao hàng.'],
  ['Freeship từ 300k nha', 'Freeship từ 500k nha'], ['freeship 300K', 'freeship 500K'], ['(freeship 300k, kiểm hàng', '(freeship 500k, kiểm hàng'],
  ['Phí giao hàng 30.000 ₫, miễn phí giao hàng cho đơn từ 300.000 ₫ (đặt trên web)', 'Phí giao hàng 30.000 ₫, miễn phí giao hàng cho đơn từ 500.000 ₫ (đặt trên web)'],
  ['Mua thêm cho đủ 300 nghìn để được miễn phí ship ạ', 'Mua thêm cho đủ 500 nghìn để được miễn phí ship ạ'],
  ['Đơn dưới 300k thì phí ship 30k', 'Đơn dưới 500k thì phí ship 30k'], ['phí ship 30.000đ cho đơn dưới 300.000đ', 'phí ship 30.000đ cho đơn dưới 500.000đ'],
  ['Miễn phí vận chuyển toàn quốc cho đơn hàng trên 300.000 đồng', 'Miễn phí vận chuyển toàn quốc cho đơn hàng trên 500.000 đồng'],
  ['đơn từ 300.000 miễn phí ship', 'đơn từ 500.000 miễn phí ship'],
];
for (const [a, b] of doi) assert.equal(shipFix(a).s, b, a);
for (const a of doi.map(z => z[1])) assert.equal(shipFix(a).n, 0, 'chạy lại không đổi: ' + a);
for (const a of ['Đơn từ 300K tặng 1 hũ Ruốc, freeship từ 150K', 'Gói 5 hũ 300.000đ, miễn phí ship', 'Gói mua 4 tặng 1 giá 300.000đ freeship', 'đơn từ 300.000đ tặng ruốc và miễn phí ship từ 150.000đ', 'Khách mới mua đơn từ 300.000đ, người giới thiệu nhận 50.000đ',
  'Freeship đơn từ 150k · quà đơn từ 300k', 'Pha 300ml nước. Miễn phí ship', 'freeship 1.300.000đ', 'Giá chỉ từ 300.000đ. Freeship toàn quốc', 'miễn phí ship đơn từ 1.300.000đ']) assert.equal(shipFix(a).n, 0, 'không được đổi: ' + a);
assert.ok(shipLeft('Set Quà Tết 379.000đ, freeship')); assert.equal(shipLeft('Freeship từ 500k'), ''); assert.equal(shipLeft('không nhắc'), '');

const raw = new DatabaseSync(':memory:');
const db = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...v) { a = v.map(z => z === undefined ? null : z); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE logs (rid INTEGER PRIMARY KEY, time INTEGER, by_name TEXT, what TEXT, ref TEXT, name TEXT, result TEXT, note TEXT);
  CREATE TABLE templates (rid INTEGER PRIMARY KEY, when_txt TEXT, purpose TEXT, text TEXT); CREATE TABLE zb_posts (id TEXT PRIMARY KEY, topic TEXT, text TEXT, ai_text TEXT, status TEXT);
  CREATE TABLE zb_out (id INTEGER PRIMARY KEY, text TEXT, status TEXT);
  INSERT INTO templates VALUES (1, '', 'Mời mua', 'Freeship đơn từ 300k ạ'), (2, '', 'Khác', 'Chào anh/chị'), (3, '', 'Gói', 'Gói 349.000đ freeship');
  INSERT INTO zb_posts VALUES ('a', '', 'Miễn phí ship đơn từ 300.000đ', '', 'ok'), ('b', '', 'Miễn phí ship đơn từ 300.000đ', '', 'sent');
  INSERT INTO zb_out VALUES (1, 'freeship 300k', 'new'), (2, 'freeship 300k', 'done');`);
const kv = raw.prepare('INSERT INTO kv VALUES (?, ?, NULL)');
kv.run('so_tay', JSON.stringify({ items: [{ body: 'miễn phí giao hàng cho đơn từ {free_ship_threshold}' }] })); kv.run('mkt_doc', 'Chính sách:\nmiễn phí ship đơn từ 300.000đ');
kv.run('ed_reply', JSON.stringify([{ hu: 'Dạ\nđơn từ 300k freeship ạ' }])); kv.run('ads_rows', 'freeship 300k');
const s = await ship500({ db, env: {} }), one = (q, ...a) => raw.prepare(q).get(...a);
assert.equal(one('SELECT text FROM templates WHERE rid = 1').text, 'Freeship đơn từ 500k ạ'); assert.equal(one('SELECT text FROM templates WHERE rid = 3').text, 'Gói 349.000đ freeship'); assert.equal(s.templates.con.length, 1);
assert.match(one("SELECT text FROM zb_posts WHERE id = 'a'").text, /500\.000/); assert.match(one("SELECT text FROM zb_posts WHERE id = 'b'").text, /300\.000/, 'bài đã gửi giữ nguyên');
assert.equal(one('SELECT text FROM zb_out WHERE id = 1').text, 'freeship 500k'); assert.equal(one('SELECT text FROM zb_out WHERE id = 2').text, 'freeship 300k');
assert.match(one("SELECT v FROM kv WHERE k = 'mkt_doc'").v, /500\.000/); assert.equal(JSON.parse(one("SELECT v FROM kv WHERE k = 'ed_reply'").v)[0].hu, 'Dạ\nđơn từ 500k freeship ạ');
assert.equal(one("SELECT v FROM kv WHERE k = 'ads_rows'").v, 'freeship 300k'); assert.deepEqual(s.kv.khac, ['ads_rows']); assert.equal(s.fp_posts.loi, 'chưa có bảng');
assert.match(one("SELECT v FROM kv WHERE k = 'ship500_bak_templates'").v, /300k/); assert.equal(raw.prepare('SELECT COUNT(*) n FROM logs').get().n, 2);
assert.equal(await ship500({ db, env: {} }), null, 'chỉ chạy 1 lần');
raw.exec("ALTER TABLE zb_posts ADD COLUMN day TEXT; CREATE TABLE fp_posts (id TEXT, day TEXT, topic TEXT, text TEXT, fb_id TEXT, status TEXT); INSERT INTO fp_posts VALUES ('p1', '2026-12-20', 'Trà', 'Đơn từ 300k freeship', '1_2', 'sent'), ('p2', '2026-12-21', 'Quà', 'Đơn từ 300k tặng ruốc', '1_3', 'sent')");
raw.exec("CREATE TABLE sp_posts (id INTEGER, status TEXT, title TEXT, text TEXT, cmt TEXT, reply TEXT, zmsg TEXT, grp TEXT, znk TEXT); INSERT INTO sp_posts VALUES (5, 'ok', '', 'Gói 349k miễn phí ship', '', '', '', '', '')");
for (const [a, b] of [['Set 379.000đ, gửi tận nhà và miễn phí giao hàng. Ai cần nhắn em', 'Set 379.000đ, gửi tận nhà và miễn phí giao hàng đơn từ 500.000đ. Ai cần nhắn em'], ['Set Khỏe (849.000đ, miễn phí giao hàng): gồm', 0], ['Set 379k và 849k đều freeship', 'Set 379k và 849k đều freeship đơn từ 500.000đ'],
  ['Freeship đơn từ 500K', 0], ['Ngày Đôi: miễn phí ship', 0], ['Gói Thành viên miễn phí giao mọi đợt', 0], ['Chào anh', 0], ['', 0]]) { assert.equal(shipBare(a), b || a); assert.equal(shipBare(shipBare(a)), b || a, 'chạy lại không thêm nữa'); }
const pb = await ship500Pub({ db }); assert.equal(pb.da_dang_fp_posts, 1); assert.equal(pb.sp_posts, 1); assert.equal(one('SELECT text FROM sp_posts').text, 'Gói 349k miễn phí ship đơn từ 500.000đ'); assert.match(one("SELECT v FROM kv WHERE k = 'ship500_bak2_sp_posts'").v, /349k miễn phí ship"/);
assert.match(one("SELECT text FROM fp_posts WHERE id = 'p1'").text, /300k/, 'bài đã đăng giữ nguyên'); assert.equal(one("SELECT note FROM logs WHERE result LIKE '%Fanpage 1 bài'").note, '2026-12-20 Trà'); assert.equal(await ship500Pub({ db }), null);
for (const [a, b] of [['Ruốc Rong Biển mua 4 tặng 1 giá 300.000đ', 'Ruốc Rong Biển combo 5 hũ giá 320.000đ'], ['Ruốc: Mua 4 tặng 1 (5 hũ): 300k', 'Ruốc: Combo 5 hũ: 320k'], ['Ruốc combo 5 hũ chỉ 300 nghìn', 'Ruốc combo 5 hũ chỉ 320 nghìn'], ['Đơn từ 300k tặng 1 hũ Ruốc', 0], ['Ruốc 75k/hũ, 5 hũ 1.300.000đ', 0], ['Trà 5 hộp 300k', 0], ['Mua 5 hũ ruốc, pha 300ml', 0]]) assert.equal(ruocFix(a), b || a);
raw.exec("INSERT INTO templates VALUES (9, '', 'Ruốc', 'Ruốc mua 4 tặng 1 300.000đ')"); const rr = await ruoc320({ db }); assert.equal(rr.templates, 1); assert.equal(one('SELECT text FROM templates WHERE rid = 9').text, 'Ruốc combo 5 hũ 320.000đ'); assert.equal(await ruoc320({ db }), null);
for (const [a, b] of [['Ngày Đôi 1/1: miễn ship đơn từ 150K, đơn từ 300K tặng Ruốc', 'Ngày Đôi 1/1: miễn ship đơn từ 500K, đơn từ 300K tặng Ruốc'], ['freeship từ 150.000đ', 'freeship từ 500.000đ'], ['đơn từ 300.000đ tặng ruốc và miễn phí ship từ 150.000đ', 'đơn từ 300.000đ tặng ruốc và miễn phí ship từ 500.000đ'], ['Trà 150.000đ / hộp, giao hàng toàn quốc', 0], ['Pha 150ml nước, freeship đơn từ 500k', 0], ['miễn phí ship đơn từ 1.150.000đ', 0]]) assert.equal(shipFix(a, 150).s, b || a);
raw.exec("INSERT INTO templates VALUES (10, '', 'Ngày Đôi', 'Miễn ship đơn từ 150K'); INSERT INTO fp_posts VALUES ('p9', '2026-12-22', 'Ngày Đôi', '1/1 miễn ship đơn từ 150K', '1_9', 'sent'), ('p8', '2026-12-12', 'Ngày Đôi', '12/12 miễn ship đơn từ 150K', '1_8', 'sent')");
const d5 = await dd500({ db }); assert.equal(d5.templates, 1); assert.deepEqual(d5.da_dang_fp_posts, [2, 1]); assert.match(one("SELECT text FROM fp_posts WHERE id = 'p9'").text, /150K/, 'bài đã đăng giữ nguyên'); assert.equal(one('SELECT text FROM templates WHERE rid = 10').text, 'Miễn ship đơn từ 500K'); assert.equal(await dd500({ db }), null);
console.log('✓ đổi mức miễn phí ship trong chữ đã lưu');
