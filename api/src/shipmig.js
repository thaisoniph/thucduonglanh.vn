/* ================================================================ 🚚 Đổi mức miễn phí ship 300k → 500k trong chữ ĐÃ LƯU ở D1 (24/12/2026, anh Sơn: "đơn từ 500.000 mới miễn phí ship là đồng nhất")
 * Code và web đã đổi ở PR #108. Ở đây sửa 1 lần phần nằm trong dữ liệu: mẫu tin, bài hẹn đăng / nháp (Zalo, Fanpage, web, TikTok), kho bài cho sale, câu trả lời nháp, cấu hình + tài liệu trợ lý đọc.
 * KHÔNG động tới: tin / bài đã gửi, mức quà theo đơn ("đơn từ 300K tặng Ruốc", quà Ngày Đôi), giá gói 300.000đ, thưởng giới thiệu 300.000đ.
 * Chạy từ cron.js (chỉ Thực Dưỡng Lành: Việt An có biến OFF). kv ship500_mig = đã chạy; bản cũ giữ ở kv ship500_bak_<bảng>; kết quả ghi Nhật ký (logs). Thử: node scripts/test-ship500.mjs */
import { all, run, kvGet, kvSet, fmtDate } from './lib.js';

const SHIP = '(?:miễn phí|miễn|free|không mất phí|không tính phí|0đ)\\s*(?:phí\\s*)?(?:ship|giao hàng|giao|vận chuyển)|free\\s?-?ship(?:ping)?|freeship';
const OLD = '300(?:(?:[.,]000|000)(?=\\s*(?:₫|đồng|vnđ|vnd|đ)|(?![\\d.,]*\\d))|(?=\\s*(?:k|nghìn|ngàn)(?![\\p{L}\\d])))';
const GAP = n => `(?:(?!tặng|quà|giảm|hoàn|thưởng|voucher)[^.!?;\\n\\\\\\d·•|]){0,${n}}?`; // cùng 1 ý, không qua số khác / quà tặng
const RE = [
  new RegExp(`((?:${SHIP})${GAP(35)}(?:từ|trên|đủ|đạt|tới|≥|>=?|đơn)\\s*(?:hàng\\s*)?)${OLD}`, 'giu'),   // miễn phí ship cho đơn từ 300k
  new RegExp(`((?:${SHIP})\\s*[(:]?\\s*)${OLD}`, 'giu'),                                                      // freeship 300k
  new RegExp(`((?:đơn|giỏ|mua|đặt|tổng)[^.!?;\\n\\\\\\d]{0,20}?(?:từ|trên|đủ|đạt|tới|≥|>=?)\\s*)${OLD}(?=\\s*(?:₫|đồng|vnđ|vnd|đ|k|nghìn|ngàn)?${GAP(25)}(?:${SHIP}))`, 'giu'), // đơn từ 300k được freeship
  new RegExp(`((?:cho đủ|đủ|đạt|≥|>=)\\s*)${OLD}(?=${GAP(25)}(?:${SHIP}))`, 'giu'),                       // đủ 300k freeship
  new RegExp(`((?:dưới|chưa đủ|chưa tới|chưa đạt)\\s*)${OLD}(?=[^.!?;\\n\\\\\\d]{0,30}(?:ship|phí giao|giao hàng|vận chuyển))`, 'giu'), // đơn dưới 300k ship 30k
  new RegExp(`((?:ship|phí giao|giao hàng|vận chuyển)[^.!?;\\n\\\\\\d]{0,20}30(?:[.,]000|\\s*(?:k|nghìn|ngàn))[^.!?;\\n\\\\\\d]{0,25}(?:dưới|chưa đủ|chưa tới)\\s*)${OLD}`, 'giu'), // ship 30k cho đơn dưới 300k
];
const TO = s => s.length > 3 ? s.replace(/^300/, '500') : '500';
/** Đổi mức cũ trong 1 đoạn chữ → { s: chữ mới, n: số chỗ đổi } */
export function shipFix(text) {
  let s = String(text == null ? '' : text), n = 0; if (!/300/.test(s)) return { s, n };
  const nf = s.normalize('NFC');
  let r = nf;
  for (const re of RE) r = r.replace(re, (m, pre) => { n++; return pre + TO(m.slice(pre.length)); });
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

/** Chỉ đọc, ghi Nhật ký để anh Sơn / em duyệt sửa tay (24/12/2026): (1) bài đã đăng còn ghi mức cũ, (2) chữ còn dùng tới mà nhắc miễn phí ship không kèm mức, (3) kv còn mức cũ.
 * Nhật ký xem qua cổng số liệu chỉ hiện 300 ký tự / dòng → chia dòng ≤ 280. */
export async function ship500Pub(x) {
  const KEY = 'ship500_pub2'; if (await kvGet(x.db, KEY)) return null;
  const c = await run(x.db, "INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?, 'run', NULL)", KEY); if (!c.meta.changes) return null;
  const d = fmtDate(Date.now(), 'yyyyMMdd'), out = [], T = [ // [tên, câu lấy, kiểu]
    ['Fanpage đã đăng', "SELECT day AS k, topic || ' ' || fb_id AS t, text AS s FROM fp_posts WHERE status = 'sent' ORDER BY day DESC", 0],
    ['TikTok ảnh đã đăng', "SELECT day AS k, title || ' ' || post_id AS t, title || '. ' || text AS s FROM tt_posts WHERE status = 'sent' ORDER BY day DESC", 0],
    ['Video đã đăng', "SELECT day AS k, plat || ' ' || title || ' ' || post_id AS t, title || '. ' || text AS s FROM v_posts WHERE status = 'sent' ORDER BY day DESC", 0],
    ['Nhóm Zalo đã đăng', "SELECT day AS k, topic AS t, text AS s FROM zb_posts WHERE status = 'sent' ORDER BY day DESC", 0],
    ['Bài Zalo chờ', `SELECT id AS k, '' AS t, text AS s FROM zb_posts WHERE status IN ('draft', 'ok') AND replace(day, '-', '') >= '${d}'`, 1],
    ['Kế hoạch Zalo', `SELECT id AS k, '' AS t, topic || '. ' || idea || '. ' || cta || '. ' || frame AS s FROM zb_plan WHERE replace(day, '-', '') >= '${d}'`, 1],
    ['Bài Fanpage chờ', `SELECT id AS k, '' AS t, text AS s FROM fp_posts WHERE status IN ('draft', 'ok') AND replace(day, '-', '') >= '${d}'`, 1],
    ['Kế hoạch Fanpage', `SELECT id AS k, '' AS t, topic || '. ' || idea || '. ' || cta AS s FROM fp_plan WHERE replace(day, '-', '') >= '${d}'`, 1],
    ['Kho bài sale', "SELECT id AS k, status AS t, title || '. ' || text || '. ' || cmt || '. ' || reply || '. ' || zmsg || '. ' || grp || '. ' || znk AS s FROM sp_posts", 1],
    ['Mẫu tin', "SELECT rid AS k, purpose AS t, text AS s FROM templates", 1],
    ['kv', "SELECT k, '' AS t, v AS s FROM kv WHERE k NOT LIKE 'ship500%' AND v LIKE '%300%'", 0],
  ];
  for (const [n, sql, kind] of T) {
    let L; try { L = (await all(x.db, sql)).map(r => kind ? [r, shipLeft(r.s)] : [r, shipFix(r.s).n ? '*' : '']).filter(z => z[1]); } catch (e) { out.push([n, 0, 'LỖI ' + String(e.message).slice(0, 150)]); continue; }
    let buf = ''; const parts = [];
    for (const [r, lf] of L) { const w = (n === 'kv' ? r.k : [r.k, r.t, kind ? '"' + lf + '"' : ''].filter(Boolean).join(' ')).slice(0, 270); if (buf && buf.length + w.length > 270) { parts.push(buf); buf = ''; } buf += (buf ? ' | ' : '') + w; }
    if (buf) parts.push(buf);
    out.push([n, L.length, ...(parts.length ? parts.slice(0, 12) : ['không còn'])]);
  }
  for (const [n, k, ...ps] of out) for (const [i, p] of ps.entries()) await run(x.db, "INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, 'Hệ thống', 'Cài đặt', '-', '', ?, ?)", Date.now(), `Soi miễn phí ship · ${n}: ${k} (${i + 1}/${ps.length})`, p);
  await kvSet(x.db, KEY, JSON.stringify({ at: Date.now() }));
  return out;
}
