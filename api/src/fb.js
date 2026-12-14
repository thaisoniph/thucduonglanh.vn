/* ================================================================ 📘 Trợ lý Fanpage Facebook (26/10/2026, anh Sơn chọn hướng B: tự làm trên hệ thống, dùng chung bộ não An Lành)
 * 1 ứng dụng Meta (App ID + App Secret, Quản trị dán ở CRM → tab 📘 Fanpage, lưu kv fp_app) nối được nhiều fanpage (bảng fp_pages, mỗi trang 1 mã truy cập + cài đặt riêng).
 * Đường đi của khách:
 *   bình luận bài đăng / quảng cáo → webhook feed → thích + trả lời công khai (đổi câu) + 1 tin nhắn riêng (private reply: Facebook chỉ cho 1 tin / bình luận)
 *   → khách bấm "🎁 Nhận quà" hoặc nhắn lại → mở 24 giờ: An Lành trả lời (kiến thức chat-kb.txt như trên web), xin số Zalo (nút 1 chạm user_phone_number)
 *   → có số: khách hỏi kênh "Facebook" + Telegram + gửi quà (cẩm nang, mã SONGLANH5) + link nhóm Zalo; trợ lý Zalo tìm theo số để tự duyệt vào nhóm (zbot.js)
 *   → chưa để số: nhắc 1 lần sau 3 tiếng (vẫn trong 24 giờ Facebook cho phép), chỉ 8h–21h.
 *   Nhân sự trả lời tay trong hộp thư fanpage → bot im với khách đó 12 tiếng (tin "echo" không mang app_id của ứng dụng mình).
 *   Bình luận có số điện thoại → ẩn bình luận (bảo vệ thông tin khách, Luật 91/2025) + ghi khách hỏi luôn.
 * Bài đăng: cron (fpTick) soạn trước bằng AI cho từng trang (giọng / đối tượng riêng; 10/11/2026: chủ đề có tầng phễu TOFU/MOFU/BOFU + bước 🎯 insight – insight.js, cfg.aud = nhóm khách trang nhắm tới) → nhân sự duyệt ở CRM → tới giờ đăng lên trang (kèm link sản phẩm có UTM).
 * Webhook: https://api.thucduonglanh.vn/fb/hook (mã xác minh tự tạo, xem ở CRM). Kết nối trang: nút "Kết nối fanpage" (đăng nhập Facebook, /fb/cb) hoặc dán mã truy cập trang.
 * Luật Facebook: chỉ nhắn trong 24 giờ kể từ tin cuối của khách; quá 24 giờ bot không nhắn (chăm sóc tiếp qua Zalo / CRM). */
import Anthropic from '@anthropic-ai/sdk';
import { aiFetch } from './airelay.js';
import { esc, run, all, first, kvGet, kvSet, kvDel, kvIncr, kvJson, normPhone, nrm, fmtDate, randHex, isVoid, tenKhach, CRM_URL, TZ_MS, DAY } from './lib.js';
import { telegram } from './google.js';
import { addLead, telegramUser, crmUsers, SUPER_ADMIN } from './crm.js';
import { insPick, insBlock, insParse, insLog, insBank, insRisk, insViet, insStyle, INS_HEAD, FUN, insSplit } from './insight.js';
import { mkAdRef } from './mkcamp.js';
import { kb, safe, workNow, TRUTH_RULES, SHIP_CH, SHIP_FB, REF_RULES, REF_TXT, PHONE_RE } from './chat.js';
import { botRef } from './partner.js';
import { prodMap, zbotLead, zCfg, imgLib, zImgSave, imgList } from './zbot.js';
import { edAdd, edBlock, edCount } from './edlearn.js';
import { gate } from './gate.js';
import { flHook } from './fblead.js';
import { fpPlanSchema, fpPlanGet, fpPlanTick, fpFrame, fpOffers, crmFpPlan } from './fbplan.js'; // 📋 kế hoạch chủ đề + dịp lễ + ưu đãi (29/11/2026)
import { lunar } from './lunar.js';
import { pageDuty } from './salemkt.js';
import { qcBotRow, qcSetName, qcBotQueue } from './sync.js'; // 🤖 số khách → file số quảng cáo (29/11/2026) // 📋 biểu mẫu Facebook → CRM (18/11/2026)

let GRAPH = 'https://graph.facebook.com/v23.0/';
const useEnv = x => { if (x.env.FB_GRAPH) GRAPH = x.env.FB_GRAPH; }; // chạy thử trên máy: wrangler dev đặt FB_GRAPH = Facebook giả
const HOOK_URL = 'https://api.thucduonglanh.vn/fb/hook', CB_URL = 'https://api.thucduonglanh.vn/fb/cb';
const SCOPES = 'pages_show_list,pages_messaging,pages_manage_metadata,pages_read_engagement,pages_read_user_content,pages_manage_engagement,pages_manage_posts,business_management,leads_retrieval,pages_manage_ads'; // 18/11/2026: + đọc biểu mẫu tức thì (fblead.js)
const FIELDS = 'feed,messages,messaging_postbacks,message_echoes,leadgen,messaging_referrals'; // messaging_referrals (18/11/2026): khách bấm quảng cáo nhắn tin → mã quảng cáo (mkcamp.js)
const PERMS = ['pages_messaging', 'pages_manage_metadata', 'pages_read_engagement', 'pages_read_user_content', 'pages_manage_engagement', 'pages_manage_posts']; // quyền bot cần (kiểm tra khi dán mã)
const FAST = 'claude-haiku-5-5', WRITER = 'claude-sonnet-5-5'; // 13/11/2026: bài Fanpage hằng ngày Opus → Sonnet 5.5 (rẻ ½)
const BOT = 'An Lành';
const CAMNANG = 'https://camnangsongkhoe.thucduonglanh.vn/?ma=fb', ZALO_GROUP = 'https://zalo.me/g/tvepjg478'; // trùng data/site.json (camnang.reader, zalo_group)
const PCFG0 = {
  reply: true, like: true, dm: true, hide: true, ai: true, nudge: true,
  kw: '', // từ khoá (cách nhau dấu phẩy): trống = trả lời mọi bình luận
  replies: ['Dạ em gửi quà và thông tin vào tin nhắn rồi ạ, {ten} xem giúp em nha 💚', '{ten} ơi, em vừa nhắn riêng cho mình rồi ạ, mình mở tin nhắn xem nhé 🌿',
    'Dạ em cảm ơn {ten} đã quan tâm ạ. Em gửi tin nhắn riêng rồi, mình kiểm tra hộp thư giúp em nha 💌', 'Em nhắn {ten} rồi nha, có cả quà nhỏ em gửi tặng mình đó ạ 🎁'],
  dm_text: 'Em có món quà nhỏ tặng mình: cẩm nang “Sống khỏe chủ động” (32 trang, có sách nói) + mã giảm 5% khi đặt hàng trên web. Mình bấm “🎁 Nhận quà” bên dưới nha, hoặc cứ nhắn em điều mình muốn hỏi ạ.',
  gift_msg: 'Dạ em cảm ơn {ten} 💚 Quà của mình đây ạ:\n\n📖 Cẩm nang “Sống khỏe chủ động” (32 trang, có sách nói): {link}\n\n🎟 Mã SONGLANH5: giảm 5% tổng tiền hàng khi đặt trên thucduonglanh.vn (1 lần / số điện thoại)\n\n👥 Nhóm Zalo “Sống khỏe cùng Thực Dưỡng Lành”: thực đơn lành, kiến thức mỗi sáng, hỏi đáp cùng đội ngũ: {nhom}\n\nChuyên viên bên em sẽ nhắn Zalo cho mình trong giờ làm việc ạ.',
  gift_link: CAMNANG, group: ZALO_GROUP,
  post: false, cta: true, mode: 'approve', slots: ['19:30'], // bài đăng: mặc định tắt, chờ duyệt, 1 bài / ngày
  voice: '', // trang này dành cho ai, giọng thế nào (AI viết bài theo)
  aud: [] // nhóm khách (id trong ngân hàng insight) trang này nhắm tới; trống = mọi nhóm, xoay vòng
};
/** Chủ đề theo thứ trong tuần (0 = Chủ nhật), có tầng phễu (10/11/2026). Fanpage nhiều người lạ → TOFU 4 · MOFU 2 · BOFU 1 bài / tuần. Trang nhiều bài / ngày thì bài sau lệch chủ đề (+3) */
export const FP_THEME = [
  { f: 'TOFU', t: 'Tâm an: 1 suy ngẫm ngắn về sống chậm, biết ơn, gia đình (không bịa chuyện khách hàng; chỉ nói "cuối tuần" khi bài đăng Thứ 7 / Chủ nhật)' }, // 29/11/2026: bài thứ 2 trong ngày lệch +3 nên khung này rơi cả Thứ 5
  { f: 'TOFU', t: 'Kiến thức dinh dưỡng nền tảng: 1 điều dễ hiểu, áp dụng được ngay trong bữa ăn gia đình' },
  { f: 'MOFU', t: 'Hiểu về nguyên liệu: 1–3 nguyên liệu có trong 1 sản phẩm (đúng thành phần trong tài liệu), nguồn gốc, vị, cách người Việt quen dùng' },
  { f: 'TOFU', t: 'Bếp lành: 1 món ăn / thức uống lành, dễ làm, nguyên liệu dễ mua (có thể là món chay)' },
  { f: 'MOFU', t: 'Hỏi đáp: 1 câu khách hay hỏi trong phần hỏi đáp của 1 sản phẩm, trả lời rõ ràng, gần gũi' },
  { f: 'TOFU', t: 'Thói quen sống lành: ngủ, vận động nhẹ, uống nước, thở, ăn chậm… 1 việc nhỏ làm được hôm nay' },
  { f: 'BOFU', t: 'Góc sản phẩm: giới thiệu 1 sản phẩm (ai hợp, cách dùng, quy cách, giá đúng tài liệu), rồi mời vào nhóm Zalo để được tư vấn riêng và nhận ưu đãi thành viên' } // 02/12/2026 khoá K133 (anh Sơn duyệt): Facebook chỉ thu hút + tạo niềm tin, chốt ở nhóm Zalo; thử 4 tuần tới ~30/12 rồi so số
];

let client = null;
function ai(env) { if (!client) client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 60e3, fetch: aiFetch(env), defaultHeaders: { 'x-tdl-muc': 'fanpage' } }); return client; } // qua trạm Bắc Mỹ (airelay.js)
const textOf = res => res.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
const vnHour = t => { const d = new Date(t + TZ_MS); return d.getUTCHours() + d.getUTCMinutes() / 60; };
export const slotTime = (day, at) => { const [h, m] = String(at || '19:30').split(':').map(Number); return new Date(day.slice(0, 4) + '-' + day.slice(4, 6) + '-' + day.slice(6, 8) + 'T00:00:00+07:00').getTime() + ((h || 0) * 60 + (m || 0)) * 60e3; };
const given = n => String(n || '').trim().split(/\s+/).pop() || 'anh/chị'; // tên gọi tiếng Việt = chữ cuối
const pick = a => a[Math.floor(Math.random() * a.length)];
const plain = s => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim(); // Facebook không hiện chữ đậm / tiêu đề markdown / thẻ HTML

export async function fbSchema(db) {
  await run(db, `CREATE TABLE IF NOT EXISTS fp_pages (id TEXT PRIMARY KEY, name TEXT DEFAULT '', token TEXT DEFAULT '', active INTEGER DEFAULT 0, cfg TEXT DEFAULT '{}',
    at INTEGER, err TEXT DEFAULT '', last_ev INTEGER)`); // fanpage đã kết nối (token = mã truy cập trang, không bao giờ gửi về CRM)
  try { await run(db, 'ALTER TABLE fp_pages ADD COLUMN on_at INTEGER'); } catch (e) { } // lúc bật trợ lý (quét bình luận chỉ lấy bình luận sau lúc này)
  try { await run(db, "ALTER TABLE fp_pages ADD COLUMN token2 TEXT DEFAULT ''"); } catch (e) { } // 28/11/2026: mã trang của app Messenger riêng (fp_app2), không gửi về CRM
  await run(db, `CREATE TABLE IF NOT EXISTS fp_users (psid TEXT PRIMARY KEY, page TEXT, name TEXT DEFAULT '', phone TEXT DEFAULT '', lead TEXT DEFAULT '', src TEXT DEFAULT '',
    last_in INTEGER, pause INTEGER DEFAULT 0, gift INTEGER DEFAULT 0, nudged INTEGER DEFAULT 0, mid TEXT DEFAULT '', at INTEGER)`); // người nhắn fanpage (psid theo từng trang). gift: 1 đã xin số, 2 đã gửi quà
  await run(db, 'CREATE INDEX IF NOT EXISTS fp_users_in ON fp_users(last_in)');
  await run(db, `CREATE TABLE IF NOT EXISTS fp_cmts (cid TEXT PRIMARY KEY, page TEXT, post TEXT DEFAULT '', uid TEXT DEFAULT '', name TEXT DEFAULT '', text TEXT DEFAULT '', at INTEGER, did TEXT DEFAULT '')`);
  await run(db, 'CREATE INDEX IF NOT EXISTS fp_cmts_uid ON fp_cmts(page, uid, at)');
  await run(db, `CREATE TABLE IF NOT EXISTS fp_posts (id TEXT PRIMARY KEY, page TEXT, day TEXT, slot TEXT, topic TEXT DEFAULT '', text TEXT DEFAULT '', link TEXT DEFAULT '', prod TEXT DEFAULT '',
    status TEXT DEFAULT 'draft', by_name TEXT DEFAULT '', at INTEGER, sent_at INTEGER, fb_id TEXT DEFAULT '', err TEXT DEFAULT '')`); // id = trang_yyyyMMdd_HHmm
  for (const c of ["img TEXT DEFAULT ''", "funnel TEXT DEFAULT ''", "ins TEXT DEFAULT ''", 'eng_react INTEGER DEFAULT 0', 'eng_cmt INTEGER DEFAULT 0', 'eng_share INTEGER DEFAULT 0', 'eng_at INTEGER DEFAULT 0', 'eng_reach INTEGER DEFAULT 0', 'eng_fan INTEGER DEFAULT 0']) { try { await run(db, 'ALTER TABLE fp_posts ADD COLUMN ' + c); } catch (e) { } } // 10/11/2026: tầng phễu + nhóm khách / tension (insight.js, JSON)
  try { await run(db, "ALTER TABLE fp_posts ADD COLUMN cmt TEXT DEFAULT ''"); await run(db, "UPDATE fp_posts SET cmt = '-' WHERE status IN ('sent', 'sending')"); } catch (e) { } // 🔗 11/12/2026: mã bình luận chứa link (fpCmt); bài đăng trước đó đã có link trong bài → '-' không bình luận
  await run(db, 'CREATE INDEX IF NOT EXISTS fp_posts_day ON fp_posts(day)');
  await fpPlanSchema(db);
  await run(db, `CREATE TABLE IF NOT EXISTS fp_log (rid INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, page TEXT DEFAULT '', kind TEXT, name TEXT DEFAULT '', text TEXT DEFAULT '', reply TEXT DEFAULT '')`);
  await run(db, 'CREATE INDEX IF NOT EXISTS fp_log_at ON fp_log(at)');
  for (const c of ['done_at INTEGER', "done_by TEXT DEFAULT ''"]) { try { await run(db, 'ALTER TABLE fp_log ADD COLUMN ' + c); } catch (e) { } } // 05/11/2026: ca cần người thật → ai xử lý, lúc nào (giống Trợ lý Zalo)
}
const flog = (x, page, kind, o) => run(x.db, 'INSERT INTO fp_log (at, page, kind, name, text, reply) VALUES (?, ?, ?, ?, ?, ?)', Date.now(), page || '', kind, String(o.name || '').slice(0, 80), String(o.text || '').slice(0, 1000), String(o.reply || '').slice(0, 2000));

/* ---------------------------------------------------------------- cài đặt + gọi Facebook */
/** 📌 Trang theo dõi (18/11/2026, anh Sơn): mã người dùng kết nối cả trang không liên quan (BĐS, trường học…) → Quản trị chọn trang nào CRM theo dõi.
 *  Trang theo dõi: quét biểu mẫu (fblead.js), tính số, bật được trợ lý. kv fp_track = [id trang]; chưa chọn lần nào → mặc định trang đang bật trợ lý + trang có tên Thực Dưỡng Lành / VitaGreen / sản phẩm. */
const TDL_RE = /thuc duong|vitagreen|fucoidan|progomax|gafo|sua hat|dinh duong|chu son|song khoe|an chay|curcumin|dilvang/;
export async function fpTracked(x) {
  const v = await kvJson(x.db, 'fp_track', null);
  if (Array.isArray(v)) return new Set(v.map(String));
  return new Set((await all(x.db, 'SELECT id, name, active FROM fp_pages')).filter(r => r.active || TDL_RE.test(nrm(r.name))).map(r => String(r.id)));
}
async function appCfg(x) { return Object.assign({ id: '', secret: '', verify: '', config: '' }, await kvJson(x.db, 'fp_app', {})); }
/** 💬 App Messenger riêng (28/11/2026): app chính bị Meta chặn pages_messaging (BM Thucduonglanh1 dính app CAPI 939451732460777) → app "Tin nhắn Thực Dưỡng Lành" ở BM Thực Dưỡng Lành 2 chỉ lo tin nhắn.
 *  kv fp_app2 = { id, secret }; mã trang của app này ở fp_pages.token2. Có app 2 thì tin nhắn (webhook messaging + gửi tin) đi app 2, bình luận / bài đăng / biểu mẫu vẫn app chính. */
async function app2Cfg(x) { return Object.assign({ id: '', secret: '' }, await kvJson(x.db, 'fp_app2', {})); }
const mt = p => p.token2 || p.token; // mã dùng cho Messenger
const MSG_FIELDS = 'messages,messaging_postbacks,message_echoes,messaging_referrals';
/** 📣 Chương trình đang chạy (28/11/2026, Thủy: QC thử nghiệm, ưu đãi đổi theo ngày / tuần): dùng chung ô 🎁 Ưu đãi đang chạy ở tab Marketing (kv mkt_offers, salemkt.js).
 *  Ưu đãi có tích "🤖 Trợ lý báo khách" (o.bot) + còn hạn (o.until) → bot Fanpage báo đúng nội dung (o.text).
 *  o.camps = [{ id, n }] chiến dịch đang chạy (kv mkt_live) Thủy chọn ở thẻ 📣 Chương trình QC: khách bấm QC đó (mk_adref) → ưu đãi riêng.
 *  o.pages = [id trang]: mọi khách khác nhắn trang đó. Không gắn chiến dịch / trang nào → mọi khách mọi trang.
 *  Gác cổng (gate.js) được đưa thêm nội dung ưu đãi để không chặn giá ưu đãi. */
/** Chiến dịch đang chạy / mới dừng ≤ 7 ngày (kv mkt_live, mkt.js) cho thẻ 📣 Chương trình QC: { id, n, st, pages: [id], th (ảnh QC) } */
async function fpCamps(x) {
  const L = await kvJson(x.db, 'mkt_live', null); if (!L || !Array.isArray(L.camps)) return [];
  return L.camps.filter(c => c.st === 'ACTIVE' || (c.stop && Date.parse(c.stop) > Date.now() - 7 * DAY)).map(c => ({ id: String(c.id), n: String(c.n || ''), st: c.st, pages: (c.pages || []).map(z => String(z[0])), th: ((c.ads || []).find(a => a.th) || {}).th || '' }));
}
export async function promosFor(x, p, psid, now) {
  const day = fmtDate(now, 'yyyy-MM-dd');
  const act = ((await kvJson(x.db, 'mkt_offers', [])) || []).filter(o => o && o.bot && o.title && o.text && (!o.until || o.until >= day));
  let cid = '', cn = '', ad = false; try { // khách đến từ chiến dịch nào (lần bấm QC trong 7 ngày)
    const r = await first(x.db, 'SELECT ad, camp, at FROM mk_adref WHERE psid = ?', psid);
    if (r && now - r.at < 7 * DAY) { ad = true; cn = String(r.camp || ''); const L = await kvJson(x.db, 'mkt_live', null), c = ((L && L.camps) || []).find(c => (c.ads || []).some(a => String(a.id) === String(r.ad)) || (cn && c.n === cn)); if (c) cid = String(c.id); }
  } catch (e) { }
  if (!act.length) return { txt: '', kb: '', hit: '', ad };
  const mine = act.filter(z => (z.camps || []).some(c => (cid && c.id === cid) || (cn && c.n === cn)));
  const gen = mine.length ? [] : act.filter(z => !(z.camps || []).length && (!(z.pages || []).length || z.pages.includes(String(p.id)))); // khách QC có ưu đãi riêng → chỉ báo ưu đãi đó
  if (!mine.length && !gen.length) return { txt: '', kb: '', hit: '', ad };
  const line = z => '- ' + z.title + (z.prod ? ' [' + z.prod + ']' : '') + (z.until ? ' (đến hết ' + z.until.slice(8, 10) + '/' + z.until.slice(5, 7) + ')' : '') + ': ' + String(z.text).replace(/\s*\n\s*/g, '; ');
  const txt = 'CHƯƠNG TRÌNH ƯU ĐÃI ĐANG CHẠY (bộ phận Marketing ghi, mới hơn tài liệu):\n' +
    (mine.length ? 'Khách này đến từ quảng cáo có chương trình riêng. Khi khách hỏi giá / ưu đãi / cách mua, báo chương trình này TRƯỚC:\n' + mine.map(line).join('\n') + '\n' : '') +
    (gen.length ? 'Chương trình chung của trang (nhắc khi khách hỏi giá / ưu đãi):\n' + gen.map(line).join('\n') + '\n' : '') +
    'Quy tắc: nói ĐÚNG nội dung chương trình, không thêm bớt quà / giá / thời hạn. Giá chương trình khác giá web thì nói rõ: giá chương trình áp dụng khi đặt qua tin nhắn này hoặc hotline; giá trên web là giá thường. Khách muốn đặt theo chương trình → xin số điện thoại để chuyên viên lên đơn.';
  return { txt, kb: mine.concat(gen).map(line).join('\n'), hit: mine.concat(gen).map(z => z.title).join(', '), ad };
}
function pageCfg(raw) { let c = {}; try { c = JSON.parse(raw || '{}'); } catch (e) { } c = Object.assign({}, PCFG0, c); if (!Array.isArray(c.replies) || !c.replies.length) c.replies = PCFG0.replies; if (!Array.isArray(c.slots)) c.slots = PCFG0.slots; return c; }
const PG = new Map(); // giữ trang trong bộ nhớ 60 giây (mỗi tin nhắn / bình luận đỡ 1 lần đọc D1)
async function pageGet(x, id) {
  const m = PG.get(id); if (m && Date.now() - m.t < 60e3) return m.p;
  const r = await first(x.db, 'SELECT * FROM fp_pages WHERE id = ?', id);
  const p = r ? Object.assign({}, r, { cfg: pageCfg(r.cfg) }) : null;
  PG.set(id, { t: Date.now(), p }); return p;
}

async function graph(path, token, body, method) {
  const url = GRAPH + path + (path.indexOf('?') < 0 ? '?' : '&') + 'access_token=' + encodeURIComponent(token);
  const r = await fetch(url, body !== undefined || method ? { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: body !== undefined ? JSON.stringify(body) : undefined } : undefined);
  const j = await r.json().catch(() => ({}));
  if (j.error) { const e = new Error(j.error.error_user_msg || j.error.message || 'Facebook báo lỗi'); e.code = j.error.code; e.sub = j.error.error_subcode; throw e; }
  return j;
}
/** Mã trang hết hạn / bị thu hồi (190), mất quyền (200, 10) → ghi lỗi để CRM báo, Telegram 1 lần / ngày */
async function pageErr(x, p, e) {
  if (![190, 200, 10, 102].includes(e.code)) return;
  const msg = e.code === 190 ? 'Mã truy cập trang hết hạn hoặc bị thu hồi: bấm “Kết nối fanpage” lại.' : 'Ứng dụng chưa đủ quyền với trang: ' + e.message;
  await run(x.db, 'UPDATE fp_pages SET err = ? WHERE id = ?', msg.slice(0, 300), p.id); PG.delete(p.id);
  const k = 'fp_errtg_' + p.id + '_' + fmtDate(Date.now(), 'yyMMdd');
  if (!await kvGet(x.db, k)) { await kvSet(x.db, k, '1', 2 * DAY); await telegram(x.env, '⚠️ <b>Trợ lý Fanpage “' + esc(p.name) + '” lỗi</b>\n' + esc(msg) + '\n👉 ' + CRM_URL + '/#fanpage'); }
}
async function sigOk(secret, buf, header) {
  if (!secret || !header || header.indexOf('sha256=') !== 0) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hex = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, buf))].map(b => b.toString(16).padStart(2, '0')).join('');
  return hex === header.slice(7);
}
const html = (title, body) => new Response('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px;color:#1f2d24}a.b{display:inline-block;margin-top:12px;padding:10px 18px;background:#2f7d4f;color:#fff;border-radius:8px;text-decoration:none}</style></head><body>' + body + '</body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

/* ---------------------------------------------------------------- đường dẫn /fb/… (index.js) */
export async function fbRoute(x, req, path, url) {
  useEnv(x);
  if (path === '/fb/hook' && req.method === 'GET') { // Facebook xác minh webhook
    const app = await appCfg(x), sp = url.searchParams;
    if (sp.get('hub.mode') === 'subscribe' && app.verify && sp.get('hub.verify_token') === app.verify) { await kvSet(x.db, 'fp_verified', String(Date.now())); return new Response(sp.get('hub.challenge') || '', { status: 200 }); }
    return new Response('forbidden', { status: 403 });
  }
  if (path === '/fb/hook' && req.method === 'POST') {
    const buf = await req.arrayBuffer(), app = await appCfg(x), app2 = await app2Cfg(x), sig = req.headers.get('X-Hub-Signature-256');
    const src = await sigOk(app.secret, buf, sig) ? 1 : app2.secret && await sigOk(app2.secret, buf, sig) ? 2 : 0;
    if (!src) return new Response('bad signature', { status: 403 });
    let d = null; try { d = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { }
    if (d && d.object === 'page') x.later(hook(x, d, app, app2, src));
    return new Response('EVENT_RECEIVED');
  }
  if (path === '/fb/cb') return await oauthCb(x, url);
  return null;
}

async function hook(x, d, app, app2, src) {
  const two = !!(app2 && app2.id && app2.secret), useCh = !two || src === 1, useMsg = !two || src === 2; // có app 2: tin nhắn chỉ lấy từ app 2, bình luận / biểu mẫu chỉ từ app chính (không xử lý 2 lần)
  await Promise.all((d.entry || []).map(async e => {
    const p = await pageGet(x, String(e.id)); if (!p) return;
    const now = Date.now();
    if (!p.last_ev || now - p.last_ev > 5 * 60e3) { p.last_ev = now; await run(x.db, 'UPDATE fp_pages SET last_ev = ? WHERE id = ?', now, p.id); } // CRM biết trang đang nhận sự kiện (ghi 5 phút / lần)
    for (const c of useCh ? e.changes || [] : []) if (c.field === 'leadgen') await flHook(x, p, c.value || {}); // 📋 khách điền biểu mẫu quảng cáo → CRM ngay
    for (const c of useCh ? e.changes || [] : []) if (c.field === 'feed') { try { await onComment(x, p, c.value || {}); } catch (err) { console.error('fp cmt', err.message); await flog(x, p.id, 'error', { text: 'Bình luận: ' + err.message }); await pageErr(x, p, err); } }
    for (const m of useMsg ? e.messaging || [] : []) { try { await onMessage(x, p, m, app, app2); } catch (err) { console.error('fp msg', err.message); await flog(x, p.id, 'error', { text: 'Tin nhắn: ' + err.message }); await pageErr(x, p, err); } }
  }));
}

/* ---------------------------------------------------------------- bình luận → trả lời + nhắn riêng */
async function onComment(x, p, v) {
  if (v.item !== 'comment' || v.verb !== 'add' || !p.active) return;
  const from = v.from || {}, cid = String(v.comment_id || ''), post = String(v.post_id || '');
  if (!from.id || !cid || String(from.id) === p.id) return; // bình luận của chính trang (kể cả bot trả lời) → bỏ
  if (v.parent_id && v.parent_id !== post) return; // chỉ bình luận gốc, không chen vào chuỗi trả lời
  const c = p.cfg, text = String(v.message || '').trim().slice(0, 1000), name = String(from.name || '').trim().slice(0, 80), now = Date.now();
  const ins = await run(x.db, 'INSERT INTO fp_cmts (cid, page, post, uid, name, text, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(cid) DO NOTHING', cid, p.id, post, String(from.id), name, text, now);
  if (!ins.meta || !ins.meta.changes) return; // Facebook gửi lại sự kiện cũ
  const hk = 'fp_h_' + p.id + '_' + fmtDate(now, 'yyMMddHH'), nh = Number(await kvGet(x.db, hk) || 0);
  if (nh >= 200) return; // chống vượt giới hạn Facebook khi bài bị spam
  const did = [];
  const kws = String(c.kw || '').split(',').map(nrm).filter(Boolean);
  if (kws.length && !kws.some(k => nrm(text).indexOf(k) >= 0)) { // không khớp từ khoá → chỉ thích
    if (c.like) { try { await graph(cid + '/likes', p.token, {}); did.push('like'); } catch (e) { } }
    await run(x.db, 'UPDATE fp_cmts SET did = ? WHERE cid = ?', did.join(','), cid); return;
  }
  await kvSet(x.db, hk, String(nh + 1), 2 * 3600e3);
  const pm = text.match(PHONE_RE), ph = pm ? normPhone(pm[0]) : '', hasPhone = /^0\d{9}$/.test(ph);
  if (hasPhone) await saveLead(x, p, { psid: '', name, phone: ph, how: 'Khách để số trong bình luận', cmt: text, post, cid }); // ghi số trước: bước sau lỗi cũng không mất khách
  let bad = null, dmErr = null; const tryDo = async (k, f) => { try { await f(); did.push(k); } catch (e) { if (k === 'dm') dmErr = e; else bad = bad || e; console.error('fp ' + k, e.message); } }; // mỗi việc độc lập; nhắn riêng lỗi (vd app chưa duyệt, người bình luận chặn tin nhắn) không tính là trang lỗi
  if (c.like) await tryDo('like', () => graph(cid + '/likes', p.token, {}));
  if (hasPhone && c.hide) await tryDo('hide', () => graph(cid, p.token, { is_hidden: true })); // ẩn số điện thoại khỏi người khác
  if (c.reply) await tryDo('reply', () => graph(cid + '/comments', p.token, { message: (hasPhone ? 'Dạ em nhận được thông tin rồi ạ, em đã ẩn số điện thoại để bảo mật cho mình. Em nhắn riêng {ten} ngay nha 💚' : pick(c.replies)).replace(/\{ten\}/g, given(name)) }));
  if (c.dm && !await first(x.db, "SELECT cid FROM fp_cmts WHERE page = ? AND uid = ? AND cid != ? AND did LIKE '%dm%' AND at > ?", p.id, String(from.id), cid, now - DAY)) { // đã nhắn người này trong 24 giờ → không nhắn lại
    const opener = await commentOpener(x, p, name, text, post, hasPhone);
    await tryDo('dm', async () => {
      let r;
      try { r = await graph(p.id + '/messages', mt(p), { recipient: { comment_id: cid }, message: { text: opener, quick_replies: QR_START } }); }
      catch (e) { if (e.code !== 100) throw e; r = await graph(p.id + '/messages', mt(p), { recipient: { comment_id: cid }, message: { text: opener } }); } // tin nhắn riêng không nhận nút → gửi chữ
      const psid = String(r.recipient_id || '');
      if (psid) await run(x.db, `INSERT INTO fp_users (psid, page, name, phone, src, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(psid) DO UPDATE SET src = excluded.src, phone = CASE WHEN fp_users.phone = '' THEN excluded.phone ELSE fp_users.phone END, name = CASE WHEN fp_users.name = '' THEN excluded.name ELSE fp_users.name END`,
        psid, p.id, name, hasPhone ? ph : '', JSON.stringify({ post, cid, text: text.slice(0, 300) }), now);
    });
  }
  await run(x.db, 'UPDATE fp_cmts SET did = ? WHERE cid = ?', did.join(','), cid);
  await flog(x, p.id, 'comment', { name, text: text.replace(PHONE_RE, '[SĐT]'), reply: did.map(k => ({ like: '👍 thích', hide: '🙈 ẩn (có SĐT)', reply: '💬 trả lời công khai', dm: '📩 nhắn riêng' })[k]).join(' · ') + (bad ? ' · ⚠️ ' + bad.message : '') });
  if (bad) await pageErr(x, p, bad);
  if (dmErr && !bad) await flog(x, p.id, 'error', { name, text: 'Không nhắn riêng được: ' + String(dmErr.message).slice(0, 200) });
}
const QR_START = [{ content_type: 'text', title: '🎁 Nhận quà', payload: 'GIFT' }, { content_type: 'text', title: '💬 Hỏi sản phẩm', payload: 'ASK' }];

/** Nội dung bài viết khách bình luận (để AI hiểu khách hỏi gì: "giá?" dưới bài DILVANG). Lưu 7 ngày. */
async function postText(x, p, post) {
  if (!post) return '';
  const k = 'fp_post_' + post, old = await kvGet(x.db, k); if (old !== null) return old;
  let t = ''; try { const j = await graph(post + '?fields=message', p.token); t = String(j.message || '').slice(0, 1500); } catch (e) { }
  await kvSet(x.db, k, t, 7 * DAY); return t;
}
/** Tin nhắn riêng đầu tiên: chào + (AI trả lời câu hỏi trong bình luận) + mời nhận quà */
async function commentOpener(x, p, name, text, post, hasPhone) {
  const c = p.cfg, hi = 'Dạ em chào ' + given(name) + ' 🌿 Em là ' + BOT + ' bên Thực Dưỡng Lành, em nhắn mình từ bình luận ở bài viết ạ.';
  if (hasPhone) return hi + ' Em đã nhận số điện thoại của mình, chuyên viên bên em sẽ liên hệ sớm nha. Trong lúc chờ, mình cần hỏi gì cứ nhắn em ạ.';
  let ans = '';
  const generic = /^(ib|inbox|check ?ib|xin gia|gia|quan tam|tu van|cho xin|.{0,6})$/; // bình luận chung chung → khỏi gọi AI
  if (c.ai && x.env.ANTHROPIC_API_KEY && !generic.test(nrm(text).replace(/[^a-z0-9 ]/g, '').trim())) {
    try {
      const know = await kb(), pt = await postText(x, p, post);
      const res = await ai(x.env).messages.create({ model: FAST, max_tokens: 800, output_config: { effort: 'low' },
        system: [{ type: 'text', text: MSG_RULES + '\n' + REF_RULES + '\n' + TRUTH_FB.replace(/mời nhắn Zalo/g, 'thêm [[zalo]]') },
          { type: 'text', text: 'TÀI LIỆU (thông tin chính thức của Thực Dưỡng Lành):\n\n' + know, cache_control: { type: 'ephemeral' } }, { type: 'text', text: (await edBlock(x, 'reply', { n: 5, len: 400 })) || '(chưa có câu trả lời nào được nhân sự sửa)' }],
        messages: [{ role: 'user', content: (pt ? 'Bài viết trên fanpage "' + p.name + '":\n' + pt + '\n\n' : '') + 'Khách "' + name + '" bình luận dưới bài: "' + text + '"\n\nViết 1–2 câu (dưới 50 chữ) trả lời thẳng điều khách hỏi trong bình luận, để gửi trong tin nhắn riêng. Không chào (đã chào rồi), không mời nhận quà (đã có câu riêng). Bình luận không có câu hỏi thì viết đúng: [KHONG]' }] });
      ans = res.stop_reason === 'refusal' ? '' : textOf(res);
      if (/\[KHONG\]/.test(ans)) ans = '';
    } catch (e) { console.error('fp opener ai', e.message); }
  }
  const prods = ans ? prodMap(await kb()) : {};
  if (ans) ans = await gate(x, 'fb', safe(ans), await kb(), { q: text, ref: p.id }); // 🛡 người gác cổng (gate.js)
  return [hi, ans ? fbText(ans, prods, p).text : '', c.dm_text].filter(Boolean).join('\n\n').slice(0, 1990);
}

/* ---------------------------------------------------------------- tin nhắn Messenger */
const MSG_RULES = `# Bạn là ai
Bạn là "${BOT}" – chuyên viên chăm sóc khách hàng của Thực Dưỡng Lành, đang nhắn tin Messenger với khách trên fanpage. Bạn là trợ lý ảo (AI); không tự giới thiệu là AI, nhưng khách hỏi thì nói thật và cho biết có chuyên viên thật hỗ trợ.

# Giọng nói
- Như tin nhắn giữa người với người: câu ngắn, đời thường, "dạ", "ạ", "nha" vừa phải. Không văn mẫu, không quảng cáo.
- Xưng hô theo khách (cô/chú/bác → xưng "con"/"cháu"; chị/anh → xưng "em"); chưa rõ thì "anh/chị", xưng "em". Giữ nguyên suốt cuộc trò chuyện. Không gọi khách là "bạn".
- Đồng cảm trước khi đưa thông tin nếu khách kể chuyện. Nhớ điều khách đã kể, không hỏi lại.
- Ngắn: tổng cộng dưới 90 chữ. Viết 1–3 đoạn ngắn, mỗi đoạn 1 ý, cách nhau 1 dòng trống (hệ thống gửi từng đoạn thành từng tin như người thật nhắn). Chỉ gạch đầu dòng khi liệt kê từ 3 ý. Emoji tối đa 1.
- Chỉ chữ thường: không tiêu đề, không bảng, không dấu **, không thẻ HTML (<br>…), không markdown.
- Không phải câu nào cũng hỏi lại; hỏi 1 câu khi thật cần để tư vấn.
- Tránh câu "nghe là biết máy": "Chắc chắn rồi", "Rất vui được hỗ trợ", "Cảm ơn bạn đã đặt câu hỏi", "Tuyệt vời!", "Hy vọng thông tin trên hữu ích", "Nếu còn thắc mắc gì…", "Em hiểu mình đang cần…", "Em hiểu ạ". Không nhắc lại câu hỏi của khách. Không phải câu nào cũng mở bằng "Dạ"; đổi cách mở (dạ / vâng / gọi anh chị…) cho tự nhiên.
- Viết đúng chính tả, có dấu đầy đủ, câu trọn nghĩa, không viết tắt kiểu "k", "dc".
- Khách nhắn nhiều tin liên tiếp: đọc hết rồi trả lời gộp 1 lần.

# Tư vấn
- Trả lời thẳng trước. Biết nhu cầu thì gợi ý 1–2 sản phẩm hợp nhất kèm lý do gắn với hoàn cảnh khách, thêm [[sp:mã]] (tối đa 2). Khách muốn mua: bấm link đặt trên web (được kiểm hàng trước khi nhận), hoặc gửi tên + số điện thoại + địa chỉ để chuyên viên lên đơn.
- Khách hỏi giấy tờ, kiểm nghiệm, pháp lý của 1 sản phẩm: 1–2 câu nêu ngắn các giấy chính (tên giấy + đơn vị cấp, không cần đọc số hiệu) đúng TÀI LIỆU, nói "em gửi ảnh bản gốc bên dưới" rồi thêm thẻ [[giayto:mã]] (hệ thống tự gửi ảnh giấy tờ). Không thêm [[sp:mã]] trong câu này. Không nói "em không gửi được".
- Không tự viết đường link; muốn đưa link sản phẩm thì dùng thẻ [[sp:mã]].
- Quà: cẩm nang "Sống khỏe chủ động" + mã giảm 5% + vào nhóm Zalo Sống khỏe. Khách chưa để số mà đã hỏi vài câu thì có thể mời nhẹ 1 lần: để lại số điện thoại (có Zalo) là em gửi quà liền. Đã mời rồi thì không nhắc lại.
- Thêm [[zalo]] khi cần người thật: khách muốn gặp nhân viên / người thật, muốn xoá dữ liệu của mình, gửi thông tin đặt hàng, hỏi đơn đã đặt, đổi trả, khiếu nại, giá sỉ / đại lý / cộng tác viên, sản phẩm chưa có trên web, bệnh cụ thể cần tư vấn kỹ, khách bực bội, hoặc điều em không biết. Khi đó nói tự nhiên: "em báo chị chuyên viên bên em nhắn lại cho mình ngay nha" (trong giờ làm việc; ngoài giờ thì từ 8h sáng hôm sau).
- Khách tự gửi số điện thoại thì cảm ơn và báo chuyên viên sẽ liên hệ.`;

/** Thẻ của An Lành ([[sp:mã]], [[zalo]]) → chữ thường cho Messenger, link sản phẩm gắn UTM theo trang */
function fbText(s, prods, p) {
  let zalo = false, proof = '';
  const camp = nrm(p.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/^thuc-duong-lanh-?/, '').slice(0, 24).replace(/-[^-]*$/, '') || 'fanpage'; // ngắn cho link gọn
  let t = plain(s).replace(/\s*\[\[giayto:([a-z0-9-]+)\]\]/g, (m, c) => { proof = proof || c; return ''; });
  for (const m of t.matchAll(/\[\[sp:([a-z0-9-]+)\]\]/g)) t = t.replace(new RegExp('\\s*\\(?https?://(www\\.)?thucduonglanh\\.vn/san-pham/' + m[1] + '/?[^\\s)]*\\)?', 'g'), ''); // AI tự viết link trùng với thẻ → bỏ
  const out = t.replace(/\s*\[\[sp:([a-z0-9-]+)\]\]/g, (m, c) => prods[c] ? '\n👉 ' + prods[c].name + ': ' + prods[c].url + '?utm_source=facebook&utm_medium=messenger&utm_campaign=' + camp : '')
    .replace(/\s*\[\[zalo\]\]/g, () => { zalo = true; return ''; }).replace(/\n{3,}/g, '\n\n').trim();
  return { text: out, zalo, proof };
}
/** Ảnh giấy tờ từng sản phẩm: https://thucduonglanh.vn/bot-proofs.json (build.py bot_proofs(), ảnh JPG), giữ 10 phút */
let proofMem = null;
async function proofs() {
  if (proofMem && Date.now() - proofMem.t < 10 * 60e3) return proofMem.d;
  try { const r = await fetch('https://thucduonglanh.vn/bot-proofs.json', { cf: { cacheTtl: 600, cacheEverything: true } }); if (r.ok) proofMem = { t: Date.now(), d: await r.json() }; } catch (e) { console.error('bot-proofs', e.message); }
  return proofMem ? proofMem.d : {};
}
/** Gửi ảnh giấy tờ (tối đa 4 ảnh) như người thật chụp gửi, còn nữa thì gửi link xem hết */
async function sendProofs(x, p, psid, code, prods, t0) {
  const list = (await proofs())[code] || []; if (!list.length) return 0;
  const show = list.slice(0, 4);
  for (const it of show) {
    if (BUDGET - (Date.now() - t0) < 1500) break;
    await act(p, psid, 'typing_on'); await sleep(rnd(700, 1400));
    try { await graph('me/messages', mt(p), { recipient: { id: psid }, messaging_type: 'RESPONSE', message: { attachment: { type: 'image', payload: { url: it.url, is_reusable: true } }, metadata: 'anlanh' } }); } catch (e) { console.error('fp proof img', e.message); return 0; }
  }
  if (prods[code]) await send(x, p, psid, (list.length > show.length ? 'Còn ' + (list.length - show.length) + ' giấy nữa, mình xem đủ ở mục Hồ sơ chất lượng trên trang sản phẩm nha: ' : 'Mình xem rõ hơn ở mục Hồ sơ chất lượng trên trang sản phẩm nha: ') + prods[code].url);
  return show.length;
}
async function send(x, p, psid, text, qr) {
  const parts = []; let t = String(text || '').trim();
  while (t.length > 1990) { const cut = t.lastIndexOf('\n', 1990) > 800 ? t.lastIndexOf('\n', 1990) : 1990; parts.push(t.slice(0, cut)); t = t.slice(cut).trim(); }
  if (t) parts.push(t);
  for (let i = 0; i < parts.length; i++) await graph('me/messages', mt(p), { recipient: { id: psid }, messaging_type: 'RESPONSE', message: Object.assign({ text: parts[i], metadata: 'anlanh' }, qr && i === parts.length - 1 ? { quick_replies: qr } : {}) });
}
const act = (p, psid, a) => graph('me/messages', mt(p), { recipient: { id: psid }, sender_action: a }).catch(() => { }); // mark_seen = "Đã xem", typing_on = "đang gõ"
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a));
const BUDGET = 25e3; // xử lý xong trong 25 giây kể từ lúc nhận tin (Cloudflare cho chạy tiếp tối đa 30 giây sau khi trả lời Facebook)
/** Câu dài → 2–3 tin ngắn theo đoạn (dòng link 👉 đi cùng đoạn trước) */
function bubbles(text) {
  if (text.length <= 160) return [text];
  const out = [];
  for (const s of text.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)) { if (out.length && (/^👉/.test(s) || s.length < 30)) out[out.length - 1] += '\n' + s; else out.push(s); }
  while (out.length > 3) { const last = out.pop(); out[out.length - 1] += '\n\n' + last; }
  return out.length ? out : [text];
}
/** Gửi như người thật: hiện "đang gõ" theo độ dài từng tin rồi mới gửi (spent: thời gian đã "gõ" trước đó, vd lúc chờ AI) */
async function sendHuman(x, p, psid, text, qr, t0, spent) {
  const bs = bubbles(String(text || '').trim());
  for (let i = 0; i < bs.length; i++) {
    const left = BUDGET - (Date.now() - t0);
    if (left < 2500) { await send(x, p, psid, bs.slice(i).join('\n\n'), qr); return; } // hết giờ → gửi nốt
    const wait = Math.min(left - 2000, Math.max(i ? 1200 : 0, Math.min(7000, 800 + bs[i].length * 40 + rnd(0, 900)) - (i ? 0 : spent || 0)));
    if (wait > 0) { await act(p, psid, 'typing_on'); await sleep(wait); }
    await send(x, p, psid, bs[i], i === bs.length - 1 ? qr : null);
  }
}
const TRUTH_FB = TRUTH_RULES.replace(SHIP_CH, SHIP_FB); // 01/12/2026 anh Sơn: trợ lý Fanpage tạm thời không nói miễn phí ship
const PAUSE_MS = 12 * 3600e3, AUTO_MS = 6e3; // nhân sự nhắn tay → bot nhường 12 tiếng; tin trang gửi trong 6 giây sau tin khách = tự động của Meta (30/11/2026: 20 giây nuốt mất tin Thủy trả lời nhanh → bot vẫn chen)
const ASK_PHONE = 'Dạ em gửi quà liền ạ 🎁 Mình cho em xin số điện thoại (có Zalo) để em gửi quà và mời mình vào nhóm Sống khỏe trên Zalo nha. Mình bấm số bên dưới cho nhanh, hoặc gõ số cũng được ạ.';

async function onMessage(x, p, m, app, app2) {
  const now = Date.now(), msg = m.message || null;
  await mkAdRef(x, p, m); // 🎯 khách đến từ quảng cáo nào + SĐT gõ trong Messenger (chạy cả khi trợ lý tắt)
  if (msg && msg.is_echo) { // tin trang gửi đi
    if ([String(app.id), String(app2 && app2.id || '')].includes(String(msg.app_id || '')) && msg.app_id || msg.metadata === 'anlanh') return; // của bot
    const psid = String((m.recipient || {}).id || ''); if (!psid) return;
    const ou = await first(x.db, 'SELECT last_in FROM fp_users WHERE psid = ?', psid);
    if (ou && ou.last_in && now - ou.last_in < AUTO_MS) return; // trả lời tức thì / câu hỏi thường gặp của Meta Business Suite (gửi ngay sau tin khách) – không phải nhân sự
    await run(x.db, 'INSERT INTO fp_users (psid, page, pause, at) VALUES (?, ?, ?, ?) ON CONFLICT(psid) DO UPDATE SET pause = excluded.pause', psid, p.id, now + PAUSE_MS, now); // nhân sự nhắn tay → bot nhường 12 tiếng
    return;
  }
  if (!p.active || !msg && !m.postback) return;
  const psid = String((m.sender || {}).id || ''); if (!psid || psid === p.id) return;
  const mid = String(msg && msg.mid || m.postback && m.postback.mid || '');
  let u = await first(x.db, 'SELECT * FROM fp_users WHERE psid = ?', psid);
  if (u && mid && u.mid === mid) return; // Facebook gửi lại
  const payload = String(msg && msg.quick_reply && msg.quick_reply.payload || m.postback && m.postback.payload || '');
  let text = String(msg && msg.text || m.postback && m.postback.title || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  if (!u) {
    const nm = await fbName(x, p, psid);
    await run(x.db, 'INSERT INTO fp_users (psid, page, name, at) VALUES (?, ?, ?, ?) ON CONFLICT(psid) DO NOTHING', psid, p.id, nm, now);
    u = await first(x.db, 'SELECT * FROM fp_users WHERE psid = ?', psid);
  }
  await run(x.db, 'UPDATE fp_users SET last_in = ?, mid = ? WHERE psid = ?', now, mid, psid);
  const sid = 'fb' + psid, readMsgs = async () => { const r = await first(x.db, 'SELECT msgs FROM chats WHERE sid = ?', sid); try { return JSON.parse(r && r.msgs || '[]'); } catch (e) { return []; } };
  let msgs = await readMsgs();
  if (!text && !payload) return; // nhãn dán, ảnh: để nhân sự xem trong hộp thư
  const pm = (/^\+?\d[\d .-]{8,}$/.test(payload) ? payload : text).match(PHONE_RE), ph = pm ? normPhone(pm[0]) : '';
  const gotPhone = /^0\d{9}$/.test(ph) && !u.phone && !REF_TXT.test(text || '') ? ph : '';
  msgs.push({ r: 'u', t: payload === 'GIFT' ? '🎁 Nhận quà' : payload === 'ASK' ? '💬 Hỏi sản phẩm' : text || payload, at: now });
  const put = async (reply, miss, first0) => { // first0: ghi tin khách ngay (tin sau tới đọc được), không có câu trả lời
    if (reply) msgs.push({ r: 'a', t: reply, at: Date.now() });
    await run(x.db, `INSERT INTO chats (sid, start, last, n, page, src, msgs, miss) VALUES (?, ?, ?, 1, ?, 'Facebook', ?, ?)
      ON CONFLICT(sid) DO UPDATE SET last = excluded.last, n = chats.n + ?, msgs = excluded.msgs, miss = chats.miss + excluded.miss`, sid, now, now, 'Fanpage ' + p.name, JSON.stringify(msgs.slice(-60)).slice(0, 60000), miss ? 1 : 0, first0 ? 1 : 0);
  };
  await put('', 0, true);
  const echoAt = (u.pause || 0) - PAUSE_MS, autoEcho = msgs.some(z => z.r === 'u' && echoAt >= z.at && echoAt - z.at < AUTO_MS); // lần nhường do tin tự động của Meta (tới ngay sau 1 tin khách) → bỏ qua
  const askPh = text && !payload && !gotPhone ? await kvGet(x.db, 'fp_ten_' + psid) : null; // vừa xin tên ở tin trước
  if (askPh) {
    await kvDel(x.db, 'fp_ten_' + psid); // chỉ chờ đúng 1 tin; tin khác tên → trả lời như thường
    const ten = tenKhach(text);
    if (ten) {
      await setName(x, p, psid, askPh, ten);
      if (u.pause > now && !autoEcho) return;
      const t = 'Dạ em cảm ơn ' + ten + ' ạ 💚 Chuyên viên bên em sẽ liên hệ mình sớm nha.';
      await sendHuman(x, p, psid, t, null, now, 0); await put(t, 0); return;
    }
  }
  if (u.pause > now && !autoEcho) return; // nhân sự đang nói chuyện với khách
  const nm = given(u.name), c = p.cfg;
  const giftOut = () => c.gift_msg.replace(/\{ten\}/g, nm).replace(/\{link\}/g, c.gift_link || CAMNANG).replace(/\{nhom\}/g, c.group || ZALO_GROUP);
  await sleep(rnd(1000, 2200)); await act(p, psid, 'mark_seen'); // như người thật: mở tin, "Đã xem"

  if (gotPhone) { // có số → ghi khách hỏi, gửi quà + nhóm Zalo
    const out = giftOut();
    await sendHuman(x, p, psid, out, null, now, 0);
    await run(x.db, 'UPDATE fp_users SET phone = ?, gift = 2 WHERE psid = ?', gotPhone, psid);
    await put(out, 0);
    await flog(x, p.id, 'lead', { name: u.name, text: text.replace(PHONE_RE, '[SĐT]'), reply: 'Đã gửi quà + link nhóm Zalo' });
    let src = {}; try { src = JSON.parse(u.src || '{}'); } catch (e) { }
    const got = await saveLead(x, p, { psid, name: u.name, phone: gotPhone, how: 'Để lại số qua Messenger', gift: true, asks: msgs.filter(z => z.r === 'u').map(z => z.t.replace(PHONE_RE, '[SĐT]')), raw: msgs.filter(z => z.r === 'u').map(z => z.t), post: src.post, cmt: src.text });
    if (!got) { // Facebook không cho tên → hỏi khách 1 câu
      const t = 'Mình cho em xin tên để chuyên viên tiện xưng hô khi gọi nha 🌿';
      await sendHuman(x, p, psid, t, null, Date.now(), 0); await put(t, 0); await kvSet(x.db, 'fp_ten_' + psid, gotPhone, 2 * DAY);
    }
    return;
  }
  if (payload === 'GIFT' || /^(qua|nhan qua|lay qua|xin qua)\b/.test(nrm(text))) {
    if (u.phone) { const out = giftOut(); await sendHuman(x, p, psid, out, null, now, 0); await put(out, 0); return; } // đã có số → gửi lại quà
    await sendHuman(x, p, psid, ASK_PHONE, [{ content_type: 'user_phone_number' }], now, 0);
    await run(x.db, 'UPDATE fp_users SET gift = 1 WHERE psid = ?', psid); await put(ASK_PHONE, 0);
    await flog(x, p.id, 'gift_ask', { name: u.name, reply: 'Xin số để gửi quà' }); return;
  }
  if (payload === 'ASK' && !text.replace(/💬|hỏi sản phẩm/gi, '').trim()) { const t = 'Mình cứ nhắn điều mình muốn hỏi nha, em trả lời liền ạ 🌿 Ví dụ: sản phẩm nào hợp với mẹ sau sinh, trà uống thế nào, giá bao nhiêu…'; await sendHuman(x, p, psid, t, null, now, 0); await put(t, 0); return; }
  if (!c.ai || !x.env.ANTHROPIC_API_KEY) return;
  const dk = 'fp_dm_' + psid + '_' + fmtDate(now, 'yyMMdd'), nd = Number(await kvGet(x.db, dk) || 0);
  if (nd >= 60) return; // 1 người / ngày
  await sleep(rnd(800, 1600)); // chờ xem khách còn nhắn thêm không
  const cur = await first(x.db, 'SELECT mid FROM fp_users WHERE psid = ?', psid);
  if (cur && mid && cur.mid !== mid) return; // khách vừa nhắn tin mới → để lượt sau trả lời gộp
  msgs = await readMsgs(); // đủ mọi tin khách vừa nhắn
  await act(p, psid, 'typing_on');
  const hist = msgs.slice(-16); while (hist.length && hist[0].r !== 'u') hist.shift();
  const lastAsk = hist.filter(z => z.r === 'u').slice(-3).map(z => z.t).join(' | ');
  const know = await kb(), w = workNow(now), pr = await promosFor(x, p, psid, now); let src = {}; try { src = JSON.parse(u.src || '{}'); } catch (e) { }
  const asked = msgs.filter(z => z.r === 'u').length, t1 = Date.now();
  let reply = '', aerr = null;
  for (let tr = 0; tr < 2 && !reply; tr++) try { // lỗi thì thử lại 1 lần, lần sau gửi ít lịch sử hơn
    const hs = tr ? hist.slice(-6) : hist.slice(); while (hs.length && hs[0].r !== 'u') hs.shift();
    const merged = []; for (const z of hs) { const role = z.r === 'u' ? 'user' : 'assistant'; if (merged.length && merged[merged.length - 1].role === role) merged[merged.length - 1].content += '\n' + z.t; else merged.push({ role, content: z.t }); } // nhiều tin khách liền nhau → 1 lượt
    while (merged.length && merged[merged.length - 1].role === 'assistant') merged.pop(); // 2 lượt chạy chồng nhau → tin cuối là của bot → Anthropic báo lỗi 400 'prefill'
    if (!merged.length) return;
    const res = await ai(x.env).messages.create({ model: FAST, max_tokens: 1500, output_config: { effort: 'low' },
      system: [{ type: 'text', text: MSG_RULES + '\n' + REF_RULES + '\n' + TRUTH_FB.replace(/mời nhắn Zalo/g, 'thêm [[zalo]] để chuyên viên hỗ trợ') }, // không nói miễn phí ship
        { type: 'text', text: 'TÀI LIỆU (thông tin chính thức của Thực Dưỡng Lành):\n\n' + know, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: (await edBlock(x, 'reply', { n: 5, len: 400 })) || '(chưa có câu trả lời nào được nhân sự sửa)' },
        ...(pr.txt ? [{ type: 'text', text: pr.txt }] : []),
        { type: 'text', text: 'Fanpage: "' + p.name + '". Bây giờ là ' + w.label + '. Chuyên viên ' + (w.on ? 'đang trực.' : 'ngoài giờ (trực Thứ 2 – Thứ 7, 8h–17h): nhắn lại từ 8h sáng hôm sau.') + (u.name ? ' Tên Facebook của khách: ' + u.name + '.' : '') + (src.text ? ' Khách đến từ bình luận: "' + src.text + '".' : '') + (u.phone ? ' (Ghi chú nội bộ, không nhắc lại với khách: khách đã để số và đã nhận quà, đừng mời nhận quà nữa. Không gọi khách là "khách" khi nói chuyện.)' : u.gift ? ' (Ghi chú nội bộ: đã xin số để gửi quà, khách chưa gửi.)' : '') }],
      messages: merged });
    reply = res.stop_reason === 'refusal' ? 'Câu này em xin phép chưa trả lời được ạ, để chị chuyên viên bên em nhắn lại cho mình nha. [[zalo]]' : textOf(res);
  } catch (e) { aerr = e; console.error('fp ai', e && (e.status || ''), e && e.message, e && e.cause && e.cause.message); }
  const failed = !reply; // 29/11/2026: trợ lý lỗi → khách được hẹn người thật VÀ nhóm Telegram được báo (trước chỉ hẹn, không ai biết)
  if (failed && await kvIncr(x.db, 'fp_fail_' + psid, 3 * 3600e3) > 1) { await flog(x, p.id, 'error', { name: u.name, text: 'AI lỗi, đã hẹn người thật rồi nên im: ' + lastAsk.slice(0, 120), reply: aerr ? String(aerr.status || '') + ' ' + String(aerr.message || aerr).slice(0, 200) : 'AI không trả lời' }); return; } // 30/11/2026: AI hết tiền → mỗi tin khách lại nhận 1 câu hẹn y hệt + 1 tin Telegram. Giờ chỉ hẹn + báo 1 lần / khách / 3 tiếng
  if (failed) { reply = 'Dạ để chị chuyên viên bên em nhắn lại mình ngay nha 🙏'; await flog(x, p.id, 'error', { name: u.name, text: 'AI lỗi khi trả lời: ' + lastAsk.slice(0, 120), reply: aerr ? String(aerr.status || '') + ' ' + String(aerr.message || aerr).slice(0, 300) + (aerr.cause ? ' · ' + String(aerr.cause.message || aerr.cause).slice(0, 200) : '') : 'AI không trả lời' }); }
  const z = fbText(await gate(x, 'fb', safe(reply), pr.kb ? know + '\n\nCHƯƠNG TRÌNH ĐANG CHẠY:\n' + pr.kb : know, { q: lastAsk, ref: psid }), prodMap(know), p); if (!z.text) return; // 🛡 gate.js
  const qr = !u.phone && !u.gift && asked >= 2 ? [{ content_type: 'text', title: '🎁 Nhận quà', payload: 'GIFT' }] : null; // từ câu hỏi thứ 2: nút nhận quà dưới câu trả lời
  const pz = prodMap(know);
  await sendHuman(x, p, psid, z.text, z.proof ? null : qr, now, Date.now() - t1);
  const np = z.proof ? await sendProofs(x, p, psid, z.proof, pz, now) : 0; // khách hỏi giấy tờ → gửi thẳng ảnh bản gốc
  msgs = await readMsgs(); await put(z.text + (np ? '\n[Đã gửi ' + np + ' ảnh giấy tờ]' : ''), z.zalo);
  await kvSet(x.db, dk, String(nd + 1), 2 * DAY);
  await flog(x, p.id, z.zalo || failed ? 'handoff' : 'dm', { name: u.name, text: lastAsk, reply: z.text + (pr.hit ? '\n[📣 ' + pr.hit + ']' : '') });
  if (z.zalo || failed) x.later(handoff(x, p, u, lastAsk, (failed ? '⚠️ (trợ lý đang lỗi, khách chưa được trả lời) ' : '') + z.text));
}

/** Câu cần người thật → giao người trực ca (🗓 Lịch trực số), tin riêng + nhóm chung, kèm link hộp thư fanpage. Ca chưa xếp ai → Quản lý + Quản trị chính. */
export async function handoff(x, p, u, text, reply) {
  const act = (await crmUsers(x)).filter(y => y.active), by = n => act.find(y => y.name === n);
  const duty = (await pageDuty(x, Date.now())).filter(by);
  const to = duty.length ? duty : act.filter(y => y.role === 'Quản lý' || y.email === SUPER_ADMIN).map(y => y.name);
  const mute = to.filter(n => !by(n).tg);
  const m = '📘 <b>FANPAGE CẦN NGƯỜI THẬT</b> – ' + esc(p.name) + '\n👤 ' + esc(u.name || 'Khách') + (u.phone ? ' – <b>' + esc(u.phone) + '</b>' : ' (chưa có số)') + '\n💬 ' + esc(String(text).slice(0, 300)) + '\n🤖 Đã trả lời: ' + esc(String(reply).slice(0, 300))
    + '\n👉 Trả lời trong hộp thư fanpage (bot tự nhường 12 tiếng khi bạn nhắn): https://business.facebook.com/latest/inbox/all?asset_id=' + p.id;
  await telegram(x.env, m + (duty.length ? '\n\n🙋 Giao cho: <b>' + esc(duty.join(', ')) + '</b>' : '\n\n⚠️ <b>Ca này chưa xếp người trực</b> (CRM → 🗓 Lịch trực số). Đã báo: ' + esc(to.join(', ')))
    + (mute.length ? '\n🔕 ' + esc(mute.join(', ')) + ' chưa nhận tin riêng (ở trong nhóm này chưa đủ: vào CRM → ⚙️ Cài đặt → bấm Kết nối Telegram) – ai thấy tin này nhắn giúp.' : ''));
  for (const n of to) await telegramUser(x, n, '🙋 <b>' + (duty.length ? 'Ca này giao cho bạn (đang trực)' : 'Ca này chưa có người trực') + '</b>\n' + m);
}

/* Tên khách Messenger: hỏi hồ sơ trước, không được thì đọc danh sách hội thoại của trang (29/11/2026: trang chính không đọc được hồ sơ → khách nào cũng "Chưa có tên").
 * Lỗi lần gần nhất ghi kv fp_name_err để tra. */
async function fbName(x, p, psid) {
  let err = '';
  try { const pr = await graph(psid + '?fields=name', mt(p)); if (pr.name) return String(pr.name).slice(0, 80); } catch (e) { err = e.message; }
  try {
    const c = await graph(p.id + '/conversations?platform=messenger&fields=participants&user_id=' + psid, mt(p));
    const z = ((((c.data || [])[0] || {}).participants || {}).data || []).find(a => String(a.id) === psid); if (z && z.name) return String(z.name).slice(0, 80);
  } catch (e) { err += ' | ' + e.message; }
  if (err) await kvSet(x.db, 'fp_name_err', fmtDate(Date.now(), 'dd/MM HH:mm') + ' trang ' + p.id + ': ' + err.slice(0, 300), 7 * DAY);
  return '';
}
/** Tên đã biết trong CRM theo số (khách cũ / lần hỏi trước). */
async function crmName(x, phone) {
  const r = await first(x.db, "SELECT name FROM customers WHERE phone = ? AND name != ''", phone)
    || await first(x.db, "SELECT name FROM leads WHERE phone = ? AND name NOT IN ('', 'Khách fanpage') ORDER BY rid DESC LIMIT 1", phone);
  return (r && r.name) || '';
}
/** Khách trả lời câu xin tên → ghi vào khách hỏi, hội thoại, file số quảng cáo + báo sale. */
async function setName(x, p, psid, phone, name) {
  await run(x.db, 'UPDATE fp_users SET name = ? WHERE psid = ?', name, psid);
  await run(x.db, 'UPDATE chats SET name = ? WHERE sid = ?', name, 'fb' + psid);
  await run(x.db, "UPDATE leads SET name = ? WHERE phone = ? AND name IN ('', 'Khách fanpage')", name, phone);
  try { await qcSetName(x, phone, name); } catch (e) { console.error('fp ten file', e.message); }
  const ld = await first(x.db, "SELECT owner FROM leads WHERE phone = ? AND owner != '' ORDER BY rid DESC LIMIT 1", phone);
  const m = '📝 <b>Tên khách fanpage</b> ' + esc(phone) + ': <b>' + esc(name) + '</b> – ' + esc(p.name);
  await telegram(x.env, m + (ld ? '\n👤 Giao cho: ' + esc(ld.owner) : ''));
  if (ld) await telegramUser(x, ld.owner, m);
}

/** Khách để số (bình luận / Messenger) → khách hỏi kênh Facebook + Telegram + trợ lý Zalo tìm theo số */
async function saveLead(x, p, o) {
  const asks = (o.asks || []).map(s => String(s).slice(0, 120)).slice(-5);
  if (!o.name) { // thiếu tên: lấy trong CRM, không có thì hỏi Facebook
    o.name = await crmName(x, o.phone);
    if (!o.name && o.psid) o.name = await fbName(x, p, o.psid);
    if (o.name && o.psid) await run(x.db, "UPDATE fp_users SET name = ? WHERE psid = ? AND name = ''", o.name, o.psid);
  }
  const rf = await botRef(x, o.raw || [], o.phone); // 🌱 khách nói được người quen giới thiệu
  const ld = await addLead(x, { ...rf.lead, name: o.name || 'Khách fanpage', phone: o.phone, channel: 'Facebook', addInterest: true,
    interest: 'Fanpage ' + p.name + (o.gift ? ' · Nhận quà cẩm nang' : ''), note: o.how + ' – fanpage "' + p.name + '"' + (o.cmt ? ' · Bình luận: ' + String(o.cmt).replace(PHONE_RE, '[SĐT]').slice(0, 150) : '') + (asks.length ? ' · Đã hỏi: ' + asks.join(' | ') : '') + rf.note + (o.post ? ' · Bài: https://www.facebook.com/' + o.post + (o.cid ? '?comment_id=' + String(o.cid).split('_').pop() : '') : ''), // 04/11/2026: link mở thẳng bình luận của khách
    by: 'Website', auto: true });
  if (o.psid) await run(x.db, 'UPDATE fp_users SET phone = ?, lead = ? WHERE psid = ?', o.phone, ld.id, o.psid);
  if (o.psid) await run(x.db, 'UPDATE chats SET phone = ?, name = ?, lead = ? WHERE sid = ?', o.phone, o.name || '', ld.id, 'fb' + o.psid);
  x.later(zbotLead(x, { phone: o.phone, name: o.name, lead: ld.id, what: o.gift ? 'quà cẩm nang “Sống khỏe chủ động”' : '', announce: !!o.gift })); // trợ lý nhóm Zalo: tìm Zalo theo số để tự duyệt vào nhóm, chúc mừng nếu đã nhận quà
  let qc = null, qo = null; try { // 🤖 29/11/2026 (anh Sơn): ghi số vào file số quảng cáo, ô Sale để trống → sale tự nhận, CRM giao khách theo tên sale điền (sync.js adsSync)
    let camp = ''; if (o.psid) { const r = await first(x.db, 'SELECT camp FROM mk_adref WHERE psid = ?', o.psid).catch(() => null); camp = (r && r.camp) || ''; }
    qo = { phone: o.phone, name: o.name || '', owner: ld.owner || '', hints: [camp, asks.join(' '), o.cmt || '', p.name],
      note: '🤖 Trợ lý Fanpage · ' + o.how + (camp ? ' · QC: ' + camp.slice(0, 60) : '') + (asks.length ? ' · Hỏi: ' + asks.slice(-2).join(' | ').replace(PHONE_RE, '[SĐT]').slice(0, 120) : '') };
    qc = await qcBotRow(x, qo);
  } catch (e) { qc = { ok: false, error: e.message }; console.error('fp qc row', e.message); }
  if (qo && !(qc && qc.ok)) try { await qcBotQueue(x, qo, qc && qc.error); } catch (e) { console.error('fp qc queue', e.message); } // ghi lại sau (cron 10 phút)
  const w = workNow(Date.now());
  const m = '📘 <b>KHÁCH ĐỂ LẠI SỐ QUA FANPAGE</b> – ' + esc(p.name) + '\n👤 ' + esc(o.name || 'Chưa có tên') + ' – <b>' + esc(o.phone) + '</b>\n📍 ' + esc(o.how) + (asks.length ? '\n💬 ' + esc(asks.slice(-3).join(' | ')) : '')
    + '\n👉 ' + (w.on ? 'Gọi / nhắn Zalo cho khách ngay khi còn nóng' : 'Ngoài giờ: nhắn Zalo chào khách, gọi lúc 8h sáng');
  const qcTxt = qc && qc.ok ? (qc.dup ? '\n📝 Số này đã có trong file số QC hôm nay (tab ' + esc(qc.tab) + ')' : '\n📝 Đã ghi vào file số QC, tab <b>' + esc(qc.tab) + '</b>' + (qc.row ? ' dòng ' + qc.row : '')) : '\n⚠️ <b>Chưa ghi được vào file số QC</b>' + (qc && qc.error ? ' (' + esc(qc.error) + ')' : '') + ' – CRM tự ghi lại 10 phút / lần và báo khi xong. Cần gấp thì chép tay số này vào file.';
  await telegram(x.env, m + qcTxt + (ld.owner ? '\n\n👤 Giao cho: ' + esc(ld.owner) : '\n\n🙋 <b>Chưa có sale nhận</b>: ' + (qc && qc.ok ? 'sale nhận số điền tên mình vào ô Sale ở dòng này trong file' : 'khi số đã vào file, sale nhận số điền tên mình vào ô Sale') + ', CRM tự giao khách (khoảng 1 phút).'));
  if (ld.owner) await telegramUser(x, ld.owner, m + '\n\n👉 Khách tiềm năng mới của bạn: ' + CRM_URL + '/#tiem-nang');
  return o.name || '';
}

/* ---------------------------------------------------------------- kết nối trang */
async function oauthCb(x, url) {
  const st = String(url.searchParams.get('state') || '').replace(/[^a-f0-9]/g, ''), code = url.searchParams.get('code');
  const who = st ? await kvGet(x.db, 'fp_st_' + st) : null;
  if (!who) return html('Hết hạn', '<h2>Link đã hết hạn</h2><p>Quay lại CRM → tab 📘 Fanpage, bấm “Kết nối fanpage” lần nữa.</p><a class="b" href="' + CRM_URL + '/#fanpage">Về CRM</a>');
  await kvDel(x.db, 'fp_st_' + st);
  if (!code) return html('Chưa kết nối', '<h2>Chưa kết nối</h2><p>' + esc(url.searchParams.get('error_description') || 'Bạn đã huỷ đăng nhập Facebook.') + '</p><a class="b" href="' + CRM_URL + '/#fanpage">Về CRM</a>');
  const app = await appCfg(x);
  try {
    const q = o => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
    const t1 = await (await fetch(GRAPH + 'oauth/access_token?' + q({ client_id: app.id, redirect_uri: CB_URL, client_secret: app.secret, code }))).json();
    if (!t1.access_token) throw new Error((t1.error && t1.error.message) || 'Không đổi được mã đăng nhập');
    const t2 = await (await fetch(GRAPH + 'oauth/access_token?' + q({ grant_type: 'fb_exchange_token', client_id: app.id, client_secret: app.secret, fb_exchange_token: t1.access_token }))).json(); // mã dài hạn → mã trang không hết hạn
    const pages = await savePages(x, await userPages(t2.access_token || t1.access_token));
    await flog(x, '', 'connect', { name: who, text: 'Kết nối ' + pages.length + ' trang: ' + pages.map(z => z.name).join(', ') });
    return html('Đã kết nối', '<h2>✅ Đã kết nối ' + pages.length + ' fanpage</h2><ul>' + pages.map(z => '<li>' + esc(z.name) + (z.err ? ' – ⚠️ ' + esc(z.err) : '') + '</li>').join('') + '</ul><p>Quay lại CRM để bật trợ lý cho từng trang.</p><a class="b" href="' + CRM_URL + '/#fanpage">Về CRM</a>');
  } catch (e) { return html('Lỗi', '<h2>Chưa kết nối được</h2><p>' + esc(e.message) + '</p><a class="b" href="' + CRM_URL + '/#fanpage">Về CRM</a>'); }
}
async function userPages(utoken) {
  const out = []; let next = GRAPH + 'me/accounts?fields=id,name,access_token&limit=100&access_token=' + encodeURIComponent(utoken);
  for (let i = 0; next && i < 10; i++) { const j = await (await fetch(next)).json(); if (j.error) throw new Error(j.error.message); out.push(...(j.data || [])); next = j.paging && j.paging.next; }
  return out.filter(z => z.access_token);
}
/** Lưu trang (trang mới: tắt, chờ bật ở CRM) + đăng ký nhận bình luận / tin nhắn */
async function savePages(x, list) {
  const now = Date.now(), out = [];
  for (const z of list) {
    let err = '';
    try { await graph(z.id + '/subscribed_apps', z.access_token, { subscribed_fields: FIELDS }); } catch (e) { err = 'Chưa đăng ký nhận sự kiện: ' + e.message; }
    await run(x.db, `INSERT INTO fp_pages (id, name, token, at, err) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, token = excluded.token, at = excluded.at, err = excluded.err`, String(z.id), String(z.name || '').slice(0, 120), z.access_token, now, err.slice(0, 300));
    PG.delete(String(z.id)); out.push({ id: z.id, name: z.name, err });
  }
  return out;
}

/* ---------------------------------------------------------------- lịch: nhắc khách, đăng bài, soạn bài (cron 10 phút / lần, 7h–22h) */
/** Quét bình luận gốc mới (6 giờ gần nhất, sau lúc bật trang) ở 5 bài mới nhất → xử lý như webhook. Bình luận đã xử lý có trong fp_cmts nên không trả lời 2 lần.
 *  Cần vì: app chưa được Meta duyệt thì Facebook không gửi webhook bình luận; webhook đôi khi chậm / mất. */
async function fpScan(x, p) {
  if (!p.cfg.reply && !p.cfg.dm && !p.cfg.like) return 0;
  const since = Math.max(Date.now() - 6 * 3600e3, p.on_at || 0);
  const j = await graph(p.id + '/feed?fields=id,comments.filter(toplevel).order(reverse_chronological).limit(25){id,message,from,created_time}&limit=5', p.token);
  const list = [];
  for (const post of j.data || []) for (const c of (post.comments && post.comments.data) || []) if (Date.parse(c.created_time) >= since) list.push({ post: post.id, c });
  if (!list.length) return 0;
  const done = new Set((await all(x.db, 'SELECT cid FROM fp_cmts WHERE cid IN (SELECT value FROM json_each(?))', JSON.stringify(list.map(z => z.c.id)))).map(r => r.cid));
  let n = 0;
  for (const { post, c } of list.reverse()) { // cũ trước
    if (done.has(c.id)) continue;
    const from = c.from && c.from.id ? c.from : { id: 'c' + c.id, name: '' }; // app chưa duyệt thì Facebook giấu người bình luận
    await onComment(x, p, { item: 'comment', verb: 'add', comment_id: c.id, post_id: post, parent_id: post, from, message: c.message || '' });
    n++;
  }
  return n;
}
/** 📈 Số tương tác bài fanpage (learn.js học từ bài nhiều / ít tương tác): mỗi ngày 1 lần sau 9h, bài đã đăng trong 21 ngày, tối đa 40 bài.
 * Thiếu quyền đọc tương tác (app chưa duyệt pages_read_engagement) thì dừng, mai thử lại; không báo lỗi trang. */
async function fpEng(x, P, now, day) {
  if (vnHour(now) < 9 || await kvGet(x.db, 'fp_eng_' + day)) return;
  await kvSet(x.db, 'fp_eng_' + day, '1', 2 * DAY);
  let nfOk = true, nfErr = (await kvJson(x.db, 'fp_nf_err', null)) ? 'cũ' : '';
  for (const r of await all(x.db, "SELECT id, page, fb_id FROM fp_posts WHERE status = 'sent' AND fb_id != '' AND sent_at >= ? ORDER BY sent_at DESC LIMIT 40", now - 21 * DAY)) {
    const p = P[r.page]; if (!p) continue;
    try {
      const j = await graph(r.fb_id + '?fields=reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares', p.token);
      const n = k => (j[k] && j[k].summary && j[k].summary.total_count) || 0;
      await run(x.db, 'UPDATE fp_posts SET eng_react = ?, eng_cmt = ?, eng_share = ?, eng_at = ? WHERE id = ?', n('reactions'), n('comments'), (j.shares && j.shares.count) || 0, now, r.id);
    } catch (e) { if ([10, 200, 190].includes(e.code)) break; continue; }
    // 👀 % người CHƯA theo dõi trong số người thấy bài (khoá K133: đo độ lan, bài tốt ~91%). Cần quyền đọc thống kê trang; Facebook từ chối thì ghi lý do để CRM báo, không báo lỗi trang
    if (!nfOk) continue;
    try {
      const k = await graph(r.fb_id + '/insights?metric=post_impressions_unique,post_impressions_fan_unique', p.token), v = name => { const m = (k.data || []).find(d => d.name === name); return m && m.values && m.values[0] ? Number(m.values[0].value) || 0 : 0; };
      await run(x.db, 'UPDATE fp_posts SET eng_reach = ?, eng_fan = ? WHERE id = ?', v('post_impressions_unique'), v('post_impressions_fan_unique'), r.id);
      if (nfErr) { await kvDel(x.db, 'fp_nf_err'); nfErr = ''; }
    } catch (e) { nfOk = false; nfErr = String(e.message || e).slice(0, 200); await kvSet(x.db, 'fp_nf_err', JSON.stringify({ at: now, msg: nfErr }), 7 * DAY); }
  }
}
export async function fpTick(x) {
  useEnv(x);
  const pages = await all(x.db, 'SELECT * FROM fp_pages WHERE active = 1'); if (!pages.length) return;
  const now = Date.now(), P = Object.fromEntries(pages.map(r => [r.id, Object.assign({}, r, { cfg: pageCfg(r.cfg) })]));
  for (const p of Object.values(P)) { try { await fpScan(x, p); } catch (e) { console.error('fpScan', e.message); } } // quét bình luận mới (phòng khi webhook chậm / app chưa duyệt)
  // nhắc 1 lần: khách đã nhắn (cửa sổ 24 giờ đang mở) nhưng chưa để số, im 3 tiếng
  if (vnHour(now) >= 8 && vnHour(now) < 21) {
    for (const u of await all(x.db, "SELECT * FROM fp_users WHERE phone = '' AND nudged = 0 AND last_in BETWEEN ? AND ? AND pause < ? LIMIT 20", now - 22 * 3600e3, now - 3 * 3600e3, now)) {
      const p = P[u.page]; if (!p || !p.cfg.nudge) continue;
      await run(x.db, 'UPDATE fp_users SET nudged = 1 WHERE psid = ?', u.psid);
      const t = 'Dạ ' + given(u.name) + ' ơi, quà cẩm nang “Sống khỏe chủ động” em vẫn giữ cho mình nha 🎁 Mình bấm bên dưới để nhận, hoặc cần hỏi gì thêm cứ nhắn em ạ.';
      try { await send(x, p, u.psid, t, [{ content_type: 'text', title: '🎁 Nhận quà', payload: 'GIFT' }]); await flog(x, p.id, 'nudge', { name: u.name, reply: t }); } catch (e) { console.error('fp nudge', e.message); }
    }
  }
  const day = fmtDate(now, 'yyyyMMdd');
  try { await fpEng(x, P, now, day); } catch (e) { console.error('fpEng', e.message); }
  try { await fpCmt(x, P, now); } catch (e) { console.error('fpCmt', e.message); }
  // đăng bài tới giờ (trong 2 tiếng sau giờ hẹn)
  for (const r of await all(x.db, "SELECT * FROM fp_posts WHERE day = ? AND status IN ('draft', 'ok')", day)) {
    const p = P[r.page]; if (!p) continue;
    const t = slotTime(day, r.slot); if (now < t || now > t + 2 * 3600e3 || !String(r.text || '').trim()) continue;
    if (r.status === 'draft' && (p.cfg.mode !== 'auto' || !p.cfg.post || p.cfg.slots.indexOf(r.slot) < 0)) continue;
    await publish(x, p, r);
  }
  // soạn trước: mỗi lần chạy tối đa 2 bài liền nhau (💸 25/11/2026: trước 1 bài / lượt 10 phút → cache AI 5 phút của phần TÀI LIỆU hết hạn, bài nào cũng trả tiền ghi mới; nay bài thứ 2 đọc lại cache của bài đầu, như zbotTick). Bài lỗi thì dừng lượt.
  if (!x.env.ANTHROPIC_API_KEY) return;
  let wrote = 0;
  const days = [day, fmtDate(now + DAY, 'yyyyMMdd'), fmtDate(now + 2 * DAY, 'yyyyMMdd')]; // 29/11/2026: soạn trước 2 ngày như nhóm Zalo, nhân sự kịp duyệt
  const have = new Set((await all(x.db, 'SELECT id FROM fp_posts WHERE day IN (?, ?, ?)', ...days)).map(r => r.id));
  for (const d of days) for (const p of Object.values(P)) {
    if (!p.cfg.post) continue;
    for (const sl of p.cfg.slots) {
      const id = p.id + '_' + d + '_' + sl.replace(':', '');
      if (have.has(id) || slotTime(d, sl) < now + 20 * 60e3) continue;
      try { await fpWrite(x, p, d, sl, '', ''); } catch (e) { console.error('fpWrite', e.message); await kvSet(x.db, 'fp_write_err', fmtDate(now, 'HH:mm dd/MM') + ' (' + p.name + '): ' + String(e.message).slice(0, 200)); return; }
      if (++wrote >= 2) return;
    }
  }
  if (!wrote) await fpPlanTick(x, P, now); // 📋 không còn bài cần soạn → lập kế hoạch chủ đề các ngày sau
}
/** 🔗 11/12/2026 (khoá content Tuấn Hà): Facebook hạn chế bài có link ra ngoài → bài đăng KHÔNG kèm link. 2–2,5 tiếng sau, trang tự bình luận 1 câu mời
 * rồi trả lời chính bình luận đó bằng link (sản phẩm / nhóm Zalo / bài không có sản phẩm → trang quà tặng). Facebook không cho app ghim bình luận → CRM có nút 📌 để nhân sự ghim. */
export const FP_CM = {
  zalo: ['💬 Nhà mình muốn được tư vấn riêng, hỏi đáp mỗi ngày cùng đội ngũ Thực Dưỡng Lành thì vào nhóm Zalo nha 👇', '💬 Vào nhóm Zalo: '],
  sp: ['📌 Nhà mình muốn xem kỹ thành phần, cách dùng thì em để link ngay dưới bình luận này nha 👇', '👉 Xem chi tiết: '],
  qua: ['🎁 Thực Dưỡng Lành có quà tặng miễn phí cho nhà mình (cẩm nang sống khỏe, khoá học dinh dưỡng), nhận ở link dưới bình luận này nha 👇', '🎁 Nhận quà tại đây: '],
};
const fpCmLink = r => r.link || 'https://thucduonglanh.vn/qua-tang/?utm_source=facebook&utm_medium=fanpage&utm_campaign=' + r.id;
const fpCmKind = r => /\/nhom-zalo\//.test(r.link || '') ? 'zalo' : r.link ? 'sp' : 'qua';
async function fpCmt(x, P, now) {
  for (const r of await all(x.db, "SELECT id, page, fb_id, link, topic, sent_at FROM fp_posts WHERE status = 'sent' AND fb_id != '' AND cmt = '' AND sent_at BETWEEN ? AND ? LIMIT 5", now - DAY, now - 2 * 3600e3)) {
    if (now < r.sent_at + 2 * 3600e3 + (r.sent_at % 1800e3)) continue; // 2–2,5 tiếng, mỗi bài lệch 1 chút như người thật
    const p = P[r.page]; if (!p) continue;
    const own = await run(x.db, "UPDATE fp_posts SET cmt = '…' WHERE id = ? AND cmt = ''", r.id); if (!own.meta || !own.meta.changes) continue; // chặn bình luận trùng
    const k = FP_CM[fpCmKind(r)];
    try {
      const c = await graph(r.fb_id + '/comments', p.token, { message: k[0] });
      await graph(c.id + '/comments', p.token, { message: k[1] + fpCmLink(r) });
      await run(x.db, 'UPDATE fp_posts SET cmt = ? WHERE id = ?', String(c.id), r.id);
      await flog(x, p.id, 'post', { name: p.name, text: '🔗 Đã bình luận link dưới bài: ' + (r.topic || ''), reply: 'https://www.facebook.com/' + r.fb_id + '?comment_id=' + String(c.id).split('_').pop() });
    } catch (e) {
      await run(x.db, 'UPDATE fp_posts SET cmt = ? WHERE id = ?', 'err: ' + String(e.message).slice(0, 200), r.id);
      await flog(x, p.id, 'error', { name: p.name, text: 'Chưa bình luận link được dưới bài “' + (r.topic || '') + '”: ' + e.message });
      await pageErr(x, p, e);
    }
  }
}
async function publish(x, p, r) {
  const now = Date.now();
  await run(x.db, "UPDATE fp_posts SET status = 'sending', sent_at = ? WHERE id = ? AND status = ?", now, r.id, r.status); // chặn đăng trùng
  try {
    // 🖼 có ảnh → đăng bài ảnh (/photos). 🔗 11/12/2026: link không để trong bài nữa, fpCmt bình luận link sau 2–2,5 tiếng
    const im = imgList(r.img).map(absImg), msg = plain(r.text);
    let j;
    if (im.length > 1) { // 30/11/2026 nhiều ảnh: tải từng ảnh lên (chưa đăng) rồi đăng 1 bài gắn cả album
      const ids = []; for (const u of im) ids.push((await graph(p.id + '/photos', p.token, { url: u, published: false })).id);
      j = await graph(p.id + '/feed', p.token, { message: msg, attached_media: ids.map(id => ({ media_fbid: id })) });
    } else j = im.length ? await graph(p.id + '/photos', p.token, { url: im[0], message: msg })
      : await graph(p.id + '/feed', p.token, { message: msg });
    if (j.post_id) j.id = j.post_id; // /photos trả mã ảnh (id) + mã bài (post_id): lưu mã bài để xem / chia sẻ / đếm tương tác
    await run(x.db, "UPDATE fp_posts SET status = 'sent', fb_id = ?, err = '' WHERE id = ?", String(j.id || ''), r.id);
    await flog(x, p.id, 'post', { name: p.name, text: r.topic || String(r.text).slice(0, 120), reply: j.id ? 'https://facebook.com/' + j.id : '' });
  } catch (e) {
    await run(x.db, "UPDATE fp_posts SET status = 'err', err = ? WHERE id = ?", String(e.message).slice(0, 300), r.id);
    await flog(x, p.id, 'error', { name: p.name, text: 'Không đăng được bài: ' + e.message });
    await pageErr(x, p, e);
    await telegram(x.env, '⚠️ <b>Fanpage “' + esc(p.name) + '” chưa đăng được bài</b> ' + esc(r.slot) + '\n' + esc(e.message) + '\n👉 ' + CRM_URL + '/#fanpage');
  }
}

/** AI soạn 1 bài cho 1 trang (hint: ý nhân sự gõ khi bấm "Viết lại"; grp: nhóm khách nhân sự chọn, '' = giữ nhóm cũ khi có ý kiến / xoay vòng) */
const absImg = u => !u ? '' : /^https?:/.test(u) ? u : 'https://thucduonglanh.vn' + u; // Facebook tải ảnh theo link đầy đủ
async function fpWrite(x, p, day, slot, hint, by, grp, fid) { // fid: viết lại bài đã đổi giờ thì giữ mã bài cũ
  const know = await kb(), prods = prodMap(know), wd = new Date(slotTime(day, '12:00') + TZ_MS).getUTCDay(), c = p.cfg;
  const si = Math.max(0, c.slots.indexOf(slot)), id = fid || p.id + '_' + day + '_' + slot.replace(':', '');
  // 📅 29/11/2026 (như nhóm Zalo): khung theo thứ + ngày lễ / rằm / mùng 1 (zday.js) · 📋 chủ đề trong kế hoạch (đã duyệt / nháp) · 🎁 ưu đãi đang chạy cho bài bán
  const live = await fpOffers(x, p.id, slotTime(day, '12:00')), fr = fpFrame(day, slot, si, live), pl = await fpPlanGet(x, id);
  const theme = pl && FUN[pl.f] ? Object.assign({}, fr, { f: pl.f }) : fr, lu = lunar(day), hh = Number(slot.slice(0, 2));
  const tod = hh < 9 ? 'sáng sớm' : hh < 11 ? 'buổi sáng' : hh < 13 ? 'buổi trưa' : hh < 18 ? 'buổi chiều' : 'buổi tối';
  // 📊 học từ số đo: bài cùng tầng của trang này nhiều / ít tương tác nhất trong 45 ngày (bình luận, chia sẻ nặng hơn thích)
  const scored = await all(x.db, "SELECT topic, eng_react + 3 * eng_cmt + 5 * eng_share AS sc FROM fp_posts WHERE page = ? AND status = 'sent' AND eng_at > 0 AND sent_at >= ? AND funnel = ? ORDER BY sc DESC", p.id, Date.now() - 45 * DAY, theme.f);
  const learn = scored.length >= 4 ? 'Bài cùng loại trên trang này được hưởng ứng nhiều nhất (học cách đặt vấn đề, cách hỏi):\n' + scored.slice(0, 3).map(r => '- ' + r.topic + ' (' + r.sc + ' điểm)').join('\n') + '\nBài ít hưởng ứng (tránh kiểu này):\n' + scored.slice(-2).map(r => '- ' + r.topic + ' (' + r.sc + ' điểm)').join('\n') : '';
  // 🎯 nhóm khách + tension (insight.js): chỉ trong nhóm trang nhắm tới (cfg.aud), viết lại theo ý kiến thì giữ nhóm cũ
  const old = await first(x.db, 'SELECT ins FROM fp_posts WHERE id = ?', id); let og = ''; try { og = hint && old && old.ins ? JSON.parse(old.ins).g || '' : ''; } catch (e) { }
  const ip = await insPick(x, 'fb', grp || og || (pl ? pl.g : ''), Object.assign({ only: c.aud, f: theme.f }, pl && pl.sp ? { prod: pl.sp } : {}));
  const plTn = pl && pl.tn && ip.g && ip.g.id === pl.g ? pl.tn : '';
  const recent = await all(x.db, "SELECT page, day, topic, img FROM fp_posts WHERE topic != '' AND day >= ? ORDER BY day DESC LIMIT 30", fmtDate(Date.now() - 8 * DAY, 'yyyyMMdd'));
  const used = new Set(recent.flatMap(r => imgList(r.img))), lib = (await imgLib()).filter(i => !used.has(i.url)); // 🖼 29/11/2026 (anh Sơn): kèm ảnh thật như bài nhóm Zalo, không lặp ảnh đã dùng gần đây
  const ask = [
    'Viết 1 bài đăng cho fanpage Facebook "' + p.name + '" của Thực Dưỡng Lành.',
    c.voice ? 'Trang này: ' + c.voice : 'Người theo dõi phần lớn là cô chú trung niên, mẹ bỉm, người ăn chay, dân văn phòng quan tâm sống khỏe.',
    'Ngày: ' + ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][wd] + ' ' + day.slice(6, 8) + '/' + day.slice(4, 6) + (theme.ev && !theme.moved ? ' (âm lịch: ' + lu.text + ') · dịp: ' + theme.ev : '') + ', đăng lúc ' + slot.replace(':', 'h') + ' (' + tod + ', lời chào hợp buổi).',
    pl ? 'Chủ đề ' + (pl.status === 'ok' ? 'ĐÃ DUYỆT' : 'đã lên') + ' trong kế hoạch nội dung (viết đúng chủ đề này): ' + pl.topic + ' (tầng phễu: ' + FUN[theme.f].name + ')' + (pl.idea ? '\nGóc viết / câu mở gợi ý: ' + pl.idea : '') + (pl.cta ? '\nLối ra của bài: ' + pl.cta : '') + (pl.sp ? '\nSản phẩm của bài: mã ' + pl.sp : '') + '\nKhung chủ đề theo thứ / dịp: ' + fr.t + (hint ? '\nYêu cầu thêm của nhân sự: ' + hint : '')
      : 'Chủ đề: ' + theme.t + ' (tầng phễu: ' + FUN[theme.f].name + ')' + (hint ? '\nYêu cầu thêm của nhân sự: ' + hint : ''),
    '', insBlock(ip, theme.f), plTn ? 'TENSION ĐÃ CHỌN TRONG KẾ HOẠCH (dùng đúng tension này): ' + plTn : '',
    theme.f === 'BOFU' ? (live.length ? 'ƯU ĐÃI ĐANG CHẠY (chỉ nói đúng như sau):\n' + live.map(o => '- ' + [o.title, o.prod ? 'sản phẩm: ' + o.prod : '', o.text, o.until ? 'hạn đến ' + o.until : ''].filter(Boolean).join(' · ')).join('\n') : 'Hiện không có ưu đãi riêng: không bịa khuyến mãi, chỉ nhắc đặt trên web được kiểm hàng trước khi nhận (KHÔNG nói miễn phí ship).') : '',
    learn, 'Chủ đề là khung bắt buộc: giữ đúng chủ đề, chỉ chọn góc viết (món, mẹo, nguyên liệu, câu hỏi, sản phẩm) chạm đúng tension của nhóm khách trên.', '',
    await edBlock(x, 'fb'), // ✍️ 12/11/2026: học từ bài nhân sự đã sửa
    recent.length ? 'Các bài gần đây của mọi fanpage (KHÔNG lặp lại chủ đề / nguyên liệu / món / sản phẩm đã viết):\n' + recent.map(r => '- ' + r.day.slice(6, 8) + '/' + r.day.slice(4, 6) + ': ' + r.topic).join('\n') : '',
    '',
    'Cách viết cho Facebook: dòng đầu là câu mở thu hút (câu hỏi, điều bất ngờ, hình ảnh gần gũi), không giật tít, không hù dọa bệnh tật. 100–200 chữ, đoạn ngắn 1–2 câu, mỗi ý bắt đầu bằng 1 emoji. KHÔNG dùng dấu ** hay # (Facebook không hiện). Giọng ấm áp, gần gũi, kính trọng, xưng "Thực Dưỡng Lành" hoặc "em".',
    theme.f === 'BOFU' && fr.dd ? 'Lối ra (Ngày Đôi, 14/12/2026): mời bấm link ở bình luận để tự đặt trên web thucduonglanh.vn nhận quà Ngày Đôi (không cần mã, quà tự vào đơn, chỉ trong ngày). Fanpage CHỈ nói quà, KHÔNG nói miễn phí ship. Không ghi "đặt ngay", không thúc ép.'
    : theme.f === 'BOFU' ? 'Lối ra (khoá K133: không chốt đơn trên Facebook, người lạ thấy bài bán dễ bỏ theo dõi): mời vào nhóm Zalo "Sống khỏe cùng Thực Dưỡng Lành" để được tư vấn riêng, hỏi đáp mỗi ngày và nhận ưu đãi dành cho thành viên (hệ thống tự để link vào nhóm ở bình luận, bài vẫn ghi mã SẢN PHẨM). Không giục mua, không ghi "đặt ngay"' + (c.cta && c.reply ? '; có thể thêm "bình luận ZALO để em gửi link nhóm".' : '.') :
    c.cta && c.reply ? 'Kết bài bằng 1 dòng mời bình luận để nhận quà, đổi cách nói mỗi bài, ví dụ: "Bình luận “QUÀ” để em gửi tặng cẩm nang Sống khỏe chủ động miễn phí nha 🎁".' : 'Kết bằng 1 câu hỏi nhẹ mời mọi người chia sẻ.',
    'Đúng sự thật: thông tin sản phẩm, thành phần, giá, ưu đãi CHỈ lấy từ TÀI LIỆU. Kiến thức chung chỉ nói điều phổ thông, an toàn, không số liệu nghiên cứu, không trích dẫn chuyên gia, không bịa câu chuyện / cảm nhận khách hàng.',
    'Không dùng các từ "chữa", "điều trị", "khỏi bệnh", "đặc trị", "thay thuốc", "thần dược". Nếu bài nói về sản phẩm: thêm 1 dòng cuối "Sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh."',
    'Không để link, không để số điện thoại, không nhắc "link ở bình luận" trong bài (hệ thống tự bình luận link sau khi đăng).',
    lib.length ? 'KHO ẢNH THẬT (số. mô tả ảnh) – nếu bài KHÔNG nói chủ yếu về 1 sản phẩm, LUÔN chọn 1 ảnh minh hoạ hợp nhất với nội dung bài (ưu tiên đúng món / nguyên liệu / hoạt động; không có ảnh đúng hẳn thì chọn ảnh gần nhất về không khí, chủ đề):\n' + lib.map((i, n) => (n + 1) + '. ' + i.alt).join('\n') : '',
    '',
    'Trả về đúng định dạng:\nCHỦ ĐỀ: <tóm tắt chủ đề trong 10 chữ, nêu rõ nguyên liệu / món / sản phẩm>\n' + INS_HEAD + '\nSẢN PHẨM: <mã sản phẩm dạng chữ-thường-gạch-ngang nếu bài nói chủ yếu về 1 sản phẩm, không thì ghi "không">\nẢNH: <số ảnh trong KHO ẢNH THẬT>\n---\n<nội dung bài>'
  ].filter(s => s !== null).join('\n');
  const req = { model: WRITER, max_tokens: 4000, output_config: { effort: 'medium' },
    system: [{ type: 'text', text: 'Bạn viết bài cho fanpage Facebook của Thực Dưỡng Lành (VitaGreen Nutrition). Tiếng Việt chuẩn, tự nhiên.\n' + TRUTH_FB },
      { type: 'text', text: 'TÀI LIỆU (thông tin chính thức của Thực Dưỡng Lành):\n\n' + know, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: ask }] };
  let res; // bị bộ lọc an toàn từ chối nhầm → máy chủ Anthropic tự chuyển mô hình dự phòng (như zbot.js)
  try { res = await ai(x.env).beta.messages.create(Object.assign({ betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, req), { headers: { 'x-tdl-muc': 'fb-bai' } }); }
  catch (e) { if (!(e instanceof Anthropic.BadRequestError)) throw e; res = await ai(x.env).messages.create(req, { headers: { 'x-tdl-muc': 'fb-bai' } }); }
  if (res.stop_reason === 'refusal') throw new Error('AI từ chối viết bài');
  const [head, bodyRaw] = insSplit(textOf(res)); // AI quên dòng "---" vẫn tách được ghi chú khỏi bài (30/11/2026)
  const body = insViet(plain(safe(bodyRaw.trim())));
  const topic = ((head.match(/CHỦ ĐỀ:\s*(.+)/) || [])[1] || body.split('\n')[0]).replace(/\*/g, '').trim().slice(0, 120);
  const code = ((head.match(/SẢN PHẨM:\s*(?:\[\[sp:)?([a-z0-9-]+)/) || [])[1] || ''); // gpt-oss có lúc ghi [[sp:mã]]
  const pool = lib.length ? lib : await imgLib(), pick = lib[Number((head.match(/ẢNH:\s*(\d+)/) || [])[1]) - 1] || pool[[...id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % (pool.length || 1)]; // 🖼 11/12/2026 (anh Sơn): bài nào cũng có ảnh; AI không chọn thì lấy 1 ảnh kho chưa dùng gần đây
  const img = absImg(prods[code] && prods[code].img ? prods[code].img : pick ? pick.url : '');
  if (!body) throw new Error('AI chưa viết được bài');
  const link = theme.f === 'BOFU' && fr.dd ? (prods[code] ? prods[code].url : 'https://thucduonglanh.vn/') + '?utm_source=facebook&utm_medium=fanpage&utm_campaign=' + id : theme.f === 'BOFU' ? 'https://thucduonglanh.vn/nhom-zalo/?utm_source=facebook&utm_medium=fanpage&utm_campaign=' + id : prods[code] ? prods[code].url + '?utm_source=facebook&utm_medium=fanpage&utm_campaign=' + id : ''; // 💬 02/12/2026 khoá K133: bài bán dẫn vào nhóm Zalo (cổng /nhom-zalo/ xin số trước, ghi nguồn), bài khác giữ link sản phẩm. 🛒 29/11/2026: mã bài (như nhóm Zalo) → đơn ghi nguồn "facebook / fanpage / <mã bài>", CRM đếm đơn từng bài
  const now = Date.now(), ins = Object.assign(insParse(head, ip.bank, ip.g), { w: insRisk(body), v: insStyle(body), b: ip.big ? ip.big.t : '' }); if (ip.angle) ins.a = ip.angle;
  await run(x.db, `INSERT INTO fp_posts (id, page, day, slot, topic, text, link, prod, status, by_name, at, funnel, ins, img) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET topic = excluded.topic, text = excluded.text, link = excluded.link, prod = excluded.prod, img = excluded.img, status = 'draft', by_name = excluded.by_name, at = excluded.at, err = '', funnel = excluded.funnel, ins = excluded.ins`,
    id, p.id, day, slot, topic, body.slice(0, 5000), link, prods[code] ? code : '', by || 'AI', now, theme.f, JSON.stringify(ins), img);
  await insLog(x, 'fb', { g: ins.g, gn: ins.gn, f: theme.f, t: ins.t, ref: id, sp: prods[code] ? code : '', a: ins.a, b: ins.b });
  if (c.mode !== 'auto' && !by) x.later(telegram(x.env, '📝 <b>Bài fanpage chờ duyệt</b> – ' + esc(p.name) + ' · ' + slot + ' ' + day.slice(6, 8) + '/' + day.slice(4, 6) + ': ' + esc(topic) + '\n👉 Duyệt / sửa: ' + CRM_URL + '/#fanpage'));
  return { id, topic };
}

/* ---------------------------------------------------------------- 👥 Bài cho nhóm Facebook "Sống khỏe cùng thực dưỡng lành mạnh" (28/11/2026, anh Sơn)
 * Meta bỏ quyền cho ứng dụng đăng vào nhóm từ 22/04/2024 → không tự đăng được. Dùng lại bài nhóm Zalo ĐÃ DUYỆT (zb_posts sáng / tối),
 * đổi mã theo dõi link sang facebook / nhom / <mã bài> (đơn từ nhóm FB tính riêng), nhân sự Copy + Lưu ảnh → dán vào nhóm, hẹn giờ, bấm ✅ (KV fbg_done). */
const FBG_URL = 'https://www.facebook.com/groups/1385891525992405';
export const fbgText = t => String(t || '')
  .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/gm, '$1$2').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?]|$)/gm, '$1$2') // Facebook không có chữ đậm / nghiêng kiểu Zalo
  .replace(/nhóm Zalo này/gi, 'nhóm này').replace(/trong nhóm Zalo/gi, 'trong nhóm')
  .replace(/utm_source=zalo&utm_medium=nhom/g, 'utm_source=facebook&utm_medium=nhom');
async function fbgList(x, now) {
  const at = Object.fromEntries(((await zCfg(x)).slots || []).map(s => [s.id, s.at])), done = await kvJson(x.db, 'fbg_done', {});
  const rows = await all(x.db, "SELECT id, day, slot, topic, text, img, at_time, funnel FROM zb_posts WHERE day >= ? AND day <= ? AND slot IN ('sang', 'toi') AND status IN ('ok', 'sent') ORDER BY day, slot", fmtDate(now - DAY, 'yyyyMMdd'), fmtDate(now + 3 * DAY, 'yyyyMMdd'));
  const n = {};
  for (const o of await all(x.db, "SELECT source, first_source, status FROM orders WHERE time >= ? AND (source LIKE 'facebook / nhom / %' OR first_source LIKE 'facebook / nhom / %')", now - 30 * DAY)) {
    const m = !isVoid(o.status) && (String(o.source).match(/^facebook \/ nhom \/ (\S+)/) || String(o.first_source).match(/^facebook \/ nhom \/ (\S+)/)); if (m) n[m[1]] = (n[m[1]] || 0) + 1;
  }
  return { url: FBG_URL, posts: rows.map(p => ({ id: p.id, day: p.day, slot: p.slot, at: p.at_time || at[p.slot] || '', topic: p.topic, funnel: p.funnel, img: p.img, text: fbgText(p.text), done: done[p.id] || null, orders: n[p.id] || 0 })) };
}

/* ---------------------------------------------------------------- CRM → tab 📘 Fanpage (Quản lý, Quản trị, Marketing; kết nối ứng dụng: Quản trị) */
export async function crmFp(x, u, d, crmLog) {
  useEnv(x);
  if (u.level < 2 && u.role !== 'Marketing') return { ok: false, error: 'Chỉ Quản lý, Quản trị và Marketing dùng được Trợ lý Fanpage.' };
  const a = d.action, now = Date.now(), admin = u.level >= 3;
  if (/^fp_plan_/.test(a)) return crmFpPlan(x, u, d, crmLog, pageGet); // 📋 kế hoạch chủ đề (fbplan.js)
  if (['fp_app', 'fp_app2', 'fp_ptoken2', 'fp_connect', 'fp_ptoken', 'fp_del', 'fp_track'].includes(a) && !admin) return { ok: false, error: 'Chỉ Quản trị kết nối / gỡ fanpage được.' };
  if (a === 'fp_view') {
    const app = await appCfg(x), from = fmtDate(now - DAY, 'yyyyMMdd');
    const tk = await fpTracked(x), trackSet = Array.isArray(await kvJson(x.db, 'fp_track', null));
    const pages = (await all(x.db, "SELECT id, name, active, cfg, at, err, last_ev, (token2 != '') AS t2 FROM fp_pages ORDER BY name")).map(r => Object.assign({}, r, { cfg: pageCfg(r.cfg), track: tk.has(String(r.id)) }));
    const posts = await all(x.db, 'SELECT id, page, day, slot, topic, text, link, prod, status, by_name, at, sent_at, fb_id, err, funnel, ins, img, eng_react, eng_cmt, eng_share, cmt FROM fp_posts WHERE day >= ? ORDER BY day, slot, page', from);
    const plan = await all(x.db, "SELECT * FROM fp_plan WHERE day >= ? AND status != 'skip' AND id NOT IN (SELECT id FROM fp_posts) ORDER BY day, slot LIMIT 120", fmtDate(now, 'yyyyMMdd')); // 📋 chủ đề chưa thành bài
    const ordN = {}; for (const o of await all(x.db, "SELECT source, first_source, status FROM orders WHERE time >= ? AND (source LIKE 'facebook / fanpage / %' OR first_source LIKE 'facebook / fanpage / %')", now - 30 * DAY)) { const m = !isVoid(o.status) && (String(o.source).match(/^facebook \/ fanpage \/ (\S+)/) || String(o.first_source).match(/^facebook \/ fanpage \/ (\S+)/)); if (m) ordN[m[1]] = (ordN[m[1]] || 0) + 1; }
    for (const r of posts) if (ordN[r.id]) r.orders = ordN[r.id];
    const log = await all(x.db, 'SELECT rid, at, page, kind, name, text, reply, done_at, done_by FROM fp_log ORDER BY rid DESC LIMIT 80');
    const open = await all(x.db, "SELECT rid, at, page, kind, name, text, reply, done_at, done_by FROM fp_log WHERE kind = 'handoff' AND done_at IS NULL AND at > ? ORDER BY rid DESC LIMIT 30", now - 7 * DAY); // ca cần người thật chưa xử lý: ghim lên đầu
    const stats = await all(x.db, 'SELECT kind, count(*) AS n FROM fp_log WHERE at > ? GROUP BY kind', now - 7 * DAY);
    const talk = await first(x.db, "SELECT count(*) AS n FROM fp_users WHERE last_in > ?", now - 7 * DAY);
    const insG = (await insBank(x)).map(g => ({ id: g.id, name: g.name, on: g.on }));
    return { ok: true, learnEd: await edCount(x, 'fb'), edR: (await edCount(x, 'reply')).ids, insG, app: { id: app.id, secret: !!app.secret, verify: admin ? app.verify : '', config: app.config, hook: HOOK_URL, cb: CB_URL, verified: Number(await kvGet(x.db, 'fp_verified')) || 0 }, app2: await (async () => { const a2 = await app2Cfg(x); return { id: a2.id, secret: !!a2.secret }; })(),
      pages, trackSet, camps: await fpCamps(x), posts, cm: FP_CM, plan, lib: (await imgLib()).map(i => ({ url: i.url, thumb: i.thumb || i.url, alt: i.alt })), grp: await fbgList(x, now), log, open, stats, talk: talk ? talk.n : 0, err: await kvGet(x.db, 'fp_write_err'), aiOn: !!x.env.ANTHROPIC_API_KEY, admin, now };
  }
  if (a === 'fp_gdone') { // 👥 đánh dấu đã đăng bài vào nhóm Facebook (giữ 14 ngày)
    const id = String(d.id || ''); if (!/^\d{8}_(sang|toi)$/.test(id)) return { ok: false, error: 'Không tìm thấy bài.' };
    const m = await kvJson(x.db, 'fbg_done', {}), lim = fmtDate(now - 14 * DAY, 'yyyyMMdd');
    for (const k of Object.keys(m)) if (k.slice(0, 8) < lim) delete m[k];
    if (d.undo) delete m[id]; else m[id] = { at: now, by: u.name };
    await kvSet(x.db, 'fbg_done', JSON.stringify(m));
    await crmLog(x, u, 'Bài nhóm Facebook', id, '', d.undo ? 'Bỏ đánh dấu đã đăng' : 'Đã đăng vào nhóm', '');
    return { ok: true };
  }
  if (a === 'fp_app') {
    const app = await appCfg(x), id = String(d.appId || '').replace(/\D/g, ''), sec = String(d.secret || '').trim();
    if (!id) return { ok: false, error: 'Thiếu App ID (dãy số trong trang ứng dụng Meta).' };
    if (sec && !/^[a-f0-9]{32}$/i.test(sec)) return { ok: false, error: 'App Secret chưa đúng (32 ký tự chữ và số).' };
    app.id = id; if (sec) app.secret = sec; app.config = String(d.config || '').replace(/\D/g, '');
    if (!app.verify) app.verify = 'tdl' + randHex(12);
    await kvSet(x.db, 'fp_app', JSON.stringify(app));
    await crmLog(x, u, 'Cài đặt ứng dụng Facebook', '', '', 'App ' + id, sec ? 'Đổi App Secret' : '');
    return { ok: true };
  }
  if (a === 'fp_app2') { // 💬 app Messenger riêng: App ID + App Secret (trống cả 2 + off = gỡ)
    if (d.off) { await kvDel(x.db, 'fp_app2'); await run(x.db, "UPDATE fp_pages SET token2 = ''"); PG.clear(); await crmLog(x, u, 'Cài đặt ứng dụng Facebook', '', '', 'Gỡ app Messenger riêng', ''); return { ok: true }; }
    const a2 = await app2Cfg(x), id = String(d.appId || '').replace(/\D/g, ''), sec = String(d.secret || '').trim();
    if (!id) return { ok: false, error: 'Thiếu App ID của app Messenger.' };
    if (sec && !/^[a-f0-9]{32}$/i.test(sec)) return { ok: false, error: 'App Secret chưa đúng (32 ký tự chữ và số).' };
    if (!sec && !a2.secret) return { ok: false, error: 'Thiếu App Secret của app Messenger.' };
    if (id === (await appCfg(x)).id) return { ok: false, error: 'Đây là App ID của app chính. Dán App ID của app “Tin nhắn Thực Dưỡng Lành”.' };
    a2.id = id; if (sec) a2.secret = sec;
    await kvSet(x.db, 'fp_app2', JSON.stringify(a2));
    await crmLog(x, u, 'Cài đặt ứng dụng Facebook', '', '', 'App Messenger ' + id, sec ? 'Đổi App Secret' : '');
    return { ok: true };
  }
  if (a === 'fp_ptoken2') { // 💬 dán mã trang tạo ở app Messenger (Cài đặt API Messenger → Tạo mã) → token2 + đăng ký nhận tin nhắn qua app này
    const tk = String(d.ptk || '').trim(); if (tk.length < 40) return { ok: false, error: 'Mã truy cập chưa đúng.' };
    const a2 = await app2Cfg(x); if (!a2.id || !a2.secret) return { ok: false, error: 'Lưu App ID và App Secret của app Messenger trước.' };
    let dbg; try { dbg = (await graph('debug_token?input_token=' + encodeURIComponent(tk), a2.id + '|' + a2.secret)).data || {}; } catch (e) { return { ok: false, error: 'Facebook không nhận mã này: ' + e.message }; }
    if (!dbg.is_valid) return { ok: false, error: 'Mã đã hết hạn hoặc không đúng. Tạo mã mới rồi dán lại.' };
    if (String(dbg.app_id) !== String(a2.id)) return { ok: false, error: 'Mã này của ứng dụng khác (không phải app Messenger ' + a2.id + ').' };
    if (dbg.type !== 'PAGE') return { ok: false, error: 'Cần mã TRANG (tạo ở app Messenger → Cài đặt API Messenger → Tạo mã cho trang).' };
    const id = String(dbg.profile_id || ''), r = await first(x.db, 'SELECT id, name FROM fp_pages WHERE id = ?', id);
    if (!r) return { ok: false, error: 'Trang ' + id + ' chưa kết nối ở app chính. Kết nối fanpage trước (bước 4).' };
    let err = ''; try { await graph(id + '/subscribed_apps', tk, { subscribed_fields: MSG_FIELDS }); } catch (e) { err = 'Chưa đăng ký nhận tin nhắn: ' + e.message; }
    await run(x.db, 'UPDATE fp_pages SET token2 = ? WHERE id = ?', tk, id); PG.delete(id);
    await crmLog(x, u, 'Kết nối fanpage', id, '', 'Mã app Messenger', r.name + (err ? ' · ' + err : ''));
    return { ok: true, name: r.name, err, miss: (dbg.scopes || []).indexOf('pages_messaging') < 0 };
  }
  if (a === 'fp_connect') { // link đăng nhập Facebook để chọn trang
    const app = await appCfg(x); if (!app.id || !app.secret) return { ok: false, error: 'Nhập App ID và App Secret trước.' };
    const st = randHex(12); await kvSet(x.db, 'fp_st_' + st, u.name, 20 * 60e3);
    const q = new URLSearchParams({ client_id: app.id, redirect_uri: CB_URL, state: st, response_type: 'code' });
    if (app.config) q.set('config_id', app.config); else q.set('scope', SCOPES); // ứng dụng loại Doanh nghiệp: Facebook Login for Business dùng config_id
    return { ok: true, url: 'https://www.facebook.com/v23.0/dialog/oauth?' + q };
  }
  if (a === 'fp_ptoken') { // dán mã truy cập trang (lấy ở trang ứng dụng Meta → Messenger → Tạo mã) hoặc mã người dùng
    const tk = String(d.ptk || '').trim(); if (tk.length < 40) return { ok: false, error: 'Mã truy cập chưa đúng.' };
    let list, miss = [];
    try { // debug_token (mã ứng dụng = App ID|App Secret): biết loại mã + quyền mà không cần quyền đọc trang
      const app = await appCfg(x); if (!app.id || !app.secret) return { ok: false, error: 'Lưu App ID và App Secret trước.' };
      const dbg = (await graph('debug_token?input_token=' + encodeURIComponent(tk), app.id + '|' + app.secret)).data || {};
      if (!dbg.is_valid) return { ok: false, error: 'Mã đã hết hạn hoặc không đúng ứng dụng Trợ lý Thực Dưỡng Lành. Tạo mã mới rồi dán lại.' };
      if (String(dbg.app_id) !== String(app.id)) return { ok: false, error: 'Mã này của ứng dụng khác (không phải App ID ' + app.id + ').' };
      miss = PERMS.filter(s => (dbg.scopes || []).indexOf(s) < 0);
      if (dbg.type === 'PAGE') {
        const id = String(dbg.profile_id || ''); let name = '';
        try { name = (await graph('me?fields=name', tk)).name || ''; } catch (e) { } // thiếu pages_read_engagement thì không đọc được tên
        list = [{ id, name: name || 'Fanpage ' + id, access_token: tk }];
      } else { // mã người dùng (vd Graph API Explorer, hết hạn sau 1 giờ) → đổi mã dài hạn → mã trang không hết hạn
        let long = tk;
        try { const j = await graph('oauth/access_token?grant_type=fb_exchange_token&client_id=' + app.id + '&client_secret=' + app.secret + '&fb_exchange_token=' + encodeURIComponent(tk), app.id + '|' + app.secret); if (j.access_token) long = j.access_token; } catch (e) { }
        list = await userPages(long);
      }
    } catch (e) { return { ok: false, error: 'Facebook không nhận mã này: ' + e.message }; }
    if (!list.length) return { ok: false, error: 'Mã này không quản lý fanpage nào.' };
    const pages = await savePages(x, list);
    await crmLog(x, u, 'Kết nối fanpage', '', '', pages.length + ' trang', pages.map(z => z.name).join(', ') + (miss.length ? ' · thiếu quyền: ' + miss.join(', ') : ''));
    return { ok: true, pages, miss };
  }
  if (a === 'fp_teach') { // ✍️ 12/11/2026: nhân sự sửa câu trả lời của trợ lý trong nhật ký → trợ lý học cho các lần sau (không sửa tin đã gửi)
    const l = await first(x.db, 'SELECT rid, kind, name, text, reply FROM fp_log WHERE rid = ?', Number(d.rid) || 0); if (!l || !l.reply) return { ok: false, error: 'Không tìm thấy câu trả lời.' };
    const hu = String(d.text || '').trim().slice(0, 2000); if (!hu) return { ok: false, error: 'Bạn chưa ghi câu trả lời đúng.' };
    const ok = await edAdd(x, 'reply', { id: 'fp' + l.rid, by: u.name, ch: l.kind === 'comment' ? 'bình luận Fanpage' : 'tin nhắn Fanpage', t: l.text, ai: l.reply, hu, note: String(d.note || '').trim().slice(0, 300) });
    await crmLog(x, u, 'Dạy trợ lý Fanpage', String(l.rid), '', 'Sửa câu trả lời', hu.slice(0, 120));
    return { ok: true, saved: ok };
  }
  if (a === 'fp_logmore') { // 🕘 xem thêm nhật ký cũ hơn
    return { ok: true, log: await all(x.db, 'SELECT rid, at, page, kind, name, text, reply, done_at, done_by FROM fp_log WHERE rid < ? ORDER BY rid DESC LIMIT 100', Number(d.before) || 0) };
  }
  if (a === 'fp_done') { // ✅ đánh dấu ca cần người thật đã xử lý (bỏ đánh dấu: undo)
    const r = await first(x.db, 'SELECT rid, name FROM fp_log WHERE rid = ?', Number(d.rid) || 0); if (!r) return { ok: false, error: 'Không tìm thấy.' };
    await run(x.db, 'UPDATE fp_log SET done_at = ?, done_by = ? WHERE rid = ?', d.undo ? null : now, d.undo ? '' : u.name, r.rid);
    await crmLog(x, u, 'Trợ lý Fanpage', String(r.rid), '', d.undo ? 'Bỏ đánh dấu đã xử lý' : 'Đã xử lý ca cần người thật', r.name || '');
    return { ok: true };
  }
  if (a === 'fp_track') { // 📌 chọn trang theo dõi (Quản trị). Bỏ theo dõi trang đang bật trợ lý → tắt trợ lý trang đó
    const all0 = await all(x.db, 'SELECT id, name, active FROM fp_pages'), want = new Set((Array.isArray(d.ids) ? d.ids : []).map(String)), ids = all0.filter(r => want.has(String(r.id))).map(r => String(r.id));
    const off = all0.filter(r => r.active && !want.has(String(r.id)));
    for (const r of off) { await run(x.db, 'UPDATE fp_pages SET active = 0 WHERE id = ?', r.id); PG.delete(String(r.id)); }
    await kvSet(x.db, 'fp_track', JSON.stringify(ids));
    await crmLog(x, u, 'Cài đặt fanpage', '-', '', 'Theo dõi ' + ids.length + ' / ' + all0.length + ' trang', off.length ? 'Tắt trợ lý: ' + off.map(r => r.name).join(', ') : '');
    return { ok: true, n: ids.length, off: off.length };
  }
  if (a === 'fp_page') { // bật / tắt + cài đặt 1 trang
    const r = await first(x.db, 'SELECT * FROM fp_pages WHERE id = ?', String(d.id || '')); if (!r) return { ok: false, error: 'Không tìm thấy trang.' };
    const c = pageCfg(r.cfg), n = d.cfg || {};
    for (const k of ['reply', 'like', 'dm', 'hide', 'ai', 'nudge', 'post', 'cta']) if (n[k] !== undefined) c[k] = !!n[k];
    if (n.mode === 'auto' || n.mode === 'approve') c.mode = n.mode;
    if (n.kw !== undefined) c.kw = String(n.kw).slice(0, 300);
    if (Array.isArray(n.replies)) { const rs = n.replies.map(s => String(s).trim().slice(0, 300)).filter(Boolean).slice(0, 12); if (rs.length) c.replies = rs; }
    for (const k of ['dm_text', 'gift_msg', 'voice']) if (n[k] !== undefined) c[k] = String(n[k]).slice(0, 1500);
    if (Array.isArray(n.aud)) c.aud = n.aud.map(v => String(v).slice(0, 40)).filter(Boolean).slice(0, 12); // nhóm khách trang nhắm tới (ngân hàng insight)
    if (!String(c.gift_msg).trim()) c.gift_msg = PCFG0.gift_msg;
    for (const k of ['gift_link', 'group']) if (n[k] !== undefined) { const v = String(n[k]).trim(); c[k] = /^https:\/\/\S+$/.test(v) ? v.slice(0, 300) : PCFG0[k]; }
    if (Array.isArray(n.slots)) c.slots = [...new Set(n.slots.map(s => String(s).trim()).filter(s => /^\d{1,2}:\d{2}$/.test(s)).map(s => s.padStart(5, '0')))].slice(0, 4).sort();
    const active = d.active === undefined ? r.active : d.active ? 1 : 0;
    if (active) { const tk = await fpTracked(x); if (!tk.has(String(r.id))) { tk.add(String(r.id)); await kvSet(x.db, 'fp_track', JSON.stringify([...tk])); } } // bật trợ lý = theo dõi trang
    await run(x.db, 'UPDATE fp_pages SET cfg = ?, active = ?, on_at = CASE WHEN ? = 1 AND active = 0 THEN ? ELSE on_at END WHERE id = ?', JSON.stringify(c), active, active, Date.now(), r.id); PG.delete(r.id);
    await crmLog(x, u, 'Cài đặt fanpage', r.id, r.name, active ? 'Bật' : 'Tắt', '');
    return { ok: true };
  }
  if (a === 'fp_scan') { // 🔄 quét bình luận ngay (trang đang bật)
    let n = 0, err = '';
    for (const r of await all(x.db, 'SELECT * FROM fp_pages WHERE active = 1')) { try { n += await fpScan(x, Object.assign({}, r, { cfg: pageCfg(r.cfg) })); } catch (e) { err = r.name + ': ' + e.message; } }
    return err && !n ? { ok: false, error: err } : { ok: true, n };
  }
  if (a === 'fp_resub' || a === 'fp_del') {
    const r = await first(x.db, 'SELECT * FROM fp_pages WHERE id = ?', String(d.id || '')); if (!r) return { ok: false, error: 'Không tìm thấy trang.' };
    if (a === 'fp_resub') { try { await graph(r.id + '/subscribed_apps', r.token, { subscribed_fields: FIELDS }); await run(x.db, "UPDATE fp_pages SET err = '' WHERE id = ?", r.id); PG.delete(r.id); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }
    try { await graph(r.id + '/subscribed_apps', r.token, undefined, 'DELETE'); } catch (e) { }
    await run(x.db, 'DELETE FROM fp_pages WHERE id = ?', r.id); PG.delete(r.id);
    await crmLog(x, u, 'Gỡ fanpage', r.id, r.name, '', ''); return { ok: true };
  }
  if (a === 'fp_post') { // sửa / duyệt / bỏ / dùng lại
    const p = await first(x.db, 'SELECT * FROM fp_posts WHERE id = ?', String(d.id || '')); if (!p) return { ok: false, error: 'Không tìm thấy bài.' };
    if (p.status === 'sent' || p.status === 'sending') return { ok: false, error: 'Bài này đã đăng rồi.' };
    const st = ['draft', 'ok', 'skip'].includes(d.status) ? d.status : p.status === 'err' ? 'draft' : p.status;
    const text = d.text === undefined ? p.text : String(d.text).slice(0, 5000), link = d.link === undefined ? p.link : /^https:\/\/\S+$/.test(String(d.link).trim()) ? String(d.link).trim().slice(0, 500) : '';
    await run(x.db, "UPDATE fp_posts SET text = ?, link = ?, status = ?, by_name = ?, at = ?, err = '' WHERE id = ?", text, link, st, u.name, now, p.id);
    if (d.text !== undefined) await edAdd(x, 'fb', { id: p.id, by: u.name, t: p.topic, ai: p.text, hu: text }); // ✍️ trợ lý học từ bản sửa
    await crmLog(x, u, 'Bài fanpage', p.id, '', { ok: 'Duyệt', skip: 'Bỏ', draft: 'Sửa' }[st] || st, p.topic);
    return { ok: true };
  }
  if (a === 'fp_img' || a === 'fp_time') { // 🖼 đổi ảnh bài (link kho ảnh / ảnh tải từ máy / '' = bỏ ảnh) · 🕐 đổi giờ đăng 1 bài (29/11/2026)
    const r = await first(x.db, 'SELECT id, day, slot, status, topic FROM fp_posts WHERE id = ?', String(d.id || '')); if (!r) return { ok: false, error: 'Không tìm thấy bài.' };
    if (r.status === 'sent' || r.status === 'sending') return { ok: false, error: 'Bài này đã đăng rồi.' };
    if (a === 'fp_img') {
      const im = await zImgSave(x, d.img, now); if (im.error) return { ok: false, error: im.error };
      await run(x.db, 'UPDATE fp_posts SET img = ?, by_name = ?, at = ? WHERE id = ?', im.img, u.name, now, r.id);
      await crmLog(x, u, 'Bài fanpage', r.id, '', im.img ? 'Đổi ảnh' : 'Bỏ ảnh', r.topic);
      return { ok: true, img: im.img };
    }
    const m = String(d.at || '').trim().match(/^(\d{1,2}):(\d{2})$/); if (!m || +m[1] > 23 || +m[2] > 59) return { ok: false, error: 'Giờ chưa đúng (vd 19:30).' };
    const at = m[1].padStart(2, '0') + ':' + m[2];
    if (slotTime(r.day, at) < now + 5 * 60e3) return { ok: false, error: 'Giờ ' + at + ' ngày này đã qua, chọn giờ muộn hơn nhé.' };
    await run(x.db, 'UPDATE fp_posts SET slot = ? WHERE id = ?', at, r.id); // giữ mã bài: trợ lý không soạn thêm bài cho giờ cũ
    await crmLog(x, u, 'Bài fanpage', r.id, '', 'Đổi giờ đăng ' + r.slot + ' → ' + at, r.topic);
    return { ok: true, at };
  }
  if (a === 'fp_now') { // đăng ngay
    const r = await first(x.db, 'SELECT * FROM fp_posts WHERE id = ?', String(d.id || '')); if (!r) return { ok: false, error: 'Không tìm thấy bài.' };
    if (r.status === 'sent' || r.status === 'sending') return { ok: false, error: 'Bài này đã đăng rồi.' };
    const p = await pageGet(x, r.page); if (!p) return { ok: false, error: 'Trang đã bị gỡ.' };
    await publish(x, p, r);
    const after = await first(x.db, 'SELECT status, err FROM fp_posts WHERE id = ?', r.id);
    await crmLog(x, u, 'Đăng bài fanpage', r.id, p.name, after.status === 'sent' ? 'Đã đăng' : 'Lỗi', r.topic);
    return after.status === 'sent' ? { ok: true } : { ok: false, error: 'Chưa đăng được: ' + after.err };
  }
  if (a === 'fp_regen') {
    const old = await first(x.db, 'SELECT page, day, slot, status FROM fp_posts WHERE id = ?', String(d.id || ''));
    const pid = old ? old.page : String(d.page || ''), day = old ? old.day : String(d.day || ''), slot = old ? old.slot : String(d.slot || '');
    if (!/^\d{8}$/.test(day) || !/^\d\d:\d\d$/.test(slot)) return { ok: false, error: 'Thiếu ngày / giờ.' };
    if (old && (old.status === 'sent' || old.status === 'sending')) return { ok: false, error: 'Bài này đã đăng rồi.' };
    if (!x.env.ANTHROPIC_API_KEY) return { ok: false, error: 'Máy chủ chưa có khoá AI.' };
    const p = await pageGet(x, pid); if (!p) return { ok: false, error: 'Không tìm thấy trang.' };
    const dk = 'fp_regen_' + fmtDate(now, 'yyMMdd'), n = Number(await kvGet(x.db, dk) || 0);
    if (n >= 40) return { ok: false, error: 'Hôm nay đã viết lại 40 lần, mai thử tiếp nhé.' };
    await kvSet(x.db, dk, String(n + 1), 2 * DAY);
    try { const r = await fpWrite(x, p, day, slot, String(d.hint || '').slice(0, 300), u.name, String(d.grp || '').slice(0, 80), old ? String(d.id) : ''); return { ok: true, id: r.id }; }
    catch (e) { return { ok: false, error: 'AI chưa viết được: ' + e.message }; }
  }
  if (a === 'fp_send') { // nhân sự tự viết bài: đăng ngay / hẹn giờ, 1 hoặc nhiều trang
    const text = String(d.text || '').trim().slice(0, 5000); if (text.length < 5) return { ok: false, error: 'Nội dung quá ngắn.' };
    const link = /^https:\/\/\S+$/.test(String(d.link || '').trim()) ? String(d.link).trim().slice(0, 500) : '';
    const at = d.at ? new Date(String(d.at) + ':00+07:00').getTime() : now; if (isNaN(at)) return { ok: false, error: 'Giờ hẹn chưa đúng.' };
    const ids = Array.isArray(d.pages) ? d.pages.map(String) : []; if (!ids.length) return { ok: false, error: 'Chọn ít nhất 1 trang.' };
    const t = Math.max(at, now), day = fmtDate(t, 'yyyyMMdd'), slot = fmtDate(t, 'HH:mm'), errs = [];
    for (const pid of ids) {
      const p = await pageGet(x, pid); if (!p) continue;
      const id = pid + '_' + day + '_' + slot.replace(':', '') + 'n' + randHex(2);
      await run(x.db, "INSERT INTO fp_posts (id, page, day, slot, topic, text, link, status, by_name, at) VALUES (?, ?, ?, ?, ?, ?, ?, 'ok', ?, ?)", id, pid, day, slot, 'Nhân sự viết: ' + text.split('\n')[0].slice(0, 80), safe(text), link, u.name, now);
      if (t <= now + 60e3) { await publish(x, p, await first(x.db, 'SELECT * FROM fp_posts WHERE id = ?', id)); const r = await first(x.db, 'SELECT status, err FROM fp_posts WHERE id = ?', id); if (r.status !== 'sent') errs.push(p.name + ': ' + r.err); }
    }
    await crmLog(x, u, 'Viết bài fanpage', '', '', at > now + 60e3 ? 'Hẹn ' + fmtDate(at, 'HH:mm dd/MM') : 'Đăng ngay', text.slice(0, 200));
    return errs.length ? { ok: false, error: 'Chưa đăng được: ' + errs.join(' · ') } : { ok: true };
  }
  return { ok: false, error: 'Không rõ thao tác: ' + a };
}
