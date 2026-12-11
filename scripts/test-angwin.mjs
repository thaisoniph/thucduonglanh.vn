// 🏆 Góc kể thắng (khoá K131, 02/12/2026): gom thứ hạng bài theo góc kể + đổi tên góc về tên gọn. Chạy: node scripts/test-angwin.mjs (không gọi AI)
import assert from 'node:assert/strict';
await import('../api/src/index.js'); // nạp theo đúng thứ tự máy chủ (nạp thẳng insight.js bị vòng import)
const { angKey, ANGLES } = await import('../api/src/insight.js');
const { angStats } = await import('../api/src/learn.js');
assert.equal(angKey('Người đi trước: "mình đã thử cách này"…'), 'Người đi trước');
assert.equal(angKey('  hướng dẫn: 3 bước'), 'Hướng dẫn');
assert.equal(angKey('Một góc riêng của big idea: kể từ bếp'), 'Một góc riêng của big idea');
assert.equal(angKey(''), '');
assert.ok(ANGLES.some(a => a.startsWith('Ghép ngách:')));
const day = 864e5, now = Date.now();
const z = (id, a, people, f = 'TOFU') => ({ id, sent_at: now - 5 * day, text: 'bài ' + id, funnel: f, ins: JSON.stringify({ a }), eng_people: people, eng_msgs: 0, eng_reacts: 0 });
const rows = [z(1, 'Hướng dẫn: a', 10), z(2, 'Hướng dẫn: b', 8), z(3, 'Khoảnh khắc: c', 1), z(4, 'Khoảnh khắc: d', 2), z(5, 'Tổng hợp: e', 5), z(6, 'x', 5, 'MOFU'), z(7, 'Hướng dẫn: g', 9), z(8, 'Khoảnh khắc: h', 3), z(9, 'Tổng hợp: i', 6)];
const x = { env: {}, db: { prepare: sql => ({ bind: () => ({ all: async () => ({ results: /zb_posts/.test(sql) ? rows : [] }), first: async () => null, run: async () => ({}) }) }) } };
const S = await angStats(x, 'zalo', angKey);
assert.deepEqual(S.TOFU.map(w => [w.a, w.n, w.p]), [['Hướng dẫn', 3, 86], ['Khoảnh khắc', 3, 14]]); // Tổng hợp chỉ 2 bài → chưa tính (từ 11/12/2026 cần ≥ 3 bài)
assert.equal(S.MOFU, undefined); // tầng < 4 bài → chưa so
// insPick: 7/10 lần dùng góc ≥ 60 điểm (Math.random < 0.7), còn lại để AI tự chọn
const { insPick, insBlock } = await import('../api/src/insight.js');
const R = Math.random;
Math.random = () => 0.1; let p = await insPick(x, 'zalo', 'van-phong', { f: 'TOFU' });
assert.ok(p.angle.startsWith('Hướng dẫn:') && p.win.a === 'Hướng dẫn', p.angle);
assert.ok(insBlock(p, 'TOFU').includes('GÓC KỂ CỦA BÀI NÀY (bắt buộc dùng, vì số thật'));
Math.random = () => 0.9; p = await insPick(x, 'zalo', 'van-phong', { f: 'TOFU' });
assert.equal(p.win, null); assert.ok(insBlock(p, 'TOFU').includes('GÓC KỂ (narrative angle): chọn 1 góc'));
Math.random = R;
console.log('✅ góc kể thắng: xếp hạng đúng, đủ bài mới tính, trợ lý dùng góc thắng 7/10 lần');
