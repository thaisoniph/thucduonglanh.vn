/* ================================================================ 🚚 Đổi mức miễn phí ship 300k → 500k trong chữ ĐÃ LƯU ở D1 (24/12/2026, anh Sơn: "đơn từ 500.000 mới miễn phí ship là đồng nhất")
 * Code và web đã đổi ở PR #108. Ở đây sửa 1 lần phần nằm trong dữ liệu: mẫu tin, bài hẹn đăng / nháp (Zalo, Fanpage, web, TikTok), kho bài cho sale, câu trả lời nháp, cấu hình + tài liệu trợ lý đọc.
 * KHÔNG động tới: tin / bài đã gửi, mức quà theo đơn ("đơn từ 300K tặng Ruốc", quà Ngày Đôi), giá gói 300.000đ, thưởng giới thiệu 300.000đ.
 * Chạy từ cron.js (chỉ Thực Dưỡng Lành: Việt An có biến OFF). kv ship500_mig = đã chạy; bản cũ giữ ở kv ship500_bak_<bảng>; kết quả ghi Nhật ký (logs). Thử: node scripts/test-ship500.mjs */
import { all, run, kvGet, kvSet, fmtDate } from './lib.js';

const SHIP = '(?:miễn phí|miễn|free|không mất phí|không tính phí|0đ)\\s*(?:phí\\s*)?(?:ship|giao hàng|giao|vận chuyển)|free\\s?-?ship(?:ping)?|freeship';
const GAP = n => `(?:(?!tặng|quà|giảm|hoàn|thưởng|voucher)[^.!?;\\n\\\\\\d·•|]){0,${n}}?`; // cùng 1 ý, không qua số khác / quà tặng
const RES = from => { const OLD = from + '(?:(?:[.,]000|000)(?=\\s*(?:₫|đồng|vnđ|vnd|đ)|(?![\\d.,]*\\d))|(?=\\s*(?:k|nghìn|ngàn)(?![\\p{L}\\d])))';
return [
  new RegExp(`((?:${SHIP})${GAP(35)}(?:từ|trên|đủ|đạt|tới|≥|>=?|đơn)\\s*(?:hàng\\s*)?)${OLD}`, 'giu'),   // miễn phí ship cho đơn từ 300k
  new RegExp(`((?:${SHIP})\\s*[(:]?\\s*)${OLD}`, 'giu'),                                                      // freeship 300k
  new RegExp(`((?:đơn|giỏ|mua|đặt|tổng)[^.!?;\\n\\\\\\d]{0,20}?(?:từ|trên|đủ|đạt|tới|≥|>=?)\\s*)${OLD}(?=\\s*(?:₫|đồng|vnđ|vnd|đ|k|nghìn|ngàn)?${GAP(25)}(?:${SHIP}))`, 'giu'), // đơn từ 300k được freeship
  new RegExp(`((?:cho đủ|đủ|đạt|≥|>=)\\s*)${OLD}(?=${GAP(25)}(?:${SHIP}))`, 'giu'),                       // đủ 300k freeship
  new RegExp(`((?:dưới|chưa đủ|chưa tới|chưa đạt)\\s*)${OLD}(?=[^.!?;\\n\\\\\\d]{0,30}(?:ship|phí giao|giao hàng|vận chuyển))`, 'giu'), // đơn dưới 300k ship 30k
  new RegExp(`((?:ship|phí giao|giao hàng|vận chuyển)[^.!?;\\n\\\\\\d]{0,20}30(?:[.,]000|\\s*(?:k|nghìn|ngàn))[^.!?;\\n\\\\\\d]{0,25}(?:dưới|chưa đủ|chưa tới)\\s*)${OLD}`, 'giu'), // ship 30k cho đơn dưới 300k
]; };
const RE = { 300: RES(300), 150: RES(150) }; // 150: mức cũ của Ngày Đôi
const TO = s => s.length > 3 ? s.replace(/^\d{3}/, '500') : '500';
/** Đổi mức cũ trong 1 đoạn chữ → { s: chữ mới, n: số chỗ đổi } */
export function shipFix(text, from = 300) {
  let s = String(text == null ? '' : text), n = 0; if (!s.includes(String(from))) return { s, n };
  const nf = s.normalize('NFC');
  let r = nf;
  for (const re of RE[from]) r = r.replace(re, (m, pre) => { n++; return pre + TO(m.slice(pre.length)); });
  return n ? { s: r, n } : { s, n };
}
const HAS = new RegExp(SHIP, 'iu');
/** Còn nhắc miễn phí ship mà không ghi 500 / 150 (Ngày Đôi) → cần người xem (vd "set 379k freeship") */
export const shipLeft = t => { const s = String(t || '').normalize('NFC'), m = s.match(HAS); return m && !/500|150/.test(s) ? s.slice(Math.max(0, m.index - 35), m.index + 45).replace(/\s+/g, ' ').trim() : ''; };

const TABS = d => [ // [bảng, khoá, cột chữ, điều kiện, có trích chữ vào nhật ký không]
  ['templates', 'rid', ['purpose', 'text'], '1 = 1', 1],
  ['zb_posts', 'id', ['topic', 'text', 'ai_text'], "status IN ('draft', 'ok')", 1],
  ['zb_plan', 'id', ['topic', 'idea', 'cta', 'frame'], `day >= '${d}'`, 1],
  ['zb_out', 'id', ['text'], "status = 'new'", 0], // có thể có tên khách → không trích
  ['fp_posts', 'id', ['topic', 'text'], "status IN ('draft', 'ok', 'err')", 1],
  ['fp_plan', 'id', ['topic', 'idea', 'cta'], `day >= '${d}'`, 1],
  ['fp_pages', 'id', ['cfg'], '1 = 1', 1],
  ['bl_posts', 'day', ['title', 'topic', 'md', 'meta', 'hint'], "status NOT IN ('published', 'dropped')", 1],
  ['sp_posts', 'id', ['title', 'text', 'cmt', 'reply', 'zmsg', 'grp', 'znk'], '1 = 1', 1],
  ['tt_posts', 'id', ['title', 'text'], "status NOT IN ('sent', 'sending')", 1],
  ['v_posts', 'id', ['title', 'text'], "status NOT IN ('sent', 'sending')", 1],
  ['vd_scripts', 'id', ['title', 'text', 'hint'], '1 = 1', 1],
  ['of_drafts', 'id', ['title', 'sum', 'text'], '1 = 1', 1],
  ['yt_cmts', 'cid', ['draft'], "status = 'new'", 0],
  ['tt_cmts', 'cid', ['draft'], "status = 'new'", 0],
];
const KV = /^(so_tay|mkt_doc|mkt_cfg|vm_brief|vm_mem|vd_khuon|spf_q|zb_cfg|zb_fb|yt_rep|yt_cfg|ytc_cfg|ttc_cfg|ttm_cfg|ttp_cfg|ca_cfg|ins_bank|vh_rules|san_ai_cfg|ed_.*|ins_skill_.*)$/;

export async function ship500(x) {
  if (await kvGet(x.db, 'ship500_mig')) return null;
  const c = await run(x.db, "INSERT OR IGNORE INTO kv (k, v, exp) VALUES ('ship500_mig', 'run', NULL)"); if (!c.meta.changes) return null; // 2 lượt cron chạy cùng lúc
  const now = Date.now(), log = (ref, result, note) => run(x.db, "INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, 'Hệ thống', 'Cài đặt', ?, '', ?, ?)", now, ref, result, String(note || '').slice(0, 3000));
  const sum = {};
  for (const [t, key, cols, where, show] of TABS(fmtDate(now, 'yyyy-MM-dd'))) {
    const o = { sua: 0, con: [] }, bak = [];
    try {
      const have = (await all(x.db, `PRAGMA table_info(${t})`)).map(r => r.name), cs = cols.filter(v => have.includes(v)); if (!cs.length) { o.loi = 'chưa có bảng'; sum[t] = o; continue; }
      const rows = await all(x.db, `SELECT ${key} AS _k, ${cs.map(v => `"${v}"`).join(', ')} FROM ${t} WHERE (${where}) AND (${cs.map(v => `"${v}" LIKE '%ship%' OR "${v}" LIKE '%giao%' OR "${v}" LIKE '%vận chuyển%'`).join(' OR ')})`);
      const upd = [];
      for (const r of rows) {
        const set = {};
        for (const v of cs) { const f = shipFix(r[v]); if (f.n) { set[v] = f.s; bak.push([r._k, v, r[v]]); } }
        if (Object.keys(set).length) upd.push([r._k, set]);
        const lf = cs.map(v => shipLeft(set[v] || r[v])).find(Boolean); if (lf && o.con.length < 15) o.con.push(show ? r._k + ': ' + lf : String(r._k)); if (lf) o.nCon = (o.nCon || 0) + 1;
      }
      if (bak.length) await kvSet(x.db, 'ship500_bak_' + t, JSON.stringify(bak)); // giữ bản cũ TRƯỚC khi sửa
      for (const [k, set] of upd) { const ks = Object.keys(set); await run(x.db, `UPDATE ${t} SET ${ks.map(v => `"${v}" = ?`).join(', ')} WHERE ${key} = ?`, ...ks.map(v => set[v]), k); o.sua++; }
    } catch (e) { o.loi = String(e.message).slice(0, 200); }
    sum[t] = o;
  }
  const K = { sua: [], khac: [], loi: '' };
  try {
    const bak = [], upd = [];
    for (const r of await all(x.db, "SELECT k, v FROM kv WHERE v LIKE '%300%' AND (v LIKE '%ship%' OR v LIKE '%giao%' OR v LIKE '%vận chuyển%') AND k NOT LIKE 'ship500%'")) {
      const f = shipFix(r.v); if (!f.n) continue;
      if (!KV.test(r.k)) { K.khac.push(r.k); continue; }
      if (/^[[{]/.test(r.v)) JSON.parse(f.s); // hỏng JSON thì báo lỗi, không ghi
      bak.push([r.k, r.v]); upd.push([r.k, f.s]); K.sua.push(r.k + ' ×' + f.n);
    }
    if (bak.length) await kvSet(x.db, 'ship500_bak_kv', JSON.stringify(bak));
    for (const [k, v] of upd) await run(x.db, 'UPDATE kv SET v = ? WHERE k = ?', v, k);
  } catch (e) { K.loi = String(e.message).slice(0, 200); }
  sum.kv = K;
  await kvSet(x.db, 'ship500_mig', JSON.stringify({ at: now }));
  await log('ship500', 'Miễn phí ship 300k → 500k trong chữ đã lưu', Object.entries(sum).map(([t, o]) => t === 'kv' ? `kv: sửa [${o.sua.join(', ')}]; chưa sửa [${o.khac.join(', ')}]${o.loi ? ' LỖI ' + o.loi : ''}` : `${t}: ${o.sua}${o.nCon ? ', cần xem ' + o.nCon : ''}${o.loi ? ' LỖI ' + o.loi : ''}`).join(' | '));
  for (const [t, o] of Object.entries(sum)) if (o.con && o.con.length) await log('ship500 ' + t, 'Nhắc miễn phí ship, cần người xem', o.con.join(' | '));
  return sum;
}

const HAS_G = new RegExp(SHIP, 'giu'), MONEY = /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d{5,8}|\d{2,4}(?=\s*(?:k|nghìn|ngàn)(?![\p{L}\d])))/giu;
/** "Set 379.000đ, miễn phí giao hàng" (không ghi mức) → "… miễn phí giao hàng đơn từ 500.000đ". Bỏ qua: đã ghi 500 / 150, Ngày Đôi, gói Thành viên, câu chỉ có giá từ 500k trở lên (nói miễn ship là đúng) */
export function shipBare(text) {
  const s = String(text == null ? '' : text); if (!shipLeft(s) || /ngày đôi|thành viên|mọi đợt/iu.test(s.normalize('NFC'))) return s;
  return s.normalize('NFC').split(/(?<=[!?;\n]|\.(?!\d))/u).map(c => {
    const a = (c.match(MONEY) || []).map(v => { const n = +v.replace(/[.,]/g, ''); return n < 10000 ? n * 1000 : n; });
    return a.length && a.every(v => v >= 500000) ? c : c.replace(HAS_G, m => m + ' đơn từ 500.000đ');
  }).join('');
}

/** Lần 2 (24/12/2026): (1) bài CHƯA đăng + kho bài cho sale nhắc miễn phí ship trống mức → thêm "đơn từ 500.000đ" (bản cũ ở kv ship500_bak2_<bảng>);
 * (2) bài ĐÃ đăng còn ghi mức cũ: chỉ đếm và ghi ngày + tên bài vào Nhật ký để anh Sơn duyệt sửa tay. Nhật ký không chép nội dung bài. */
export async function ship500Pub(x) {
  const KEY = 'ship500_pub3'; if (await kvGet(x.db, KEY)) return null;
  const c = await run(x.db, "INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?, 'run', NULL)", KEY); if (!c.meta.changes) return null;
  const now = Date.now(), d = fmtDate(now, 'yyyyMMdd'), out = {}, DD = `substr(replace(day, '-', ''), 5, 2) != substr(replace(day, '-', ''), 7, 2)`, F = `replace(day, '-', '') >= '${d}' AND ${DD}`; // DD: bỏ ngày đôi (1/1, 2/2…) vì có mức riêng
  const log = (r, n) => run(x.db, "INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, 'Hệ thống', 'Cài đặt', '-', '', ?, ?)", now, r, n);
  for (const [t, cols, w] of [['zb_posts', ['text', 'ai_text'], `status IN ('draft', 'ok') AND ${F}`], ['zb_plan', ['topic', 'idea', 'cta', 'frame'], F], ['fp_posts', ['text'], `status IN ('draft', 'ok') AND ${F}`], ['fp_plan', ['topic', 'idea', 'cta'], F],
    ['sp_posts', ['title', 'text', 'cmt', 'reply', 'zmsg', 'grp', 'znk'], '1 = 1']]) try {
    const have = (await all(x.db, `PRAGMA table_info(${t})`)).map(r => r.name), cs = cols.filter(v => have.includes(v)), bak = [], upd = []; if (!cs.length) continue;
    for (const r of await all(x.db, `SELECT id AS _k, ${cs.join(', ')} FROM ${t} WHERE ${w}`)) { const set = {}; for (const v of cs) { const n = shipBare(r[v]); if (n !== String(r[v] == null ? '' : r[v])) { set[v] = n; bak.push([r._k, v, r[v]]); } } if (Object.keys(set).length) upd.push([r._k, set]); }
    if (bak.length) await kvSet(x.db, 'ship500_bak2_' + t, JSON.stringify(bak));
    for (const [k, set] of upd) { const ks = Object.keys(set); await run(x.db, `UPDATE ${t} SET ${ks.map(v => `${v} = ?`).join(', ')} WHERE id = ?`, ...ks.map(v => set[v]), k); }
    out[t] = upd.length;
  } catch (e) { out[t] = 'LỖI ' + String(e.message).slice(0, 100); }
  await log('Miễn phí ship: thêm mức 500k vào bài chưa đăng', Object.entries(out).map(z => z.join(': ')).join(' | '));
  for (const [n, t, nm] of [['Fanpage', 'fp_posts', 'topic'], ['TikTok ảnh', 'tt_posts', 'title'], ['Video', 'v_posts', 'title'], ['Nhóm Zalo', 'zb_posts', 'topic']]) try {
    const L = (await all(x.db, `SELECT day, ${nm} AS t, text FROM ${t} WHERE status = 'sent' ORDER BY day DESC`)).filter(r => shipFix(r.t + '\n' + r.text).n);
    out['da_dang_' + t] = L.length; await log(`Bài đã đăng còn ghi miễn phí ship từ 300k: ${n} ${L.length} bài`, L.map(r => r.day + ' ' + String(r.t || '').slice(0, 60)).join(' | ').slice(0, 3000) || 'không còn');
  } catch (e) { await log(`Bài đã đăng còn ghi miễn phí ship từ 300k: ${n} LỖI`, String(e.message).slice(0, 200)); }
  await kvSet(x.db, KEY, JSON.stringify({ at: now }));
  return out;
}

/** Gói 5 hũ Ruốc: "Mua 4 tặng 1" 300.000đ → "Combo 5 hũ" 320.000đ (24/12/2026 anh Sơn chọn theo giá 320.000đ). Chỉ đổi khi giá đi liền tên gói, trong đoạn có chữ ruốc */
export function ruocFix(text) {
  const s = String(text == null ? '' : text), t = s.normalize('NFC'); if (!/ruốc/iu.test(t) || !/300/.test(t)) return s;
  const r = t.replace(/(mua\s*4\s*tặng\s*1(?:\s*\(5\s*(?:hũ|hộp)\))?|(?:combo|gói|bộ)?\s*5\s*(?:hũ|hộp))([^\d.!?\n]{0,40})300(?=(?:[.,]?000)?\s*(?:₫|đ|đồng|k|nghìn|ngàn)(?![\p{L}\d]))/giu, (m, a, b) => (/^mua/iu.test(a) ? (/^M/.test(a) ? 'Combo 5 hũ' : 'combo 5 hũ') : a) + b + '320');
  return r === t ? s : r;
}
export async function ruoc320(x) {
  if (await kvGet(x.db, 'ruoc320_mig')) return null;
  const c = await run(x.db, "INSERT OR IGNORE INTO kv (k, v, exp) VALUES ('ruoc320_mig', 'run', NULL)"); if (!c.meta.changes) return null;
  const now = Date.now(), out = {};
  for (const [t, key, cols, where] of TABS(fmtDate(now, 'yyyy-MM-dd'))) try {
    const have = (await all(x.db, `PRAGMA table_info(${t})`)).map(r => r.name), cs = cols.filter(v => have.includes(v)); if (!cs.length) continue;
    const bak = [], upd = [];
    for (const r of await all(x.db, `SELECT ${key} AS _k, ${cs.map(v => `"${v}"`).join(', ')} FROM ${t} WHERE (${where}) AND (${cs.map(v => `"${v}" LIKE '%300%'`).join(' OR ')})`)) { const set = {}; for (const v of cs) { const n = ruocFix(r[v]); if (n !== String(r[v] == null ? '' : r[v])) { set[v] = n; bak.push([r._k, v, r[v]]); } } if (Object.keys(set).length) upd.push([r._k, set]); }
    if (bak.length) await kvSet(x.db, 'ruoc320_bak_' + t, JSON.stringify(bak));
    for (const [k, set] of upd) { const ks = Object.keys(set); await run(x.db, `UPDATE ${t} SET ${ks.map(v => `"${v}" = ?`).join(', ')} WHERE ${key} = ?`, ...ks.map(v => set[v]), k); }
    out[t] = upd.length;
  } catch (e) { out[t] = 'LỖI ' + String(e.message).slice(0, 100); }
  try {
    const bak = []; for (const r of await all(x.db, "SELECT k, v FROM kv WHERE v LIKE '%300%' AND k NOT LIKE 'ship500%' AND k NOT LIKE 'ruoc320%'")) { if (!KV.test(r.k)) continue; const n = ruocFix(r.v); if (n === r.v) continue; if (/^[[{]/.test(r.v)) JSON.parse(n); bak.push([r.k, r.v, n]); }
    if (bak.length) await kvSet(x.db, 'ruoc320_bak_kv', JSON.stringify(bak.map(b => b.slice(0, 2)))); for (const b of bak) await run(x.db, 'UPDATE kv SET v = ? WHERE k = ?', b[2], b[0]); out.kv = bak.length;
  } catch (e) { out.kv = 'LỖI ' + String(e.message).slice(0, 100); }
  for (const t of ['fp_posts', 'tt_posts', 'v_posts', 'zb_posts']) try { out['da_dang_' + t] = (await all(x.db, `SELECT text FROM ${t} WHERE status = 'sent' AND text LIKE '%300%'`)).filter(r => ruocFix(r.text) !== r.text).length; } catch (e) { out['da_dang_' + t] = 'LỖI'; }
  await run(x.db, "INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, 'Hệ thống', 'Cài đặt', '-', '', 'Gói 5 hũ ruốc: 300k → 320k trong chữ đã lưu', ?)", now, Object.entries(out).filter(z => z[1]).map(z => z.join(': ')).join(' | ') || 'không có chỗ nào');
  await kvSet(x.db, 'ruoc320_mig', JSON.stringify({ at: now })); return out;
}

/** 🎉 Ngày Đôi: miễn ship từ 150k → 500k (24/12/2026 anh Sơn, mọi Ngày Đôi từ 1/1/2027). Sửa chữ CHƯA đăng (bản cũ ở kv dd500_bak_*); bài ĐÃ đăng chỉ ghi ngày + tên vào Nhật ký, đánh dấu bài có nhắc 1/1 */
export async function dd500(x) {
  if (await kvGet(x.db, 'dd500_mig')) return null;
  const c = await run(x.db, "INSERT OR IGNORE INTO kv (k, v, exp) VALUES ('dd500_mig', 'run', NULL)"); if (!c.meta.changes) return null;
  const now = Date.now(), out = {}, fix = v => shipFix(v, 150).s, log = (r, n) => run(x.db, "INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, 'Hệ thống', 'Cài đặt', '-', '', ?, ?)", now, r, n);
  for (const [t, key, cols, where] of TABS(fmtDate(now, 'yyyy-MM-dd'))) try {
    const have = (await all(x.db, `PRAGMA table_info(${t})`)).map(r => r.name), cs = cols.filter(v => have.includes(v)); if (!cs.length) continue;
    const bak = [], upd = [];
    for (const r of await all(x.db, `SELECT ${key} AS _k, ${cs.map(v => `"${v}"`).join(', ')} FROM ${t} WHERE (${where}) AND (${cs.map(v => `"${v}" LIKE '%150%'`).join(' OR ')})`)) { const set = {}; for (const v of cs) { const n = fix(r[v]); if (n !== String(r[v] == null ? '' : r[v])) { set[v] = n; bak.push([r._k, v, r[v]]); } } if (Object.keys(set).length) upd.push([r._k, set]); }
    if (bak.length) await kvSet(x.db, 'dd500_bak_' + t, JSON.stringify(bak));
    for (const [k, set] of upd) { const ks = Object.keys(set); await run(x.db, `UPDATE ${t} SET ${ks.map(v => `"${v}" = ?`).join(', ')} WHERE ${key} = ?`, ...ks.map(v => set[v]), k); }
    out[t] = upd.length;
  } catch (e) { out[t] = 'LỖI ' + String(e.message).slice(0, 100); }
  try {
    const bak = []; for (const r of await all(x.db, "SELECT k, v FROM kv WHERE v LIKE '%150%'")) { if (!KV.test(r.k)) continue; const n = fix(r.v); if (n === r.v) continue; if (/^[[{]/.test(r.v)) JSON.parse(n); bak.push([r.k, r.v, n]); }
    if (bak.length) await kvSet(x.db, 'dd500_bak_kv', JSON.stringify(bak.map(b => b.slice(0, 2)))); for (const b of bak) await run(x.db, 'UPDATE kv SET v = ? WHERE k = ?', b[2], b[0]); out.kv = bak.length;
  } catch (e) { out.kv = 'LỖI ' + String(e.message).slice(0, 100); }
  await log('Ngày Đôi: miễn ship 150k → 500k trong chữ chưa đăng', Object.entries(out).filter(z => z[1]).map(z => z.join(': ')).join(' | ') || 'không có chỗ nào');
  for (const [n, t, nm] of [['Fanpage', 'fp_posts', 'topic'], ['TikTok ảnh', 'tt_posts', 'title'], ['Video', 'v_posts', 'title'], ['Nhóm Zalo', 'zb_posts', 'topic']]) try {
    const L = (await all(x.db, `SELECT day, ${nm} AS t, text FROM ${t} WHERE status = 'sent' ORDER BY day DESC`)).filter(r => shipFix(r.t + '\n' + r.text, 150).n).map(r => [r, /(?<![\d/])0?1\/0?1(?![\d])/.test(r.t + ' ' + r.text)]);
    out['da_dang_' + t] = [L.length, L.filter(z => z[1]).length]; await log(`Bài đã đăng ghi miễn ship từ 150k: ${n} ${L.length} bài, nhắc 1/1: ${L.filter(z => z[1]).length}`, L.map(([r, h]) => (h ? '(1/1) ' : '') + r.day + ' ' + String(r.t || '').slice(0, 60)).join(' | ').slice(0, 3000) || 'không có');
  } catch (e) { await log(`Bài đã đăng ghi miễn ship từ 150k: ${n} LỖI`, String(e.message).slice(0, 200)); }
  await kvSet(x.db, 'dd500_mig', JSON.stringify({ at: now })); return out;
}
