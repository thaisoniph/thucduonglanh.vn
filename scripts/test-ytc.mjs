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
const CH2 = 'UCtra', TOK = { RT: 'AT', RT2: 'AT2' }, CHT = { AT: CH, AT2: CH2 }; // mỗi kênh 1 mã riêng
let threads2 = [];
let threads = [
  thread('Ug_hoi', 'UCa', 'Trà này người huyết áp thấp uống được không ạ?', 60e3),
  thread('Ug_so', 'UCb', 'Tư vấn giúp em, sđt 0912 345 678', 120e3),
  thread('Ug_kenh', CH, 'Cảm ơn cả nhà đã xem', 30e3), // bình luận của chính kênh
  thread('Ug_cu', 'UCc', 'Bình luận trước lúc nối kênh', 2 * 3600e3)
];
const tg = [], posted = [], held = [], ups = [];
const JR = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes('api.telegram.org')) { tg.push(JSON.parse(init.body)); return JR({ ok: true }); }
  if (u === 'https://oauth2.googleapis.com/token') { const b = new URLSearchParams(init.body); const rt = b.get('refresh_token') || (b.get('code') === 'C2' ? 'RT2' : 'RT'); return JR({ access_token: TOK[rt], refresh_token: rt, expires_in: 3600 }); }
  if (u.startsWith('https://drive.usercontent.google.com/')) return new Response('VIDEO', { headers: { 'content-type': 'video/mp4', 'content-length': '5' } });
  if (u.includes('api.anthropic.com')) return JR({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: 'TIÊU ĐỀ: Pha trà DILVANG buổi tối #Shorts\nTHẺ: tra dilvang, song khoe\n---\nMô tả Shorts AI' }] });
  if (u.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) { const m = JSON.parse(init.body); ups.push({ m, at: init.headers.Authorization }); return new Response('', { headers: { location: 'https://up.test/session1' } }); }
  if (u === 'https://up.test/session1') { ups.push({ body: await new Response(init.body).text() }); return JR({ id: 'YTV1', status: { privacyStatus: 'private' } }); }
  if (u.includes('thucduonglanh.vn/chat-kb.txt')) return new Response('TÀI LIỆU '.repeat(400));
  if (u.startsWith('https://www.googleapis.com/youtube/v3/')) {
    const at = String(init.headers.Authorization || '').replace('Bearer ', ''), mine = CHT[at]; if (!mine) return JR({ error: { message: 'no auth' } }, 401);
    if (u.includes('/channels?')) return JR({ items: [{ id: mine, snippet: { title: mine === CH ? 'Thực Dưỡng Lành' : 'Trà Đỉnh' } }] });
    if (u.includes('/commentThreads?')) { const want = new URL(u).searchParams.get('allThreadsRelatedToChannelId'); if (want !== mine) return JR({ error: { message: 'sai kênh' } }, 403); return JR({ items: want === CH ? threads : threads2 }); }
    if (u.includes('/videos?')) return JR({ items: [{ snippet: { title: 'Trà DILVANG pha thế nào' } }] });
    if (u.includes('/comments/setModerationStatus?')) { held.push(new URL(u).searchParams.get('id')); return new Response(null, { status: 204 }); }
    if (u.includes('/comments?')) { posted.push(Object.assign({ by: mine }, JSON.parse(init.body).snippet)); return JR({ id: 'R' + posted.length }); }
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
ok(v.ok && v.drafts.length === 1 && v.chans[0].title === 'Thực Dưỡng Lành' && /accounts\.google\.com/.test(v.auth), 'CRM: 1 bình luận chờ duyệt, tên kênh, link đăng nhập Google');
ok((await Y.crmYtc(x, admin, { action: 'ytc_send', cid: 'Ug_hoi', text: '' }, log)).ok === false, 'Không gửi câu trống');
r = await Y.crmYtc(x, admin, { action: 'ytc_send', cid: 'Ug_hoi', text: 'Dạ anh/chị nhắn Zalo 0966 326 522 để chuyên viên tư vấn kỹ nha.' }, log);
ok(r.ok && posted.some(p => p.parentId === 'Ug_hoi') && raw.prepare("SELECT status FROM yt_cmts WHERE cid = 'Ug_hoi'").get().status === 'sent', 'Gửi lên YouTube, đánh dấu đã trả lời');

await Y.crmYtc(x, admin, { action: 'ytc_cfg', on: true, mode: 'auto' }, log);
threads = [thread('Ug_khen', 'UCd', 'Video hay quá', 10e3)];
await Y.ytcScan(x);
ok(raw.prepare("SELECT status FROM yt_cmts WHERE cid = 'Ug_khen'").get().status === 'draft', 'Tự gửi nhưng chưa soạn được câu (không có AI) → vẫn để chờ duyệt, không gửi câu trống');
ok((await Y.crmYtc(x, admin, { action: 'ytc_skip', cid: 'Ug_khen' }, log)).ok && raw.prepare("SELECT status FROM yt_cmts WHERE cid = 'Ug_khen'").get().status === 'skip', 'Bỏ qua được');
ok((await Y.crmYtc(x, admin, { action: 'ytc_app', id: 'sai', secret: 'x' }, log)).ok === false, 'Client ID sai dạng thì báo');

// --- nhiều kênh: nối thêm kênh thứ 2 qua đường dẫn đăng nhập Google
await Y.crmYtc(x, admin, { action: 'ytc_cfg', on: true, mode: 'approve' }, log);
ok((await Y.ytcChans(x)).length === 1 && !raw.prepare("SELECT v FROM kv WHERE k = 'ytc_tok'").get(), 'Kênh cũ (1 kênh) tự chuyển sang danh sách nhiều kênh');
const st = raw.prepare("SELECT k FROM kv WHERE k LIKE 'ytc_st_%'").get().k.slice(7);
const cb = await Y.ytRoute(x, null, '/yt/cb', new URL('https://api.thucduonglanh.vn/yt/cb?state=' + st + '&code=C2'));
ok(/Đã nối kênh Trà Đỉnh/.test(await cb.text()) && (await Y.ytcChans(x)).length === 2, 'Nối thêm kênh thứ 2 → danh sách có 2 kênh');
raw.prepare("UPDATE kv SET v = json_replace(v, '$[1].at', ?) WHERE k = 'ytc_chans'").run(now - 3600e3);
threads = [thread('Ug_k1', 'UCe', 'Mua ở đâu ạ?', 20e3)]; threads2 = [thread('Ug_k2', 'UCf', 'Trà này pha mấy phút?', 20e3)];
r = await Y.ytcScan(x);
const R2 = Object.fromEntries(raw.prepare('SELECT cid, ch, status FROM yt_cmts').all().map(z => [z.cid, z]));
ok(r.n === 2 && R2.Ug_k1.ch === CH && R2.Ug_k2.ch === CH2, 'Mỗi kênh đọc bằng mã của kênh đó, bình luận ghi đúng kênh');
ok(tg.some(t => /\[Trà Đỉnh\]/.test(t.text)), 'Telegram ghi tên kênh khi có nhiều kênh');
await Y.crmYtc(x, admin, { action: 'ytc_send', cid: 'Ug_k2', text: 'Dạ pha 5–7 phút ạ.' }, log);
ok(posted.some(p => p.parentId === 'Ug_k2' && p.by === CH2), 'Trả lời bằng đúng kênh có bình luận');
const v2 = await Y.crmYtc(x, admin, { action: 'ytc_view' }, log);
ok(v2.chans.length === 2 && v2.chans.every(c => !('rt' in c)) && v2.chans[1].last, 'CRM thấy 2 kênh, lần đọc cuối từng kênh, không lộ mã');
await Y.crmYtc(x, admin, { action: 'ytc_ch', ch: CH2, on: false }, log);
threads2 = [thread('Ug_k3', 'UCg', 'Có ship không?', 10e3)];
await Y.ytcScan(x); ok(!raw.prepare("SELECT cid FROM yt_cmts WHERE cid = 'Ug_k3'").get(), 'Tắt kênh thì không đọc kênh đó');
ok((await Y.crmYtc(x, { name: 'Hà', role: 'Marketing', level: 0 }, { action: 'ytc_del', ch: CH2 }, log)).ok === false, 'Marketing không gỡ được kênh');
await Y.crmYtc(x, admin, { action: 'ytc_del', ch: CH2 }, log); ok((await Y.ytcChans(x)).length === 1, 'Quản trị gỡ được 1 kênh, kênh kia giữ nguyên');
// 🎬 đăng Shorts (vpost.js)
const V = await import('file://' + ROOT + '/api/src/vpost.js');
x.env.ANTHROPIC_API_KEY = 'test';
const mk = { name: 'Hà', role: 'Marketing', level: 0 }, nowD = new Date(Date.now() + 7 * 3600e3 - 60e3).toISOString();
let vr = await V.crmVp(x, mk, { action: 'vp_add', plat: 'yt', link: 'https://drive.google.com/file/d/PUB222222222222222222222/view', note: 'Pha trà DILVANG buổi tối', acc: CH, day: nowD.slice(0, 10), slot: nowD.slice(11, 16) }, log);
const yr = () => raw.prepare('SELECT * FROM v_posts WHERE id = ?').get(vr.id);
ok(vr.ok && yr().title === 'Pha trà DILVANG buổi tối #Shorts' && yr().tags === 'tra dilvang, song khoe' && yr().text === 'Mô tả Shorts AI', 'Shorts: trợ lý soạn tiêu đề + thẻ + mô tả');
await V.crmVp(x, mk, { action: 'vp_save', plat: 'yt', id: vr.id, title: yr().title, text: yr().text, tags: yr().tags, day: nowD.slice(0, 10), slot: nowD.slice(11, 16) }, log);
await V.vpTick(x, 'yt');
ok(ups.length === 2 && ups[0].at === 'Bearer AT' && ups[0].m.snippet.title === 'Pha trà DILVANG buổi tối #Shorts' && ups[0].m.snippet.tags.length === 2 && ups[0].m.status.privacyStatus === 'public' && ups[1].body === 'VIDEO', 'Tới giờ: tải video từ Drive lên đúng kênh (resumable), tiêu đề + thẻ đã duyệt');
ok(yr().status === 'sent' && yr().post_id === 'YTV1' && /Riêng tư/.test(yr().err), 'Đã đăng; YouTube để Riêng tư thì CRM nhắc cách mở Công khai');
console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ Tất cả đúng');
process.exit(bad ? 1 : 0);
