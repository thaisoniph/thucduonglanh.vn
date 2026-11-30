// 🛟 Thử AI dự phòng (airelay.js cfBackup): Claude hết tiền / mất kết nối → Workers AI trả lời thay, đúng dạng Anthropic.
// node scripts/test-aibackup.mjs — Anthropic giả + Workers AI giả, không gọi dịch vụ thật.
import assert from 'node:assert/strict';
import Anthropic from '../api/node_modules/@anthropic-ai/sdk/index.mjs';
import { aiFetch } from '../api/src/airelay.js';

let mode = 'credit', cfCalls = [];
globalThis.fetch = async () => {
  if (mode === 'down') throw new TypeError('Connection error.');
  if (mode === 'ok') return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [{ type: 'text', text: 'Claude đây' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }), { status: 400, headers: { 'content-type': 'application/json' } });
};
const env = { AI: { async run(model, inp) { cfCalls.push({ model, inp });
  if (inp.tools && inp.tool_choice !== 'none' && !inp.messages.some(m => m.role === 'tool')) return { choices: [{ message: { content: null, tool_calls: [{ id: 'x', type: 'function', function: { name: 'tra_cuu', arguments: '{"sql":"SELECT 1"}' } }] }, finish_reason: 'tool_calls' }], usage: {} };
  return { choices: [{ message: { content: 'Dự phòng trả lời' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } }; } } };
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
await assert.rejects(ask({ tools: [{ type: 'web_search_20250305', name: 'web_search' }] })); // công cụ máy chủ Anthropic → không thay
await assert.rejects(ask({ messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'url', url: 'https://x/y.jpg' } }] }] })); // ảnh → không thay
assert.equal(cfCalls.length, 5);
console.log('✅ AI dự phòng: hết tiền + mất kết nối → Workers AI (cả công cụ Hỏi số liệu); Claude chạy / ảnh / công cụ máy chủ → không thay');
