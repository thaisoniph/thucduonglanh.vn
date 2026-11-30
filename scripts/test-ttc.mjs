// 🎵 Thử Trợ lý TikTok (api/src/ttc.js) trên máy: node scripts/test-ttc.mjs
// D1 giả bằng node:sqlite (schema.sql), TikTok + Telegram giả bằng fetch (env TT_API). Không gọi dịch vụ thật, không có khoá AI (câu trả lời để trống → nhân sự tự viết).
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
const now = Date.now(), sec = t => String(Math.floor(t / 1000));
const JR = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } }), OK = data => JR({ code: 0, message: 'OK', data });
// TikTok giả: 2 tài khoản (mã RT1 → open_id B1, RT2 → B2); mã làm mới đổi sau mỗi lần làm mới
const ACC = { C1: 'B1', C2: 'B2' }, AT = {}, RT = {}, tg = [], replied = [], hidden = [], calls = [];
let cm = { B1: [], B2: [] }, refreshN = 0;
const cmt = (id, text, ago, o) => Object.assign({ comment_id: id, text, create_time: sec(now - ago), owner: false, display_name: 'Chị ' + id, username: 'u' + id }, o || {});
globalThis.fetch = async (url, init) => {
  const u = new URL(String(url)), p = u.pathname.replace('/open_api/v1.3/', ''), b = init && init.body ? JSON.parse(init.body) : {}, tok = init && init.headers && init.headers['Access-Token'];
  if (u.host === 'api.telegram.org') { tg.push(b); return JR({ ok: true }); }
  if (u.host === 'thucduonglanh.vn') return new Response('TÀI LIỆU '.repeat(400));
  if (u.host !== 'tt.test') throw new Error('fetch thật bị chặn: ' + u);
  calls.push(p);
  if (p === 'tt_user/oauth2/token/') { const bid = ACC[b.auth_code]; if (!bid || b.redirect_uri !== 'https://api.thucduonglanh.vn/tt/cb/') return JR({ code: 40001, message: 'bad code' }); AT[bid] = 'AT_' + bid; RT[bid] = 'RT_' + bid + '_0'; return OK({ access_token: AT[bid], refresh_token: RT[bid], open_id: bid, expires_in: 86400 }); }
  if (p === 'tt_user/oauth2/refresh_token/') { const bid = Object.keys(RT).find(k => RT[k] === b.refresh_token); if (!bid) return JR({ code: 40102, message: 'refresh token invalid' }); refreshN++; AT[bid] = 'AT_' + bid + '_' + refreshN; RT[bid] = 'RT_' + bid + '_' + refreshN; return OK({ access_token: AT[bid], refresh_token: RT[bid], open_id: bid, expires_in: 86400 }); }
  const bid = u.searchParams.get('business_id') || b.business_id;
  if (!tok || AT[bid] !== tok) return JR({ code: 40105, message: 'access token invalid' });
  if (p === 'business/get/') return OK({ display_name: bid === 'B1' ? 'Thực Dưỡng Lành' : 'Trà DILVANG', username: bid === 'B1' ? 'thucduonglanh' : 'dilvang' });
  if (p === 'business/video/list/') return OK({ videos: [{ item_id: 'V' + bid, caption: 'Pha trà DILVANG', share_url: 'https://www.tiktok.com/@x/video/V' + bid, comments: cm[bid].length }, { item_id: 'V0', caption: 'cũ', comments: 0 }], has_more: false, cursor: 0 });
  if (p === 'business/comment/list/') return OK({ comments: u.searchParams.get('video_id') === 'V' + bid ? cm[bid] : [], has_more: false, cursor: 0 });
  if (p === 'business/comment/reply/create/') { replied.push(Object.assign({ bid }, b)); return OK({ comment_id: 'R' + replied.length }); }
  if (p === 'business/comment/hide/') { hidden.push(b.comment_id + ':' + b.action); return OK({}); }
  return JR({ code: 40000, message: 'không có ' + p });
};
const x = { env: { DB, TELEGRAM_TOKEN: 't', TELEGRAM_CHAT_IDS: '-1', TT_API: 'https://tt.test/open_api/v1.3/' }, db: DB, later: p => p.catch(() => { }) };
raw.prepare("INSERT INTO users (email, name, role, active, recv, alias, tg) VALUES ('m@x.vn', 'Hà', 'Marketing', 1, 'Có', 'Hà', '555')").run();
const T = await import('file://' + ROOT + '/api/src/ttc.js');
let bad = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) bad++; };
const admin = { email: 'thaisoniph@gmail.com', name: 'Thái Sơn', role: 'Quản trị', level: 3 }, mkt = { name: 'Hà', role: 'Marketing', level: 0 }, sale = { name: 'Lương', role: 'Sale & CSKH', level: 1 }, log = async () => { };

// 1) cài app + link cấp quyền
ok((await T.crmTtc(x, admin, { action: 'ttc_app', id: 'abc', secret: 's' }, log)).ok === false, 'App ID không phải dãy số thì báo');
ok((await T.crmTtc(x, admin, { action: 'ttc_app', id: '7100000000000000001', secret: 's', auth: 'https://evil.com/x' }, log)).ok === false, 'Link cấp quyền không phải tiktok.com thì báo');
ok((await T.crmTtc(x, mkt, { action: 'ttc_app', id: '7100000000000000001', secret: 's' }, log)).ok === false, 'Marketing không cài app được');
await T.crmTtc(x, admin, { action: 'ttc_app', id: '7100000000000000001', secret: 'SECRET', auth: 'https://www.tiktok.com/v2/auth/authorize?client_key=abc&scope=x&response_type=code&redirect_uri=https%3A%2F%2Fapi.thucduonglanh.vn%2Ftt%2Fcb%2F' }, log);
let v = await T.crmTtc(x, admin, { action: 'ttc_view' }, log);
const au = new URL(v.auth), st = au.searchParams.get('state');
ok(v.ok && !v.chans.length && /^[a-f0-9]{24}$/.test(st) && au.searchParams.get('disable_auto_auth') === '1' && au.searchParams.get('client_key') === 'abc', 'Link nối tài khoản = link TikTok + mã chống giả (hex) + disable_auto_auth');
ok(v.app.secret === true && !('SECRET' === v.app.secret), 'CRM không trả lại Secret');
ok((await T.crmTtc(x, sale, { action: 'ttc_view' }, log)).ok === false, 'Sale không mở được');

// 2) nối tài khoản qua /tt/cb/
let r = await T.ttRoute(x, null, '/tt/cb/', new URL('https://api.thucduonglanh.vn/tt/cb/?state=deadbeef&code=C1'));
ok(/hết hạn/.test(await r.text()), 'Mã chống giả sai → báo hết hạn, không nối');
r = await T.ttRoute(x, null, '/tt/cb/', new URL('https://api.thucduonglanh.vn/tt/cb/?state=' + st + '&code=C1'));
ok(/Đã nối Thực Dưỡng Lành \(@thucduonglanh\)/.test(await r.text()), 'Nối tài khoản 1, lấy được tên TikTok');
r = await T.ttRoute(x, null, '/tt/cb/', new URL('https://api.thucduonglanh.vn/tt/cb/?state=' + st + '&code=C1'));
ok(/hết hạn/.test(await r.text()), 'Link nối chỉ dùng được 1 lần');
const L0 = await T.ttcAccs(x); raw.prepare("UPDATE kv SET v = json_replace(v, '$[0].at', ?) WHERE k = 'ttc_accs'").run(now - 3600e3);

// 3) đọc bình luận
cm.B1 = [cmt('c1', 'Trà này bà bầu uống được không ạ?', 60e3), cmt('c2', 'Cho em xin giá, sđt em 0912 345 678', 120e3), cmt('c3', 'Cảm ơn mọi người', 30e3, { owner: true }), cmt('c4', 'Bình luận cũ', 5 * 3600e3), cmt('c5', 'trả lời của khách', 20e3, { parent_comment_id: 'c1' })];
r = await T.ttcScan(x);
const R = Object.fromEntries(raw.prepare('SELECT cid, status, text, bid FROM tt_cmts').all().map(z => [z.cid, z]));
ok(r.n === 2 && !R.c3 && !R.c4 && !R.c5, 'Chỉ lấy bình luận gốc mới của khách (bỏ của chủ tài khoản, trả lời con, bình luận trước lúc nối)');
ok(R.c1 && R.c1.status === 'draft' && R.c1.bid === 'B1', 'Câu hỏi → chờ duyệt, ghi đúng tài khoản');
ok(R.c2.status === 'lead' && !/0912/.test(R.c2.text), 'Bình luận có số → ghi khách, che số trong CRM');
const Ld = raw.prepare("SELECT * FROM leads WHERE phone = '0912345678'").get();
ok(Ld && Ld.channel === 'TikTok', 'Số vào Khách hỏi, kênh TikTok');
ok(hidden.includes('c2:HIDE') && replied.some(z => z.comment_id === 'c2' && z.video_id === 'VB1'), 'Ẩn bình luận có số + trả lời người xem');
ok(tg.some(t => /KHÁCH ĐỂ LẠI SỐ QUA TIKTOK/.test(t.text)) && tg.some(t => t.chat_id == '555' && /TikTok chờ duyệt/.test(t.text)), 'Telegram: báo số mới + báo Marketing có bình luận chờ duyệt');
r = await T.ttcScan(x); ok(r.n === 0, 'Quét lần 2 không trả lời trùng');

// 4) duyệt + gửi
ok((await T.crmTtc(x, admin, { action: 'ttc_send', cid: 'c1', text: '  ' }, log)).ok === false, 'Không gửi câu trống');
r = await T.crmTtc(x, mkt, { action: 'ttc_send', cid: 'c1', text: 'Dạ chị nhắn Zalo 0966 326 522 để chuyên viên tư vấn kỹ nha.' }, log);
ok(r.ok && replied.some(z => z.comment_id === 'c1' && z.business_id === 'B1') && raw.prepare("SELECT status FROM tt_cmts WHERE cid = 'c1'").get().status === 'sent', 'Marketing duyệt + gửi lên TikTok');

// 5) mã 1 ngày hết hạn → tự làm mới, lưu mã làm mới mới
raw.prepare("DELETE FROM kv WHERE k LIKE 'ttc_at_%'").run();
cm.B1.push(cmt('c6', 'Ship về Huế mấy ngày?', 10e3));
await T.ttcScan(x);
ok(refreshN === 1 && (await T.ttcAccs(x))[0].rt === RT.B1 && raw.prepare("SELECT cid FROM tt_cmts WHERE cid = 'c6'").get(), 'Mã hết hạn → tự làm mới, lưu mã làm mới mới, vẫn đọc được');

// 6) tài khoản thứ 2 + tắt / gỡ
v = await T.crmTtc(x, admin, { action: 'ttc_view' }, log);
await T.ttRoute(x, null, '/tt/cb/', new URL('https://api.thucduonglanh.vn/tt/cb/?state=' + new URL(v.auth).searchParams.get('state') + '&code=C2'));
raw.prepare("UPDATE kv SET v = json_replace(v, '$[1].at', ?) WHERE k = 'ttc_accs'").run(now - 3600e3);
cm.B2 = [cmt('d1', 'Trà DILVANG có vị đắng không?', 15e3)];
await T.ttcScan(x);
ok((await T.ttcAccs(x)).length === 2 && raw.prepare("SELECT bid FROM tt_cmts WHERE cid = 'd1'").get().bid === 'B2', 'Tài khoản thứ 2: đọc bằng mã riêng, ghi đúng tài khoản');
ok(tg.some(t => /\[Trà DILVANG/.test(t.text)), 'Telegram ghi tên tài khoản khi có nhiều tài khoản');
await T.crmTtc(x, admin, { action: 'ttc_ch', ch: 'B2', on: false }, log);
cm.B2.push(cmt('d2', 'Mua ở đâu?', 5e3)); await T.ttcScan(x);
ok(!raw.prepare("SELECT cid FROM tt_cmts WHERE cid = 'd2'").get(), 'Tắt tài khoản thì không đọc tài khoản đó');
ok((await T.crmTtc(x, mkt, { action: 'ttc_del', ch: 'B2' }, log)).ok === false, 'Marketing không gỡ được tài khoản');
await T.crmTtc(x, admin, { action: 'ttc_del', ch: 'B2' }, log); ok((await T.ttcAccs(x)).length === 1, 'Quản trị gỡ 1 tài khoản, tài khoản kia giữ nguyên');

// 7) TikTok thu hồi quyền → báo lỗi ở tài khoản, không làm hỏng lượt quét
raw.prepare("DELETE FROM kv WHERE k LIKE 'ttc_at_%'").run(); RT.B1 = 'đã thu hồi';
await T.ttcScan(x);
v = await T.crmTtc(x, admin, { action: 'ttc_view' }, log);
ok(/thu hồi quyền/.test(v.chans[0].err), 'Quyền bị thu hồi → tài khoản hiện ⚠️ hướng dẫn nối lại');
console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ Tất cả đúng');
process.exit(bad ? 1 : 0);
