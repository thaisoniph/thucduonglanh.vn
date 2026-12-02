/* ================================================================ 🎵 Trợ lý TikTok: trả lời bình luận tài khoản TikTok của công ty (30/11/2026, anh Sơn "làm tiếp phần TikTok")
 * Dùng TikTok API for Business → Accounts API (Organic, không phải quảng cáo). Tài liệu: business-api.tiktok.com/portal/docs → Organic API → Accounts API.
 * Kết nối: Quản trị tạo developer app có quyền "TikTok Accounts" (từ 20/03/2026 phải điền Accounts API Access Application Form trước, TikTok duyệt app),
 *   redirect URL https://api.thucduonglanh.vn/tt/cb/ (bắt buộc có / cuối) → dán App ID + Secret + "TikTok account holder authorization URL" vào CRM (kv ttc_app).
 *   ➕ Nối tài khoản: CRM thêm &state=<hex>&disable_auto_auth=1 vào link → chủ tài khoản đồng ý → /tt/cb/?code=… → POST /tt_user/oauth2/token/ → open_id (= business_id).
 *   Mã truy cập sống 1 ngày, mã làm mới 1 năm (mỗi lần làm mới TikTok trả mã làm mới mới → lưu lại). Hết 1 năm: nối lại.
 * kv ttc_accs [{ bid, name, rt, at, by, on }], mã 1 ngày ttc_at_<bid>, lần đọc cuối ttc_last_<bid>, lỗi ttc_err_<bid>, cài đặt ttc_cfg { on, mode } (chờ duyệt / tự gửi).
 * Mỗi 10 phút (7h–22h), từng tài khoản đang bật: /business/video/list/ (10 bài mới nhất) → 5 bài mới nhất có bình luận → /business/comment/list/ (30 mới nhất)
 *   → bình luận gốc mới (không phải của chủ video, sau lúc nối, ≤ 3 ngày) → bảng tt_cmts → AI soạn (draftFor của ytc.js, gác cổng kênh 'tt', mục chi phí 'tt-bl').
 *   Bình luận có số điện thoại → Khách hỏi kênh TikTok + /business/comment/hide/ (ẩn số) + trả lời câu mẫu + Telegram.
 * Trả lời: /business/comment/reply/create/ { business_id, video_id, comment_id, text ≤ 1.200 ký tự }. Giới hạn TikTok: không nêu rõ cho Accounts API; quét ít (≤ 6 lệnh / tài khoản / 10 phút).
 * Đăng bài: ttp.js (02/12/2026). Chưa làm: webhook comment.update (cần đăng ký /business/webhook/update/), tin nhắn riêng: ttm.js (02/12/2026, cần TikTok duyệt bảo mật riêng). */
import { esc, run, all, first, kvGet, kvSet, kvDel, kvJson, normPhone, fmtDate, randHex, CRM_URL, TZ_MS, DAY } from './lib.js';
import { addLead, crmUsers } from './crm.js';
import { telegram, telegramTo } from './google.js';
import { PHONE_RE } from './chat.js';
import { edAdd, edCount } from './edlearn.js';
import { draftFor } from './ytc.js';
import { ttpTick } from './ttp.js';
import { ttmDirect } from './ttm.js';
import { vpTick } from './vpost.js';

let API = 'https://business-api.tiktok.com/open_api/v1.3/';
const CB = 'https://api.thucduonglanh.vn/tt/cb/', PER_TICK = 6, MAX_AGE = 3 * DAY, AI_O = { plat: 'TikTok', ch: 'tt', muc: 'tt-bl' };
const PHONE_REPLY = 'Dạ em đã nhận được số của mình và tạm ẩn bình luận để bảo mật thông tin ạ. Chuyên viên Thực Dưỡng Lành sẽ gọi / nhắn Zalo cho mình sớm nha 💚';
const REVOKED = 'TikTok đã thu hồi quyền (gỡ ứng dụng trong TikTok, quá 1 năm, hoặc đổi quyền app). Quản trị bấm ➕ Nối thêm tài khoản, đăng nhập lại đúng tài khoản này.';
const cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
let ready = false;
const useEnv = x => { if (x.env.TT_API) API = x.env.TT_API; }; // chạy thử trên máy: TikTok giả
export const ttEnv = useEnv;

async function schema(db) {
  if (ready) return;
  await run(db, "CREATE TABLE IF NOT EXISTS tt_cmts (cid TEXT PRIMARY KEY, bid TEXT DEFAULT '', vid TEXT DEFAULT '', vtitle TEXT DEFAULT '', vurl TEXT DEFAULT '', author TEXT DEFAULT '', text TEXT DEFAULT '', at INTEGER, draft TEXT DEFAULT '', reply TEXT DEFAULT '', status TEXT DEFAULT 'new', by_name TEXT DEFAULT '', done_at INTEGER, err TEXT DEFAULT '')");
  await run(db, 'CREATE INDEX IF NOT EXISTS tt_cmts_st ON tt_cmts(status, at)');
  ready = true;
}
const appCfg = async x => Object.assign({ id: '', secret: '', auth: '' }, await kvJson(x.db, 'ttc_app', {}));
export async function ttcAccs(x) { const L = await kvJson(x.db, 'ttc_accs', []); return (Array.isArray(L) ? L : []).filter(a => a && a.bid && a.rt); }
const saveAccs = (x, L) => kvSet(x.db, 'ttc_accs', JSON.stringify(L));
const accOf = (L, bid) => L.find(a => a.bid === bid) || null;
export async function ttcCfg(x) { const c = await kvJson(x.db, 'ttc_cfg', {}) || {}; return { on: c.on !== false, mode: c.mode === 'auto' ? 'auto' : 'approve' }; }

/** Gọi TikTok. TikTok trả HTTP 200 kèm code ≠ 0 khi lỗi → ném lỗi có e.code. */
export async function tt(path, o) {
  const u = new URL(API + path);
  if (o.q) Object.entries(o.q).forEach(([k, v]) => u.searchParams.set(k, typeof v === 'string' ? v : JSON.stringify(v)));
  const h = { 'Content-Type': 'application/json' }; if (o.tok) h['Access-Token'] = o.tok;
  const r = await fetch(u.toString(), { method: o.body ? 'POST' : 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.code !== 0) { const e = new Error('TikTok: ' + cut(j.message || ('lỗi ' + r.status), 250)); e.code = j.code; throw e; }
  return j.data || {};
}
/** Mã 1 ngày của 1 tài khoản; hết thì làm mới bằng mã làm mới (TikTok trả mã làm mới mới → lưu lại vào ttc_accs). */
async function token(x, A) {
  const k = 'ttc_at_' + A.bid, c = await kvJson(x.db, k, null); if (c && c.exp > Date.now()) return c.t;
  const app = await appCfg(x);
  let d; try { d = await tt('tt_user/oauth2/refresh_token/', { body: { client_id: app.id, client_secret: app.secret, grant_type: 'refresh_token', refresh_token: A.rt } }); }
  catch (e) { await kvSet(x.db, 'ttc_err_' + A.bid, REVOKED + ' (' + e.message + ')'); throw e; }
  if (d.refresh_token && d.refresh_token !== A.rt) { const L = await ttcAccs(x), cur = accOf(L, A.bid); if (cur) { cur.rt = d.refresh_token; await saveAccs(x, L); } A.rt = d.refresh_token; }
  await kvSet(x.db, k, JSON.stringify({ t: d.access_token, exp: Date.now() + (Number(d.expires_in) || 86400) * 1000 - 600e3 }), DAY);
  return d.access_token;
}
export const ttA = async (x, A, path, o) => tt(path, Object.assign({}, o, { tok: await token(x, A) }));

/* ---------------------------------------------------------------- nối tài khoản (index.js: /tt/cb/) */
export async function ttRoute(x, req, path, url) {
  if (path !== '/tt/cb/' && path !== '/tt/cb') return null;
  useEnv(x);
  const page = (t, b) => new Response('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + t + '</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px;color:#1f2d24}a{color:#2f7d4f}</style></head><body><h2>' + t + '</h2><p>' + b + '</p><p><a href="' + CRM_URL + '/#tiktok">← Về CRM</a></p></body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  const st = cut(url.searchParams.get('state'), 40), code = url.searchParams.get('code') || url.searchParams.get('auth_code');
  const who = st && /^[a-f0-9]+$/.test(st) ? await kvGet(x.db, 'ttc_st_' + st) : null;
  if (!who) return page('Link đã hết hạn', 'Mở lại CRM và bấm ➕ Nối tài khoản TikTok lần nữa nhé.');
  await kvDel(x.db, 'ttc_st_' + st);
  if (!code) return page('Chưa nối được', 'TikTok báo: ' + esc(url.searchParams.get('error_description') || url.searchParams.get('error') || 'không có mã') + '.');
  const app = await appCfg(x);
  try {
    const d = await tt('tt_user/oauth2/token/', { body: { client_id: app.id, client_secret: app.secret, grant_type: 'authorization_code', auth_code: code, redirect_uri: CB } });
    if (!d.open_id || !d.refresh_token) return page('Chưa nối được', 'TikTok không trả đủ mã. Thử lại, hoặc xem app đã có quyền "TikTok Accounts" chưa.');
    let name = '';
    try { const p = await tt('business/get/', { tok: d.access_token, q: { business_id: d.open_id, fields: ['username', 'display_name'] } }); name = cut(p.display_name || p.username, 100) + (p.username ? ' (@' + cut(p.username, 40) + ')' : ''); } catch (e) { }
    const L = await ttcAccs(x), old = accOf(L, d.open_id); name = name || (old && old.name) || 'TikTok ' + d.open_id.slice(0, 6);
    if (old) Object.assign(old, { rt: d.refresh_token, name }); else L.push({ bid: d.open_id, name, rt: d.refresh_token, at: Date.now(), by: who === '1' ? '' : who, on: true });
    await saveAccs(x, L);
    await kvSet(x.db, 'ttc_at_' + d.open_id, JSON.stringify({ t: d.access_token, exp: Date.now() + (Number(d.expires_in) || 86400) * 1000 - 600e3 }), DAY);
    await kvDel(x.db, 'ttc_err_' + d.open_id);
    return page('✅ ' + (old ? 'Đã nối lại' : 'Đã nối') + ' ' + esc(name), (old ? 'Trợ lý tiếp tục làm việc với tài khoản này.' : 'Trợ lý bắt đầu đọc bình luận mới trong 10 phút tới. Bình luận cũ hơn lúc nối không được trả lời.') + ' Đang nối ' + L.length + ' tài khoản.');
  } catch (e) { return page('Chưa nối được', esc(e.message)); }
}

/* ---------------------------------------------------------------- quét (cron 10 phút, 7h–22h) */
const fans = async x => (await crmUsers(x)).filter(u => u.active && u.tg && (u.level >= 2 || u.role === 'Marketing'));
export async function ttcScan(x) {
  useEnv(x);
  const cfg = await ttcCfg(x), L = (await ttcAccs(x)).filter(a => a.on !== false); if (!L.length || !cfg.on) return { n: 0 };
  await schema(x.db);
  let n = 0, left = 2 * PER_TICK; const drafts = [];
  for (const A of L) {
    if (left <= 0) break;
    try { const r = await scanOne(x, A, cfg, left, drafts); n += r; left -= r; await kvDel(x.db, 'ttc_err_' + A.bid); }
    catch (e) { console.error('ttcScan', A.name, e.message); const old = await kvGet(x.db, 'ttc_err_' + A.bid); if (!old || old.indexOf(REVOKED) < 0) await kvSet(x.db, 'ttc_err_' + A.bid, fmtDate(Date.now(), 'HH:mm dd/MM') + ': ' + cut(e.message, 250)); }
  }
  if (drafts.length) {
    const many = L.length > 1;
    const m = '🎵 <b>' + drafts.length + ' bình luận TikTok chờ duyệt câu trả lời</b>\n' + drafts.slice(0, 3).map(c => '• ' + (many ? '[' + esc(c.chTitle) + '] ' : '') + esc(c.text.slice(0, 120))).join('\n') + '\n👉 ' + CRM_URL + '/#tiktok';
    for (const u of await fans(x)) await telegramTo(x.env, u.tg, m);
  }
  return { n };
}
async function scanOne(x, A, cfg, max, drafts) {
  const v = await ttA(x, A, 'business/video/list/', { q: { business_id: A.bid, fields: ['item_id', 'create_time', 'caption', 'share_url', 'comments'], max_count: 10 } });
  const vids = (v.videos || []).filter(z => Number(z.comments) > 0).slice(0, 5);
  const since = Math.max(A.at || 0, Date.now() - MAX_AGE), fresh = [];
  let seen = 0;
  for (const V of vids) {
    const d = await ttA(x, A, 'business/comment/list/', { q: { business_id: A.bid, video_id: String(V.item_id), sort_field: 'create_time', sort_order: 'desc', max_count: 30, status: 'PUBLIC' } });
    for (const c of d.comments || []) {
      seen++;
      const at = Number(c.create_time) * 1000;
      if (c.parent_comment_id || c.owner || at < since) continue;
      fresh.push({ cid: String(c.comment_id), bid: A.bid, chTitle: A.name, vid: String(V.item_id), vtitle: cut(V.caption, 200), vurl: cut(V.share_url, 300), author: cut(c.display_name || c.username, 80), text: cut(c.text, 1000), at });
    }
  }
  const last = JSON.stringify({ at: Date.now(), n: seen, v: vids.length });
  await kvSet(x.db, 'ttc_last_' + A.bid, last); await kvSet(x.db, 'ttc_last', last);
  if (!fresh.length) return 0;
  const have = new Set((await all(x.db, 'SELECT cid FROM tt_cmts WHERE cid IN (SELECT value FROM json_each(?))', JSON.stringify(fresh.map(c => c.cid)))).map(r => r.cid));
  const todo = fresh.filter(c => !have.has(c.cid)).sort((a, b) => a.at - b.at).slice(0, Math.min(PER_TICK, max)); // cũ trước; còn lại lượt sau làm tiếp
  for (const c of todo) {
    await run(x.db, 'INSERT INTO tt_cmts (cid, bid, vid, vtitle, vurl, author, text, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(cid) DO NOTHING', c.cid, c.bid, c.vid, c.vtitle, c.vurl, c.author, c.text, c.at);
    const pm = c.text.match(PHONE_RE), ph = pm ? normPhone(pm[0]) : '';
    if (/^0\d{9}$/.test(ph)) { await phoneLead(x, A, c, ph); continue; }
    let d = ''; try { d = await draftFor(x, c, AI_O); } catch (e) { console.error('ttc ai', e.message); }
    if (d === '[KHONG]') { await run(x.db, "UPDATE tt_cmts SET status = 'skip', by_name = 'Trợ lý (không cần trả lời)', done_at = ? WHERE cid = ?", Date.now(), c.cid); continue; }
    if (cfg.mode === 'auto' && d) {
      try { await reply(x, A, c, d); await run(x.db, "UPDATE tt_cmts SET draft = ?, reply = ?, status = 'sent', by_name = 'Trợ lý tự gửi', done_at = ? WHERE cid = ?", d, d, Date.now(), c.cid); await ttmDirect(x, A, c); continue; } // 💬 bình luận hỏi mua → nhắn riêng thêm 1 tin (ttm.js)
      catch (e) { await run(x.db, 'UPDATE tt_cmts SET err = ? WHERE cid = ?', cut(e.message, 300), c.cid); }
    }
    await run(x.db, "UPDATE tt_cmts SET draft = ?, status = 'draft' WHERE cid = ?", d, c.cid);
    drafts.push(c);
  }
  return todo.length;
}
const reply = (x, A, c, text) => ttA(x, A, 'business/comment/reply/create/', { body: { business_id: A.bid, video_id: c.vid, comment_id: c.cid, text: cut(text, 1200) } });
async function phoneLead(x, A, c, ph) {
  const ld = await addLead(x, { name: c.author || 'Khách TikTok', phone: ph, channel: 'TikTok', addInterest: true, interest: 'TikTok ' + A.name.slice(0, 40) + ' · ' + c.vtitle.slice(0, 80),
    note: 'Để số trong bình luận TikTok – tài khoản "' + A.name.slice(0, 60) + '", bài "' + c.vtitle.slice(0, 80) + '" · ' + c.text.replace(PHONE_RE, '[SĐT]').slice(0, 150) + (c.vurl ? ' · ' + c.vurl : ''), by: 'Website', auto: true });
  const did = [];
  try { await ttA(x, A, 'business/comment/hide/', { body: { business_id: A.bid, video_id: c.vid, comment_id: c.cid, action: 'HIDE' } }); did.push('ẩn bình luận'); } catch (e) { console.error('ttc hide', e.message); }
  try { await reply(x, A, c, PHONE_REPLY); did.push('trả lời'); } catch (e) { console.error('ttc phone reply', e.message); }
  await run(x.db, "UPDATE tt_cmts SET text = ?, reply = ?, status = 'lead', by_name = 'Trợ lý', done_at = ? WHERE cid = ?", c.text.replace(PHONE_RE, '[SĐT]'), PHONE_REPLY, Date.now(), c.cid);
  await telegram(x.env, '🎵 <b>KHÁCH ĐỂ LẠI SỐ QUA TIKTOK</b> – ' + esc(A.name) + '\n👤 ' + esc(c.author) + ' – <b>' + esc(ph) + '</b>\n🎬 ' + esc(c.vtitle) + '\n💬 ' + esc(c.text.replace(PHONE_RE, '[SĐT]').slice(0, 200)) + '\n✅ Đã ghi Khách hỏi' + (did.length ? ', ' + did.join(', ') : '') + (ld.owner ? '\n👤 Giao cho: ' + esc(ld.owner) : '\n🙋 Chưa có sale nhận') + '\n👉 ' + CRM_URL + '/#tiem-nang');
}
export async function ttcTick(x) {
  const h = new Date(Date.now() + TZ_MS).getUTCHours(); if (h < 7 || h >= 22) return;
  try { await ttcScan(x); } catch (e) { console.error('ttcScan', e.message); }
  try { await ttpTick(x); } catch (e) { console.error('ttpTick', e.message); } // 📝 đăng bài TikTok (ttp.js)
  try { await vpTick(x, 'tt'); } catch (e) { console.error('vpTick tt', e.message); } // 🎬 đăng video đã duyệt (vpost.js)
}

/* ---------------------------------------------------------------- CRM (crm.js /^ttc_/): Quản lý, Quản trị, Marketing; nối tài khoản: Quản trị. Trả cùng khuôn với ytc_view để CRM dùng chung giao diện */
export async function crmTtc(x, u, d, crmLog) {
  if (u.level < 2 && u.role !== 'Marketing') return { ok: false, error: 'Chỉ Quản lý, Quản trị và Marketing dùng được Trợ lý TikTok.' };
  useEnv(x); await schema(x.db);
  const a = d.action, admin = u.level >= 3, now = Date.now();
  if (a === 'ttc_view') {
    const app = await appCfg(x), L = await ttcAccs(x);
    let auth = '';
    if (admin && app.id && app.secret && app.auth) {
      const st = randHex(12); await kvSet(x.db, 'ttc_st_' + st, cut(u.name, 40) || '1', 30 * 60e3);
      const au = new URL(app.auth); au.searchParams.set('state', st); au.searchParams.set('disable_auto_auth', '1'); auth = au.toString();
    }
    const drafts = (await all(x.db, "SELECT * FROM tt_cmts WHERE status = 'draft' ORDER BY at LIMIT 50")).map(r => Object.assign(r, { ch: r.bid }));
    const log = (await all(x.db, "SELECT * FROM tt_cmts WHERE status != 'draft' ORDER BY COALESCE(done_at, at) DESC LIMIT 30")).map(r => Object.assign(r, { ch: r.bid }));
    const st7 = await all(x.db, 'SELECT status, count(*) AS n FROM tt_cmts WHERE at > ? GROUP BY status', now - 7 * DAY);
    return { ok: true, admin, mgr: u.level >= 2, aiOn: !!x.env.ANTHROPIC_API_KEY, cfg: await ttcCfg(x), app: { id: app.id, secret: !!app.secret, auth: app.auth, cb: CB }, auth,
      chans: await Promise.all(L.map(async c => ({ id: c.bid, title: c.name, at: c.at, by: c.by, on: c.on !== false, last: await kvJson(x.db, 'ttc_last_' + c.bid, null), err: await kvGet(x.db, 'ttc_err_' + c.bid) || '' }))), drafts, log, st7, learn: await edCount(x, 'reply') };
  }
  if (a === 'ttc_app') {
    if (!admin) return { ok: false, error: 'Chỉ Quản trị cài app TikTok được.' };
    const id = cut(d.id, 40), sec = cut(d.secret, 120), au = cut(d.auth, 1500);
    if (!/^\d{6,}$/.test(id)) return { ok: false, error: 'App ID của TikTok là 1 dãy số (My Apps → App Detail → Basic Information).' };
    if (au && !/^https:\/\/(www\.)?tiktok\.com\//.test(au)) return { ok: false, error: 'Link cấp quyền phải bắt đầu bằng https://www.tiktok.com/ (ô "TikTok account holder authorization URL").' };
    const app = await appCfg(x); app.id = id; if (sec) app.secret = sec; if (au) app.auth = au;
    if (!app.secret) return { ok: false, error: 'Thiếu Secret.' };
    await kvSet(x.db, 'ttc_app', JSON.stringify(app)); await crmLog(x, u, 'Trợ lý TikTok', '-', '', 'Lưu app TikTok', ''); return { ok: true };
  }
  if (a === 'ttc_cfg') {
    const c = { on: d.on !== false, mode: d.mode === 'auto' ? 'auto' : 'approve', by: u.name, at: now };
    await kvSet(x.db, 'ttc_cfg', JSON.stringify(c)); await crmLog(x, u, 'Trợ lý TikTok', '-', '', 'Cài đặt', (c.on ? 'Bật' : 'Tắt') + ' · ' + (c.mode === 'auto' ? 'tự gửi' : 'chờ duyệt')); return { ok: true };
  }
  if (a === 'ttc_ch' || a === 'ttc_del') { // bật / tắt 1 tài khoản (Quản lý, Quản trị) · gỡ (Quản trị)
    if (a === 'ttc_del' ? !admin : u.level < 2) return { ok: false, error: a === 'ttc_del' ? 'Chỉ Quản trị gỡ tài khoản được.' : 'Chỉ Quản lý, Quản trị bật / tắt tài khoản.' };
    const L = await ttcAccs(x), A = accOf(L, String(d.ch || '')); if (!A) return { ok: false, error: 'Không thấy tài khoản này.' };
    if (a === 'ttc_del') { L.splice(L.indexOf(A), 1); await kvDel(x.db, 'ttc_at_' + A.bid); await kvDel(x.db, 'ttc_err_' + A.bid); } else A.on = d.on !== false;
    await saveAccs(x, L); await crmLog(x, u, 'Trợ lý TikTok', A.bid, '', a === 'ttc_del' ? 'Gỡ tài khoản' : (A.on ? 'Bật tài khoản' : 'Tắt tài khoản'), A.name); return { ok: true };
  }
  if (a === 'ttc_scan') { await ttcScan(x); return { ok: true }; }
  const c = await first(x.db, 'SELECT * FROM tt_cmts WHERE cid = ?', cut(d.cid, 80)); if (!c) return { ok: false, error: 'Không tìm thấy bình luận.' };
  const A = accOf(await ttcAccs(x), c.bid);
  if (a === 'ttc_skip') { await run(x.db, "UPDATE tt_cmts SET status = 'skip', by_name = ?, done_at = ? WHERE cid = ?", u.name, now, c.cid); return { ok: true }; }
  if (a === 'ttc_send') {
    if (c.status === 'sent') return { ok: true };
    const t = cut(d.text, 1200); if (!t) return { ok: false, error: 'Câu trả lời đang trống.' };
    try { if (!A) throw new Error('Tài khoản của bình luận này đã bị gỡ.'); await reply(x, A, c, t); } catch (e) { await run(x.db, 'UPDATE tt_cmts SET err = ? WHERE cid = ?', cut(e.message, 300), c.cid); return { ok: false, error: 'TikTok chưa nhận: ' + e.message }; }
    await run(x.db, "UPDATE tt_cmts SET reply = ?, status = 'sent', by_name = ?, done_at = ?, err = '' WHERE cid = ?", t, u.name, now, c.cid);
    if (c.draft) await edAdd(x, 'reply', { id: 'tt' + c.cid, by: u.name, ch: '🎵 TikTok · ' + A.name, t: c.text, ai: c.draft, hu: t }); // ✍️ sửa → trợ lý học (chung với YouTube, Zalo, Fanpage)
    await crmLog(x, u, 'Trợ lý TikTok', c.cid, '', 'Trả lời bình luận', t.slice(0, 200)); return { ok: true };
  }
  return { ok: false, error: 'Không rõ thao tác.' };
}
