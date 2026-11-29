// 📣 Thử: báo Telegram số trong file chưa ai nhận / khách đang chăm nhắn lại, tên khách Fanpage, trợ lý lỗi thì báo người thật.
// node scripts/test-baoso.mjs — D1 giả (node:sqlite), Google Sheet + Telegram + Facebook giả. Không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; },
  async batch(l) { const out = []; for (const s of l) out.push(await s.run()); return out; }, async exec(q) { raw.exec(q); } };
const now = Date.now(), day = new Date(now + 7 * 3600e3), dmy = String(day.getUTCDate()).padStart(2, '0') + '/' + String(day.getUTCMonth() + 1).padStart(2, '0') + '/' + day.getUTCFullYear();
const book = { title: 'File QC', sheets: { 'Bữa Ăn VTG': [['Ngày', 'Tên', 'SĐT', 'Sale', 'Ghi chú'], [dmy, 'Số cũ trong file', '0911111111', '', '']] } };
const tg = [], fb = []; let sid = 0;
const log0 = console.log; console.log = (...a) => { if (a[0] === 'TG') tg.push(a.slice(1).join(' ')); }; console.error = () => { }; // MOCK_GOOGLE: Telegram in ra console
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.startsWith('https://mock.google/')) return new Response(JSON.stringify(book));
  if (u.includes('api.telegram.org')) { const b = JSON.parse(init.body); tg.push(b.chat_id + ' ' + b.text); return new Response('{"ok":true,"result":{}}'); }
  if (u.startsWith('https://fb.test/')) {
    if (init && init.body) { const b = JSON.parse(init.body); if (b.message) fb.push(b.message.text); return new Response(JSON.stringify({ recipient_id: 'k1', message_id: 'o' + ++sid })); }
    return new Response(JSON.stringify({ error: { message: 'không có quyền đọc hồ sơ', code: 100 } })); // Facebook không cho tên
  }
  return new Response('{}');
};
const later = [], env = { DB, MOCK_GOOGLE: 'https://mock.google', TELEGRAM_TOKEN: 't', TELEGRAM_CHAT_IDS: '-1', FB_GRAPH: 'https://fb.test/' };
const x = { env, db: DB, later: p => later.push(p) };
const C = await import('file://' + ROOT + '/api/src/crm.js');
raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(DB);
for (const [e, n, r, al, t] of [['luong@x.vn', 'Lương', 'Sale & CSKH', 'Lương', '95'], ['chang@x.vn', 'Chang', 'Sale & CSKH', 'Chang', '']])
  raw.prepare("INSERT INTO users (email, name, role, active, recv, alias, tg) VALUES (?, ?, ?, 1, 'Có', ?, ?)").run(e, n, r, al, t);
const map = { date: 0, name: 1, phone: 2, sale: 3, note: 4 };
raw.prepare("INSERT INTO kv (k, v) VALUES ('ads_cfg', ?)").run(JSON.stringify({ fileId: 'F1', mode: 'staff', since: '2026-01-01', sheets: [{ name: 'Bữa Ăn VTG', on: true, header: 1, map }] }));
const S = await import('file://' + ROOT + '/api/src/sync.js'), L = await import('file://' + ROOT + '/api/src/lib.js');
const old = () => { const v = JSON.parse(raw.prepare("SELECT v FROM kv WHERE k = 'ads_told'").get().v); for (const k of Object.keys(v)) v[k][0] -= 100e3; raw.prepare("UPDATE kv SET v = ? WHERE k = 'ads_told'").run(JSON.stringify(v)); };

// 1. lần chạy đầu: số đã có sẵn không bị báo dồn
await S.adsSync(x, null, false, true); old(); await S.adsSync(x, null, false, true);
assert.equal(tg.length, 0, 'không báo dồn số cũ: ' + tg);

// 2. số mới chưa điền Sale → sau 90 giây báo nhóm 1 lần; khách đang chăm ghi lại → báo sale; sale chưa nối Telegram → báo nhóm
await C.addLead(x, { name: 'Chị Hoa', phone: '0933333333', channel: 'Facebook', by: 'Lương', owner: 'Lương' });
await C.addLead(x, { name: 'Anh Nam', phone: '0944444444', channel: 'Facebook', by: 'Chang', owner: 'Chang' });
book.sheets['Bữa Ăn VTG'].push([dmy, 'Cô Bảy', '0922222222', '', ''], [dmy, '', '0933333333', '', ''], [dmy, '', '0944444444', 'Chang', ''], [dmy, 'Bot', '0955555555', '', '']);
await S.adsSync(x, null, false, true); assert.equal(tg.length, 0, 'chưa đủ 90 giây (người trực đang gõ)');
old(); await S.adsSync(x, null, false, true);
assert.ok(tg.some(t => t.startsWith('-1 ') && t.includes('CHƯA ai nhận') && t.includes('0922222222') && t.includes('Cô Bảy')), 'nhóm: số chưa ai nhận – ' + tg.join(' || '));
assert.ok(tg.some(t => t.startsWith('95 ') && t.includes('0933333333') && t.includes('Chị Hoa')), 'Lương được báo riêng, tên lấy từ CRM');
assert.ok(tg.some(t => t.startsWith('-1 ') && t.includes('Chang chưa nối Telegram') && t.includes('0944444444')), 'Chang chưa nối → báo nhóm');
const n = tg.length; old(); await S.adsSync(x, null, false, true); assert.equal(tg.length, n, 'mỗi dòng báo 1 lần');

// 3. nhận ra tên
for (const [s, want] of [['Lan', 'Lan'], ['chị lan nhé', 'Chị Lan'], ['Dạ mình tên là Nguyễn Thị Hằng ạ', 'Nguyễn Thị Hằng'], ['tên em là Mai 🌸', 'Mai'], ['em là Thế Anh', 'Thế Anh'],
  ['giá bao nhiêu', ''], ['ok em', ''], ['chị', ''], ['cho mình hỏi', ''], ['0912345678', ''], ['Mình bị đau khớp thì uống gì được', '']]) assert.equal(L.tenKhach(s), want, s);

// 4. Messenger: gửi số → trợ lý xin tên → khách trả lời → tên vào CRM, file, Telegram
const FB = await import('file://' + ROOT + '/api/src/fb.js');
await FB.fbSchema(DB); await (await import('file://' + ROOT + '/api/src/zbot.js')).zbotSchema(DB);
raw.exec("INSERT INTO fp_pages (id, name, token, active) VALUES ('111', 'Thực Dưỡng Lành', 'TOK', 1)");
raw.prepare("INSERT INTO kv (k, v) VALUES ('fp_app', ?)").run(JSON.stringify({ id: '999', secret: 's', verify: 'v' }));
let mid = 0;
const say = async text => { const b = JSON.stringify({ object: 'page', entry: [{ id: '111', messaging: [{ sender: { id: 'k1' }, recipient: { id: '111' }, message: { mid: 'm' + ++mid, text } }] }] });
  await FB.fbRoute(x, new Request('https://api/fb/hook', { method: 'POST', body: b, headers: { 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 's').update(b).digest('hex') } }), '/fb/hook', new URL('https://api/fb/hook'));
  while (later.length) await Promise.all(later.splice(0)); };
await say('0966666666');
assert.ok(fb.some(t => t.includes('xin tên')), 'xin tên: ' + fb.join(' | '));
book.sheets['Bữa Ăn VTG'].push([dmy, '', '0966666666', '', '🤖']); env.__mockWrites = [];
await say('chị Thu nhé');
assert.equal(raw.prepare("SELECT name FROM leads WHERE phone = '0966666666'").get().name, 'Chị Thu');
assert.ok((env.__mockWrites || []).some(w => String(w.body).includes('Chị Thu')), 'tên ghi vào file');
assert.ok(tg.some(t => t.includes('Tên khách fanpage') && t.includes('Chị Thu')));
assert.ok(raw.prepare("SELECT v FROM kv WHERE k = 'fp_name_err'").get(), 'lỗi đọc tên được ghi lại để tra');

// 5. trợ lý lỗi → khách được hẹn người thật + nhóm được báo; đường nối AI tạo mới mỗi lần gọi
let stubs = 0;
env.ANTHROPIC_API_KEY = 'k'; env.AI_RELAY = { idFromName: () => 1, get: () => { stubs++; return { fetch: async () => { throw new Error('Network connection lost.'); } }; } };
const before = tg.length;
await say('Bữa ăn này giá sao em');
assert.ok(fb.at(-1).includes('chuyên viên'), fb.at(-1));
assert.ok(tg.slice(before).some(t => t.includes('CẦN NGƯỜI THẬT') && t.includes('trợ lý đang lỗi')), 'báo người thật: ' + tg.slice(before).join(' || '));
assert.ok(stubs >= 2, 'mỗi lời gọi 1 đường nối mới: ' + stubs);
assert.ok(raw.prepare("SELECT reply FROM fp_log WHERE kind = 'error' ORDER BY rid DESC").get().reply.includes('Network connection lost'), 'ghi nguyên nhân gốc');
log0('✅ test-baoso: OK');
process.exit(0);
