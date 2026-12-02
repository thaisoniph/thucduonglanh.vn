/* ================================================================ 💬 Trợ lý TikTok: trả lời TIN NHẮN RIÊNG (02/12/2026, anh Sơn "tự động nhắn tin cho đủ các kênh")
 * TikTok Business Messaging API (Organic API → Business Messaging). Cần: app đã duyệt có thêm Ad Account Management + CTX Events Management + Measurement,
 *   nộp Data security & privacy review → TikTok mở quyền tin nhắn; tài khoản TikTok là Business / Advanced Access, chủ tài khoản ≥ 18 tuổi. Dùng chung mã của ttc.js (ttA).
 * Luật TikTok: không tự nhắn trước; sau mỗi tin khách được gửi tối đa 10 tin trong 48 giờ; tin chữ ≤ 6.000 ký tự, không vừa chữ vừa ảnh.
 * Mỗi phút (cron * * * * *, cả ngày đêm như Fanpage), từng tài khoản: /business/message/conversation/list/ (SINGLE + STRANGER) → hội thoại có tin mới hơn lần đọc
 *   → /business/message/content/list/ (20 tin gần nhất) → tin khách chưa trả lời → AI (khuôn Fanpage: TRUTH_RULES, kb, edBlock 'reply', gác cổng kênh 'ttm', mục chi phí 'tt-tn')
 *   → /business/message/send/ { recipient_type CONVERSATION, message_type TEXT }. Chế độ chờ duyệt: lưu nháp, CRM tab 🎵 → 💬 Tin nhắn bấm Gửi.
 * Nhân sự trả lời tay trong app TikTok (tin của tài khoản, source ≠ API) → trợ lý nhường 12 tiếng. Khách gửi số → Khách hỏi kênh TikTok + Telegram.
 * [[zalo]] (cần người thật) → Telegram người trực. Lỗi quyền (chưa duyệt tin nhắn) → nghỉ 1 tiếng rồi thử lại, CRM hiện lỗi.
 * Bình luận hỏi mua (ttc.js) → ttmDirect: nhắn riêng 1 tin cho người bình luận (Comment-to-Message, TikTok có cho VN; ≤ 48 giờ, bình luận gốc, chưa nhắn với khách trong 24 giờ).
 * Bảng tt_dms (1 dòng / hội thoại), kv ttm_cfg { on, mode }, ttm_seen_<bid> (update_time đã đọc), ttm_err_<bid>, ttm_wait_<bid>. */
import Anthropic from '@anthropic-ai/sdk';
import { aiFetch } from './airelay.js';
import { esc, run, all, first, kvGet, kvSet, kvDel, kvJson, kvIncr, normPhone, fmtDate, CRM_URL, DAY } from './lib.js';
import { addLead } from './crm.js';
import { telegram } from './google.js';
import { kb, safe, workNow, TRUTH_RULES, REF_RULES, PHONE_RE, REF_TXT } from './chat.js';
import { edAdd, edBlock } from './edlearn.js';
import { gate } from './gate.js';
import { prodMap } from './zbot.js';
import { ttA, ttcAccs, ttEnv } from './ttc.js';

const FAST = 'claude-haiku-5-5', PAUSE = 12 * 3600e3, WAIT = 3600e3, PER_TICK = 5, DAY_MAX = 40;
const cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
const PHONE_MSG = 'Dạ em cảm ơn mình ạ 💚 Em đã chuyển số cho chuyên viên Thực Dưỡng Lành, chị sẽ gọi / nhắn Zalo cho mình sớm nha.';
const RULES = `# Bạn là ai
Bạn là "An Lành" – chuyên viên chăm sóc khách hàng của Thực Dưỡng Lành, đang nhắn tin riêng với khách trên TikTok. Bạn là trợ lý ảo (AI); không tự giới thiệu là AI, nhưng khách hỏi thì nói thật và cho biết có chuyên viên thật hỗ trợ.

# Giọng nói
- Như tin nhắn giữa người với người: câu ngắn, đời thường, "dạ", "ạ", "nha" vừa phải. Không văn mẫu, không quảng cáo. Khách TikTok thường trẻ: gần gũi, vui vẻ.
- Xưng hô theo khách (cô/chú → xưng "con"/"cháu"; chị/anh → xưng "em"); chưa rõ thì "anh/chị", xưng "em". Không gọi khách là "bạn".
- Ngắn: dưới 80 chữ, 1–3 đoạn ngắn. Chỉ chữ thường: không tiêu đề, không bảng, không dấu **, không markdown. Emoji tối đa 1.
- Nhớ điều khách đã kể, không hỏi lại. Khách nhắn nhiều tin liền: trả lời gộp 1 lần.

# Tư vấn
- Trả lời thẳng trước. Biết nhu cầu thì gợi ý 1–2 sản phẩm hợp nhất kèm lý do, thêm [[sp:mã]] (tối đa 2). Không tự viết link.
- Khách muốn mua: mời đặt trên web (bấm link sản phẩm), hoặc gửi tên + số điện thoại + địa chỉ để chuyên viên lên đơn.
- Khách chưa để số mà đã hỏi vài câu: có thể mời nhẹ 1 lần để lại số điện thoại (có Zalo) để chuyên viên tư vấn kỹ và gửi quà cẩm nang "Sống khỏe chủ động". Đã mời rồi thì không nhắc lại.
- Thêm [[zalo]] khi cần người thật: khách muốn gặp người thật, gửi thông tin đặt hàng, hỏi đơn đã đặt, đổi trả, khiếu nại, giá sỉ / đại lý / cộng tác viên, bệnh cụ thể cần tư vấn kỹ, khách bực bội, hoặc điều em không biết. Khi đó nói tự nhiên: "em báo chị chuyên viên nhắn lại mình ngay nha" (ngoài giờ: từ 8h sáng hôm sau).
- Khách tự gửi số điện thoại thì cảm ơn và báo chuyên viên sẽ liên hệ.`;
let client = null, ready = false;
function ai(env) { if (!client) client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 45e3, fetch: aiFetch(env), defaultHeaders: { 'x-tdl-muc': 'tt-tn' } }); return client; }

async function schema(db) {
  if (ready) return;
  await run(db, "CREATE TABLE IF NOT EXISTS tt_dms (conv TEXT PRIMARY KEY, bid TEXT DEFAULT '', name TEXT DEFAULT '', msgs TEXT DEFAULT '[]', last_in INTEGER DEFAULT 0, phone TEXT DEFAULT '', pause INTEGER DEFAULT 0, status TEXT DEFAULT '', draft TEXT DEFAULT '', n INTEGER DEFAULT 0, at INTEGER, err TEXT DEFAULT '')");
  await run(db, 'CREATE INDEX IF NOT EXISTS tt_dms_st ON tt_dms(status, at)');
  ready = true;
}
export async function ttmCfg(x) { const c = await kvJson(x.db, 'ttm_cfg', {}) || {}; return { on: c.on !== false, mode: c.mode === 'approve' ? 'approve' : 'auto' }; }
const send = (x, A, conv, text) => ttA(x, A, 'business/message/send/', { body: { business_id: A.bid, recipient_type: 'CONVERSATION', recipient: conv, message_type: 'TEXT', text: { body: cut(text, 2000) } } });

/** [[sp:mã]] → link sản phẩm (UTM tiktok), [[zalo]] → cờ cần người thật. */
function ttText(s, prods) {
  const zalo = /\[\[zalo\]\]/.test(s);
  const t = String(s || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/\s*\[\[sp:([a-z0-9-]+)\]\]/g, (m, c) => prods[c] ? '\n👉 ' + prods[c].name + ': ' + prods[c].url + '?utm_source=tiktok&utm_medium=dm' : '')
    .replace(/\s*\[\[[^\]]*\]\]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return { text: t, zalo };
}

/* ---------------------------------------------------------------- đọc tin (cron mỗi phút) */
export async function ttmTick(x) {
  ttEnv(x);
  const cfg = await ttmCfg(x); if (!cfg.on) return;
  const L = (await ttcAccs(x)).filter(a => a.on !== false); if (!L.length) return;
  if (await kvGet(x.db, 'ttm_lock')) return; // 2 lượt không chạy chồng
  await kvSet(x.db, 'ttm_lock', '1', 55e3);
  try {
    await schema(x.db);
    for (const A of L) {
      if (await kvGet(x.db, 'ttm_wait_' + A.bid)) continue;
      try { await scanOne(x, A, cfg); await kvDel(x.db, 'ttm_err_' + A.bid); }
      catch (e) { console.error('ttm', A.name, e.message); await kvSet(x.db, 'ttm_err_' + A.bid, fmtDate(Date.now(), 'HH:mm dd/MM') + ': ' + cut(e.message, 250)); await kvSet(x.db, 'ttm_wait_' + A.bid, '1', WAIT); } // chưa có quyền tin nhắn → 1 tiếng thử lại
    }
  } finally { await kvDel(x.db, 'ttm_lock'); }
}
async function scanOne(x, A, cfg) {
  const seenK = 'ttm_seen_' + A.bid, seen = Number(await kvGet(x.db, seenK) || 0), since = Math.max(seen, A.at || 0);
  let convs = [];
  for (const t of ['SINGLE', 'STRANGER']) convs = convs.concat((await ttA(x, A, 'business/message/conversation/list/', { q: { business_id: A.bid, conversation_type: t, limit: 20 } })).conversations || []);
  const fresh = convs.filter(c => Number(c.update_time) > since).sort((a, b) => a.update_time - b.update_time).slice(0, PER_TICK);
  await kvSet(x.db, 'ttm_last_' + A.bid, JSON.stringify({ at: Date.now(), n: convs.length }));
  for (const c of fresh) { await oneConv(x, A, cfg, String(c.conversation_id)); await kvSet(x.db, seenK, String(c.update_time)); }
}
async function oneConv(x, A, cfg, conv) {
  const d = await ttA(x, A, 'business/message/content/list/', { q: { business_id: A.bid, conversation_id: conv } });
  const M = (d.messages || []).map(m => ({ me: (m.from_user || {}).role === 'BUSINESS_ACCOUNT', api: (m.message_tag || {}).source === 'API' || !!m.auto_message_type, at: Number(m.timestamp) || 0, name: (m.from_user || {}).role === 'BUSINESS_ACCOUNT' ? '' : cut(m.sender, 60),
    t: m.message_type === 'TEXT' ? cut((m.text || {}).body, 1000) : m.message_type === 'IMAGE' ? '[ảnh]' : m.message_type === 'SHARE_POST' ? '[chia sẻ 1 video]' : m.message_type === 'TEMPLATE' ? cut((m.template || {}).title, 100) : '[' + String(m.message_type || '').toLowerCase() + ']' }))
    .sort((a, b) => a.at - b.at);
  if (!M.length) return;
  const now = Date.now();
  let row = await first(x.db, 'SELECT * FROM tt_dms WHERE conv = ?', conv);
  const name = (M.find(m => !m.me && m.name) || {}).name || (row && row.name) || 'Khách TikTok';
  if (!row) { await run(x.db, 'INSERT INTO tt_dms (conv, bid, name, at) VALUES (?, ?, ?, ?) ON CONFLICT(conv) DO NOTHING', conv, A.bid, name, now); row = await first(x.db, 'SELECT * FROM tt_dms WHERE conv = ?', conv); }
  const hist = M.map(m => ({ r: m.me ? 'a' : 'u', t: m.t, at: m.at }));
  await run(x.db, 'UPDATE tt_dms SET name = ?, msgs = ?, at = ? WHERE conv = ?', name, JSON.stringify(hist).slice(0, 30000), now, conv);
  const human = M.filter(m => m.me && !m.api && m.at > (row.last_in || 0)).pop(); // nhân sự trả lời tay trong app TikTok → nhường 12 tiếng
  if (human) { await run(x.db, "UPDATE tt_dms SET pause = ?, status = 'human' WHERE conv = ?", human.at + PAUSE, conv); row.pause = human.at + PAUSE; }
  const lastMe = Math.max(0, ...M.filter(m => m.me).map(m => m.at)), ask = M.filter(m => !m.me && m.at > Math.max(row.last_in || 0, lastMe, A.at || 0));
  if (!ask.length) return;
  const lastIn = ask[ask.length - 1].at;
  await run(x.db, 'UPDATE tt_dms SET last_in = ? WHERE conv = ?', lastIn, conv);
  if (row.pause > now || now - lastIn > 47 * 3600e3) return; // nhân sự đang nói chuyện · quá 48 giờ TikTok không cho gửi
  const text = ask.map(m => m.t).join('\n');
  const pm = text.match(PHONE_RE), ph = pm ? normPhone(pm[0]) : '';
  if (/^0\d{9}$/.test(ph) && !row.phone && !REF_TXT.test(text)) return phoneLead(x, A, conv, name, ph, hist, cfg);
  if (!x.env.ANTHROPIC_API_KEY) return;
  if (await kvIncr(x.db, 'ttm_n_' + conv + '_' + fmtDate(now, 'yyMMdd'), 2 * DAY) > DAY_MAX) return; // 1 khách / ngày
  const know = await kb();
  let reply = '';
  try { reply = await draft(x, A, row, name, hist, know); } catch (e) { console.error('ttm ai', e.message); }
  const z = ttText(reply || 'Dạ để chị chuyên viên bên em nhắn lại mình ngay nha 🙏 [[zalo]]', prodMap(know));
  if (!z.text) return;
  if (cfg.mode === 'auto') {
    try { await send(x, A, conv, z.text); } catch (e) { await run(x.db, "UPDATE tt_dms SET draft = ?, status = 'draft', err = ? WHERE conv = ?", z.text, cut(e.message, 300), conv); throw e; }
    await run(x.db, "UPDATE tt_dms SET draft = '', status = ?, n = n + 1, err = '' WHERE conv = ?", z.zalo ? 'handoff' : 'ok', conv);
  } else await run(x.db, "UPDATE tt_dms SET draft = ?, status = 'draft' WHERE conv = ?", z.text, conv);
  if (z.zalo || !reply || cfg.mode !== 'auto') await telegram(x.env, (cfg.mode === 'auto' ? '🎵 <b>TIN NHẮN TIKTOK CẦN NGƯỜI THẬT</b>' : '🎵 <b>Tin nhắn TikTok chờ duyệt câu trả lời</b>') + ' – ' + esc(A.name) + '\n👤 ' + esc(name) + '\n💬 ' + esc(text.slice(0, 300)) + '\n🤖 ' + esc(z.text.slice(0, 300))
    + '\n👉 ' + (cfg.mode === 'auto' ? 'Trả lời trong hộp thư TikTok (trợ lý tự nhường 12 tiếng khi bạn nhắn)' : CRM_URL + '/#tiktok'));
}
async function draft(x, A, row, name, hist, know) {
  const hs = hist.slice(-12); while (hs.length && hs[0].r !== 'u') hs.shift();
  const msgs = []; for (const z of hs) { const role = z.r === 'u' ? 'user' : 'assistant'; if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += '\n' + z.t; else msgs.push({ role, content: z.t }); }
  while (msgs.length && msgs[msgs.length - 1].role === 'assistant') msgs.pop();
  if (!msgs.length) return '';
  const w = workNow(Date.now());
  const res = await ai(x.env).messages.create({ model: FAST, max_tokens: 1200, output_config: { effort: 'low' },
    system: [{ type: 'text', text: RULES + '\n' + REF_RULES + '\n' + TRUTH_RULES.replace(/mời nhắn Zalo/g, 'thêm [[zalo]] để chuyên viên hỗ trợ') },
      { type: 'text', text: 'TÀI LIỆU (thông tin chính thức của Thực Dưỡng Lành):\n\n' + know, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: (await edBlock(x, 'reply', { n: 5, len: 400 })) || '(chưa có câu trả lời nào được nhân sự sửa)' },
      { type: 'text', text: 'Tài khoản TikTok: "' + A.name + '". Bây giờ là ' + w.label + '. Chuyên viên ' + (w.on ? 'đang trực.' : 'ngoài giờ (trực Thứ 2 – Thứ 7, 8h–17h).') + ' Tên TikTok của khách: ' + name + '.' + (row.phone ? ' (Ghi chú nội bộ: khách đã để số, đừng xin số nữa.)' : '') }],
    messages: msgs });
  if (res.stop_reason === 'refusal') return 'Câu này em xin phép chưa trả lời được ạ, để chị chuyên viên bên em nhắn lại mình nha. [[zalo]]';
  const t = res.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  return t ? gate(x, 'ttm', safe(t), know, { q: hs.filter(z => z.r === 'u').slice(-3).map(z => z.t).join(' | '), ref: row.conv }) : ''; // 🛡 gate.js
}
async function phoneLead(x, A, conv, name, ph, hist, cfg) {
  const asks = hist.filter(z => z.r === 'u').map(z => z.t.replace(PHONE_RE, '[SĐT]').slice(0, 120));
  const ld = await addLead(x, { name, phone: ph, channel: 'TikTok', addInterest: true, interest: 'Nhắn tin TikTok ' + A.name.slice(0, 40),
    note: 'Để số trong tin nhắn TikTok – tài khoản "' + A.name.slice(0, 60) + '" · Đã hỏi: ' + asks.slice(-5).join(' | '), by: 'Website', auto: true });
  let sent = false; if (cfg.mode === 'auto') try { await send(x, A, conv, PHONE_MSG); sent = true; } catch (e) { console.error('ttm phone', e.message); }
  await run(x.db, "UPDATE tt_dms SET phone = ?, status = 'lead', draft = ?, n = n + ? WHERE conv = ?", ph, sent ? '' : PHONE_MSG, sent ? 1 : 0, conv);
  await telegram(x.env, '🎵 <b>KHÁCH ĐỂ LẠI SỐ QUA TIN NHẮN TIKTOK</b> – ' + esc(A.name) + '\n👤 ' + esc(name) + ' – <b>' + esc(ph) + '</b>\n💬 ' + esc(asks.slice(-3).join(' | ')) + '\n✅ Đã ghi Khách hỏi' + (sent ? ', đã cảm ơn khách' : '') + (ld.owner ? '\n👤 Giao cho: ' + esc(ld.owner) : '\n🙋 Chưa có sale nhận') + '\n👉 ' + CRM_URL + '/#tiem-nang');
}

/** Bình luận hỏi mua → nhắn riêng 1 tin (Comment-to-Message). Lỗi (chưa có quyền, quá 48 giờ, đã nhắn rồi) thì thôi, không báo. */
export const BUY_RE = /giá|bao nhiêu|bn\b|mua|đặt|order|ship|inbox|\bib\b|tư vấn|ở đâu|link/i;
export async function ttmDirect(x, A, c) {
  const cfg = await ttmCfg(x); if (!cfg.on || cfg.mode !== 'auto' || !BUY_RE.test(c.text)) return false;
  const t = 'Dạ chào ' + (c.author || 'mình') + ', em là An Lành bên Thực Dưỡng Lành 🌿 Em nhắn riêng để tư vấn kỹ hơn cho câu mình hỏi ở video ạ. Mình cần tìm hiểu cho bản thân hay người nhà vậy ạ?';
  try { await ttA(x, A, 'business/message/send/', { body: { business_id: A.bid, direct_reply: { reply_type: 'COMMENT_REPLY', comment_reply: { comment_id: c.cid } }, message_type: 'TEXT', text: { body: t } } }); return true; }
  catch (e) { console.error('ttm direct', e.message); return false; }
}

/* ---------------------------------------------------------------- CRM (crm.js /^ttm_/) */
export async function crmTtm(x, u, d, crmLog) {
  if (u.level < 2 && u.role !== 'Marketing') return { ok: false, error: 'Chỉ Quản lý, Quản trị và Marketing dùng được Trợ lý TikTok.' };
  ttEnv(x); await schema(x.db);
  const a = d.action, now = Date.now();
  if (a === 'ttm_view') {
    const L = await ttcAccs(x);
    const rows = await all(x.db, 'SELECT conv, bid, name, msgs, phone, pause, status, draft, n, at, err FROM tt_dms ORDER BY (status = \'draft\') DESC, at DESC LIMIT 30');
    return { ok: true, cfg: await ttmCfg(x), rows: rows.map(r => { let m = []; try { m = JSON.parse(r.msgs || '[]'); } catch (e) { } return Object.assign(r, { msgs: m.slice(-6), acc: (L.find(A => A.bid === r.bid) || {}).name || '', paused: r.pause > now }); }),
      errs: await Promise.all(L.map(async A => ({ name: A.name, err: await kvGet(x.db, 'ttm_err_' + A.bid) || '', last: await kvJson(x.db, 'ttm_last_' + A.bid, null) }))) };
  }
  if (a === 'ttm_cfg') {
    const c = { on: d.on !== false, mode: d.mode === 'approve' ? 'approve' : 'auto', by: u.name, at: now };
    await kvSet(x.db, 'ttm_cfg', JSON.stringify(c)); for (const A of await ttcAccs(x)) await kvDel(x.db, 'ttm_wait_' + A.bid); // bật lại → thử ngay, không chờ 1 tiếng
    await crmLog(x, u, 'Trợ lý TikTok', '-', '', 'Cài đặt tin nhắn', (c.on ? 'Bật' : 'Tắt') + ' · ' + (c.mode === 'auto' ? 'tự gửi' : 'chờ duyệt')); return { ok: true };
  }
  const r = await first(x.db, 'SELECT * FROM tt_dms WHERE conv = ?', cut(d.conv, 200)); if (!r) return { ok: false, error: 'Không thấy hội thoại.' };
  if (a === 'ttm_skip') { await run(x.db, "UPDATE tt_dms SET draft = '', status = 'skip' WHERE conv = ?", r.conv); return { ok: true }; }
  if (a === 'ttm_send') {
    const t = cut(d.text, 2000); if (!t) return { ok: false, error: 'Tin nhắn đang trống.' };
    const A = (await ttcAccs(x)).find(z => z.bid === r.bid); if (!A) return { ok: false, error: 'Tài khoản của hội thoại này đã bị gỡ.' };
    try { await send(x, A, r.conv, t); } catch (e) { await run(x.db, 'UPDATE tt_dms SET err = ? WHERE conv = ?', cut(e.message, 300), r.conv); return { ok: false, error: 'TikTok chưa nhận: ' + e.message }; }
    await run(x.db, "UPDATE tt_dms SET draft = '', status = 'ok', n = n + 1, err = '' WHERE conv = ?", r.conv);
    if (r.draft && r.draft !== t) { let m = []; try { m = JSON.parse(r.msgs || '[]'); } catch (e) { } await edAdd(x, 'reply', { id: 'ttm' + r.conv.slice(0, 40) + r.at, by: u.name, ch: '🎵 TikTok tin nhắn · ' + A.name, t: (m.filter(z => z.r === 'u').pop() || {}).t || '', ai: r.draft, hu: t }); } // ✍️ trợ lý học
    await crmLog(x, u, 'Trợ lý TikTok', r.conv.slice(0, 40), '', 'Trả lời tin nhắn', t.slice(0, 200)); return { ok: true };
  }
  return { ok: false, error: 'Không rõ thao tác.' };
}
