// 🗣🩺 Thử cách trợ lý xưng hô + tư vấn khách hỏi về dạ dày (CARE_RULES ở api/src/chat.js, gate.js mục 6, sotay.js stTuVan; 24/12/2026). node scripts/test-tuvan.mjs
// D1 giả (node:sqlite), web + AI giả: chạy đúng đường đi thật của chat web, nhóm Zalo, Zalo riêng, bình luận YouTube / TikTok. Không gọi dịch vụ thật.
// Xem câu trả lời của AI thật: TV_OUT=<file> ghi lại lời gọi AI; TV_IN=<file JSON {khoá: câu trả lời}> đưa câu trả lời vào đúng đường đi (gác cổng, đổi thẻ).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const SDK = 'data:text/javascript,' + encodeURIComponent('export default class A { constructor() { const create = async r => globalThis.__ai(r); this.messages = { create }; this.beta = { messages: { create } }; } } A.BadRequestError = class extends Error {}; A.AuthenticationError = class extends Error {};');
registerHooks({ resolve: (s, c, n) => s === '@anthropic-ai/sdk' ? { url: SDK, shortCircuit: true } : s === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject {}', shortCircuit: true } : n(s, c) });
const KB = process.env.TV_KB ? readFileSync(process.env.TV_KB, 'utf8') : 'TÀI LIỆU web giả\n'.repeat(200);
const seed = JSON.parse(readFileSync(ROOT + '/data/so-tay.json', 'utf8'));
globalThis.fetch = async u => String(u).includes('chat-kb.txt') ? new Response(KB) : String(u).includes('so-tay.json') ? new Response(JSON.stringify({ vars: { hotline: '0966 326 522' }, seed: seed.items })) : new Response('{}');
const raw = new DatabaseSync(':memory:'); raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8'));
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...v) { a = v.map(z => z === undefined ? null : typeof z === 'boolean' ? +z : z); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
const x = { env: { ANTHROPIC_API_KEY: 'x', ZBOT_KEY: 'k', DB }, db: DB, ip: '1', later: p => Promise.resolve(p).catch(() => {}) }, imp = f => import('file://' + ROOT + '/api/src/' + f);
await imp('index.js'); // nạp như máy chủ thật (các file gọi vòng nhau)
const C = await imp('chat.js'), Z = await imp('zbot.js'), Y = await imp('ytc.js'), G = await imp('gate.js'), S = await imp('sotay.js');
S.stBind(DB); await C.chatSchema(DB); await Z.zbotSchema(DB);
raw.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').run('zb_cfg', JSON.stringify({ on: true, answer: true, groups: ['G'] }));

// 1. Sổ tay: sửa đúng 1 lần, giữ bản cũ, thêm câu hỏi dạ dày
const did = await S.stTuVan(x), st = (await S.soTay(DB)).items, giong = st.find(v => v.title === 'Giọng nói');
assert.equal(did.length, 3, did.join(' | ')); assert.match(giong.body, /khách gọi "con" trước thì mới xưng con/); assert.ok(!st.some(v => /con\/cháu|sữa hạt bên con/.test(v.body)));
assert.equal(giong.status, 'Chờ anh xác nhận'); assert.match((await S.stRaw(DB)).items.find(v => v.title === 'Giọng nói').hist[0].body, /con\/cháu/); assert.ok(st.some(v => v.title === S.TV_NEW.title));
assert.equal(await S.stTuVan(x), null, 'chỉ chạy 1 lần');

// 2. mọi trợ lý trả lời khách đều mang CARE_RULES, không còn luật xưng hô cũ
for (const f of ['chat', 'zbot', 'fb', 'ttm', 'ytc', 'zsale']) { const t = readFileSync(ROOT + '/api/src/' + f + '.js', 'utf8'); assert.match(t, /\+ CARE_RULES/, f); assert.match(t, /import \{[^}]*CARE_RULES[^}]*\} from '\.\/chat\.js'|export const CARE_RULES/, f); assert.ok(!/xưng "con"\/"cháu"|"con" \(hoặc "cháu"\)/.test(t), f + ' còn luật cũ'); }

// 3. gác cổng mục 6: chỉ bắt buộc nhắc bác sĩ khi đang loét / uống thuốc, câu thường thì không
const g = (q, r) => G.gateCheck(r, KB, { q, ch: 'web' }).filter(w => /không nhắc hỏi bác sĩ/.test(w.t)).length;
const OK1 = 'Dạ cô dùng được ạ, cô uống nửa ly pha ấm nha.', OK2 = 'Dạ nếu dạ dày cô ổn định thì cô bắt đầu nửa ly pha ấm, còn đang đau nhiều thì cô hỏi bác sĩ một câu trước ạ.';
for (const q of ['cô bị viêm loét dạ dày uống sữa hạt curcumin được không', 'chú đang uống thuốc loãng máu dùng sữa này được không', 'chị đang uống thuốc dạ dày có dùng được sữa hạt không']) { assert.equal(g(q, OK1), 1, q); assert.equal(g(q, OK2), 0, q); }
for (const q of ['cô hay đầy bụng uống sữa hạt được không', 'cô từng bị loét dạ dày đã khỏi lâu rồi, uống sữa hạt được không', 'sữa hạt pha thế nào em', 'cô bị viêm loét | giá bao nhiêu 1 hộp uống mấy ngày']) assert.equal(g(q, OK1), 0, q);
assert.equal(g('cô bị viêm loét dạ dày uống được không', 'Dạ cô nhắn Zalo cho chuyên viên bên cháu nha.'), 0);

// 4. chạy đúng đường đi thật
const ask = process.env.TV_ASK ? JSON.parse(readFileSync(process.env.TV_ASK, 'utf8')) : [['web', 'cháu ơi cô bị viêm loét dạ dày uống sữa hạt curcumin được không'], ['zalo', 'Cháu ơi cô bị viêm loét dạ dày có dùng được sữa hạt curcumin không'], ['zdm', 'em ơi chị hay đầy bụng uống sữa hạt được không'], ['yt', 'Sữa này uống thế nào vậy em?']];
const inp = process.env.TV_IN ? JSON.parse(readFileSync(process.env.TV_IN, 'utf8')) : {}, reqs = {}, res = {};
let key = ''; globalThis.__ai = async r => { reqs[key] = r; return { stop_reason: 'end_turn', content: [{ type: 'text', text: inp[key] || 'Dạ cô hỏi bác sĩ một câu trước nha ạ. [[zalo]]' }] }; };
for (const [i, [ch, q]] of ask.entries()) {
  key = ch + i;
  const r = ch === 'web' ? await C.chat(x, { sid: 'thu12345678' + i, text: q }) : ch === 'zalo' ? await Z.zbot(x, { key: 'k', ev: 'msg', gid: 'G', uid: 'u' + i, name: 'Khách', text: q, direct: true }) : ch === 'zdm' ? await Z.zbot(x, { key: 'k', ev: 'dm', uid: '100' + i, name: 'Khách', text: q }) : { reply: await Y.draftFor(x, { text: q, vtitle: 'Sữa hạt curcumin', cid: key }) };
  res[key] = { ch, q, reply: r.reply || r.text || JSON.stringify(r) };
  assert.ok(reqs[key], key + ' không gọi AI: ' + JSON.stringify(r)); assert.ok(reqs[key].system.some(s => s.text.includes(C.CARE_RULES)), key + ' thiếu CARE_RULES');
  assert.ok(res[key].reply && res[key].reply !== G.GATE_MSG.replace(' [[zalo]]', '') || !process.env.TV_IN, key + ' bị gác cổng chặn: ' + inp[key]);
}
if (process.env.TV_OUT) writeFileSync(process.env.TV_OUT, JSON.stringify({ reqs, res }, null, 1));
console.log('✅ xưng hô + tư vấn dạ dày: ' + ask.length + ' lượt qua đường đi thật, Sổ tay, gác cổng');
