// 🎉 Thử Ngày Đôi kéo khách về web (14/12/2026): lịch 3 lần chạm (zday.js), tin sale nhắn khách (ddOcc), kết quả từng ngày đôi (ddStats).
// node scripts/test-ngaydoi-bai.mjs — D1 giả (node:sqlite), ngay-doi.json giả. Không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
raw.exec(`CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT); CREATE TABLE orders (id TEXT, time INTEGER, phone TEXT, total INTEGER, status TEXT, note TEXT, source TEXT, first_source TEXT);
  CREATE TABLE logs (time INTEGER, what TEXT, ref TEXT, result TEXT)`);
let cfg = { enabled: true, free_ship: true, free_ship_min: 150000, gift_min: 300000, gift: { label: '1 hũ Ruốc' }, first_n: 11, first_min: 500000, first: { label: '1 hộp Trà' } };
globalThis.fetch = async u => String(u).includes('ngay-doi.json') ? new Response(JSON.stringify(cfg)) : new Response('{}');
console.error = () => { };
const { dayTheme, saleDays, eventsAhead } = await import('../api/src/zday.js');
const { ddOcc, ddStats } = await import('../api/src/ngaydoi.js');
const x = { db: DB };

// 1) lịch bài: tối hôm trước + trưa (khung sáng) + tối đúng ngày; cần đúng ưu đãi 'ngaydoi'
const base = () => ({ f: 'TOFU', t: 'base' }), DD = [{ id: 'ngaydoi' }];
assert.match(dayTheme('20270302', 'toi', base, DD).ev, /Báo trước Ngày Đôi 3\/3/);
assert.match(dayTheme('20270303', 'sang', base, DD).ev, /Trưa Ngày Đôi 3\/3/);
assert.match(dayTheme('20270303', 'toi', base, DD).ev, /^Ngày Đôi 3\/3/);
assert.ok(dayTheme('20270303', 'toi', base, DD).dd, 'cờ dd cho Fanpage dẫn về web');
for (const h of [[], [{ id: 'mk' }], false]) assert.ok(!/Ngày Đôi/.test(dayTheme('20270303', 'toi', base, h).ev || ''), 'Ngày Đôi tắt thì không đăng');
assert.ok(!/freeship từ 300k/i.test(dayTheme('20270303', 'toi', base, DD).t));
assert.ok(!eventsAhead('20261215', 380).some(e => /^dd/.test(e.id)), 'bài web không viết ngày đôi');

// 2) tin sale: có từ hôm trước tới hết ngày, không bị dịp quà 8/3 nuốt, {UD} điền đúng ưu đãi; tắt Ngày Đôi thì không có
const L = saleDays('20270302', 2);
assert.deepEqual(L.map(o => o.n), ['Quà 8/3', 'Ngày Đôi 3/3']);
const filled = (await ddOcc(x, L)).find(o => o.dd);
assert.match(filled.t, /miễn phí ship đơn từ 150K; đơn từ 300K tặng 1 hũ Ruốc/); assert.ok(!filled.t.includes('{UD}')); assert.match(filled.t, /\[Link\]/);
// (Ngày Đôi tắt: ddOcc bỏ dịp dd theo cfg.enabled; máy chủ giữ cấu hình đệm 10 phút nên không thử lại trong cùng tiến trình)

// 3) kết quả 12/12/2026: 2 đơn web (1 qua link sale có quà, 1 từ bài nhóm Zalo), 1 đơn sale nhập tay, 1 đơn huỷ; sale nhắn 3 khách, 1 khách đặt
const t0 = Date.UTC(2026, 11, 12) - 7 * 3600e3, H = 3600e3;
raw.exec(`INSERT INTO orders VALUES ('TDL2612121001', ${t0 + 10 * H}, '0901', 450000, 'Mới', '🎉 Ngày Đôi 12/12: miễn ship · 🔗 Đặt qua link của Thu', 'Truy cập trực tiếp', ''),
  ('TDL2612121002', ${t0 + 20 * H}, '0902', 200000, 'Mới', '', 'zalo / nhom / 20261211_toi', ''),
  ('Thu123', ${t0 + 9 * H}, '0903', 900000, 'Đã giao', '', 'Nhập tay – Zalo', ''),
  ('TDL2612121003', ${t0 + 11 * H}, '0904', 300000, 'Huỷ', '🎉 Ngày Đôi', '', ''),
  ('TDL2612131004', ${t0 + 25 * H}, '0905', 300000, 'Mới', '', '', '')`);
raw.exec(`INSERT INTO logs VALUES (${t0 - 5 * H}, 'Gửi lời chúc', '''0901', 'Ngày Đôi 12/12 12/12/26'), (${t0 - 4 * H}, 'Gửi lời chúc', '0906', 'Ngày Đôi 12/12 12/12/26'),
  (${t0 + H}, 'Gửi lời chúc', '0907', 'Ngày Đôi 12/12 12/12/26'), (${t0}, 'Gửi lời chúc', '0901', 'Chúc rằm')`);
const S = await ddStats(x, Date.UTC(2026, 11, 14, 5));
assert.deepEqual(S.map(s => s.day), ['12/12/2026', '11/11/2026', '10/10/2026']);
assert.deepEqual(S[0].web, { n: 2, t: 650000, dd: 1, sale: 1, zl: 1, fp: 0 });
assert.deepEqual(S[0].all, { n: 3, t: 1550000 });
assert.equal(S[0].sent, 3); assert.equal(S[0].bought, 1);
// ngày đôi tháng này chưa tới thì lấy tháng trước
assert.equal((await ddStats(x, Date.UTC(2026, 11, 5)))[0].day, '11/11/2026');
console.log('test-ngaydoi-bai ok ·', JSON.stringify(S[0]));
