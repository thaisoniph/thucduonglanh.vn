// 🛟 Thử AI dự phòng (airelay.js cfBackup): Claude hết tiền / mất kết nối → Workers AI trả lời thay, đúng dạng Anthropic.
// node scripts/test-aibackup.mjs — Anthropic giả + Workers AI giả, không gọi dịch vụ thật.
import assert from 'node:assert/strict';
import Anthropic from '../api/node_modules/@anthropic-ai/sdk/index.mjs';
import { aiFetch } from '../api/src/airelay.js';
const errs = [], ce = console.error; console.error = (...a) => { errs.push(a.join(' ')); };

let mode = 'credit', cfCalls = [];
globalThis.fetch = async () => {
  if (mode === 'down') throw new TypeError('Connection error.');
  if (mode === 'ok') return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [{ type: 'text', text: 'Claude đây' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }), { status: 400, headers: { 'content-type': 'application/json' } });
};
const env = { AI: { async run(model, inp) { cfCalls.push({ model, inp });
  if (inp.tools && inp.tool_choice !== 'none' && !inp.messages.some(m => m.role === 'tool')) return { choices: [{ message: { content: null, tool_calls: [{ id: 'x', type: 'function', function: { name: 'tra_cuu', arguments: '{"sql":"SELECT 1"}' } }] }, finish_reason: 'tool_calls' }], usage: {} };
  return { choices: [{ message: { content: 'Dự phòng trả lời' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } }; },
  async toMarkdown([f]) { const t = await f.blob.text(); return [{ data: /^SCAN/.test(t) ? '# a.pdf\n## Metadata\n- Author=CamScanner\n## Contents\n### Page 1\n' : '# a.pdf\n## Contents\n### Page 1\nHoá đơn số 123, tổng tiền 4.500.000đ, nhà cung cấp Organic' }]; } } };
const c = new Anthropic({ apiKey: 'x', maxRetries: 0, fetch: aiFetch(env) });
const ask = extra => c.messages.create(Object.assign({ model: 'claude-haiku-5-5', max_tokens: 500, system: [{ type: 'text', text: 'Bạn là trợ lý' }], messages: [{ role: 'user', content: 'Giá bao nhiêu?' }] }, extra));

let r = await ask();
assert.equal(r.content[0].text, 'Dự phòng trả lời'); // hết tiền → dự phòng
assert.equal(cfCalls[0].inp.messages[0].role, 'system');
assert.equal(cfCalls[0].inp.messages[1].content, 'Giá bao nhiêu?');
mode = 'down'; r = await ask(); assert.equal(r.content[0].text, 'Dự phòng trả lời'); // mất kết nối → dự phòng
mode = 'ok'; r = await ask(); assert.equal(r.content[0].text, 'Claude đây'); assert.equal(cfCalls.length, 2); // Claude chạy → không gọi dự phòng
mode = 'credit'; // ✨ Hỏi số liệu: công cụ đi 2 lượt như ask.js
const tools = [{ name: 'tra_cuu', description: 'SQL', input_schema: { type: 'object', properties: { sql: { type: 'string' } } } }];
r = await ask({ tools });
assert.equal(r.stop_reason, 'tool_use'); const call = r.content.find(b => b.type === 'tool_use');
assert.equal(call.name, 'tra_cuu'); assert.equal(call.input.sql, 'SELECT 1');
assert.equal(cfCalls[2].inp.tools[0].function.parameters.type, 'object');
r = await ask({ tools, messages: [{ role: 'user', content: 'Doanh số?' }, { role: 'assistant', content: [{ type: 'thinking', thinking: '…', signature: 's' }, call] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: call.id, content: '{"rows":[[5]]}' }] }] });
assert.equal(r.content[0].text, 'Dự phòng trả lời');
const m3 = cfCalls[3].inp.messages; assert.equal(m3[2].tool_calls[0].id, call.id); assert.equal(m3[3].role, 'tool'); assert.equal(m3[3].tool_call_id, call.id);
r = await ask({ tools, tool_choice: { type: 'none' } }); assert.equal(cfCalls[4].inp.tool_choice, 'none'); assert.equal(r.stop_reason, 'end_turn');
r = await ask({ tools: [{ type: 'web_search_20250305', name: 'web_search' }] }); // 📰 bài web: bỏ tìm kiếm, dặn không bịa
assert.equal(cfCalls[5].inp.tools, undefined); assert.match(cfCalls[5].inp.messages[0].content, /KHÔNG có công cụ tìm trên mạng/);
r = await ask({ messages: [{ role: 'user', content: [{ type: 'text', text: 'Chấm ảnh' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } }] }] }); // ảnh → mô hình đọc ảnh
assert.equal(cfCalls[6].model, '@cf/meta/llama-4-scout-17b-16e-instruct'); assert.equal(cfCalls[6].inp.messages[1].content[1].image_url.url, 'data:image/jpeg;base64,QUJD'); assert.equal(r.model, '@cf/meta/llama-4-scout-17b-16e-instruct');
r = await ask({ messages: [{ role: 'user', content: Array.from({ length: 45 }, (_, n) => ({ type: 'image', source: { type: 'url', url: 'https://x/' + n + '.jpg' } })) }] }); // chấm video 45 khung → giữ 12, có khung đầu + cuối
const u12 = cfCalls[7].inp.messages[1].content.map(p => p.image_url.url); assert.equal(u12.length, 12); assert.equal(u12[0], 'https://x/0.jpg'); assert.equal(u12[11], 'https://x/44.jpg'); cfCalls.splice(7, 1);
const pdf = d => ({ messages: [{ role: 'user', content: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(d).toString('base64') } }, { type: 'text', text: 'Đọc hoá đơn' }] }] });
r = await ask(pdf('X')); assert.equal(cfCalls[7].model, '@cf/openai/gpt-oss-120b'); assert.match(cfCalls[7].inp.messages[1].content, /Hoá đơn số 123[\s\S]*Đọc hoá đơn/); // PDF có chữ → đổi sang chữ
await assert.rejects(ask(pdf('SCAN'))); assert.equal(cfCalls.length, 8); // PDF scan không có ảnh JPEG → giữ lỗi cũ
const jpg = n => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, 7), Buffer.from([0xff, 0xd9])]);
const scan = Buffer.concat([Buffer.from('SCAN%PDF-1.7\n1 0 obj <</Filter /DCTDecode>> stream\r\n'), jpg(20000), Buffer.from('\r\nendstream endobj 2 0 obj <</Filter /DCTDecode>> stream\n'), jpg(5000), Buffer.from('\nendstream 3 0 obj stream\n'), jpg(30000), Buffer.from('\nendstream')]);
r = await ask({ messages: [{ role: 'user', content: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: scan.toString('base64') } }, { type: 'text', text: 'Đọc giấy tờ' }] }] }); // PDF scan → ảnh từng trang (bỏ ảnh nhỏ 5KB)
const sc = cfCalls[8].inp.messages[1].content; assert.equal(cfCalls[8].model, '@cf/meta/llama-4-scout-17b-16e-instruct');
assert.match(sc[0].text, /bản scan 2 trang/); assert.equal(sc.filter(p => p.type === 'image_url').length, 2);
assert.equal(Buffer.from(sc[1].image_url.url.split(',')[1], 'base64').length, 20006); assert.equal(sc[3].text, 'Đọc giấy tờ');
env.AI.run = async () => ({ choices: [{ message: { content: '```json\n{"diem": 7}\n```' }, finish_reason: 'stop' }], usage: {} });
r = await ask({ output_config: { format: { type: 'json_schema', schema: { type: 'object', properties: { diem: { type: 'number' } } } } } });
assert.deepEqual(JSON.parse(r.content[0].text), { diem: 7 }); // bỏ ```json bao ngoài
env.AI.run = async () => ({ choices: [{ message: { content: '{"type":"object","properties":{"diem":{"type":"number"}},"value":{"diem":8}}' }, finish_reason: 'stop' }], usage: {} });
r = await ask({ output_config: { format: { type: 'json_schema', schema: { type: 'object', properties: { diem: { type: 'number' } } } } } });
assert.deepEqual(JSON.parse(r.content[0].text), { diem: 8 }); // chép lại lược đồ → lấy ô kết quả
// 2 lớp: gpt-oss lỗi → Llama 4 Scout
const runOk = env.AI.run; cfCalls = []; env.AI.run = async (model, inp) => { cfCalls.push(model); if (model.includes('gpt-oss')) throw new Error('3040 capacity'); return { choices: [{ message: { content: 'Lớp 2' } }], usage: {} }; };
r = await ask(); assert.equal(r.content[0].text, 'Lớp 2'); assert.deepEqual(cfCalls, ['@cf/openai/gpt-oss-120b', '@cf/meta/llama-4-scout-17b-16e-instruct']);
// ☁️ Quản trị chọn Cloudflare cho 1 việc → Cloudflare chạy TRƯỚC dù Claude còn tiền; Cloudflare hỏng → Claude
const kv = { ai_models: JSON.stringify({ m: { 'zalo-bai': 'cf' }, by: {} }) };
const DB = { prepare: sql => ({ bind: (...a) => ({ first: async () => /FROM kv/.test(sql) && kv[a[0]] ? { v: kv[a[0]], exp: null } : null, run: async () => ({}), all: async () => ({ results: [] }) }) }), exec: async () => {}, batch: async () => [] };
const env2 = { DB, AI: { run: async () => ({ choices: [{ message: { content: 'Cloudflare viết bài' } }], usage: { prompt_tokens: 9, completion_tokens: 9 } }) } };
mode = 'ok';
const cz = new Anthropic({ apiKey: 'x', maxRetries: 0, fetch: aiFetch(env2), defaultHeaders: { 'x-tdl-muc': 'zalo-bai' } });
r = await cz.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 100, messages: [{ role: 'user', content: 'Viết bài' }] }); assert.equal(r.content[0].text, 'Cloudflare viết bài');
env2.AI.run = async () => { throw new Error('down'); };
r = await cz.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 100, messages: [{ role: 'user', content: 'Viết bài' }] }); assert.equal(r.content[0].text, 'Claude đây');
const cfa = new Anthropic({ apiKey: 'x', maxRetries: 0, fetch: aiFetch(env2), defaultHeaders: { 'x-tdl-muc': 'fanpage' } }); // việc khác vẫn Claude
env2.AI.run = async () => ({ choices: [{ message: { content: 'không được gọi' } }] });
r = await cfa.messages.create({ model: 'claude-haiku-5-5', max_tokens: 100, messages: [{ role: 'user', content: 'Hỏi' }] }); assert.equal(r.content[0].text, 'Claude đây');
const { insSplit } = await import('../api/src/insight.js'); // bài Zalo / Fanpage: AI quên "---" vẫn tách ghi chú khỏi bài
assert.deepEqual(insSplit('CHỦ ĐỀ: x\nẢNH: 2\n\nBài').map(v => v.trim()), ['CHỦ ĐỀ: x\nẢNH: 2', 'Bài']);
assert.deepEqual(insSplit('CHỦ ĐỀ: x\n---\nBài'), ['CHỦ ĐỀ: x', 'Bài']); assert.deepEqual(insSplit('Chỉ bài'), ['', 'Chỉ bài']);
assert.ok(!errs.some(e => /aiWatch|is not defined/.test(e)), errs.join('\n')); // báo Telegram không được hỏng
console.log('✅ AI dự phòng: chữ, công cụ, ảnh, PDF có chữ + PDF scan, bài web (bỏ tìm kiếm), JSON, 2 lớp Cloudflare, ☁️ chọn Cloudflare trước cho từng việc; Claude chạy → không thay');
