// 📚 Chuyện khách gỡ lời từ chối (11/12/2026): máy chủ chỉ giữ chuyện AI ghép từ lời khách có thật, bỏ chuyện thiếu / bịa mã / dính từ rủi ro. Chạy: node scripts/test-chuyenkhach.mjs (AI giả, không tốn tiền)
import assert from 'node:assert/strict';
const W = new URL('../api/src/', import.meta.url).href;
await import(W + 'index.js');
const { vqStories } = await import(W + 'voc.js');
const rowsFor = sql => /slot = 'ngai'/.test(sql) ? [{ id: 1, src: 'Chat web', text: 'Giá hơi cao em ạ', prod: '', color: 'xanh' }]
  : /bt_praise/.test(sql) ? [{ id: 7, prov: 'Hà Nội', text: 'Ban đầu thấy đắt nhưng dùng rồi cả nhà thích' }] : /slot IN/.test(sql) ? [] : [];
const st = sql => ({ bind: () => st(sql), all: async () => ({ results: rowsFor(sql) }), first: async () => null, run: async () => ({ meta: {} }) });
const db = { prepare: st, batch: async L => L.map(() => ({ results: [] })) };
const reply = { r: [
  { g: 'Chung', o: 'Đắt quá', s: 'Dạ em hiểu. Có chị ở Hà Nội cũng thấy đắt, dùng rồi chị kể “cả nhà thích”.', q: ['N1', 'P7'] }, // hợp lệ
  { g: 'Chung', o: 'Chưa thấy cần', s: 'Một bác dùng xong khỏi hẳn mệt.', q: ['N1'] },            // thiếu lời trải nghiệm → bỏ
  { g: 'Chung', o: 'Sợ béo', s: 'Có chị dùng thấy giảm cân rõ.', q: ['N1', 'P7'] },               // từ rủi ro → bỏ
  { g: 'Chung', o: 'Bịa', s: 'Có cô kể rất hay.', q: ['N99', 'P98'] } ] };                       // mã không có thật → bỏ
globalThis.fetch = async () => new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text: JSON.stringify(reply) }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { 'content-type': 'application/json' } });
const r = await vqStories({ db, env: { ANTHROPIC_API_KEY: 'k', DB: db } }, new Set());
assert.ok(!r.error, r.error);
assert.equal(r.list.length, 1, JSON.stringify(r.list));
assert.ok(r.list[0].title.includes('Đắt quá') && r.list[0].body.includes('Lời thật đã dùng') && r.list[0].body.includes('Giá hơi cao'));
console.log('✅ chuyện khách: giữ 1 chuyện có lời thật, bỏ 3 chuyện thiếu / bịa / sai luật\n', r.list[0].title, '\n', r.list[0].body);
