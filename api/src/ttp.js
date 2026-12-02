/* ================================================================ 📝 Trợ lý TikTok đăng bài (02/12/2026, anh Sơn "viết sẵn" trong lúc chờ TikTok duyệt app)
 * Bài ẢNH (TikTok photo post, nhạc nền tự gắn) cho từng tài khoản TikTok đã nối ở ttc.js: AI soạn trước 1–2 ngày theo khung thứ trong tuần của Fanpage (FP_THEME, tầng phễu)
 * + nhóm khách / tension (insight.js, kênh 'tt') + học từ bài nhân sự sửa (edlearn 'tt-bai') + ảnh thật trong kho ảnh web (/anh-zalo.json, chỉ ảnh có cờ tt: JPG/WebP ≤ 1080 × 1920).
 * Nhân sự duyệt ở CRM tab 🎵 Trợ lý TikTok → 📝 Bài đăng (hoặc chế độ tự đăng) → tới giờ: POST business/photo/publish/ → share_id → business/publish/status/ → post_id.
 * Số đo: mỗi ngày sau 9h đọc business/video/list/ (lượt xem, thích, bình luận, chia sẻ) khớp post_id → điểm bài; bài cùng tầng nhiều / ít hưởng ứng đưa vào lần viết sau.
 * Giới hạn TikTok: 15 bài / ngày / tài khoản; ảnh phải thuộc tên miền đã xác minh (thucduonglanh.vn: làm ở trang app TikTok → URL properties, hoặc lệnh business/property/).
 * Cần quyền "Account post content" khi tạo app. Video (business/video/publish/) chưa làm: chưa có kho video trên tên miền đã xác minh. */
import Anthropic from '@anthropic-ai/sdk';
import { aiFetch } from './airelay.js';
import { esc, run, all, first, kvSet, kvJson, fmtDate, CRM_URL, TZ_MS, DAY } from './lib.js';
import { telegram } from './google.js';
import { kb, safe, TRUTH_RULES } from './chat.js';
import { edAdd, edBlock, edCount } from './edlearn.js';
import { insPick, insBlock, insParse, insLog, insRisk, insStyle, insSplit, insViet, INS_HEAD, FUN } from './insight.js';
import { imgLib } from './zbot.js';
import { FP_THEME, slotTime } from './fb.js';
import { ttA, ttcAccs } from './ttc.js';

const WRITER = 'claude-sonnet-5-5', DAYS = 2, MAX_PER_DAY = 15;
const cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
const vnHour = t => new Date(t + TZ_MS).getUTCHours();
let client = null, ready = false;
const ai = env => client || (client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 150e3, fetch: aiFetch(env), defaultHeaders: { 'x-tdl-muc': 'tt-bai' } }));
const imgsOf = v => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };

async function schema(db) {
  if (ready) return;
  await run(db, "CREATE TABLE IF NOT EXISTS tt_posts (id TEXT PRIMARY KEY, bid TEXT DEFAULT '', day TEXT DEFAULT '', slot TEXT DEFAULT '', topic TEXT DEFAULT '', title TEXT DEFAULT '', text TEXT DEFAULT '', imgs TEXT DEFAULT '[]', status TEXT DEFAULT 'draft', by_name TEXT DEFAULT '', at INTEGER, funnel TEXT DEFAULT '', ins TEXT DEFAULT '', share_id TEXT DEFAULT '', post_id TEXT DEFAULT '', err TEXT DEFAULT '', sent_at INTEGER, eng_view INTEGER DEFAULT 0, eng_like INTEGER DEFAULT 0, eng_cmt INTEGER DEFAULT 0, eng_share INTEGER DEFAULT 0, eng_at INTEGER DEFAULT 0)");
  await run(db, 'CREATE INDEX IF NOT EXISTS tt_posts_day ON tt_posts(day, status)');
  ready = true;
}
/** kv ttp_cfg { on, slots ['19:00'], mode approve | auto }. Mặc định TẮT: bật ở CRM khi app có quyền đăng bài. */
export async function ttpCfg(x) {
  const c = await kvJson(x.db, 'ttp_cfg', {}) || {};
  const slots = (Array.isArray(c.slots) ? c.slots : ['19:00']).filter(s => /^\d{2}:\d{2}$/.test(s)).slice(0, 3);
  return { on: c.on === true, slots: slots.length ? slots : ['19:00'], mode: c.mode === 'auto' ? 'auto' : 'approve' };
}

/* ---------------------------------------------------------------- soạn bài */
export async function ttpWrite(x, A, day, slot, hint, by) {
  await schema(x.db);
  const know = await kb(), id = A.bid + '_' + day + '_' + slot.replace(':', ''), cfg = await ttpCfg(x);
  const wd = new Date(slotTime(day, '12:00') + TZ_MS).getUTCDay(), si = Math.max(0, cfg.slots.indexOf(slot)), theme = FP_THEME[(wd + 3 * si) % 7];
  const scored = await all(x.db, "SELECT topic, eng_view + 20 * eng_like + 60 * eng_cmt + 100 * eng_share AS sc FROM tt_posts WHERE status = 'sent' AND eng_at > 0 AND sent_at >= ? AND funnel = ? ORDER BY sc DESC", Date.now() - 45 * DAY, theme.f);
  const learn = scored.length >= 4 ? 'Bài cùng loại trên TikTok được hưởng ứng nhiều nhất (học cách mở, cách hỏi):\n' + scored.slice(0, 3).map(r => '- ' + r.topic).join('\n') + '\nBài ít hưởng ứng (tránh kiểu này):\n' + scored.slice(-2).map(r => '- ' + r.topic).join('\n') : '';
  const ip = await insPick(x, 'tt', '', { f: theme.f });
  const recent = await all(x.db, "SELECT day, topic, imgs FROM tt_posts WHERE topic != '' AND day >= ? ORDER BY day DESC LIMIT 30", fmtDate(Date.now() - 10 * DAY, 'yyyyMMdd'));
  const used = new Set(recent.flatMap(r => imgsOf(r.imgs))), lib = (await imgLib()).filter(i => i.tt && !used.has(i.url)).slice(0, 60);
  const ask = [
    'Viết 1 bài ẢNH cho TikTok "' + A.name + '" của Thực Dưỡng Lành (bài nhiều ảnh lướt ngang, TikTok tự gắn nhạc nền).',
    'Người xem TikTok: trẻ hơn Facebook (25–45 tuổi, mẹ bỉm, dân văn phòng, người ăn lành / ăn chay), lướt nhanh, dừng lại khi câu mở chạm đúng chuyện của họ.',
    'Ngày: ' + ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][wd] + ' ' + day.slice(6, 8) + '/' + day.slice(4, 6) + ', đăng lúc ' + slot.replace(':', 'h') + '.',
    'Chủ đề: ' + theme.t + ' (tầng phễu: ' + FUN[theme.f].name + ')' + (hint ? '\nYêu cầu thêm của nhân sự: ' + hint : ''),
    '', insBlock(ip, theme.f), learn, '',
    await edBlock(x, 'tt-bai'), // ✍️ học từ bài nhân sự đã sửa
    recent.length ? 'Các bài TikTok gần đây (KHÔNG lặp lại chủ đề / món / sản phẩm):\n' + recent.map(r => '- ' + r.day.slice(6, 8) + '/' + r.day.slice(4, 6) + ': ' + r.topic).join('\n') : '',
    '',
    'Cách viết cho TikTok: TIÊU ĐỀ ≤ 80 ký tự là câu mở dừng lướt (câu hỏi, điều bất ngờ, con số gần gũi), không giật tít, không hù dọa bệnh. Phần mô tả 60–150 chữ, câu ngắn, xuống dòng nhiều, tối đa 3 emoji, cuối bài 3–5 hashtag tiếng Việt không dấu (ví dụ #thucduonglanh #songkhoe #anlanh). KHÔNG dùng dấu ** hay tiêu đề markdown.',
    theme.f === 'BOFU' ? 'Lối ra: mời bình luận "TƯ VẤN" hoặc bấm link ở trang cá nhân để đặt hàng (TikTok không cho bấm link trong mô tả).' : 'Kết bằng 1 câu hỏi nhẹ mời bình luận.',
    'Đúng sự thật: thông tin sản phẩm, thành phần, giá, ưu đãi CHỈ lấy từ TÀI LIỆU; không số liệu nghiên cứu, không bịa câu chuyện khách hàng. Không dùng "chữa", "điều trị", "khỏi bệnh", "đặc trị", "thay thuốc". Nếu bài nói về sản phẩm: thêm dòng "Sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh." Không để link, không để số điện thoại.',
    lib.length ? 'KHO ẢNH THẬT (số. mô tả ảnh) – chọn 1 đến 4 ảnh khớp rõ với nội dung bài (ảnh đầu là ảnh bìa); không ảnh nào khớp thì ghi "không":\n' + lib.map((i, n) => (n + 1) + '. ' + i.alt).join('\n') : '',
    '',
    'Trả về đúng định dạng:\nCHỦ ĐỀ: <tóm tắt chủ đề trong 10 chữ>\nTIÊU ĐỀ: <câu mở ≤ 80 ký tự>\n' + INS_HEAD + '\nẢNH: <các số ảnh cách nhau dấu phẩy, hoặc "không">\n---\n<phần mô tả đăng kèm>'
  ].filter(Boolean).join('\n');
  const res = await ai(x.env).messages.create({ model: WRITER, max_tokens: 3000, output_config: { effort: 'medium' },
    system: [{ type: 'text', text: 'Bạn viết bài TikTok cho Thực Dưỡng Lành (VitaGreen Nutrition). Tiếng Việt chuẩn, tự nhiên, gần gũi.\n' + TRUTH_RULES },
      { type: 'text', text: 'TÀI LIỆU (thông tin chính thức của Thực Dưỡng Lành):\n\n' + know, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: ask }] });
  if (res.stop_reason === 'refusal') throw new Error('AI từ chối viết bài');
  const [head, bodyRaw] = insSplit(res.content.filter(b => b.type === 'text').map(b => b.text).join('\n'));
  const body = cut(insViet(safe(bodyRaw.replace(/\*\*/g, '').replace(/^#+\s/gm, '').trim())), 3800);
  if (!body) throw new Error('AI chưa viết được bài');
  const topic = cut(((head.match(/CHỦ ĐỀ:\s*(.+)/) || [])[1] || body.split('\n')[0]).replace(/\*/g, ''), 120);
  const title = cut(((head.match(/TIÊU ĐỀ:\s*(.+)/) || [])[1] || '').replace(/\*/g, ''), 90);
  const imgs = [...new Set(((head.match(/ẢNH:\s*([\d,\s]+)/) || [])[1] || '').split(',').map(n => lib[Number(n) - 1]).filter(Boolean).map(i => i.url))].slice(0, 4);
  const ins = Object.assign(insParse(head, ip.bank, ip.g), { w: insRisk(body), v: insStyle(body), b: ip.big ? ip.big.t : '' }); if (ip.angle) ins.a = ip.angle;
  await run(x.db, `INSERT INTO tt_posts (id, bid, day, slot, topic, title, text, imgs, status, by_name, at, funnel, ins) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET topic = excluded.topic, title = excluded.title, text = excluded.text, imgs = excluded.imgs, status = 'draft', by_name = excluded.by_name, at = excluded.at, err = '', funnel = excluded.funnel, ins = excluded.ins`,
    id, A.bid, day, slot, topic, title, body, JSON.stringify(imgs), by || 'AI', Date.now(), theme.f, JSON.stringify(ins));
  await insLog(x, 'tt', { g: ins.g, gn: ins.gn, f: theme.f, t: ins.t, ref: id, a: ins.a, b: ins.b });
  if (cfg.mode !== 'auto' && !by) x.later(telegram(x.env, '🎵 <b>Bài TikTok chờ duyệt</b> – ' + esc(A.name) + ' · ' + slot + ' ' + day.slice(6, 8) + '/' + day.slice(4, 6) + ': ' + esc(topic) + (imgs.length ? '' : '\n⚠️ Chưa có ảnh khớp, bấm ✍️ Viết lại') + '\n👉 ' + CRM_URL + '/#tiktok'));
  return { id, topic };
}

/* ---------------------------------------------------------------- đăng + theo dõi */
async function publish(x, A, r) {
  const imgs = imgsOf(r.imgs); if (!imgs.length) throw new Error('Bài chưa có ảnh');
  const today = fmtDate(Date.now(), 'yyyyMMdd'), n = await first(x.db, "SELECT count(*) n FROM tt_posts WHERE bid = ? AND status IN ('sending', 'sent') AND day = ?", A.bid, today);
  if (n && n.n >= MAX_PER_DAY) throw new Error('TikTok chỉ cho đăng 15 bài / ngày / tài khoản');
  await run(x.db, "UPDATE tt_posts SET status = 'sending', err = '' WHERE id = ?", r.id);
  try {
    const d = await ttA(x, A, 'business/photo/publish/', { body: { business_id: A.bid, photo_images: imgs, photo_cover_index: 0,
      post_info: { privacy_level: 'PUBLIC_TO_EVERYONE', title: r.title || r.topic, caption: r.text, auto_add_music: true, is_brand_organic: r.funnel === 'BOFU' } } }); // bài bán hàng → nhãn "Nội dung quảng bá" theo luật TikTok
    await run(x.db, 'UPDATE tt_posts SET share_id = ?, sent_at = ? WHERE id = ?', cut(d.share_id, 120), Date.now(), r.id);
  } catch (e) { await run(x.db, "UPDATE tt_posts SET status = 'err', err = ? WHERE id = ?", cut(e.message, 300), r.id); throw e; }
}
async function checkStatus(x, A, r) {
  const d = await ttA(x, A, 'business/publish/status/', { q: { business_id: A.bid, publish_id: r.share_id } });
  if (d.status === 'PUBLISH_COMPLETE') await run(x.db, "UPDATE tt_posts SET status = 'sent', post_id = ? WHERE id = ?", cut((d.post_ids || [])[0], 60), r.id);
  else if (d.status === 'FAILED') await run(x.db, "UPDATE tt_posts SET status = 'err', err = ? WHERE id = ?", 'TikTok báo lỗi: ' + cut(d.reason, 200), r.id);
}
async function engage(x, A, now) {
  const k = 'ttp_eng_' + A.bid + '_' + fmtDate(now, 'yyyyMMdd'); if (vnHour(now) < 9 || await kvJson(x.db, k, null)) return;
  await kvSet(x.db, k, '1', 2 * DAY);
  const rows = await all(x.db, "SELECT id, post_id FROM tt_posts WHERE bid = ? AND status = 'sent' AND post_id != '' AND sent_at >= ?", A.bid, now - 30 * DAY); if (!rows.length) return;
  const v = await ttA(x, A, 'business/video/list/', { q: { business_id: A.bid, fields: ['item_id', 'video_views', 'likes', 'comments', 'shares'], max_count: 20 } });
  const by = Object.fromEntries((v.videos || []).map(z => [String(z.item_id), z]));
  for (const r of rows) { const z = by[r.post_id]; if (z) await run(x.db, 'UPDATE tt_posts SET eng_view = ?, eng_like = ?, eng_cmt = ?, eng_share = ?, eng_at = ? WHERE id = ?', Number(z.video_views) || 0, Number(z.likes) || 0, Number(z.comments) || 0, Number(z.shares) || 0, now, r.id); }
}
/** cron (ttcTick, 7h–22h): kiểm tra bài đang đăng, đăng bài tới giờ, đọc số đo, soạn trước tối đa 1 bài / lượt */
export async function ttpTick(x) {
  const cfg = await ttpCfg(x); if (!cfg.on) return;
  await schema(x.db);
  const accs = (await ttcAccs(x)).filter(a => a.on !== false), A = Object.fromEntries(accs.map(a => [a.bid, a])), now = Date.now();
  for (const r of await all(x.db, "SELECT * FROM tt_posts WHERE status = 'sending' AND share_id != ''")) { if (A[r.bid]) try { await checkStatus(x, A[r.bid], r); } catch (e) { console.error('ttp status', e.message); } }
  for (const r of await all(x.db, "SELECT * FROM tt_posts WHERE day = ? AND status IN ('draft', 'ok')", fmtDate(now, 'yyyyMMdd'))) {
    const t = slotTime(r.day, r.slot); if (!A[r.bid] || now < t || now > t + 2 * 3600e3) continue;
    if (r.status === 'draft' && cfg.mode !== 'auto') continue;
    try { await publish(x, A[r.bid], r); } catch (e) { console.error('ttp publish', e.message); }
  }
  for (const a of accs) try { await engage(x, a, now); } catch (e) { console.error('ttp eng', e.message); }
  if (!x.env.ANTHROPIC_API_KEY) return;
  const days = Array.from({ length: DAYS }, (_, i) => fmtDate(now + i * DAY, 'yyyyMMdd'));
  const have = new Set((await all(x.db, 'SELECT id FROM tt_posts WHERE day IN (SELECT value FROM json_each(?))', JSON.stringify(days))).map(r => r.id));
  for (const d of days) for (const a of accs) for (const sl of cfg.slots) {
    if (have.has(a.bid + '_' + d + '_' + sl.replace(':', '')) || slotTime(d, sl) < now + 20 * 60e3) continue;
    try { await ttpWrite(x, a, d, sl, '', ''); } catch (e) { console.error('ttpWrite', e.message); await kvSet(x.db, 'ttp_err', fmtDate(now, 'HH:mm dd/MM') + ': ' + cut(e.message, 200)); }
    return; // 1 bài / lượt
  }
}

/* ---------------------------------------------------------------- CRM (crm.js /^ttp_/): Quản lý, Quản trị, Marketing */
export async function crmTtp(x, u, d, crmLog) {
  if (u.level < 2 && u.role !== 'Marketing') return { ok: false, error: 'Chỉ Quản lý, Quản trị và Marketing dùng được.' };
  await schema(x.db);
  const a = d.action, now = Date.now(), accs = await ttcAccs(x), A = Object.fromEntries(accs.map(z => [z.bid, z]));
  if (a === 'ttp_view') {
    const posts = (await all(x.db, 'SELECT * FROM tt_posts WHERE day >= ? ORDER BY day, slot LIMIT 80', fmtDate(now - 3 * DAY, 'yyyyMMdd'))).map(r => Object.assign(r, { imgs: imgsOf(r.imgs), acc: A[r.bid] ? A[r.bid].name : '' }));
    return { ok: true, cfg: await ttpCfg(x), posts, learn: await edCount(x, 'tt-bai'), err: (await kvJson(x.db, 'ttp_err', null)) || '', mgr: u.level >= 2 };
  }
  if (a === 'ttp_cfg') {
    if (u.level < 2) return { ok: false, error: 'Chỉ Quản lý, Quản trị đổi cài đặt đăng bài.' };
    const slots = String(d.slots || '').split(/[,\s]+/).filter(s => /^\d{2}:\d{2}$/.test(s)).slice(0, 3);
    const c = { on: d.on === true, slots: slots.length ? slots : ['19:00'], mode: d.mode === 'auto' ? 'auto' : 'approve', by: u.name, at: now };
    await kvSet(x.db, 'ttp_cfg', JSON.stringify(c)); await crmLog(x, u, 'Trợ lý TikTok', '-', '', 'Cài đặt đăng bài', (c.on ? 'Bật' : 'Tắt') + ' · ' + c.slots.join(', ') + ' · ' + (c.mode === 'auto' ? 'tự đăng' : 'chờ duyệt')); return { ok: true };
  }
  const r = await first(x.db, 'SELECT * FROM tt_posts WHERE id = ?', cut(d.id, 80)); if (!r) return { ok: false, error: 'Không tìm thấy bài.' };
  if (['sending', 'sent'].includes(r.status) && a !== 'ttp_view') return { ok: false, error: 'Bài đã đăng, không sửa được nữa.' };
  if (a === 'ttp_save') { // ✅ duyệt (kèm sửa chữ). Sửa thì trợ lý học (edlearn 'tt-bai')
    const text = cut(d.text, 3800), title = cut(d.title, 90); if (!text) return { ok: false, error: 'Bài đang trống.' };
    if (!imgsOf(r.imgs).length) return { ok: false, error: 'Bài chưa có ảnh: bấm ✍️ Viết lại để trợ lý chọn ảnh khác.' };
    await run(x.db, "UPDATE tt_posts SET text = ?, title = ?, status = 'ok', by_name = ?, at = ?, err = '' WHERE id = ?", text, title, u.name, now, r.id);
    await edAdd(x, 'tt-bai', { id: 'tt' + r.id, by: u.name, ch: '🎵 TikTok', t: r.topic, ai: r.text, hu: text });
    await crmLog(x, u, 'Trợ lý TikTok', r.id, '', 'Duyệt bài', r.topic); return { ok: true };
  }
  if (a === 'ttp_skip') { await run(x.db, "UPDATE tt_posts SET status = 'skip', by_name = ?, at = ? WHERE id = ?", u.name, now, r.id); return { ok: true }; }
  if (a === 'ttp_regen') {
    if (!x.env.ANTHROPIC_API_KEY) return { ok: false, error: 'Máy chủ chưa có khoá AI.' };
    if (!A[r.bid]) return { ok: false, error: 'Tài khoản của bài này đã bị gỡ.' };
    if (d.hint) await edAdd(x, 'tt-bai', { id: 'tt' + r.id, by: u.name, ch: '🎵 TikTok', t: r.topic, ai: r.text, note: cut(d.hint, 300) });
    await ttpWrite(x, A[r.bid], r.day, r.slot, cut(d.hint, 300), u.name); return { ok: true };
  }
  if (a === 'ttp_now') {
    if (!A[r.bid]) return { ok: false, error: 'Tài khoản của bài này đã bị gỡ.' };
    const text = cut(d.text, 3800) || r.text, title = cut(d.title, 90) || r.title;
    if (text !== r.text || title !== r.title) { await run(x.db, 'UPDATE tt_posts SET text = ?, title = ? WHERE id = ?', text, title, r.id); await edAdd(x, 'tt-bai', { id: 'tt' + r.id, by: u.name, ch: '🎵 TikTok', t: r.topic, ai: r.text, hu: text }); }
    try { await publish(x, A[r.bid], Object.assign({}, r, { text, title })); } catch (e) { return { ok: false, error: 'TikTok chưa nhận: ' + e.message }; }
    await crmLog(x, u, 'Trợ lý TikTok', r.id, '', 'Đăng ngay', r.topic); return { ok: true };
  }
  return { ok: false, error: 'Không rõ thao tác.' };
}
