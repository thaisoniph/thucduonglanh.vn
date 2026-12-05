// 🧊 Tảng băng trôi + 🧩 tự kiểm 3C (khoá K131 B1, 05/12/2026): mọi trợ lý dùng insBlock phải nhận 2 luật này, chấm bài vẫn 10 tiêu chí tổng 100. Chạy: node scripts/test-tangbang.mjs (không gọi AI)
import assert from 'node:assert/strict';
await import('../api/src/index.js'); // nạp theo đúng thứ tự máy chủ (nạp thẳng insight.js bị vòng import)
const { insBlock, TANGBANG, KIEM3C } = await import('../api/src/insight.js');
const { CRIT } = await import('../api/src/score.js');
const g = { id: 'g1', name: 'Mẹ bỉm', who: 'mẹ có con nhỏ', on: true, prods: [], tensions: ['Muốn con ăn lành ↔ không có thời gian nấu'] };
for (const f of ['TOFU', 'MOFU', 'BOFU', '']) {
  const t = insBlock({ g, bank: [g] }, f);
  assert.ok(t.includes(TANGBANG) && t.includes(KIEM3C), 'thiếu luật ở tầng ' + (f || 'tự chọn'));
  assert.ok(t.indexOf(TANGBANG) < t.indexOf('Kết bằng đúng 1 lối ra'), 'tảng băng phải đứng trước lối ra');
}
assert.ok(insBlock({ g, bank: [g] }, 'TOFU', { light: true }).includes(TANGBANG), 'bài theo dịp cũng theo tảng băng');
assert.match(TANGBANG, /lời mời[^.]*RÕ/i, 'lời mời và câu luật vẫn phải rõ');
assert.equal(CRIT.length, 10); assert.equal(CRIT.reduce((a, c) => a + c[1], 0), 100);
assert.match(CRIT.find(c => c[0] === 'camxuc')[3], /TẢNG BĂNG/);
console.log('✅ tảng băng trôi + tự kiểm 3C: có ở mọi tầng phễu, chấm bài vẫn 10 tiêu chí / 100');
