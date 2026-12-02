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
const vPub = [], dIds = { PUB111111111111111111111: 1 };
const dmSent = [], CV = { B1: [] }, MS = {}; let dmDeny = false;
const aiAsk = [], ACC = { C1: 'B1', C2: 'B2' }, AT = {}, RT = {}, tg = [], replied = [], hidden = [], calls = [], published = [];
let cm = { B1: [], B2: [] }, refreshN = 0;
const cmt = (id, text, ago, o) => Object.assign({ comment_id: id, text, create_time: sec(now - ago), owner: false, display_name: 'Chị ' + id, username: 'u' + id }, o || {});
globalThis.fetch = async (url, init) => {
  const u = new URL(String(url)), p = u.pathname.replace('/open_api/v1.3/', ''), b = init && init.body ? JSON.parse(init.body) : {}, tok = init && init.headers && init.headers['Access-Token'];
  if (u.host === 'api.telegram.org') { tg.push(b); return JR({ ok: true }); }
  if (u.host === 'thucduonglanh.vn' && u.pathname === '/anh-zalo.json') return JR([{ url: 'https://thucduonglanh.vn/assets/uploads/to.jpg', alt: 'Ảnh quá to' }, { url: 'https://thucduonglanh.vn/assets/uploads/tra.jpg', alt: 'Ấm trà DILVANG buổi tối', tt: 1 }, { url: 'https://thucduonglanh.vn/assets/uploads/bep.jpg', alt: 'Bếp nhà', tt: 1 }]);
  if (u.host === 'thucduonglanh.vn') return new Response('TÀI LIỆU '.repeat(400));
  if (u.host === 'drive.usercontent.google.com') return dIds[u.searchParams.get('id')] ? new Response('VIDEOBYTES', { status: init && init.headers && init.headers.Range ? 206 : 200, headers: { 'content-type': 'video/mp4', 'content-length': '10' } }) : new Response('<html>login</html>', { headers: { 'content-type': 'text/html' } });
  if (u.host === 'api.anthropic.com' && /chữ đăng kèm 1 VIDEO/.test(init.body)) return JR({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: 'text', text: '---\nTối nay pha trà cùng em nha 🌿\n#thucduonglanh #songkhoe' }] });
  if (u.host === 'api.anthropic.com' && /nhắn tin riêng với khách trên TikTok/.test(init.body)) return JR({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: 'text', text: 'Dạ trà uống buổi tối được ạ, mình xem thử nha [[sp:dilvang]]' + (/muốn đổi trả đơn/.test(init.body) ? ' [[zalo]]' : '') }] });
  if (u.host === 'api.anthropic.com') { aiAsk.push(JSON.parse(init.body)); return JR({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: 'text', text: 'CHỦ ĐỀ: Trà DILVANG cho giấc ngủ buổi tối\nTIÊU ĐỀ: Uống trà buổi tối có mất ngủ không?\nNHÓM KHÁCH: Dân văn phòng\nẢNH: 1, 2\n---\nTối nay pha 1 ấm trà nhé 🌿\n#thucduonglanh #songkhoe' }] }); }
  if (u.host !== 'tt.test') throw new Error('fetch thật bị chặn: ' + u);
  calls.push(p);
  if (p === 'tt_user/oauth2/token/') { const bid = ACC[b.auth_code]; if (!bid || b.redirect_uri !== 'https://api.thucduonglanh.vn/tt/cb/') return JR({ code: 40001, message: 'bad code' }); AT[bid] = 'AT_' + bid; RT[bid] = 'RT_' + bid + '_0'; return OK({ access_token: AT[bid], refresh_token: RT[bid], open_id: bid, expires_in: 86400 }); }
  if (p === 'tt_user/oauth2/refresh_token/') { const bid = Object.keys(RT).find(k => RT[k] === b.refresh_token); if (!bid) return JR({ code: 40102, message: 'refresh token invalid' }); refreshN++; AT[bid] = 'AT_' + bid + '_' + refreshN; RT[bid] = 'RT_' + bid + '_' + refreshN; return OK({ access_token: AT[bid], refresh_token: RT[bid], open_id: bid, expires_in: 86400 }); }
  const bid = u.searchParams.get('business_id') || b.business_id;
  if (!tok || AT[bid] !== tok) return JR({ code: 40105, message: 'access token invalid' });
  if (/^business\/message\//.test(p) && dmDeny) return JR({ code: 40001, message: 'No permission to operate business messaging' });
  if (p === 'business/message/conversation/list/') return OK({ conversations: u.searchParams.get('conversation_type') === 'SINGLE' ? CV[bid] || [] : [] });
  if (p === 'business/message/content/list/') return OK({ messages: MS[u.searchParams.get('conversation_id')] || [] });
  if (p === 'business/message/send/') { dmSent.push(b); return OK({ message: { message_id: 'MM' + dmSent.length } }); }
  if (p === 'business/get/') return OK({ display_name: bid === 'B1' ? 'Thực Dưỡng Lành' : 'Trà DILVANG', username: bid === 'B1' ? 'thucduonglanh' : 'dilvang' });
  if (p === 'business/video/publish/') { vPub.push(b); return OK({ share_id: 'v_pub~' + vPub.length }); }
  if (p === 'business/photo/publish/') { published.push(b); return OK({ share_id: 'p_pub~' + published.length }); }
  if (p === 'business/publish/status/') return OK({ status: 'PUBLISH_COMPLETE', post_ids: ['POST' + u.searchParams.get('publish_id').split('~')[1]] });
  if (p === 'business/video/list/' && /video_views/.test(u.searchParams.get('fields') || '')) return OK({ videos: [{ item_id: 'POST1', video_views: 1500, likes: 40, comments: 6, shares: 3 }] });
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

// 8) 📝 đăng bài (ttp.js)
const P = await import('file://' + ROOT + '/api/src/ttp.js');
RT.B1 = (await T.ttcAccs(x))[0].rt; // nối lại sau mục 7
raw.prepare("DELETE FROM kv WHERE k LIKE 'ttc_err_%'").run();
ok((await P.crmTtp(x, mkt, { action: 'ttp_cfg', on: true }, log)).ok === false, 'Marketing không đổi cài đặt đăng bài');
const vn = new Date(Date.now() + 7 * 3600e3 - 5 * 60e3), day = vn.toISOString().slice(0, 10).replace(/-/g, ''), slot = vn.toISOString().slice(11, 16);
await P.crmTtp(x, admin, { action: 'ttp_cfg', on: true, slots: slot, mode: 'approve' }, log);
await P.crmTtp(x, admin, { action: 'ttp_view' }, log); // tạo bảng
const img = 'https://thucduonglanh.vn/assets/uploads/a.jpg';
raw.prepare("INSERT INTO tt_posts (id, bid, day, slot, topic, title, text, imgs, status, at, funnel) VALUES (?, 'B1', ?, ?, 'Trà DILVANG buổi tối', 'Uống trà buổi tối có mất ngủ?', 'Bài AI viết', ?, 'draft', ?, 'MOFU')").run('B1_' + day + '_' + slot.replace(':', ''), day, slot, JSON.stringify([img]), Date.now());
raw.prepare("INSERT INTO tt_posts (id, bid, day, slot, topic, text, imgs, status, at) VALUES ('noimg', 'B1', ?, '23:59', 'Bài thiếu ảnh', 'x', '[]', 'draft', ?)").run(day, Date.now());
const pid = 'B1_' + day + '_' + slot.replace(':', '');
await P.ttpTick(x);
ok(!published.length, 'Chờ duyệt: chưa duyệt thì tới giờ không đăng');
ok((await P.crmTtp(x, mkt, { action: 'ttp_save', id: 'noimg', text: 'x' }, log)).ok === false, 'Bài chưa có ảnh thì không duyệt được');
r = await P.crmTtp(x, mkt, { action: 'ttp_save', id: pid, title: 'Uống trà buổi tối có mất ngủ?', text: 'Bài nhân sự sửa lại' }, log);
ok(r.ok && raw.prepare('SELECT status FROM tt_posts WHERE id = ?').get(pid).status === 'ok' && /Bài nhân sự sửa lại/.test(raw.prepare("SELECT v FROM kv WHERE k = 'ed_tt-bai'").get().v), 'Marketing duyệt + sửa → trợ lý học bản sửa');
await P.ttpTick(x);
const pb = published[0] || {};
ok(published.length === 1 && pb.business_id === 'B1' && pb.photo_images[0] === img && pb.post_info.caption === 'Bài nhân sự sửa lại' && pb.post_info.privacy_level === 'PUBLIC_TO_EVERYONE', 'Tới giờ: đăng bài ảnh đúng tài khoản, đúng ảnh, đúng chữ đã duyệt');
ok(pb.post_info.is_brand_organic === false, 'Bài không bán hàng: không gắn nhãn quảng bá');
await P.ttpTick(x);
const row = raw.prepare('SELECT status, post_id FROM tt_posts WHERE id = ?').get(pid);
ok(row.status === 'sent' && row.post_id === 'POST1', 'Theo dõi trạng thái: TikTok xong → Đã đăng, có mã bài');
raw.prepare("DELETE FROM kv WHERE k LIKE 'ttp_eng_%'").run(); await P.ttpTick(x);
const eg = raw.prepare('SELECT eng_view, eng_like, eng_cmt, eng_share FROM tt_posts WHERE id = ?').get(pid);
ok(new Date(Date.now() + 7 * 3600e3).getUTCHours() < 9 || (eg.eng_view === 1500 && eg.eng_like === 40 && eg.eng_share === 3), 'Đọc số đo bài đã đăng (lượt xem, thích, chia sẻ)');
ok((await P.crmTtp(x, admin, { action: 'ttp_save', id: pid, text: 'sửa' }, log)).ok === false, 'Bài đã đăng không sửa được nữa');
const pv = await P.crmTtp(x, mkt, { action: 'ttp_view' }, log);
ok(pv.ok && pv.posts.some(p => p.id === pid && p.acc.startsWith('Thực Dưỡng Lành')), 'CRM thấy danh sách bài + tên tài khoản');
x.env.ANTHROPIC_API_KEY = 'test';
const w = await P.ttpWrite(x, (await T.ttcAccs(x))[0], day, '23:58', '', 'Hà');
const wr = raw.prepare('SELECT * FROM tt_posts WHERE id = ?').get(w.id);
ok(wr.topic === 'Trà DILVANG cho giấc ngủ buổi tối' && wr.title === 'Uống trà buổi tối có mất ngủ không?' && /#thucduonglanh/.test(wr.text) && wr.status === 'draft', 'AI soạn bài: đọc đúng chủ đề, tiêu đề, mô tả, chờ duyệt');
ok(JSON.stringify(JSON.parse(wr.imgs)) === JSON.stringify(['https://thucduonglanh.vn/assets/uploads/tra.jpg', 'https://thucduonglanh.vn/assets/uploads/bep.jpg']) && !/Ảnh quá to/.test(aiAsk[0].messages[0].content), 'Chỉ đưa AI ảnh đạt chuẩn TikTok (bỏ ảnh quá to), lấy đúng ảnh AI chọn');
ok(/Bài nhân sự sửa lại/.test(aiAsk[0].messages[0].content) && /TikTok/.test(aiAsk[0].messages[0].content), 'Lời dặn AI có bài nhân sự đã sửa (học theo)');
// 9) 💬 tin nhắn riêng (ttm.js)
const M = await import('file://' + ROOT + '/api/src/ttm.js');
const msg = (t, ago, o) => Object.assign({ message_id: 'm' + Math.random(), timestamp: now - ago, from_user: { role: 'PERSONAL_ACCOUNT' }, message_tag: { source: 'APP' }, sender: 'mai.nguyen', message_type: 'TEXT', text: { body: t } }, o || {});
const shop = (t, ago, src) => msg(t, ago, { from_user: { role: 'BUSINESS_ACCOUNT' }, message_tag: { source: src || 'APP' }, sender: 'thucduonglanh' });
CV.B1 = [{ conversation_id: 'K1+a==', update_time: now - 50e3 }, { conversation_id: 'K2', update_time: now - 40e3 }, { conversation_id: 'K3', update_time: now - 30e3 }, { conversation_id: 'K4', update_time: now - 5 * 3600e3 }];
MS['K1+a=='] = [msg('Chào shop', 70e3), msg('Trà DILVANG uống buổi tối được không ạ?', 50e3)];
MS.K2 = [msg('Tư vấn giúp mình, số mình 0987 654 321', 40e3, { sender: 'lan.tran' })];
MS.K3 = [msg('Còn hàng không shop?', 35e3, { sender: 'hoa' }), shop('Dạ còn ạ, chị cần mấy hộp?', 30e3)];
MS.K4 = [msg('Tin cũ trước lúc nối', 5 * 3600e3)];
await M.ttmTick(x);
const D = Object.fromEntries(raw.prepare('SELECT conv, status, phone, name, pause FROM tt_dms').all().map(z => [z.conv, z]));
const s1 = dmSent.find(z => z.recipient === 'K1+a==');
ok(s1 && s1.recipient_type === 'CONVERSATION' && s1.message_type === 'TEXT' && /Dạ trà uống buổi tối/.test(s1.text.body) && !/\[\[/.test(s1.text.body) && D['K1+a=='].status === 'ok', 'Tin nhắn khách → AI trả lời gộp, gửi đúng hội thoại, bỏ thẻ [[…]]');
ok(D.K2 && D.K2.status === 'lead' && D.K2.phone === '0987654321' && raw.prepare("SELECT channel FROM leads WHERE phone = '0987654321'").get().channel === 'TikTok' && dmSent.some(z => z.recipient === 'K2' && /cảm ơn/.test(z.text.body)), 'Khách gửi số trong tin nhắn → Khách hỏi kênh TikTok + cảm ơn khách');
ok(tg.some(t => /QUA TIN NHẮN TIKTOK/.test(t.text) && /0987654321/.test(t.text)), 'Telegram báo số mới từ tin nhắn TikTok');
ok(D.K3 && D.K3.status === 'human' && D.K3.pause > now && !dmSent.some(z => z.recipient === 'K3'), 'Nhân sự đã trả lời tay trong app → trợ lý nhường, không chen');
ok(!D.K4 && !dmSent.some(z => z.recipient === 'K4'), 'Tin trước lúc nối tài khoản: không trả lời');
let n0 = dmSent.length; raw.prepare("DELETE FROM kv WHERE k = 'ttm_seen_B1'").run(); await M.ttmTick(x);
ok(dmSent.length === n0, 'Đọc lại cùng tin: không trả lời trùng');
MS['K1+a=='].push(shop('Dạ trà uống buổi tối được ạ', 45e3, 'API'), msg('Mình muốn đổi trả đơn hôm trước', 2e3)); CV.B1[0].update_time = now - 2e3;
n0 = tg.length; await M.ttmTick(x);
ok(dmSent.filter(z => z.recipient === 'K1+a==').length === 2 && tg.slice(n0).some(t => /CẦN NGƯỜI THẬT/.test(t.text)), 'Khách nhắn tiếp → trả lời tiếp; câu cần người thật → báo Telegram');
ok((await M.crmTtm(x, sale, { action: 'ttm_view' }, log)).ok === false, 'Sale không mở được tin nhắn TikTok');
await M.crmTtm(x, mkt, { action: 'ttm_cfg', on: true, mode: 'approve' }, log);
CV.B1.push({ conversation_id: 'K5', update_time: now - 1e3 }); MS.K5 = [msg('Giá trà bao nhiêu ạ?', 1e3, { sender: 'binh' })];
n0 = dmSent.length; await M.ttmTick(x);
const k5 = raw.prepare("SELECT status, draft FROM tt_dms WHERE conv = 'K5'").get();
ok(dmSent.length === n0 && k5.status === 'draft' && /Dạ trà/.test(k5.draft), 'Chế độ chờ duyệt: soạn sẵn, chưa gửi');
let mv = await M.crmTtm(x, mkt, { action: 'ttm_view' }, log);
ok(mv.ok && mv.rows[0].conv === 'K5' && mv.rows[0].msgs.length && mv.cfg.mode === 'approve', 'CRM: tin chờ duyệt lên đầu, có lịch sử tin');
r = await M.crmTtm(x, mkt, { action: 'ttm_send', conv: 'K5', text: 'Dạ trà DILVANG 150.000đ / hộp ạ.' }, log);
ok(r.ok && dmSent.some(z => z.recipient === 'K5' && /150.000/.test(z.text.body)) && /150.000/.test(raw.prepare("SELECT v FROM kv WHERE k = 'ed_reply'").get().v), 'Duyệt + sửa → gửi TikTok, trợ lý học bản sửa');
dmDeny = true; raw.prepare("DELETE FROM kv WHERE k = 'ttm_seen_B1'").run(); CV.B1.push({ conversation_id: 'K6', update_time: now }); MS.K6 = [msg('Alo', 500)];
await M.ttmTick(x); const nc = calls.length; await M.ttmTick(x);
mv = await M.crmTtm(x, mkt, { action: 'ttm_view' }, log);
ok(/No permission/.test(mv.errs[0].err) && calls.length === nc, 'TikTok chưa mở quyền tin nhắn → báo lỗi trong CRM, nghỉ 1 tiếng (không gọi mỗi phút)');
dmDeny = false; await M.crmTtm(x, mkt, { action: 'ttm_cfg', on: true, mode: 'auto' }, log);
const A1 = (await T.ttcAccs(x))[0];
ok(await M.ttmDirect(x, A1, { cid: 'c9', text: 'Giá bao nhiêu vậy shop?', author: 'Chị Mai' }) && dmSent.some(z => z.direct_reply && z.direct_reply.comment_reply.comment_id === 'c9' && !z.recipient), 'Bình luận hỏi giá → nhắn riêng cho người bình luận (Comment-to-Message)');
ok(!(await M.ttmDirect(x, A1, { cid: 'c10', text: 'Video hay quá' })), 'Bình luận khen thường: không nhắn riêng');
// 10) 🎬 đăng video TikTok (vpost.js)
const V = await import('file://' + ROOT + '/api/src/vpost.js');
const tmr = new Date(Date.now() + 7 * 3600e3 + 86400e3).toISOString().slice(0, 10);
ok((await V.crmVp(x, sale, { action: 'vp_view', plat: 'tt' }, log)).ok === false, 'Sale không đăng video được');
ok(/link Google Drive/.test((await V.crmVp(x, mkt, { action: 'vp_add', plat: 'tt', link: 'https://youtube.com/x', note: 'Pha trà buổi tối', acc: 'B1', day: tmr, slot: '19:00' }, log)).error), 'Link không phải Drive → báo');
ok(/Bất kỳ ai có đường liên kết/.test((await V.crmVp(x, mkt, { action: 'vp_add', plat: 'tt', link: 'https://drive.google.com/file/d/PRIV11111111111111111111/view', note: 'Pha trà buổi tối', acc: 'B1', day: tmr, slot: '19:00' }, log)).error), 'File Drive chưa chia sẻ công khai → chỉ cách mở chia sẻ');
r = await V.crmVp(x, mkt, { action: 'vp_add', plat: 'tt', link: 'https://drive.google.com/file/d/PUB111111111111111111111/view?usp=sharing', note: 'Chị Thủy pha trà DILVANG buổi tối', acc: 'B1', day: tmr, slot: '19:00' }, log);
const vid = r.id, vr = () => raw.prepare('SELECT * FROM v_posts WHERE id = ?').get(vid);
ok(r.ok && vr().status === 'draft' && /pha trà cùng em/.test(vr().text) && vr().fid === 'PUB111111111111111111111', 'Thêm video: đọc được mã file Drive, trợ lý soạn mô tả, chờ duyệt');
ok((await V.vpRoute(x, new Request('https://a/v/' + vid + '.mp4'), '/v/' + vid + '.mp4')).status === 404, 'Video chưa duyệt: link /v/ không mở (không thành chỗ tải file tự do)');
r = await V.crmVp(x, mkt, { action: 'vp_save', plat: 'tt', id: vid, text: 'Mô tả nhân sự sửa #thucduonglanh', day: new Date(Date.now() + 7 * 3600e3 - 60e3).toISOString().slice(0, 10), slot: new Date(Date.now() + 7 * 3600e3 - 60e3).toISOString().slice(11, 16) }, log);
ok(r.ok && vr().status === 'ok' && /Mô tả nhân sự sửa/.test(raw.prepare("SELECT v FROM kv WHERE k = 'ed_tt-video'").get().v), 'Duyệt + sửa → trợ lý học bản sửa');
await V.vpTick(x, 'tt');
ok(vPub.length === 1 && vPub[0].video_url === 'https://api.thucduonglanh.vn/v/' + vid + '.mp4' && vPub[0].post_info.caption === 'Mô tả nhân sự sửa #thucduonglanh' && vPub[0].post_info.is_branded_content === false && vr().status === 'sending', 'Tới giờ: gửi TikTok link video qua tên miền của mình + mô tả đã duyệt');
const vres = await V.vpRoute(x, new Request('https://a/v/' + vid + '.mp4', { headers: { Range: 'bytes=0-3' } }), '/v/' + vid + '.mp4');
ok(vres.status === 206 && vres.headers.get('content-type') === 'video/mp4' && await vres.text() === 'VIDEOBYTES', 'TikTok kéo video: lấy thẳng từ Drive, giữ Range');
await V.vpTick(x, 'tt');
ok(vr().status === 'sent' && vr().post_id === 'POST1', 'TikTok xử lý xong → Đã đăng, có mã bài');
ok((await V.crmVp(x, mkt, { action: 'vp_save', plat: 'tt', id: vid, text: 'x', day: tmr, slot: '19:00' }, log)).ok === false, 'Video đã đăng không sửa được');
console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ Tất cả đúng');
process.exit(bad ? 1 : 0);
