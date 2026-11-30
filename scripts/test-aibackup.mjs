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
const env = { AI: { async run(model, inp) { cfCalls.push({ model, inp }); return { choices: [{ message: { content: 'Dự phòng trả lời' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } }; } } };
const c = new Anthropic({ apiKey: 'x', maxRetries: 0, fetch: aiFetch(env) });
const ask = extra => c.messages.create(Object.assign({ model: 'claude-haiku-5-5', max_tokens: 500, system: [{ type: 'text', text: 'Bạn là trợ lý' }], messages: [{ role: 'user', content: 'Giá bao nhiêu?' }] }, extra));

let r = await ask();
assert.equal(r.content[0].text, 'Dự phòng trả lời'); // hết tiền → dự phòng
assert.equal(cfCalls[0].inp.messages[0].role, 'system');
assert.equal(cfCalls[0].inp.messages[1].content, 'Giá bao nhiêu?');
mode = 'down'; r = await ask(); assert.equal(r.content[0].text, 'Dự phòng trả lời'); // mất kết nối → dự phòng
mode = 'ok'; r = await ask(); assert.equal(r.content[0].text, 'Claude đây'); assert.equal(cfCalls.length, 2); // Claude chạy → không gọi dự phòng
mode = 'credit'; // có tools → không thay được, giữ lỗi cũ
await assert.rejects(ask({ tools: [{ name: 't', description: 'd', input_schema: { type: 'object' } }] }));
await assert.rejects(ask({ messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'url', url: 'https://x/y.jpg' } }] }] })); // ảnh → không thay
assert.equal(cfCalls.length, 2);
console.log('✅ AI dự phòng: hết tiền + mất kết nối → Workers AI; Claude chạy / có tools / ảnh → không thay');
