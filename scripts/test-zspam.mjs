// 🚫 Thử chống tin rác nhóm Zalo (06/12/2026): nhận tin rác ở chương trình Zalo (zalo-bot/bot.js) + máy chủ quyết định chặn / không chào lại (api/src/zbot.js).
// Chạy: node scripts/test-zspam.mjs (cần cd api && npm install, python3 build.py trước). SQLite trong máy, AI + Telegram giả.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

const ok = (c, m) => { if (!c) { console.error('❌', m); process.exitCode = 1; } else console.log('✅', m); };

/* ---------------- 1) bot.js: spamKind (cắt đoạn mã ra chạy riêng, không đăng nhập Zalo) */
const src = readFileSync(new URL('../zalo-bot/bot.js', import.meta.url), 'utf8');
const part = src.slice(src.indexOf('const JOINED = {}'), src.indexOf('async function onSpam'));
const B = new Function(part + '\nreturn { JOINED, GONE, SPAMMED, RECENT, spamKind, stayed };')();
let n = 0;
const msg = (uid, content, extra) => Object.assign({ uidFrom: uid, msgId: String(++n), cliMsgId: 'c' + n, content, dName: 'Người ' + uid }, extra || {});
const kind = (uid, text, extra) => B.spamKind('g1', msg(uid, text, extra), typeof text === 'string' ? text : '');

B.JOINED['g1:new'] = Date.now() - 60e3; // vừa vào nhóm 1 phút
ok(kind('new', 'Chào cả nhà, em mới vào ạ') === '', 'người mới chào hỏi bình thường: không phải tin rác');
ok(kind('new', 'Xem cách làm ở thucduonglanh.vn/san-pham/ nhé') === '', 'link thucduonglanh.vn không tính');
ok(kind('new', 'Mời cả nhà ghé shop em: https://abc-shop.xyz/sale') === 'link', 'người mới gửi link lạ → link');
B.SPAMMED['g1:new'] = Date.now();
ok(kind('new', 'tin thường') === 'again', 'sau khi bị coi là tin rác: mọi tin trong 10 phút đều ẩn');
ok(kind('old', 'Hôm qua em xem video này hay lắm https://youtube.com/watch?v=1') === '', 'thành viên cũ gửi link thường: không chặn');
ok(kind('old', 'Vào nhóm này nhận quà nè https://zalo.me/g/abcxyz') === 'invite', 'link mời sang nhóm Zalo khác → invite (cả thành viên cũ)');
B.JOINED['g1:ad'] = Date.now();
ok(kind('ad', 'Hỗ trợ vay tiền nhanh không thế chấp, giải ngân trong ngày, lh em') === 'ad', 'người mới gửi quảng cáo vay tiền → ad');
ok(kind('old2', 'Bên em hỗ trợ vay tiền nhanh') === '', 'thành viên cũ nhắc chữ "vay tiền" không kèm link: không chặn');
ok(kind('old2', 'Nhà cái uy tín nạp 100k tặng 100k tại vip88.bet') === 'ad', 'thành viên cũ: quảng cáo + link → ad');
B.JOINED['g1:card'] = Date.now();
ok(kind('card', { title: 'Nguyễn A', action: 'recommened.user', params: '{}' }, { msgType: 'chat.recommended' }) === 'card', 'người mới gửi danh thiếp → card');
ok(kind('card2', { title: 'Món ngon', href: 'https://shopee.vn/x', action: 'recommened.link' }) === '', 'thành viên cũ gửi thẻ link: không chặn');
const rep = 'Cả nhà ơi ủng hộ em một like nhé, cảm ơn nhiều ạ';
kind('rp', rep); kind('rp', rep);
ok(kind('rp', rep) === 'flood', 'gửi lại cùng 1 tin 3 lần trong 10 phút → flood');
B.JOINED['g1:pic'] = Date.now();
let k = ''; for (let i = 0; i < 6; i++) k = kind('pic', '');
ok(k === 'flood', 'người mới gửi dồn 6 tin (ảnh) trong 2 phút → flood');
let k2 = ''; for (let i = 0; i < 6; i++) k2 = kind('oldpic', '');
ok(k2 === '', 'thành viên cũ gửi 6 ảnh liền (khoe mâm cơm): không chặn');
B.JOINED['g1:left'] = Date.now() - 5e3; B.GONE['g1:left'] = Date.now();
ok(!B.stayed('g1', 'left') && B.stayed('g1', 'new'), 'người vào rồi rời: không còn trong danh sách chờ chào');
B.JOINED['g1:left'] = Date.now() + 1;
ok(B.stayed('g1', 'left'), 'rời rồi vào lại: tính là đang ở nhóm');

/* ---------------- 2) zbot.js: máy chủ */
const sq = new DatabaseSync(':memory:');
const D1 = { prepare(sql) { return { _a: [], bind(...a) { this._a = a.map(v => v === undefined ? null : typeof v === 'boolean' ? Number(v) : v); return this; },
  async all() { return { results: sq.prepare(sql).all(...this._a) }; }, async first() { return sq.prepare(sql).get(...this._a) || null; }, async run() { const r = sq.prepare(sql).run(...this._a); return { meta: { changes: r.changes } }; } }; } };
sq.exec("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE customers (phone TEXT, community TEXT); CREATE TABLE leads (rid INTEGER PRIMARY KEY, phone TEXT, note TEXT)");
const KB = readFileSync(new URL('../dist/chat-kb.txt', import.meta.url), 'utf8'), tg = [];
let aiN = 0;
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes('chat-kb.txt')) return new Response(KB);
  if (url.includes('api.telegram.org')) { tg.push(JSON.parse(init.body).text); return new Response('{"ok":true}'); }
  if (url.includes('anthropic.com')) {
    const body = JSON.parse(init.body); aiN++;
    const names = [...body.messages[0].content.matchAll(/@([^,(.\n]+?)(?= \(|,|\.\n)/g)].map(m => m[1].trim());
    const text = 'Chào buổi tối ' + names.map(s => '@' + s).join(', ') + '! Chào mừng anh/chị vào nhóm.';
    return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { 'content-type': 'application/json' } });
  }
  throw new Error('unexpected fetch ' + url);
};
const env = { DB: D1, ANTHROPIC_API_KEY: 'x', ZBOT_KEY: 'k', TELEGRAM_TOKEN: 't', TELEGRAM_CHAT_IDS: '1' };
const later = []; const x = { db: D1, env, later: p => later.push(p) };
const Z = await import('../api/src/zbot.js');
await Z.zbotSchema(D1);
await D1.prepare("INSERT INTO kv (k, v) VALUES ('zb_status', ?)").bind(JSON.stringify({ at: Date.now(), groups: [{ id: 'g1', name: 'Sống khoẻ cùng Thực Dưỡng Lành' }] })).run();
await D1.prepare("INSERT INTO kv (k, v) VALUES ('zb_cfg', ?)").bind(JSON.stringify({ groups: ['g1'] })).run();
const ev = (e, o) => Z.zbot(x, Object.assign({ key: 'k', ev: e, gid: 'g1' }, o));
const flush = async () => { await Promise.all(later.splice(0)); };

let r = await ev('poll', { me: { uid: 'bot' }, groups: [{ id: 'g1', name: 'Sống khoẻ cùng Thực Dưỡng Lành' }] });
ok(r.cfg.spam === true && r.cfg.spamKick === true, 'cài đặt mặc định: bật ẩn tin rác + chặn');

r = await ev('join', { members: [{ uid: 'u1', name: 'Kiet Ank' }] });
ok(r.text && r.text.includes('@Kiet Ank') && r.mentions.length === 1, 'người mới vào lần đầu: được chào');
r = await ev('join', { members: [{ uid: 'u1', name: 'Kiet Ank' }] });
ok(!r.text, 'vào lại trong 30 ngày: không chào lại');

// người mới vào gửi tin rác → chặn
r = await ev('spam', { uid: 'u1', name: 'Kiet Ank', kind: 'link', text: 'https://abc.xyz', isNew: 1 });
ok(r.kick === true, 'người mới gửi link lạ → máy chủ bảo chặn');
await ev('spam_ok', { uid: 'u1', name: 'Kiet Ank', kind: 'link', text: 'https://abc.xyz', del: 3, kick: 1, removed: 1, blocked: 1 }); await flush();
ok(tg.length === 1 && /TIN RÁC/.test(tg[0]) && /ẩn 3 tin/.test(tg[0]) && /bỏ chặn/.test(tg[0]), 'Telegram báo đã ẩn 3 tin + chặn + cách bỏ chặn');
ok(sq.prepare("SELECT blocked FROM zb_users WHERE uid = 'u1'").get().blocked > 0, 'ghi lại đã chặn');
ok(sq.prepare("SELECT count(*) n FROM zb_log WHERE kind = 'spam'").get().n === 1, 'nhật ký CRM có dòng 🚫 Tin rác');
await ev('spam_ok', { uid: 'u1', name: 'Kiet Ank', kind: 'link', del: 1 }); await flush();
ok(tg.length === 1, 'cùng người trong 30 phút: không báo Telegram lặp');

// thành viên cũ, lần đầu gửi lặp tin → chỉ ẩn; lần 2 → chặn
sq.exec("INSERT INTO zb_users (uid, zname, at, joined, gid) VALUES ('u2', 'Cô Lan', 0, " + (Date.now() - 40 * 86400e3) + ", 'g1')");
r = await ev('spam', { uid: 'u2', name: 'Cô Lan', kind: 'flood', isNew: 0 });
ok(r.kick === false, 'thành viên cũ lần đầu gửi lặp: chỉ ẩn, không chặn');
r = await ev('spam', { uid: 'u2', name: 'Cô Lan', kind: 'flood', isNew: 0 });
ok(r.kick === true, 'tái phạm trong 30 ngày → chặn');
// khách đã để số trên web: không bao giờ chặn
sq.exec("INSERT INTO zb_users (uid, phone, zname, at, joined, gid) VALUES ('u3', '0912345678', 'Chị Hoa', 0, " + Date.now() + ", 'g1')");
r = await ev('spam', { uid: 'u3', name: 'Chị Hoa', kind: 'link', isNew: 1 });
ok(r.kick === false && r.known === true, 'khách đã để số: chỉ ẩn tin, không chặn');
// link mời nhóm khác: chặn ngay cả thành viên cũ
sq.exec("INSERT INTO zb_users (uid, zname, at, joined, gid) VALUES ('u4', 'Anh Nam', 0, " + (Date.now() - 90 * 86400e3) + ", 'g1')");
r = await ev('spam', { uid: 'u4', name: 'Anh Nam', kind: 'invite', isNew: 0 });
ok(r.kick === true, 'link mời sang nhóm khác: chặn ngay');

// người từng gửi tin rác (chưa chặn được) vào lại → chặn, không chào
sq.exec("INSERT INTO zb_users (uid, zname, at, joined, gid, spam, spam_at, welc) VALUES ('u5', 'Spam Bot', 0, 0, 'g1', 1, " + Date.now() + ", 0)");
r = await ev('join', { members: [{ uid: 'u5', name: 'Spam Bot' }, { uid: 'u6', name: 'Bác Minh' }] });
ok(r.kick.includes('u5') && r.text && !r.text.includes('Spam Bot') && r.text.includes('@Bác Minh') && r.mentions.length === 1, 'người từng gửi tin rác vào lại: chặn, chỉ chào người kia');

// tắt chặn ở CRM → chỉ ẩn
await D1.prepare("UPDATE kv SET v = ? WHERE k = 'zb_cfg'").bind(JSON.stringify({ groups: ['g1'], spamKick: false })).run();
r = await ev('spam', { uid: 'u7', name: 'Lạ', kind: 'link', isNew: 1 });
ok(r.kick === false, 'tắt "Chặn người gửi tin rác": chỉ ẩn');
await D1.prepare("UPDATE kv SET v = ? WHERE k = 'zb_cfg'").bind(JSON.stringify({ groups: ['g1'] })).run();

// vào ra liên tục: lần 3 → chặn
r = await ev('join', { members: [{ uid: 'u8', name: 'Hop' }] });
for (let i = 1; i <= 3; i++) {
  sq.exec("UPDATE zb_users SET joined = " + (Date.now() - 2 * 60e3) + " WHERE uid = 'u8'");
  r = await ev('leave', { members: [{ uid: 'u8', name: 'Hop' }] });
  if (i < 3) ok(!r.kick.length, 'vào ra lần ' + i + ': chưa chặn');
}
ok(r.kick.includes('u8'), 'vào ra lần 3 trong 30 phút mỗi lần → chặn');
sq.exec("UPDATE zb_users SET joined = " + (Date.now() - 2 * 3600e3) + " WHERE uid = 'u6'");
r = await ev('leave', { members: [{ uid: 'u6', name: 'Bác Minh' }] });
ok(!r.kick.length && sq.prepare("SELECT hops FROM zb_users WHERE uid = 'u6'").get().hops === 0, 'ở nhóm 2 tiếng rồi rời: bình thường');
r = await ev('leave', { removed: 1, members: [{ uid: 'u9', name: 'Không có' }] });
ok(r.ok && !r.kick.length, 'người lạ không có trong dữ liệu rời nhóm: không lỗi');
