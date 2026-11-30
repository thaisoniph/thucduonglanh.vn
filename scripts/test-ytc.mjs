// ▶️ Thử Trợ lý YouTube (api/src/ytc.js) trên máy: node scripts/test-ytc.mjs
// D1 giả bằng node:sqlite (schema.sql), Google / YouTube / Telegram giả bằng fetch. Không gọi dịch vụ thật, không có khoá AI (câu trả lời để trống → nhân sự tự viết).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const raw = new DatabaseSync(':memory:');
raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8'));
for (const c of ['recv TEXT', 'alias TEXT', 'tg TEXT', 'ord INTEGER']) { try { raw.exec('ALTER TABLE users ADD COLUMN ' + c); } catch (e) { } }
for (const c of ['ref_phone TEXT', 'ref_name TEXT', 'own_at INTEGER', 'how TEXT']) { try { raw.exec('ALTER TABLE leads ADD COLUMN ' + c); } catch (e) { } }
raw.exec('CREATE TABLE IF NOT EXISTS phone_seen (phone TEXT PRIMARY KEY, at INTEGER, src TEXT)');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
const now = Date.now(), CH = 'UCtdl';
const kv = (k, v) => raw.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').run(k, JSON.stringify(v));
kv('ytc_app', { id: 'abc.apps.googleusercontent.com', secret: 'GOCSPX-x' });
kv('ytc_tok', { rt: 'RT', ch: CH, title: 'Thực Dưỡng Lành', at: now - 3600e3 });

const thread = (id, ch, text, ago) => ({ id, snippet: { videoId: 'V1', topLevelComment: { snippet: { authorChannelId: { value: ch }, authorDisplayName: '@' + id, textOriginal: text, publishedAt: new Date(now - ago).toISOString() } } } });
let threads = [
  thread('Ug_hoi', 'UCa', 'Trà này người huyết áp thấp uống được không ạ?', 60e3),
  thread('Ug_so', 'UCb', 'Tư vấn giúp em, sđt 0912 345 678', 120e3),
  thread('Ug_kenh', CH, 'Cảm ơn cả nhà đã xem', 30e3), // bình luận của chính kênh
  thread('Ug_cu', 'UCc', 'Bình luận trước lúc nối kênh', 2 * 3600e3)
];
const tg = [], posted = [], held = [];
const JR = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes('api.telegram.org')) { tg.push(JSON.parse(init.body)); return JR({ ok: true }); }
  if (u === 'https://oauth2.googleapis.com/token') return JR({ access_token: 'AT', expires_in: 3600 });
  if (u.includes('thucduonglanh.vn/chat-kb.txt')) return new Response('TÀI LIỆU '.repeat(400));
  if (u.startsWith('https://www.googleapis.com/youtube/v3/')) {
    if (init.headers.Authorization !== 'Bearer AT') return JR({ error: { message: 'no auth' } }, 401);
    if (u.includes('/commentThreads?')) return JR({ items: threads });
    if (u.includes('/videos?')) return JR({ items: [{ snippet: { title: 'Trà DILVANG pha thế nào' } }] });
    if (u.includes('/comments/setModerationStatus?')) { held.push(new URL(u).searchParams.get('id')); return new Response(null, { status: 204 }); }
    if (u.includes('/comments?')) { posted.push(JSON.parse(init.body).snippet); return JR({ id: 'R' + posted.length }); }
  }
  throw new Error('fetch thật bị chặn: ' + u);
};
const x = { env: { DB, TELEGRAM_TOKEN: 't', TELEGRAM_CHAT_IDS: '-1' }, db: DB, later: p => p.catch(() => { }) };
raw.prepare("INSERT INTO users (email, name, role, active, recv, alias, tg) VALUES ('m@x.vn', 'Hà', 'Marketing', 1, 'Có', 'Hà', '555')").run();
const Y = await import('file://' + ROOT + '/api/src/ytc.js');
let bad = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) bad++; };
const admin = { email: 'thaisoniph@gmail.com', name: 'Thái Sơn', role: 'Quản trị', level: 3 }, sale = { name: 'Lương', role: 'Sale & CSKH', level: 1 }, log = async () => { };

let r = await Y.ytcScan(x);
const rows = Object.fromEntries(raw.prepare('SELECT cid, status, draft, text FROM yt_cmts').all().map(z => [z.cid, z]));
ok(r.n === 2 && !rows.Ug_kenh && !rows.Ug_cu, 'Chỉ lấy bình luận mới của người xem (bỏ bình luận của kênh và bình luận trước lúc nối)');
ok(rows.Ug_hoi && rows.Ug_hoi.status === 'draft', 'Câu hỏi → chờ duyệt');
ok(rows.Ug_so.status === 'lead' && !/0912/.test(rows.Ug_so.text), 'Bình luận có số → ghi khách, che số trong CRM');
const L = raw.prepare("SELECT * FROM leads WHERE phone = '0912345678'").get();
ok(L && L.channel === 'YouTube', 'Số vào Khách hỏi, kênh YouTube');
ok(held.includes('Ug_so') && posted.some(p => p.parentId === 'Ug_so'), 'Ẩn bình luận có số + trả lời người xem');
ok(tg.some(t => /KHÁCH ĐỂ LẠI SỐ QUA YOUTUBE/.test(t.text)) && tg.some(t => t.chat_id == '555' && /chờ duyệt/.test(t.text)), 'Telegram: báo số mới + báo Marketing có bình luận chờ duyệt');
r = await Y.ytcScan(x); ok(r.n === 0 && raw.prepare('SELECT count(*) n FROM yt_cmts').get().n === 2, 'Quét lần 2 không trả lời trùng');

ok((await Y.crmYtc(x, sale, { action: 'ytc_view' }, log)).ok === false, 'Sale không mở được');
const v = await Y.crmYtc(x, admin, { action: 'ytc_view' }, log);
ok(v.ok && v.drafts.length === 1 && v.ch.title === 'Thực Dưỡng Lành' && /accounts\.google\.com/.test(v.auth), 'CRM: 1 bình luận chờ duyệt, tên kênh, link đăng nhập Google');
ok((await Y.crmYtc(x, admin, { action: 'ytc_send', cid: 'Ug_hoi', text: '' }, log)).ok === false, 'Không gửi câu trống');
r = await Y.crmYtc(x, admin, { action: 'ytc_send', cid: 'Ug_hoi', text: 'Dạ anh/chị nhắn Zalo 0966 326 522 để chuyên viên tư vấn kỹ nha.' }, log);
ok(r.ok && posted.some(p => p.parentId === 'Ug_hoi') && raw.prepare("SELECT status FROM yt_cmts WHERE cid = 'Ug_hoi'").get().status === 'sent', 'Gửi lên YouTube, đánh dấu đã trả lời');

await Y.crmYtc(x, admin, { action: 'ytc_cfg', on: true, mode: 'auto' }, log);
threads = [thread('Ug_khen', 'UCd', 'Video hay quá', 10e3)];
await Y.ytcScan(x);
ok(raw.prepare("SELECT status FROM yt_cmts WHERE cid = 'Ug_khen'").get().status === 'draft', 'Tự gửi nhưng chưa soạn được câu (không có AI) → vẫn để chờ duyệt, không gửi câu trống');
ok((await Y.crmYtc(x, admin, { action: 'ytc_skip', cid: 'Ug_khen' }, log)).ok && raw.prepare("SELECT status FROM yt_cmts WHERE cid = 'Ug_khen'").get().status === 'skip', 'Bỏ qua được');
ok((await Y.crmYtc(x, admin, { action: 'ytc_app', id: 'sai', secret: 'x' }, log)).ok === false, 'Client ID sai dạng thì báo');
console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ Tất cả đúng');
process.exit(bad ? 1 : 0);
