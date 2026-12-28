// 🤝 Cộng tác viên / đối tác (affiliate 1 tầng) + 🎁 khách cũ giới thiệu bạn bè (16/10/2026).
// - CTV có link thucduonglanh.vn/?ref=<mã> và (tuỳ chọn) mã giảm giá cho khách của mình. Khách MỚI đặt qua link / mã → khách thuộc CTV;
//   mọi đơn của khách đó trong `months` tháng (mặc định 6, kể cả đơn sale lên lại / nhập file) được tính hoa hồng `rate`% (mặc định 15, không tính xì dầu; Việt An 10)
//   trên tiền hàng (tổng − phí ship). % chốt vào đơn lúc gắn (đổi % chỉ áp dụng cho đơn sau). Chỉ trả 1 tầng: không tính đơn của người CTV giới thiệu
//   (nhiều tầng = bán hàng đa cấp, NĐ 40/2018 phải có giấy phép).
// - Đủ điều kiện trả: đơn Đã giao, qua 7 ngày đổi trả. Trả cá nhân từ 2 triệu / lần → khấu trừ 10% thuế TNCN.
// - Khách cũ giới thiệu: mã giảm giá riêng của khách (vouchers.ref_phone, chỉ khách mua lần đầu dùng được). Bạn đặt đơn → sale phụ trách khách cũ
//   được nhắc ở tab Hôm nay "🎁 Cảm ơn khách giới thiệu".
// - "Đại sứ Sống Lành" (28/10/2026): khách tự lấy link ở thucduonglanh.vn/gioi-thieu-ban-be/ (refMe) hoặc trang cảm ơn sau khi đặt; bạn bè gõ SĐT người
//   giới thiệu vào ô mã ưu đãi cũng được (voucher.js). Đơn của bạn đã giao + 7 ngày → refAuto tự phát voucher CAMON = rwPct % tiền hàng của bạn
//   (gắn SĐT người giới thiệu, hạn 90 ngày), sale chỉ việc báo khách. Đủ tierN bạn mua → tặng tierGift (1 hộp Trà DILVANG), đủ ctvN → mời làm CTV.
//   Chống gian lận: không tính đơn trùng SĐT / trùng địa chỉ người giới thiệu, đơn huỷ / hoàn.
import { all, first, run, kvGet, kvSet, kvIncr, normPhone, fmt, fmtDate, nrm, isVoid, refCode, randHex, esc, crmSeen } from './lib.js';
import { vcNorm, vcLabel, makeRefCode } from './voucher.js';
import { telegram } from './google.js';

const LIVE = "status NOT LIKE '%uỷ%' AND status NOT LIKE '%ủy%' AND status NOT LIKE '%oàn%'";
const DAY = 864e5, RETURN_DAYS = 7, TAX_FROM = 2000000, TAX_PCT = 10;
// 30/10/2026 anh Sơn chọn: mỗi bạn mua = voucher tròn rwAmt (50.000đ, dễ hình dung hơn % đơn của bạn); bậc quà sản phẩm `tiers` [[số bạn, quà]] (mỗi mốc tặng 1 lần).
// rwAmt = 0 → quay về rwPct % tiền hàng. tierN / tierGift: bản cũ (1 mốc), giữ để trả cho trang web cũ còn trong bộ nhớ đệm.
const DEF_TIERS = [[3, '1 hộp Trà DILVANG'], [5, 'Combo 3 hũ Ruốc Rong Biển'], [10, '1 hộp Bữa Ăn Dinh Dưỡng 500g + danh hiệu Đại sứ Vàng']];
// 30/10/2026 (lần 3, anh Sơn + Thủy): thưởng tính CỘNG DỒN theo tiền hàng khách mới mua trong winDays (60) ngày đầu: đủ 300k → 20k, đủ 700k → tổng 50k
// (cả voucher người giới thiệu `rwSteps` lẫn thưởng sale `saleSteps`; [[mức tiền hàng, tổng thưởng]]). Voucher chỉ dùng cho đơn từ vcMin. Đơn nhỏ không lỗ, sale có lý do chăm sóc khách mới.
const DEF_STEPS = [[300000, 20000], [700000, 50000]];
const SALE_STEPS = [[300000, 20000], [700000, 50000], [2000000, 100000]]; // 13/11/2026 anh Sơn duyệt đề xuất Thủy: thêm mốc 2 triệu → tổng thưởng sale 100k (voucher khách cũ rwSteps giữ 2 mốc)
const DEF = { rate: 15, noXd: 1, codeMin: 100000, codeXd: 1, months: 6, refPct: 10, rwPct: 10, rwAmt: 50000, rwSteps: DEF_STEPS, saleSteps: SALE_STEPS, winDays: 60, vcMin: 300000, auto: 1, tiers: DEF_TIERS, tierN: 3, tierGift: '1 hộp Trà DILVANG', ctvN: 5, bonus: 50000, goalN: 20, goalGift: 'Liên hoan cả nhóm', appRate: 15, appVpct: 10 };
// Mức 15% + trừ xì dầu (noXd: CTV mới thêm / mới duyệt không tính hoa hồng xì dầu) chỉ cho Thực Dưỡng Lành. Công ty khác (biến OFF trong wrangler) giữ mức cũ.
const DEF_OTHER = { rate: 10, noXd: 0, codeMin: 0, codeXd: 0, appRate: 10 };
// 28/12/2026 anh Sơn: mã giảm của khách CTV chỉ cho đơn từ codeMin, không áp dụng cho xì dầu (codeXd). Áp lúc TẠO mã; mã đã có sửa ở CRM → 🎟 Mã ưu đãi. Mã giới thiệu của khách cũ (makeRefCode) không đổi.
const XD_SLUG = 'xi-dau-2s-do-den-nguu-bang';
// 30/10/2026: người ngoài tự đăng ký CTV ở thucduonglanh.vn/cong-tac-vien/ → quản lý duyệt. Khi duyệt: hoa hồng appRate %, khách mới của CTV giảm appVpct % đơn đầu.
const CTV_T = 1000; // ref_tiers.tier của mốc mời làm CTV = 1000 + ctvN (để không trùng mốc quà cùng số người)
/** Bậc quà đã sắp xếp: [{n, gift}] */
export function stepsOf(a) { return (Array.isArray(a) ? a : []).map(t => [Math.round(Number(t[0]) || 0), Math.round(Number(t[1]) || 0)]).filter(t => t[1] > 0).sort((x, y) => x[0] - y[0]); }
const stepVal = (st, goods) => st.reduce((v, t) => goods >= t[0] ? Math.max(v, t[1]) : v, 0);
export function ladder(c) { return (Array.isArray(c.tiers) ? c.tiers : [[c.tierN, c.tierGift]]).map(t => ({ n: Math.round(Number(t[0]) || 0), gift: String(t[1] || '').trim() })).filter(t => t.n > 0 && t.gift).sort((a, b) => a.n - b.n); }
async function rawPartnerCfg(x) { let c = {}; try { c = JSON.parse((await kvGet(x.db, 'partner_cfg')) || '{}') || {}; } catch (e) { } return c; }
/** 10/11/2026 (anh Sơn "Tắt 20k/30k"): luật hoa hồng khách tự mang về (payplan.own %, crm.js) thay thưởng sale cố định → khi own > 0, saleSteps hiệu lực = [] (refSaleAuto không ghi thưởng mới, thưởng đã ghi giữ nguyên).
 *  Đọc kv payplan_cfg thẳng (mặc định own 10, 6 tháng như PAYPLAN) để không import vòng từ crm.js. Tắt luật 10% (own = 0) thì mức thưởng cũ trong kv tự có hiệu lực lại. */
async function ownRule(x) { let q = {}; try { q = JSON.parse((await kvGet(x.db, 'payplan_cfg')) || '{}') || {}; } catch (e) { } return { own: q.own === undefined ? 6 : Number(q.own) || 0, months: Number(q.ownMonths) || 6 }; }
export async function partnerCfg(x) {
  const cfg = Object.assign({}, DEF, x.env && x.env.OFF ? DEF_OTHER : null, await rawPartnerCfg(x)), o = await ownRule(x);
  if (o.own > 0) Object.assign(cfg, { ownPct: o.own, ownMonths: o.months, ownBonus: 1 }); // 11/11/2026 anh Sơn: 5% + thưởng bậc saleSteps cho MỌI khách tự mang về (tự tìm + giới thiệu), trả khi đã chốt (refSaleAuto)
  return cfg;
}

export async function partnerSchema(db) {
  await run(db, `CREATE TABLE IF NOT EXISTS partners (
    code TEXT PRIMARY KEY, name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', kind TEXT DEFAULT 'CTV', rate REAL DEFAULT 10,
    bank TEXT DEFAULT '', idno TEXT DEFAULT '', note TEXT DEFAULT '', vcode TEXT DEFAULT '', active INTEGER DEFAULT 1, created INTEGER, by_name TEXT DEFAULT ''
  )`);
  await run(db, `CREATE TABLE IF NOT EXISTS partner_pay (
    id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT, at INTEGER, amount INTEGER DEFAULT 0, tax INTEGER DEFAULT 0, net INTEGER DEFAULT 0, n INTEGER DEFAULT 0, note TEXT DEFAULT '', by_name TEXT DEFAULT ''
  )`);
  const add = async (t, cols) => { const have = (await all(db, `PRAGMA table_info(${t})`)).map(r => r.name); for (const [c, d] of cols) if (!have.includes(c)) { try { await run(db, `ALTER TABLE ${t} ADD COLUMN ${c} ${d}`); } catch (e) { } } };
  await add('orders', [['partner', "TEXT DEFAULT ''"], ['partner_rate', 'REAL DEFAULT 0'], ['paid_out', 'INTEGER DEFAULT 0'], ['ref_phone', "TEXT DEFAULT ''"], ['ref_gift', "TEXT DEFAULT ''"]]);
  await add('customers', [['partner', "TEXT DEFAULT ''"], ['partner_at', 'INTEGER']]);
  await add('partners', [['skip', "TEXT DEFAULT ''"]]); // 24/12/2026: món không tính hoa hồng (COMM_SKIP), chốt vào orders.partner_skip lúc gắn CTV như partner_rate
  await add('orders', [['partner_skip', "TEXT DEFAULT ''"]]);
  await add('partners', [['view_key', "TEXT DEFAULT ''"]]); // link bí mật CTV tự xem hoa hồng: thucduonglanh.vn/ctv/#<view_key>
  await add('vouchers', [['ref_phone', "TEXT DEFAULT ''"], ['partner', "TEXT DEFAULT ''"], ['new_only', 'INTEGER DEFAULT 0']]);
  await add('orders', [['ref_told', 'INTEGER DEFAULT 0']]); // đã báo khách voucher cảm ơn tự động
  // mốc thưởng của người giới thiệu: tier = số bạn (3 → quà, 5 → mời làm CTV). done_at trống = sale chưa làm
  await run(db, `CREATE TABLE IF NOT EXISTS ref_tiers (phone TEXT, tier INTEGER, at INTEGER, done_at INTEGER, done_by TEXT DEFAULT '', note TEXT DEFAULT '', PRIMARY KEY (phone, tier))`);
  if (!(await first(db, "SELECT v FROM kv WHERE k = 'rt_ctv_mig'"))) { // 30/10/2026: mốc mời CTV cũ ghi tier = ctvN (5) → 1000 + 5, vì nay 5 người cũng là 1 mốc quà
    await run(db, 'UPDATE OR IGNORE ref_tiers SET tier = ? + tier WHERE tier = 5', CTV_T);
    await run(db, "INSERT INTO kv (k, v) VALUES ('rt_ctv_mig', '1') ON CONFLICT(k) DO NOTHING");
  }
  if (!(await first(db, "SELECT v FROM kv WHERE k = 'pskip_mig'"))) { // 24/12/2026 anh Sơn "Loại xì dầu": đối tác hoa hồng 20% không tính xì dầu (lãi mỏng); đối tác khác giữ nguyên
    await run(db, "UPDATE partners SET skip = 'xi-dau' WHERE code = 'hotdeal'");
    await run(db, "INSERT INTO kv (k, v) VALUES ('pskip_mig', '1') ON CONFLICT(k) DO NOTHING");
  }
  // 🌱 sale được ghi công khách mới nhờ khách cũ giới thiệu (30/10/2026): 1 dòng / khách mới. ok_at = lúc đủ điều kiện thưởng, void = 1 không thưởng (trùng địa chỉ người giới thiệu)
  await run(db, `CREATE TABLE IF NOT EXISTS ref_sale (phone TEXT PRIMARY KEY, sale TEXT DEFAULT '', ref_phone TEXT DEFAULT '', at INTEGER, src TEXT DEFAULT '', amount INTEGER DEFAULT 0, ok_at INTEGER, order_id TEXT DEFAULT '', void INTEGER DEFAULT 0, by_name TEXT DEFAULT '')`);
  // sổ thưởng: mỗi lần trả 1 dòng (kind sale = thưởng sale, vc = voucher người giới thiệu); thưởng cộng dồn 20k rồi thêm 30k nên cần biết trả tháng nào
  await run(db, `CREATE TABLE IF NOT EXISTS ref_pay (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT, who TEXT DEFAULT '', kind TEXT DEFAULT '', amount INTEGER DEFAULT 0, at INTEGER, code TEXT DEFAULT '', note TEXT DEFAULT '')`);
  await run(db, 'CREATE INDEX IF NOT EXISTS ref_pay_phone ON ref_pay(phone)');
  if (!(await first(db, "SELECT v FROM kv WHERE k = 'rs_mig'"))) { // ref_sale.amount: trước = mức thưởng định trả, nay = tổng đã thưởng
    await run(db, "INSERT INTO ref_pay (phone, who, kind, amount, at, note) SELECT phone, sale, 'sale', amount, ok_at, 'chuyển từ bản cũ' FROM ref_sale WHERE ok_at IS NOT NULL AND amount > 0");
    await run(db, 'UPDATE ref_sale SET amount = 0 WHERE ok_at IS NULL');
    await run(db, "INSERT INTO kv (k, v) VALUES ('rs_mig', '1') ON CONFLICT(k) DO NOTHING");
  }
  // 📝 đơn đăng ký làm CTV từ web (30/10/2026): st new = chờ duyệt, ok = đã duyệt (code = mã CTV), no = từ chối
  await run(db, `CREATE TABLE IF NOT EXISTS partner_apps (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', area TEXT DEFAULT '', channel TEXT DEFAULT '', bank TEXT DEFAULT '', note TEXT DEFAULT '', src TEXT DEFAULT '', st TEXT DEFAULT 'new', code TEXT DEFAULT '', done_at INTEGER, done_by TEXT DEFAULT '', reason TEXT DEFAULT '')`);
  await run(db, 'CREATE INDEX IF NOT EXISTS orders_partner ON orders(partner)');
  await run(db, 'CREATE INDEX IF NOT EXISTS orders_ref_phone ON orders(ref_phone)');
}

/** Gắn CTV cho mọi đơn còn trống của khách thuộc CTV, trong thời hạn tính từ lúc khách thuộc CTV (gồm đơn sale nhập tay / nhập file). */
export async function partnerFill(x) {
  const cfg = await partnerCfg(x), win = Math.round(cfg.months * 30.44 * DAY);
  await run(x.db, `UPDATE orders SET partner = (SELECT c.partner FROM customers c WHERE c.phone = orders.phone),
      partner_rate = coalesce((SELECT p.rate FROM customers c JOIN partners p ON p.code = c.partner WHERE c.phone = orders.phone), ?),
      partner_skip = coalesce((SELECT CASE WHEN coalesce(p.skip, '') != '' AND EXISTS (SELECT 1 FROM vouchers v WHERE v.code = orders.voucher AND coalesce(orders.voucher, '') != '' AND instr(coalesce(v.skip, ''), p.skip) > 0) THEN p.skip || '+vc' ELSE p.skip END
        FROM customers c JOIN partners p ON p.code = c.partner WHERE c.phone = orders.phone), '')
    WHERE coalesce(partner, '') = '' AND EXISTS (SELECT 1 FROM customers c WHERE c.phone = orders.phone AND coalesce(c.partner, '') != '' AND c.partner_at IS NOT NULL
      AND orders.time >= c.partner_at - 3600000 AND orders.time <= c.partner_at + ?)`, cfg.rate, win);
}

/** Gọi trong saveOrder sau khi lưu đơn (đơn web): ghi khách giới thiệu / CTV. isNew = khách chưa có đơn nào trước đơn này. Trả thông tin để báo Telegram + ghi chú. */
/** Nhật ký "đơn đặt qua CTV nhưng không tính". Tên việc khác 'CTV không tính' để không cộng vào cảnh báo ⚠️ ở thẻ CTV (pList). */
const skipLog = (x, what, phone, pc, id) => run(x.db, 'INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), 'Tự động', what, phone, pc, '', String(id || ''));
export async function orderAttrib(x, { id, phone, ref, refAt, voucher, isNew }) {
  const out = {}; let v = null, pc = '';
  if (voucher) v = await first(x.db, 'SELECT ref_phone, partner FROM vouchers WHERE code = ?', String(voucher));
  if (v && v.ref_phone) {
    const rc = await first(x.db, 'SELECT name, owner FROM customers WHERE phone = ?', v.ref_phone);
    await run(x.db, 'UPDATE orders SET ref_phone = ? WHERE id = ? AND phone = ?', v.ref_phone, String(id), phone);
    out.refPhone = v.ref_phone; out.refName = rc ? rc.name || '' : ''; out.refOwner = rc ? rc.owner || '' : '';
  }
  if (ref) { const p = await first(x.db, 'SELECT code FROM partners WHERE code = ? AND active = 1', refCode(ref)); if (p) pc = p.code; }
  if (!pc && v && v.partner) pc = v.partner;
  let why = ''; // 28/12/2026: đơn đặt qua CTV mà không được tính → ghi nhật ký để trang /ctv/ báo lý do (ctvMe skips)
  if (pc && await first(x.db, 'SELECT code FROM partners WHERE code = ? AND phone = ?', pc, phone)) { why = 'CTV tự mua'; await skipLog(x, why, phone, pc, id); pc = ''; } // CTV tự mua bằng số của mình: không tính hoa hồng
  if (pc && !isNew) { // khách đã từng mua: của chính CTV này thì partnerFill tự tính trong thời hạn, còn lại không tính
    const c0 = await first(x.db, 'SELECT partner, partner_at FROM customers WHERE phone = ?', phone), mine = !!c0 && c0.partner === pc;
    why = !mine ? 'CTV khách cũ' : Number(c0.partner_at) + Math.round((await partnerCfg(x)).months * 30.44 * DAY) < Date.now() ? 'CTV hết hạn' : '';
    if (why) await skipLog(x, why, phone, pc, id);
  }
  if (pc && isNew) { // 11/11/2026 (anh Sơn): CTV chỉ được hoa hồng khi số CHƯA có trong CRM trước lúc khách bấm link CTV (khách hỏi mọi kênh / mọi thời gian, đơn cũ, form, file quảng cáo) – trước đây chỉ chặn khách hỏi có sale trong 90 ngày
    const now = Date.now(), at0 = Number(refAt) > now - 31 * DAY && Number(refAt) <= now ? Number(refAt) : now - DAY; // không có lúc bấm link (khách gõ mã) → tính mọi thứ có từ 1 ngày trước
    const sn = await crmSeen(x.db, phone, at0);
    if (sn) {
      const d = new Date(Number(sn.at) + 7 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/');
      out.ctvSkip = '⚠️ Đặt qua link / mã CTV ' + pc + ' nhưng số đã có trong CRM từ ' + d + ' (' + sn.what + ') → không tính hoa hồng CTV';
      await run(x.db, 'INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)', now, 'Tự động', 'CTV không tính', phone, pc, 'Đã có trong CRM từ ' + d + ': ' + sn.what, String(id || ''));
      pc = '';
    }
  }
  if (pc && isNew) await run(x.db, "UPDATE customers SET partner = ?, partner_at = ? WHERE phone = ? AND coalesce(partner, '') = ''", pc, Date.now(), phone);
  const c = await first(x.db, 'SELECT partner FROM customers WHERE phone = ?', phone);
  if (c && c.partner) { await partnerFill(x); const p = await first(x.db, 'SELECT name FROM partners WHERE code = ?', c.partner); const o = await first(x.db, 'SELECT partner FROM orders WHERE id = ? AND phone = ?', String(id), phone); if (o && o.partner) out.partner = p ? p.name : c.partner; }
  return out;
}

/* ------------------------------------------------------------ 🎁 Khách cũ giới thiệu */
/** Sale bấm 🎁 Mã giới thiệu trong hồ sơ khách (mã tạo ở voucher.js makeRefCode, dùng chung với web). */
async function refCodeFor(x, u, d) {
  const phone = normPhone(d.phone), cfg = await partnerCfg(x);
  if (!await first(x.db, 'SELECT phone FROM customers WHERE phone = ?', phone)) return { ok: false, error: 'Không tìm thấy khách.' };
  const r = await makeRefCode(x, phone, u.name, cfg.refPct);
  if (!r) return { ok: false, error: 'Khách chưa có đơn hàng nào (không tính đơn huỷ / hoàn) nên chưa tạo được mã giới thiệu.' };
  // 13/11/2026 (họp sale): ghi "Mời giới thiệu" (1 lần / khách / ngày) để báo cáo cuối ngày ghi nhận công sức mở rộng khách, không chỉ doanh số
  const d0 = Date.now() - (Date.now() + 7 * 3600e3) % 86400e3;
  if (!await first(x.db, "SELECT 1 FROM logs WHERE what = 'Mời giới thiệu' AND ref = ? AND by_name = ? AND time >= ?", phone, u.name, d0)) await run(x.db, 'INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), u.name, 'Mời giới thiệu', phone, '', r.code, '');
  return { ok: true, code: r.code, label: r.label, used: (await first(x.db, "SELECT count(*) AS n FROM orders WHERE voucher = ? AND " + LIVE, r.code)).n, isNew: !!r.isNew, cfg: { rwPct: cfg.rwPct, rwAmt: 0, rwSteps: stepsOf(cfg.rwSteps), winDays: cfg.winDays, vcMin: cfg.vcMin, tiers: ladder(cfg), tierN: cfg.tierN, tierGift: cfg.tierGift, auto: cfg.auto } };
}
/** Sale tặng quà / voucher cảm ơn khách đã giới thiệu (theo đơn của người được giới thiệu). */
async function refGift(x, u, d, log) {
  const o = await first(x.db, 'SELECT id, phone, name, ref_phone, ref_gift, total, status FROM orders WHERE id = ? ORDER BY rid LIMIT 1', String(d.id));
  if (!o || !o.ref_phone) return { ok: false, error: 'Đơn này không có khách giới thiệu.' };
  if (isVoid(o.status)) return { ok: false, error: 'Đơn này đã huỷ / hoàn nên không tặng quà cảm ơn.' }; // 25/11/2026
  if (o.ref_gift) return { ok: false, error: 'Đã tặng rồi: ' + o.ref_gift };
  const rc = await first(x.db, 'SELECT name FROM customers WHERE phone = ?', o.ref_phone), day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/');
  let txt = '', code = '', label = '';
  if (d.kind === 'voucher') {
    const kind = d.vkind === 'percent' ? 'percent' : 'amount', value = Math.max(0, Number(d.value) || 0);
    if (kind === 'percent' ? !(value > 0 && value <= 50) : !(value >= 10000)) return { ok: false, error: kind === 'percent' ? 'Phần trăm giảm từ 1 đến 50.' : 'Số tiền giảm từ 10.000đ.' };
    if (u.level < 2) { // 25/11/2026 (rà soát bảo mật): trước đây sale tạo được voucher bao nhiêu tiền cũng được (5 triệu = cả đơn miễn phí) → sale chỉ tới mức anh cài ở Cài đặt → Khách giới thiệu
      const cfg = await partnerCfg(x), capA = Math.max(50000, Number(cfg.rwAmt) || 0, ...stepsOf(cfg.rwSteps).map(t => Number(t[1]) || 0)), capP = Math.max(10, Number(cfg.rwPct) || 0);
      if (kind === 'percent' ? value > capP : value > capA) return { ok: false, error: 'Sale tặng tối đa ' + (kind === 'percent' ? capP + '%' : fmt(capA)) + '. Muốn tặng nhiều hơn, nhờ quản lý tặng giúp.' };
    }
    const exp = new Date(Date.now() + 90 * DAY + 7 * 3600e3).toISOString().slice(0, 10);
    code = 'CAMON' + o.ref_phone.slice(-4); let i = 1; while (await first(x.db, 'SELECT code FROM vouchers WHERE code = ?', code)) code = 'CAMON' + o.ref_phone.slice(-4) + (++i);
    await run(x.db, "INSERT INTO vouchers (code, kind, value, max_off, min_sub, exp, max_uses, once, phone, note, active, created, by_name) VALUES (?, ?, ?, 0, 0, ?, 1, 1, ?, ?, 1, ?, ?)",
      code, kind, value, exp, o.ref_phone, 'Cảm ơn giới thiệu đơn ' + o.id, Date.now(), u.name);
    label = vcLabel({ kind, value }); txt = 'Voucher ' + code + ' (' + label + ', hạn ' + exp.split('-').reverse().join('/') + ')';
  } else {
    const g = String(d.text || '').trim().slice(0, 120); if (!g) return { ok: false, error: 'Ghi quà tặng là gì (vd 1 hũ ruốc rong biển).' };
    txt = 'Quà: ' + g;
  }
  txt += ' · ' + u.name + ' ' + day;
  await run(x.db, 'UPDATE orders SET ref_gift = ? WHERE id = ? AND phone = ?', txt, o.id, o.phone);
  await log(x, u, 'Cảm ơn giới thiệu', o.ref_phone, rc ? rc.name : '', txt, 'Giới thiệu ' + (o.name || o.phone) + ' (đơn ' + o.id + ')');
  return { ok: true, gift: txt, code, label };
}

/* ------------------------------------------------------------ 🌱 Đại sứ Sống Lành: tự thưởng người giới thiệu (28/10/2026) */
const vnDay = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
const addrKey = (a, w) => { const k = nrm(a).replace(/[^a-z0-9]/g, ''); return k.length >= 5 ? k + '|' + nrm(w).replace(/[^a-z0-9]/g, '') : ''; }; // số nhà + đường + phường
const maskName = n => String(n || '').trim().split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + '***').join(' ') || 'Một người bạn';
const rewarded = "coalesce(ref_gift, '') != '' AND ref_gift NOT LIKE '⛔%'";
/** Chạy theo lịch (cron.js, 8h sáng): đơn của người được giới thiệu đã giao + 7 ngày mà chưa cảm ơn → tạo voucher CAMON cho người giới thiệu;
 *  đủ mốc → ghi ref_tiers để sale tặng quà / mời làm CTV. Trả danh sách tin báo Telegram [{owner, text}]. */
export async function refAuto(x) {
  const cfg = await partnerCfg(x), out = [], hit = {};
  if (!cfg.auto) return out;
  const steps = stepsOf(cfg.rwSteps).length ? stepsOf(cfg.rwSteps) : [[0, cfg.rwAmt]], old = Date.now() - (cfg.winDays + 30) * DAY;
  // mỗi người bạn (đơn mang ref_phone) → tổng tiền hàng đã giao + 7 ngày trong winDays ngày đầu → voucher còn thiếu so với bậc đã đạt
  for (const o of await all(x.db, "SELECT id, phone, name, ref_phone, ref_gift, time FROM orders WHERE coalesce(ref_phone, '') != '' AND " + LIVE + ' AND time >= ? ORDER BY time', old)) {
    if (/^⛔/.test(o.ref_gift || '')) continue;
    const given = (await first(x.db, "SELECT count(*) AS n, coalesce(sum(amount), 0) AS v FROM ref_pay WHERE phone = ? AND kind = 'vc'", o.phone));
    if (o.ref_gift && !given.n) continue; // đã cảm ơn theo cách cũ (trước 30/10/2026)
    const G = await newGoods(x, o.phone, cfg.winDays); if (!G) continue;
    const due = stepVal(steps, G.ready); if (due <= given.v) continue;
    const rp = o.ref_phone, rc = (await first(x.db, 'SELECT name, owner, address, ward FROM customers WHERE phone = ?', rp)) || {}, who = rc.name || rp, ak = addrKey(G.first.address, G.first.ward);
    const same = o.phone === rp ? 'trùng số điện thoại' : ak && ak === addrKey(rc.address, rc.ward) ? 'trùng địa chỉ nhận hàng' : '';
    let txt;
    if (same) txt = '⛔ Không tự tặng: ' + same + ' với người giới thiệu (quản lý xem lại, muốn tặng thì tạo mã ở 🎟 Mã ưu đãi)';
    else {
      const value = due - given.v, exp = vnDay(Date.now() + 90 * DAY);
      let code = 'CAMON' + rp.slice(-4), i = 0; while (await first(x.db, 'SELECT code FROM vouchers WHERE code = ?', code)) code = 'CAMON' + rp.slice(-4) + 'BCDEFGHKMNPQRSTUVXYZ'.charAt(i++ % 20) + (i > 20 ? Math.ceil(i / 20) : ''); // CAMON5522, CAMON5522B, CAMON5522C…
      await run(x.db, "INSERT INTO vouchers (code, kind, value, max_off, min_sub, exp, max_uses, once, phone, note, active, created, by_name) VALUES (?, 'amount', ?, 0, ?, ?, 1, 1, ?, ?, 1, ?, 'Tự động')",
        code, value, Math.round(cfg.vcMin) || 0, exp, rp, 'Cảm ơn giới thiệu ' + (o.name || o.phone) + ' (mua ' + fmt(G.ready) + ', tự động)', Date.now());
      await run(x.db, "INSERT INTO ref_pay (phone, who, kind, amount, at, code, note) VALUES (?, ?, 'vc', ?, ?, ?, ?)", o.phone, rp, value, Date.now(), code, 'Bạn mua ' + fmt(G.ready));
      txt = 'Voucher ' + code + ' (' + vcLabel({ kind: 'amount', value }) + ', hạn ' + exp.split('-').reverse().join('/') + ') · Tự động ' + vnDay(Date.now()).split('-').reverse().slice(0, 2).join('/');
      hit[rp] = 1;
    }
    await run(x.db, 'UPDATE orders SET ref_gift = ?, ref_told = 0 WHERE id = ? AND phone = ?', txt, o.id, o.phone);
    await run(x.db, 'INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), 'Tự động', 'Cảm ơn giới thiệu', rp, rc.name || '', txt, 'Giới thiệu ' + (o.name || o.phone) + ' (mua ' + fmt(G.ready) + ')');
    out.push({ owner: rc.owner || '', text: same ? '⛔ Không tự tặng quà cho ' + who + ' (giới thiệu ' + (o.name || o.phone) + '): ' + same + '. Quản lý xem lại.'
      : '🎁 ' + who + ' giới thiệu ' + (o.name || o.phone) + ' (đã mua ' + fmt(G.ready) + ') → ' + txt.split(' · ')[0] + '. Vào tab Hôm nay bấm "Báo khách" để gửi mã qua Zalo.' });
  }
  for (const rp of Object.keys(hit)) {
    const n = (await first(x.db, 'SELECT count(DISTINCT phone) AS n FROM orders WHERE ref_phone = ? AND ' + rewarded, rp)).n;
    const rc = (await first(x.db, 'SELECT name, owner, partner FROM customers WHERE phone = ?', rp)) || {}, who = rc.name || rp;
    const marks = ladder(cfg).map(t => [t.n, t.n, '🏅 ' + who + ' đã giới thiệu ' + n + ' người mua → đủ mốc ' + t.n + ' người, tặng ' + t.gift + '. Vào tab Hôm nay bấm "Đã gửi quà" khi gửi xong.']);
    if (cfg.ctvN > 0 && !rc.partner) marks.push([CTV_T + cfg.ctvN, cfg.ctvN, '🌟 ' + who + ' đã giới thiệu ' + n + ' người mua → mời làm Cộng tác viên (hoa hồng ' + cfg.rate + '%' + (cfg.noXd ? ', trừ xì dầu' : '') + '). Quản lý thêm CTV ở Cài đặt → 🤝.']);
    for (const [tier, need, msg] of marks) {
      if (n < need) continue;
      const r = await run(x.db, 'INSERT OR IGNORE INTO ref_tiers (phone, tier, at) VALUES (?, ?, ?)', rp, tier, Date.now());
      if (r && r.meta && r.meta.changes) out.push({ owner: rc.owner || '', text: msg });
    }
  }
  return out;
}

/* ------------------------------------------------------------ 🌱 Sale giữ khách + thưởng khách mới nhờ khách cũ giới thiệu (30/10/2026) */
// Anh Sơn chọn: khách MỚI (số chưa có trong CRM: chưa là khách, chưa là khách hỏi, chưa có đơn) do khách cũ giới thiệu → thuộc về sale đang phụ trách
// khách cũ đó; sale được thưởng `bonus`đ (mặc định 50.000) khi đơn đầu của khách mới đã giao + 7 ngày. Mục tiêu cả nhóm: goalN khách mới / tháng → goalGift.
/** Ghi công cho sale nếu đủ điều kiện. Trả tên sale (rồi người gọi giao khách cho sale đó) hoặc ''. skipLead = id khách hỏi vừa tạo cho chính lượt này. */
export async function refClaim(x, phone, refPhone, src, by, skipLead) {
  phone = normPhone(phone); refPhone = normPhone(refPhone);
  if (!phone || !refPhone || phone === refPhone) return '';
  const rc = await first(x.db, "SELECT owner FROM customers WHERE phone = ? AND orders > 0 AND coalesce(owner, '') != ''", refPhone); if (!rc) return '';
  const su = await first(x.db, 'SELECT role, active FROM users WHERE name = ?', rc.owner); if (su && (!su.active || su.role === 'Marketing')) return ''; // sale đã nghỉ → không ghi công
  if (await first(x.db, 'SELECT phone FROM ref_sale WHERE phone = ?', phone) || await first(x.db, 'SELECT phone FROM customers WHERE phone = ?', phone) ||
    await first(x.db, 'SELECT rid FROM orders WHERE phone = ? LIMIT 1', phone) || await first(x.db, 'SELECT rid FROM leads WHERE phone = ? AND id != ? LIMIT 1', phone, String(skipLead || ''))) return ''; // đã có trong CRM
  await run(x.db, 'INSERT OR IGNORE INTO ref_sale (phone, sale, ref_phone, at, src, amount, by_name) VALUES (?, ?, ?, ?, ?, 0, ?)', phone, rc.owner, refPhone, Date.now(), src, by || ''); // amount = tổng đã thưởng (cộng dồn)
  return rc.owner;
}
/** Cron mỗi giờ (09/12/2026, trước là 8h + chờ 7 ngày): tiền hàng khách mới đã giao thành công trong winDays ngày đầu đạt bậc saleSteps → ghi phần thưởng còn thiếu cho sale (sổ ref_pay). Trả [{owner, text}] báo Telegram. */
export async function refSaleAuto(x) {
  const cfg = await partnerCfg(x), steps = stepsOf(cfg.saleSteps), max = stepVal(steps, Infinity), out = [];
  if (cfg.ownBonus) { // 11/11/2026: khách sale tự mang về (customers.own_src self / ref) đã chốt (own_ok = 1: qua 14 ngày không cờ, hoặc quản lý duyệt) → thưởng bậc theo tiền hàng winDays ngày đầu
    let R = {}; try { R = JSON.parse((await kvGet(x.db, 'rules_cfg')) || '{}') || {}; } catch (e) { }
    for (const c of await all(x.db, "SELECT phone, name, own_by, own_src FROM customers WHERE own_src IN ('self', 'ref') AND own_ok = 1 AND own_at >= ?", Date.now() - (cfg.winDays + 400) * DAY)) {
      const given = Number((await first(x.db, "SELECT coalesce(sum(amount), 0) AS v FROM ref_pay WHERE phone = ? AND kind = 'sale'", c.phone)).v) || 0;
      const G = await newGoods(x, c.phone, cfg.winDays), nm = c.name || (G && G.first.name) || c.phone;
      const due = stepVal(steps, G ? G.dlv : 0); if (due < given) { await claw(x, c.phone, c.own_by, due - given, nm, out, R.selfOn); continue; } if (!G || due === given) continue;
      const add = due - given, next = steps.filter(t => t[1] > due)[0];
      await run(x.db, "INSERT INTO ref_pay (phone, who, kind, amount, at, note) VALUES (?, ?, 'sale', ?, ?, ?)", c.phone, c.own_by, add, payAt(G.lastD), (c.own_src === 'self' ? 'Khách tự tìm' : 'Khách được giới thiệu') + ' mua ' + fmt(G.dlv));
      await run(x.db, 'INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), 'Hoa hồng (tự động)', 'Thưởng khách tự mang về', c.phone, nm, c.own_by + ' +' + fmt(add), 'Khách mua ' + fmt(G.dlv));
      if (R.selfOn) out.push({ owner: c.own_by, text: '🎉 ' + c.own_by + ' +' + fmt(add) + ' thưởng khách tự mang về: ' + nm + ' (' + (c.own_src === 'self' ? 'bạn tự tìm' : 'được giới thiệu') + ') đã nhận hàng ' + fmt(G.dlv) + '.' + (next && Date.now() < G.end ? ' Mua đủ ' + fmt(next[0]) + ' trước ' + vnDay(G.end).split('-').reverse().join('/') + ' là thêm ' + fmt(next[1] - due) + '.' : '') });
    }
    return out;
  }
  for (const r of await all(x.db, 'SELECT * FROM ref_sale WHERE void = 0 AND at >= ?', Date.now() - (cfg.winDays + 400) * DAY)) {
    const G = await newGoods(x, r.phone, cfg.winDays), due = stepVal(steps, G ? G.dlv : 0);
    if (due < (r.amount || 0)) { await claw(x, r.phone, r.sale, due - r.amount, (G && G.first.name) || r.phone, out, 1); await run(x.db, 'UPDATE ref_sale SET amount = ? WHERE phone = ?', due, r.phone); continue; }
    if (!G || due === (r.amount || 0)) continue;
    const rc = (await first(x.db, 'SELECT name, address, ward FROM customers WHERE phone = ?', r.ref_phone)) || {}, ak = addrKey(G.first.address, G.first.ward), nm = G.first.name || r.phone;
    if (!r.amount && ak && ak === addrKey(rc.address, rc.ward)) { // cùng địa chỉ với người giới thiệu → không thưởng, quản lý xem lại
      await run(x.db, 'UPDATE ref_sale SET void = 1, order_id = ? WHERE phone = ?', G.first.id, r.phone);
      out.push({ owner: r.sale, text: '⛔ Không tính thưởng giới thiệu cho ' + r.sale + ': ' + nm + ' trùng địa chỉ với người giới thiệu ' + (rc.name || r.ref_phone) + ' (đơn ' + G.first.id + '). Quản lý xem lại.' });
      continue;
    }
    const add = due - (r.amount || 0), next = steps.filter(t => t[1] > due)[0];
    await run(x.db, 'UPDATE ref_sale SET amount = ?, ok_at = coalesce(ok_at, ?), order_id = ? WHERE phone = ?', due, Date.now(), G.lastD ? G.lastD.id : '', r.phone);
    await run(x.db, "INSERT INTO ref_pay (phone, who, kind, amount, at, note) VALUES (?, ?, 'sale', ?, ?, ?)", r.phone, r.sale, add, payAt(G.lastD), 'Khách mua ' + fmt(G.dlv));
    await run(x.db, 'INSERT INTO logs (time, by_name, what, ref, name, result, note) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), 'Hoa hồng (tự động)', 'Thưởng khách tự mang về', r.phone, nm, r.sale + ' +' + fmt(add), 'Khách mua ' + fmt(G.dlv)); // 📣 Tin vui đọc dòng này
    out.push({ owner: r.sale, text: '🎉 ' + r.sale + ' +' + fmt(add) + ' thưởng giới thiệu: ' + nm + ' (do ' + (rc.name || r.ref_phone) + ' giới thiệu) đã nhận hàng ' + fmt(G.dlv) + '.' + (next && Date.now() < G.end ? ' Mua đủ ' + fmt(next[0]) + ' trước ' + vnDay(G.end).split('-').reverse().join('/') + ' là thêm ' + fmt(next[1] - due) + '.' : '') });
  }
  return out;
}
/** Khách trả hàng (đơn chuyển Hoàn / Huỷ) sau khi đã ghi thưởng → ghi khoản âm vào tháng hiện tại, báo sale + quản lý. */
async function claw(x, phone, who, amt, nm, out, tell) {
  await run(x.db, "INSERT INTO ref_pay (phone, who, kind, amount, at, note) VALUES (?, ?, 'sale', ?, ?, ?)", phone, who, amt, Date.now(), 'Trừ lại: khách trả hàng');
  if (tell) out.push({ owner: who, text: '↩️ ' + who + ' ' + fmt(amt) + ' thưởng: ' + nm + ' trả hàng (đơn chuyển Hoàn / Huỷ), trừ lại vào tháng này.' });
}
/** CRM: khách mới nhờ giới thiệu (sale chỉ thấy của mình) kèm tiến độ tiền hàng 60 ngày, sổ thưởng (tính lương theo tháng trả), số khách mới cả nhóm theo tháng
 *  (mục tiêu nhóm) và khách đã có mã giới thiệu (để mời làm Đại sứ). */
async function bonusList(x, u) {
  const cfg = await partnerCfg(x), since = Date.now() - 400 * DAY, steps = stepsOf(cfg.saleSteps), max = stepVal(steps, Infinity), now = Date.now();
  const rows = await all(x.db, `SELECT r.phone, r.sale, r.ref_phone, r.at, r.src, r.amount, r.ok_at, r.void, c.name AS name, rc.name AS ref_name,
    (SELECT name FROM leads l WHERE l.phone = r.phone ORDER BY l.rid LIMIT 1) AS lname, (SELECT count(*) FROM orders o WHERE o.phone = r.phone) AS n
    FROM ref_sale r LEFT JOIN customers c ON c.phone = r.phone LEFT JOIN customers rc ON rc.phone = r.ref_phone WHERE r.at >= ?`, since);
  const team = {}, L = [];
  for (const r of rows) {
    const G = r.void ? null : await newGoods(x, r.phone, cfg.winDays), ft = G ? G.t0 : null, earned = r.amount || 0;
    const st = r.void ? 'void' : !G ? (r.n ? 'void' : 'wait') : earned >= max ? 'max' : now > G.end + 15 * DAY ? (earned ? 'done' : 'end') : 'run';
    if (ft && !r.void) { const m = new Date(ft + 7 * 3600e3).toISOString().slice(0, 7); team[m] = (team[m] || 0) + 1; }
    if (u.level >= 2 || r.sale === u.name) L.push({ phone: r.phone, name: r.name || r.lname || '', sale: r.sale, refPhone: r.ref_phone, refName: r.ref_name || '', at: r.at, src: r.src, earned, okAt: r.ok_at || null, first: ft, st,
      goods: G ? G.all : 0, goodsOk: G ? G.ready : 0, end: G ? G.end : null, next: stepVal(steps, G ? G.all : 0) - earned });
  }
  const pays = (await all(x.db, "SELECT who, amount, at FROM ref_pay WHERE kind = 'sale' AND at >= ?" + (u.level >= 2 ? '' : ' AND who = ?'), ...(u.level >= 2 ? [since] : [since, u.name]))).map(p => ({ sale: p.who, amount: p.amount, at: p.at }));
  const inv = (await all(x.db, "SELECT DISTINCT v.ref_phone AS p FROM vouchers v JOIN customers c ON c.phone = v.ref_phone WHERE coalesce(v.ref_phone, '') != ''" + (u.level >= 2 ? '' : ' AND c.owner = ?'), ...(u.level >= 2 ? [] : [u.name]))).map(r => r.p);
  return { ok: true, cfg: { bonus: max, saleSteps: steps, winDays: cfg.winDays, goalN: cfg.goalN, goalGift: cfg.goalGift, saleOff: cfg.saleOff ? 1 : 0, ownBonus: cfg.ownBonus ? 1 : 0, ownPct: cfg.ownPct || 0, ownMonths: cfg.ownMonths || 6, refPct: cfg.refPct }, list: L, team, pays, inv };
}

/** 🤖 Trợ lý chat web / Zalo / Fanpage (31/10/2026): khách nói "chị Lan giới thiệu…" → tìm số người giới thiệu trong tin khách (số khác số của khách) hoặc tên,
 *  trả { lead: {refPhone, refName, owner?}, note } để addLead ghi kèm; số mới chưa có trong CRM → giao sale phụ trách người giới thiệu (refClaim). */
export async function botRef(x, texts, phone) {
  const out = { lead: {}, note: '' };
  try {
    const said = (texts || []).filter(t => /gi[ớo]i thi[ệe]u|gioi thieu|ng[ưu][ờo]i quen/i.test(t || '')); if (!said.length) return out;
    const me = normPhone(phone), all = (texts || []).join(' \n ').match(/(?:\+?84|0)(?:[\s.-]?\d){9}\b/g) || [];
    const rp = all.map(normPhone).filter(p => /^0\d{9}$/.test(p) && p !== me)[0] || '';
    const nm = (said.join(' ').match(/(?:[Cc]hị|[Aa]nh|[Cc]ô|[Cc]hú|[Bb]ác|[Ee]m|[Bb]ạn|[Bb]à|[Ôô]ng)\s+([A-ZĐÀ-Ỹ][\p{L}]*(?:\s+[A-ZĐÀ-Ỹ][\p{L}]*){0,2})/u) || [])[0] || '';
    out.note = ' · 🌱 Khách nói được giới thiệu: "' + said.slice(-1)[0].replace(/(?:\+?84|0)(?:[\s.-]?\d){9}\b/g, '[SĐT]').slice(0, 120) + '"' + (rp ? '' : ' – chưa có số người giới thiệu, sale hỏi thêm rồi sửa khách hỏi (chọn Khách giới thiệu) trong 2 ngày');
    if (!rp) { if (nm) out.lead.refName = nm.slice(0, 80); return out; }
    const rc = await first(x.db, 'SELECT name FROM customers WHERE phone = ?', rp);
    out.lead = { refPhone: rp, refName: (rc && rc.name) || nm.slice(0, 80) };
    const sale = await refClaim(x, me, rp, 'bot', 'Trợ lý An Lành'); if (sale) out.lead.owner = sale;
  } catch (e) { console.error('botRef', e.message); }
  return out;
}
/** CRM: tìm người giới thiệu trong cả công ty (sale chỉ có sẵn khách của mình trên máy) – theo tên không dấu hoặc số; trả tên, khu vực, người phụ trách. */
async function refFind(x, u, d) {
  const q = nrm(d.q).trim(), qd = String(d.q || '').replace(/\D/g, ''); if (q.length < 2 && qd.length < 4) return { ok: true, list: [] };
  // 25/11/2026 (rà soát bảo mật): sale gõ lần lượt 4 số bất kỳ là lấy được tên + số mọi khách công ty → sale chỉ được 40 lần tìm / ngày, mỗi lần tối đa 3 khách của người khác
  const lim = u.level < 2; if (lim && await kvIncr(x.db, 'reff_' + u.name + '_' + fmtDate(Date.now(), 'yyMMdd'), DAY) > 40) return { ok: false, error: 'Hôm nay bạn đã tìm người giới thiệu 40 lần. Cần tìm thêm, nhờ quản lý tìm giúp nhé.' };
  const words = q.split(/\s+/).filter(Boolean), last = words[words.length - 1] || '';
  const rows = qd.length >= 4 ? await all(x.db, "SELECT phone, name, ward, province, owner, orders FROM customers WHERE orders > 0 AND phone LIKE ? LIMIT 20", '%' + qd.slice(-9) + '%')
    : await all(x.db, "SELECT phone, name, ward, province, owner, orders FROM customers WHERE orders > 0 AND (name LIKE ? OR name LIKE ?) LIMIT 400", '%' + d.q.trim().split(/\s+/).pop() + '%', '%' + last + '%');
  let hit = rows.filter(r => qd.length >= 4 || words.every(w => nrm(r.name).indexOf(w) >= 0));
  if (!hit.length && qd.length < 4) hit = (await all(x.db, 'SELECT phone, name, ward, province, owner, orders FROM customers WHERE orders > 0')).filter(r => words.every(w => nrm(r.name).indexOf(w) >= 0)); // gõ không dấu ("hanh" → Hạnh): LIKE không bỏ dấu được nên lọc trên máy chủ
  if (lim) { let n = 0; hit = hit.filter(r => r.owner === u.name || ++n <= 3); }
  const list = hit.slice(0, 8).map(r => ({ phone: r.phone, name: r.name || '', area: [r.ward, r.province].filter(Boolean).join(', '), owner: r.owner || '', orders: r.orders }));
  return { ok: true, list };
}

/** Web /gioi-thieu-ban-be/ + trang cảm ơn: khách nhập SĐT đã mua → link / mã giới thiệu, bạn bè đã mua (tên che), voucher đang có, mốc quà.
 *  Không trả tên, địa chỉ: mã giới thiệu ai lấy được cũng chỉ làm lợi cho chủ số; voucher CAMON gắn SĐT nên người khác không dùng được. */
export async function refMe(x, d) {
  const key = 'rfm_' + String(x.ip || 'x').slice(0, 60), tries = Number(await kvGet(x.db, key)) || 0;
  if (tries >= 20) return { ok: false, error: 'Bạn tra cứu nhiều lần quá. Thử lại sau 15 phút, hoặc nhắn Zalo 0966 326 522 nhé.' };
  await kvSet(x.db, key, tries + 1, 15 * 60e3);
  const phone = normPhone(d.phone);
  if (!/^0\d{9,10}$/.test(phone)) return { ok: false, error: 'Số điện thoại chưa đúng, bạn kiểm tra lại giúp nhé.' };
  const cfg = await partnerCfg(x), r = await makeRefCode(x, phone, 'Khách tự lấy trên web', cfg.refPct);
  if (!r) return { ok: false, none: true, error: 'Số ' + phone + ' chưa có đơn hàng nào tại Thực Dưỡng Lành. Sau khi bạn mua lần đầu, link giới thiệu sẽ có ngay tại đây.' };
  const seen = {}, friends = [];
  for (const o of await all(x.db, 'SELECT phone, name, status, time, ref_gift FROM orders WHERE ref_phone = ? ORDER BY time DESC LIMIT 200', phone)) {
    if (seen[o.phone]) continue; seen[o.phone] = 1;
    const G = await newGoods(x, o.phone, cfg.winDays), vc = (await first(x.db, "SELECT coalesce(sum(amount), 0) AS v FROM ref_pay WHERE phone = ? AND kind = 'vc'", o.phone)).v;
    friends.push({ who: maskName(o.name), at: o.time, goods: G ? G.all : 0, vc, end: G ? G.end : null,
      st: !G ? 'void' : /^⛔/.test(o.ref_gift || '') ? 'no' : o.ref_gift ? 'done' : Date.now() > G.end + 15 * DAY ? 'end' : 'wait' });
  }
  const today = vnDay(Date.now()), vouchers = [];
  for (const v of await all(x.db, "SELECT code, kind, value, max_off, exp FROM vouchers WHERE phone = ? AND active = 1 AND coalesce(ref_phone, '') = '' ORDER BY created DESC LIMIT 20", phone)) {
    if (v.exp && v.exp < today) continue;
    if ((await first(x.db, 'SELECT count(*) AS n FROM orders WHERE voucher = ? AND ' + LIVE, v.code)).n) continue;
    vouchers.push({ code: v.code, label: vcLabel(v), exp: v.exp });
  }
  const tiers = (await all(x.db, 'SELECT tier, done_at FROM ref_tiers WHERE phone = ?', phone)).map(t => ({ tier: t.tier, done: !!t.done_at }));
  const L = ladder(cfg);
  return { ok: true, code: r.code, pct: cfg.refPct, rwPct: cfg.rwPct, rwAmt: 0, rwSteps: stepsOf(cfg.rwSteps), winDays: cfg.winDays, vcMin: cfg.vcMin, ladder: L, tierN: L.length ? L[0].n : 0, tierGift: L.length ? L[0].gift : '', friends, n: friends.filter(f => f.st === 'done').length, vouchers, tiers: tiers.filter(t => t.tier < CTV_T) };
}

/** CRM tab Hôm nay: mốc thưởng chưa làm (sale thấy khách mình phụ trách). */
async function tierList(x, u) {
  const cfg = await partnerCfg(x);
  const rows = await all(x.db, "SELECT t.phone, t.tier, t.at, c.name, c.owner, (SELECT count(DISTINCT o.phone) FROM orders o WHERE o.ref_phone = t.phone AND coalesce(o.ref_gift, '') != '' AND o.ref_gift NOT LIKE '⛔%') AS n FROM ref_tiers t LEFT JOIN customers c ON c.phone = t.phone WHERE t.done_at IS NULL ORDER BY t.at");
  const L = ladder(cfg), gOf = n => (L.filter(t => t.n === n)[0] || { gift: cfg.tierGift }).gift;
  return { ok: true, cfg: { tierN: cfg.tierN, tierGift: cfg.tierGift, ctvN: cfg.ctvN, rate: cfg.rate, noXd: cfg.noXd ? 1 : 0, auto: cfg.auto }, list: rows.filter(r => u.level >= 2 || r.owner === u.name).map(r => ({ phone: r.phone, tier: r.tier, at: r.at, name: r.name || '', owner: r.owner || '', n: r.n, kind: r.tier >= CTV_T ? 'ctv' : 'gift', gift: r.tier >= CTV_T ? '' : gOf(r.tier), need: r.tier % CTV_T })) };
}

/* ------------------------------------------------------------ 🤝 CTV / đối tác (Quản lý trở lên) */
const ready = o => /đã giao/i.test(o.status || '') && (Number(o.received_at) || Number(o.ship_at) || Number(o.time) || 0) + RETURN_DAYS * DAY <= Date.now();
/** Tiền hàng (tổng − ship) khách mới mua trong winDays ngày từ đơn đầu (không huỷ / hoàn): ready = đơn đã giao + 7 ngày (để thưởng), all = gồm đơn đang giao (tiến độ). */
async function newGoods(x, phone, winDays) {
  const os = await all(x.db, 'SELECT id, name, address, ward, total, shipping, status, time, ship_at, received_at FROM orders WHERE phone = ? AND ' + LIVE + ' ORDER BY time', phone);
  if (!os.length) return null;
  const t0 = Number(os[0].time), end = t0 + winDays * DAY, w = os.filter(o => Number(o.time) <= end), g = o => Math.max(0, (Number(o.total) || 0) - (Number(o.shipping) || 0)), rd = w.filter(ready);
  const dv = w.filter(o => /đã giao/i.test(o.status || ''));
  return { first: os[0], t0, end, all: w.reduce((a, o) => a + g(o), 0), ready: rd.reduce((a, o) => a + g(o), 0), last: rd[rd.length - 1] || null,
    dlv: dv.reduce((a, o) => a + g(o), 0), lastD: dv[dv.length - 1] || null }; // dlv: thưởng sale ghi ngay khi giao thành công (09/12/2026)
}
/** 09/12/2026 anh Sơn: thưởng sale tính vào tháng lên đơn nếu được ghi trước khi chốt lương (hết ngày PAY_CUT tháng sau, giống payMon ở crm/app.js); muộn hơn → tháng ghi. */
const PAY_CUT = 10;
function payAt(o) {
  const t = Number(o && o.time) || Date.now(), d = new Date(t + 7 * 3600e3), cut = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 7 * 3600e3 + PAY_CUT * DAY;
  return Date.now() < cut ? t : Date.now(); // ghi sau khi đã chốt lương tháng đó (vd quản lý duyệt muộn) → không lùi về tháng đã chốt
}
/** 🚫 Món không tính hoa hồng CTV (24/12/2026, anh Sơn: xì dầu lãi mỏng, 20% là gần hết lãi). Bật từng CTV: partners.skip (CTV mới theo cfg.noXd), chốt vào đơn ở orders.partner_skip
 *  ('xi-dau+vc' = mã ưu đãi của đơn cũng không giảm cho món đó → tiền giảm thuộc hết về món khác). Nhận theo ĐẦU tên dòng hàng: đơn web "Xì Dầu 2S…", sale gõ "xì dầu", "Nước tương".
 *  Set quà có xì dầu bên trong là sản phẩm riêng (như vouchers.skip), vẫn tính hoa hồng. */
const COMM_SKIP = { 'xi-dau': { name: 'xì dầu', re: /^((combo|chai|loc|thung|hop|\d+) )*(xi ?dau|nuoc tuong|2s( |$))/ } };
/** Điều kiện mã giảm của khách CTV, đọc từ chính mã: "cho đơn từ 100.000đ, trừ xì dầu". Không điều kiện → ''. */
export function vcTerm(min, skip) { return [Number(min) > 0 ? 'cho đơn từ ' + fmt(min) : '', String(skip || '').includes(XD_SLUG) ? 'trừ xì dầu' : ''].filter(Boolean).join(', '); }
export function skipName(v) { const s = COMM_SKIP[String(v || '').split('+')[0]]; return s ? s.name : ''; }
const goodsOf = o => (Number(o.total) || 0) - (Number(o.shipping) || 0);
/** Phần tiền hàng không tính hoa hồng. Giảm giá / Hạ COD chia đều theo tiền từng dòng; hàng tặng (🎁) không tính. */
export function skipOff(o) {
  const sk = String(o.partner_skip || ''), S = COMM_SKIP[sk.split('+')[0]], goods = Math.max(0, goodsOf(o)); if (!S || !goods) return 0;
  let all = 0, xd = 0, n = 0, nx = 0;
  String(o.items || '').split('\n').forEach(l => {
    const m = /^🎁/.test(l) ? null : l.match(/^(.*) x\d+ = ([\d.]+)/); if (!m) return;
    const v = Number(m[2].replace(/\./g, '')) || 0, hit = S.re.test(nrm(m[1].split(' (')[0]).trim()); n++; all += v; if (hit) { nx++; xd += v; }
  });
  if (!nx) return 0; if (nx === n) return goods; if (!xd) return 0;
  const less = /\+vc$/.test(sk) ? Math.min(Number(o.discount) || 0, Math.max(0, all - goods), all - xd) : 0; // tiền giảm của mã chỉ dành cho món khác
  return Math.min(goods, Math.round(goods * xd / (all - less)));
}
const comm = o => Math.max(0, Math.round((goodsOf(o) - skipOff(o)) * (Number(o.partner_rate) || 0) / 100));
function mask(name, phone) {
  const n = String(name || '').trim().split(/\s+/).filter(Boolean).map(w => w[0] + '***').join(' ');
  return (n || 'Khách') + ' · ' + String(phone || '').slice(0, 3) + '****' + String(phone || '').slice(-3);
}
async function pList(x) {
  await partnerFill(x);
  for (const p of await all(x.db, "SELECT code FROM partners WHERE coalesce(view_key, '') = ''")) await run(x.db, 'UPDATE partners SET view_key = ? WHERE code = ?', randHex(12), p.code);
  const ps = await all(x.db, 'SELECT p.*, (SELECT v.value FROM vouchers v WHERE v.code = p.vcode AND v.active = 1) AS vpct, (SELECT v.min_sub FROM vouchers v WHERE v.code = p.vcode AND v.active = 1) AS vmin, (SELECT v.skip FROM vouchers v WHERE v.code = p.vcode AND v.active = 1) AS vskip FROM partners p ORDER BY p.active DESC, p.created');
  const os = await all(x.db, "SELECT id, phone, status, total, shipping, items, discount, partner, partner_rate, partner_skip, paid_out, time, ship_at, received_at FROM orders WHERE coalesce(partner, '') != ''");
  const pays = await all(x.db, 'SELECT * FROM partner_pay ORDER BY id DESC LIMIT 200');
  const st = {};
  os.forEach(o => {
    const s = st[o.partner] || (st[o.partner] = { cust: {}, n: 0, sales: 0, ready: 0, readyN: 0, wait: 0, waitN: 0, paid: 0 });
    if (isVoid(o.status)) return;
    s.cust[o.phone] = 1; s.n++; s.sales += (Number(o.total) || 0) - (Number(o.shipping) || 0);
    if (o.paid_out) return;
    if (ready(o)) { s.ready += comm(o); s.readyN++; } else { s.wait += comm(o); s.waitN++; }
  });
  pays.forEach(p => { const s = st[p.code]; if (s) s.paid += p.amount; });
  const refs = await first(x.db, "SELECT (SELECT count(*) FROM vouchers WHERE coalesce(ref_phone, '') != '') AS codes, (SELECT count(*) FROM orders WHERE coalesce(ref_phone, '') != '' AND status NOT LIKE '%uỷ%' AND status NOT LIKE '%ủy%' AND status NOT LIKE '%oàn%') AS orders, (SELECT count(*) FROM orders WHERE coalesce(ref_gift, '') != '') AS gifts");
  // ⚠️ dấu hiệu nghi vấn (30/10/2026): khách của CTV mà nhân sự đã ghi chăm sóc trước khi khách thuộc CTV; lần đặt qua CTV bị chặn vì là khách hỏi của sale; CTV trùng tên / email / tài khoản nhân sự
  const pre = await all(x.db, "SELECT c.partner AS code, count(*) AS n FROM customers c WHERE coalesce(c.partner, '') != '' AND EXISTS (SELECT 1 FROM logs l WHERE l.ref = c.phone AND l.time < c.partner_at AND l.by_name NOT IN ('', 'Website', 'Tự động')) GROUP BY c.partner");
  const skip = await all(x.db, "SELECT name AS code, count(*) AS n FROM logs WHERE what = 'CTV không tính' GROUP BY name");
  const staff = await staffOf(x), flag = {};
  const add = (code, t) => { (flag[code] = flag[code] || []).push(t); };
  pre.forEach(r => add(r.code, r.n + ' khách đã được nhân sự chăm trước khi đặt qua CTV'));
  skip.forEach(r => add(r.code, r.n + ' lần đặt qua link / mã CTV bị chặn vì là khách hỏi của sale'));
  ps.forEach(p => { const w = staffHit(staff, p); if (w) add(p.code, w); });
  const apps = await all(x.db, "SELECT * FROM partner_apps WHERE st = 'new' OR done_at > ? ORDER BY st = 'new' DESC, id DESC LIMIT 60", Date.now() - 30 * DAY);
  return {
    ok: true, cfg: await partnerCfg(x), refs, apps: apps.map(a => ({ warn: staffHit(staff, a), id: a.id, at: a.at, name: a.name, phone: a.phone, email: a.email, area: a.area, channel: a.channel, bank: a.bank, note: a.note, src: a.src, st: a.st, code: a.code, doneAt: a.done_at, doneBy: a.done_by, reason: a.reason })),
    list: ps.map(p => { const s = st[p.code] || { cust: {}, n: 0, sales: 0, ready: 0, readyN: 0, wait: 0, waitN: 0, paid: 0 }; return { code: p.code, name: p.name, phone: p.phone, email: p.email, kind: p.kind, rate: p.rate, skip: skipName(p.skip), bank: p.bank, idno: p.idno, note: p.note, vcode: p.vcode, vpct: p.vpct || '', vterm: vcTerm(p.vmin, p.vskip), viewKey: p.view_key || '', warn: flag[p.code] || [], active: !!p.active, created: p.created, by: p.by_name, cust: Object.keys(s.cust).length, n: s.n, sales: s.sales, ready: s.ready, readyN: s.readyN, wait: s.wait, waitN: s.waitN, paid: s.paid }; }),
    pays: pays.map(p => ({ id: p.id, code: p.code, at: p.at, amount: p.amount, tax: p.tax, net: p.net, n: p.n, note: p.note, by: p.by_name }))
  };
}
/** CTV / người đăng ký trùng nhân sự: cùng email, cùng họ tên, hoặc tài khoản ngân hàng mang tên nhân sự (họ tên đầy đủ, không dấu). Trả câu cảnh báo hoặc ''. */
export async function staffOf(x) { // nhân sự có tài khoản CRM + nhân sự chưa có tài khoản (kv staff_guard, Cài đặt → Nhân sự)
  const us = await all(x.db, "SELECT email, name, coalesce(phone, '') AS phone, coalesce(full, '') AS full, coalesce(acct, '') AS acct FROM users");
  let g = []; try { g = JSON.parse((await kvGet(x.db, 'staff_guard')) || '[]') || []; } catch (e) { }
  return us.concat(g.map(r => ({ email: '', name: r.full, phone: r.phone, full: r.full, acct: r.acct })));
}
export function staffHit(staff, p) {
  const em = String(p.email || '').trim().toLowerCase(), nm = nrm(p.name), bk = ' ' + nrm(p.bank).replace(/[^a-z0-9]+/g, ' ') + ' ', ph = normPhone(p.phone || '');
  for (const s of staff) {
    if (ph && ph === normPhone(s.phone || '')) return '⚠️ Trùng số điện thoại nhân sự ' + s.name;
    if (em && em === String(s.email || '').toLowerCase()) return '⚠️ Trùng email nhân sự ' + s.name;
    if (String(s.acct || '').length >= 6 && String(p.bank || '').replace(/\D/g, '').includes(s.acct)) return '⚠️ Trùng số tài khoản ngân hàng của nhân sự ' + s.name;
    const sn = nrm(s.full || s.name); if (!sn) continue;
    if (sn.includes(' ') && nm === sn) return '⚠️ Trùng họ tên nhân sự ' + s.name;
    if (sn.includes(' ') && bk.includes(' ' + sn.replace(/[^a-z0-9]+/g, ' ') + ' ')) return '⚠️ Tài khoản nhận tiền mang tên nhân sự ' + s.name;
  }
  return '';
}
async function pSave(x, u, d, log, staffNames) {
  const code = refCode(d.code || d.name), name = String(d.name || '').trim().slice(0, 80);
  if (!name) return { ok: false, error: 'Nhập tên cộng tác viên.' };
  if (code.length < 3) return { ok: false, error: 'Mã link cần ít nhất 3 chữ cái hoặc số (không dấu).' };
  if (staffNames.some(n => refCode(n) === code)) return { ok: false, error: 'Mã "' + code + '" trùng link của nhân sự. Đặt mã khác (vd thêm họ hoặc số).' };
  const old = await first(x.db, 'SELECT * FROM partners WHERE code = ?', code);
  if (d.isNew && old) return { ok: false, error: 'Mã "' + code + '" đã có (' + old.name + '). Đặt mã khác nhé.' };
  const cfg = await partnerCfg(x), rate = d.rate === '' || d.rate == null ? cfg.rate : Number(d.rate);
  if (!(rate >= 0 && rate <= 50)) return { ok: false, error: '% hoa hồng từ 0 đến 50.' };
  const phone = normPhone(d.phone); if (d.phone && !/^0\d{9,10}$/.test(phone)) return { ok: false, error: 'Số điện thoại chưa đúng.' };
  // mã giảm giá cho khách của CTV (tuỳ chọn): % giảm đơn đầu, chỉ khách mới
  let vcode = old ? old.vcode || '' : '';
  const vp = Number(d.vpct) || 0;
  if (vp > 0) {
    if (vp > 30) return { ok: false, error: 'Mã giảm giá cho khách của CTV tối đa 30%.' };
    const want = vcNorm(d.vcode || code), hit = await first(x.db, 'SELECT code, partner FROM vouchers WHERE code = ?', want);
    if (hit && hit.partner !== code) return { ok: false, error: 'Mã giảm giá ' + want + ' đã dùng cho việc khác. Đặt mã khác nhé.' };
    if (hit) await run(x.db, "UPDATE vouchers SET kind = 'percent', value = ?, active = ?, new_only = 1, once = 1 WHERE code = ?", vp, d.active === false ? 0 : 1, want);
    else await run(x.db, "INSERT INTO vouchers (code, kind, value, max_off, min_sub, exp, max_uses, once, phone, note, active, created, by_name, partner, new_only, skip) VALUES (?, 'percent', ?, 0, ?, '', 0, 1, '', ?, ?, ?, ?, ?, 1, ?)", want, vp, Math.max(0, Math.round(Number(cfg.codeMin) || 0)), 'Mã của CTV ' + name, d.active === false ? 0 : 1, Date.now(), u.name, code, cfg.codeXd ? XD_SLUG : '');
    if (vcode && vcode !== want) await run(x.db, 'UPDATE vouchers SET active = 0 WHERE code = ? AND partner = ?', vcode, code);
    vcode = want;
  } else if (vcode) { await run(x.db, 'UPDATE vouchers SET active = 0 WHERE code = ? AND partner = ?', vcode, code); vcode = ''; }
  const skip = d.noXd == null ? (old ? old.skip || '' : cfg.noXd ? 'xi-dau' : '') : d.noXd ? 'xi-dau' : ''; // không gửi: CTV cũ giữ nguyên, CTV mới theo cài đặt chung (noXd)
  const row = [name, phone, String(d.email || '').trim().slice(0, 120), d.kind === 'Đối tác' ? 'Đối tác' : 'CTV', rate, String(d.bank || '').slice(0, 200), String(d.idno || '').slice(0, 30), String(d.note || '').slice(0, 300), vcode, d.active === false ? 0 : 1, skip];
  if (old) await run(x.db, 'UPDATE partners SET name = ?, phone = ?, email = ?, kind = ?, rate = ?, bank = ?, idno = ?, note = ?, vcode = ?, active = ?, skip = ? WHERE code = ?', ...row, code);
  else await run(x.db, 'INSERT INTO partners (name, phone, email, kind, rate, bank, idno, note, vcode, active, skip, code, created, by_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', ...row, code, Date.now(), u.name);
  if (old && d.newKey) await run(x.db, 'UPDATE partners SET view_key = ? WHERE code = ?', randHex(12), code); // link cũ hết dùng được
  await log(x, u, old ? 'Sửa CTV' : 'Thêm CTV', code, name, rate + '%' + (vcode ? ' · mã ' + vcode : '') + (skip ? ' · trừ ' + skipName(skip) : '') + (row[9] ? '' : ' · tạm dừng'), '');
  return pList(x);
}
/** Dòng hàng của đơn → [[tên, gói, số lượng]] cho trang CTV (không giá). "Trà … (Combo 3 hộp) x1 = 435.000 ₫" → ['Trà …', 'Combo 3 hộp', 1]. Hàng tặng 🎁 bỏ qua. */
function itemList(t) {
  return String(t || '').split('\n').filter(l => l.trim() && !/^🎁/.test(l)).slice(0, 12).map(l => {
    const m = l.match(/^(.*?) x(\d+)(?: = .*)?$/), s = (m ? m[1] : l.split(' = ')[0]).trim(), i = s.indexOf(' (');
    return [(i > 0 ? s.slice(0, i) : s).slice(0, 80), i > 0 ? s.slice(i + 2).replace(/\)$/, '').split(' (')[0].slice(0, 40) : '', m ? Number(m[2]) : 1];
  });
}
const SKIP_WHY = { 'CTV không tính': 'old', 'CTV khách cũ': 'old', 'CTV tự mua': 'self', 'CTV hết hạn': 'end' };
/** Đơn khách đặt qua link / mã CTV mà không được tính (nhật ký orderAttrib, 6 tháng gần nhất) → [{who, time, why}]. Chỉ trả loại lý do:
 *  không trả SĐT, tên sale, ngày hay nơi công ty có số đó. Đơn quản lý đã gắn lại cho CTV (pClaim) thì bỏ khỏi danh sách. */
async function skipList(x, code) {
  const rows = await all(x.db, `SELECT l.time, l.what, l.ref AS phone, o.name FROM logs l JOIN orders o ON o.id = l.note AND o.phone = l.ref
    WHERE l.time >= ? AND l.name = ? AND l.what IN ('CTV không tính', 'CTV khách cũ', 'CTV tự mua', 'CTV hết hạn') AND l.note != '' AND coalesce(o.partner, '') != ? ORDER BY l.time DESC LIMIT 50`, Date.now() - 183 * DAY, code, code);
  return rows.map(r => ({ who: mask(r.name, r.phone).split(' · ')[0], time: r.time, why: SKIP_WHY[r.what] }));
}
/** Khách mở link ?ref=<mã CTV>: trả mã giảm giá của CTV đó để web tự áp dụng (main.js refVoucher) → CTV chỉ cần 1 link. Link sale / CTV không có mã → code ''. */
export async function refVoucher(x, d) {
  const c = refCode(d.ref), v = c ? await first(x.db, "SELECT v.code FROM partners p JOIN vouchers v ON v.code = p.vcode AND v.partner = p.code WHERE p.code = ? AND p.active = 1 AND v.active = 1 AND (coalesce(v.exp, '') = '' OR v.exp >= ?)", c, vnDay(Date.now())) : null;
  return { ok: true, code: v ? v.code : '' };
}
async function pOrders(x, code) {
  await partnerFill(x);
  const p = await first(x.db, 'SELECT * FROM partners WHERE code = ?', code); if (!p) return { ok: false, error: 'Không tìm thấy CTV.' };
  const os = await all(x.db, "SELECT id, phone, name, status, total, shipping, items, discount, partner_rate, partner_skip, paid_out, time, ship_at, received_at FROM orders WHERE partner = ? ORDER BY time DESC LIMIT 1000", code);
  return { ok: true, list: os.map(o => ({ id: o.id, items: itemList(o.items), at: Number(o.received_at) || Number(o.ship_at) || Number(o.time) || 0, who: mask(o.name, o.phone), phone: o.phone, time: o.time, status: o.status, goods: goodsOf(o), off: skipOff(o), offName: skipName(o.partner_skip), rate: o.partner_rate, comm: isVoid(o.status) ? 0 : comm(o), ready: !isVoid(o.status) && !o.paid_out && ready(o), paid: o.paid_out || 0, void: isVoid(o.status) })) };
}
async function pPay(x, u, d, log) {
  const code = String(d.code || ''), ids = (Array.isArray(d.ids) ? d.ids : []).map(String).slice(0, 500);
  if (!ids.length) return { ok: false, error: 'Chưa chọn đơn nào.' };
  const os = (await all(x.db, "SELECT rid, id, status, total, shipping, items, discount, partner_rate, partner_skip, paid_out, time, ship_at, received_at FROM orders WHERE partner = ? AND id IN (SELECT value FROM json_each(?))", code, JSON.stringify(ids))).filter(o => !o.paid_out && !isVoid(o.status) && ready(o));
  if (!os.length) return { ok: false, error: 'Các đơn đã chọn chưa đủ điều kiện (đã giao + qua 7 ngày) hoặc đã trả rồi.' };
  // 25/11/2026 (rà soát bảo mật): giữ đơn trước bằng 1 câu lệnh (chỉ đơn chưa trả) rồi mới ghi phiếu chi – bấm 2 lần / mạng gửi lại không còn ra 2 phiếu cho cùng đơn
  const mk = -(1 + Math.floor(Math.random() * 2e9)), got = new Set((await all(x.db, 'UPDATE orders SET paid_out = ? WHERE rid IN (SELECT value FROM json_each(?)) AND coalesce(paid_out, 0) = 0 RETURNING rid', mk, JSON.stringify(os.map(o => o.rid)))).map(r => r.rid));
  const mine = os.filter(o => got.has(o.rid)); if (!mine.length) return { ok: false, error: 'Các đơn này vừa được trả rồi (có người bấm cùng lúc). Tải lại để xem.' };
  const amount = mine.reduce((s, o) => s + comm(o), 0), tax = amount >= TAX_FROM ? Math.round(amount * TAX_PCT / 100) : 0;
  let pid; try {
    const r = await run(x.db, 'INSERT INTO partner_pay (code, at, amount, tax, net, n, note, by_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', code, Date.now(), amount, tax, amount - tax, mine.length, String(d.note || '').slice(0, 200), u.name);
    pid = r.meta.last_row_id;
  } catch (e) { await run(x.db, 'UPDATE orders SET paid_out = NULL WHERE paid_out = ?', mk); throw e; }
  await run(x.db, 'UPDATE orders SET paid_out = ? WHERE paid_out = ?', pid, mk);
  os.length = 0; os.push(...mine);
  await log(x, u, 'Trả hoa hồng CTV', code, '', fmt(amount - tax) + (tax ? ' (đã trừ thuế ' + fmt(tax) + ')' : ''), os.length + ' đơn');
  return Object.assign(await pList(x), { paid: { amount, tax, net: amount - tax, n: os.length } });
}
async function pClaim(x, u, d, log) {
  const code = String(d.code || ''), phone = normPhone(d.phone);
  const p = await first(x.db, 'SELECT name FROM partners WHERE code = ?', code); if (!p) return { ok: false, error: 'Không tìm thấy CTV.' };
  const c = await first(x.db, 'SELECT name, partner, first FROM customers WHERE phone = ?', phone);
  if (!c) return { ok: false, error: 'Chưa có khách số ' + phone + ' trong CRM (khách cần có ít nhất 1 đơn).' };
  if (c.partner && c.partner !== code) return { ok: false, error: 'Khách này đã thuộc CTV khác (' + c.partner + ').' };
  await run(x.db, 'UPDATE customers SET partner = ?, partner_at = ? WHERE phone = ?', code, Number(c.first) || Date.now(), phone);
  await log(x, u, 'Gắn khách cho CTV', phone, c.name, p.name, '');
  return pList(x);
}

/* ------------------------------------------------------------ 📝 Người ngoài tự đăng ký làm CTV (30/10/2026): thucduonglanh.vn/cong-tac-vien/ (main.js initCtvJoin)
   Không tự kích hoạt: quản lý xem và bấm Duyệt ở CRM → Cài đặt → 🤝 (tránh đăng ký ảo / tự mua lấy hoa hồng). Không thu CCCD trên web (dữ liệu nhạy cảm): chỉ hỏi khi trả từ 2 triệu. */
export async function ctvApply(x, d) {
  const fk = 'ctva_' + String(x.ip || 'x').slice(0, 60), n = Number(await kvGet(x.db, fk)) || 0;
  if (n >= 5) return { ok: false, error: 'Bạn gửi nhiều lần quá. Thử lại sau 1 giờ, hoặc nhắn Zalo 0966 326 522 nhé.' };
  const t = (v, m) => String(v || '').trim().slice(0, m), name = t(d.name, 80), phone = normPhone(d.phone);
  if (name.length < 2) return { ok: false, error: 'Bạn nhập họ tên giúp nhé.' };
  if (!/^0\d{9,10}$/.test(phone)) return { ok: false, error: 'Số điện thoại chưa đúng, bạn kiểm tra lại giúp nhé.' };
  if (!d.agree) return { ok: false, error: 'Bạn đọc và đánh dấu đồng ý điều khoản giúp nhé.' };
  await kvSet(x.db, fk, n + 1, 60 * 60e3);
  const p = await first(x.db, 'SELECT name, active FROM partners WHERE phone = ?', phone);
  if (p) return { ok: true, already: 'ctv', msg: p.active ? 'Số này đã là Cộng tác viên của chúng tôi. Bạn mở link riêng đã nhận qua Zalo để xem hoa hồng nhé.' : 'Số này đã đăng ký Cộng tác viên (đang tạm dừng). Bạn nhắn Zalo 0966 326 522 để được hỗ trợ.' };
  if (await first(x.db, "SELECT id FROM partner_apps WHERE phone = ? AND st = 'new'", phone)) return { ok: true, already: 'wait', msg: 'Chúng tôi đã nhận đăng ký của số này và đang xem. Nhân viên sẽ liên hệ qua Zalo trong 1–2 ngày làm việc.' };
  const row = { name, phone, email: t(d.email, 120), area: t(d.area, 80), channel: t(Array.isArray(d.channel) ? d.channel.join(', ') : d.channel, 200), bank: t(d.bank, 200), note: t(d.note, 500), src: t(d.source, 200) };
  await run(x.db, 'INSERT INTO partner_apps (at, name, phone, email, area, channel, bank, note, src) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', Date.now(), row.name, row.phone, row.email, row.area, row.channel, row.bank, row.note, row.src);
  const c = await first(x.db, 'SELECT orders, owner FROM customers WHERE phone = ?', phone), sw = staffHit(await staffOf(x), row);
  x.later(telegram(x.env, '🤝 <b>ĐĂNG KÝ CỘNG TÁC VIÊN</b>\n👤 ' + esc(name) + ' – <b>' + esc(phone) + '</b>' + (row.area ? ' · ' + esc(row.area) : '') + (row.channel ? '\n📣 Sẽ giới thiệu qua: ' + esc(row.channel) : '') + (row.note ? '\n💬 ' + esc(row.note) : '') +
    (c ? '\n🛒 Đã là khách: ' + (c.orders || 0) + ' đơn' + (c.owner ? ' · sale ' + esc(c.owner) : '') : '') + (sw ? '\n' + esc(sw) + ' (nhân sự và người nhà không làm CTV)' : '') + '\n👉 Gọi / Zalo làm quen rồi Duyệt ở CRM → Cài đặt → 🤝 Quản lý cộng tác viên'));
  return { ok: true };
}
async function appOk(x, u, d, log, staffNames) {
  const a = await first(x.db, 'SELECT * FROM partner_apps WHERE id = ?', Number(d.id) || 0);
  if (!a || a.st !== 'new') return { ok: false, error: 'Đơn đăng ký này đã xử lý rồi.' };
  const cfg = await partnerCfg(x), taken = async c => staffNames.some(n => refCode(n) === c) || !!(await first(x.db, 'SELECT code FROM partners WHERE code = ?', c)) || !!(await first(x.db, 'SELECT code FROM vouchers WHERE code = ?', vcNorm(c)));
  let code = refCode(d.code || '');
  if (!code) { const w = refCode(a.name.split(/\s+/).pop()) || 'ctv'; code = w + a.phone.slice(-3); for (let i = 2; await taken(code) && i < 20; i++) code = w + a.phone.slice(-3) + i; } // vd huong678: ngắn, dễ đọc
  const vp = d.vpct == null ? cfg.appVpct : Number(d.vpct) || 0;
  const r = await pSave(x, u, { isNew: true, code, name: a.name, phone: a.phone, email: a.email, kind: 'CTV', rate: d.rate == null || d.rate === '' ? cfg.appRate : d.rate, vpct: vp, vcode: code, bank: a.bank, note: ('Tự đăng ký trên web ' + new Date(a.at + 7 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/') + (a.area ? ' · ' + a.area : '') + (a.channel ? ' · ' + a.channel : '')).slice(0, 300), active: true }, log, staffNames);
  if (!r.ok) return r;
  await run(x.db, "UPDATE partner_apps SET st = 'ok', code = ?, done_at = ?, done_by = ? WHERE id = ?", code, Date.now(), u.name, a.id);
  return Object.assign(await pList(x), { madeCode: code });
}
async function appNo(x, u, d, log) {
  const a = await first(x.db, 'SELECT * FROM partner_apps WHERE id = ?', Number(d.id) || 0);
  if (!a || a.st !== 'new') return { ok: false, error: 'Đơn đăng ký này đã xử lý rồi.' };
  const reason = String(d.reason || '').trim().slice(0, 200);
  await run(x.db, "UPDATE partner_apps SET st = 'no', done_at = ?, done_by = ?, reason = ? WHERE id = ?", Date.now(), u.name, reason, a.id);
  await log(x, u, 'Từ chối đăng ký CTV', a.phone, a.name, reason, '');
  return pList(x);
}

/* ------------------------------------------------------------ 🤝 Trang CTV tự xem hoa hồng (28/10/2026): thucduonglanh.vn/ctv/#<view_key> (main.js initCtv) */
/** Không cần đăng nhập: ai có link bí mật mới xem được. Chỉ trả tên khách đã che, không trả SĐT / địa chỉ khách, tài khoản ngân hàng chỉ còn 4 số cuối.
 *  Sai link nhiều lần → khoá theo IP 15 phút. Quản lý đổi link ở CRM (✏️ Sửa CTV → Đổi link xem hoa hồng). */
export async function ctvMe(x, d) {
  const fk = 'ctvf_' + String(x.ip || 'x').slice(0, 60), fails = Number(await kvGet(x.db, fk)) || 0;
  if (fails >= 10) return { ok: false, error: 'Bạn mở sai link nhiều lần. Thử lại sau 15 phút nhé.' };
  const key = String(d.key || '').replace(/[^a-f0-9]/g, '');
  const p = key.length >= 16 ? await first(x.db, 'SELECT * FROM partners WHERE view_key = ?', key) : null;
  if (!p) { await kvSet(x.db, fk, fails + 1, 15 * 60e3); return { ok: false, bad: true, error: 'Link không đúng hoặc đã được đổi. Bạn nhắn Zalo 0966 326 522 để xin link mới nhé.' }; }
  const cfg = await partnerCfg(x), L = (await pOrders(x, p.code)).list || [];
  const sum = f => L.filter(f).reduce((s, o) => s + o.comm, 0), cnt = f => L.filter(f).length, live = o => !o.void;
  const pays = await all(x.db, 'SELECT at, net, tax, n, amount FROM partner_pay WHERE code = ? ORDER BY id DESC LIMIT 50', p.code);
  const vc = p.vcode ? await first(x.db, 'SELECT value, min_sub, skip FROM vouchers WHERE code = ? AND active = 1', p.vcode) : null;
  const custs = {}; L.filter(live).forEach(o => { custs[o.phone] = 1; });
  return {
    ok: true, name: p.name, kind: p.kind, active: !!p.active, code: p.code, rate: p.rate, skip: skipName(p.skip), months: cfg.months, vcode: vc ? p.vcode : '', vpct: vc ? vc.value : 0, vterm: vc ? vcTerm(vc.min_sub, vc.skip) : '',
    bank: p.bank ? String(p.bank).replace(/\d(?=\d{4})/g, '•') : '',
    cust: Object.keys(custs).length, n: cnt(live), sales: L.filter(live).reduce((s, o) => s + o.goods, 0),
    ready: sum(o => o.ready), readyN: cnt(o => o.ready), wait: sum(o => live(o) && !o.paid && !o.ready), waitN: cnt(o => live(o) && !o.paid && !o.ready),
    paid: pays.reduce((s, q) => s + (q.net || 0), 0), taxFrom: TAX_FROM, taxPct: TAX_PCT,
    noXd: !!(p.skip || (vc && String(vc.skip || '').includes(XD_SLUG))), skips: await skipList(x, p.code), // noXd: web không gợi ý gửi xì dầu (khách không được giảm, CTV không có hoa hồng)
    orders: L.slice(0, 300).map(o => ({ items: o.items, okAt: o.at + RETURN_DAYS * DAY, who: o.who.split(' · ')[0], time: o.time, goods: o.goods, off: o.off, offName: o.offName, rate: o.rate, comm: o.comm, st: o.void ? 'void' : o.paid ? 'paid' : o.ready ? 'ready' : 'wait', status: o.status })),
    pays: pays.map(q => ({ at: q.at, net: q.net, tax: q.tax, n: q.n }))
  };
}

/** Lệnh CRM. ref_code / ref_gift: sale làm cho khách mình (crm.js kiểm tra người phụ trách trước). Còn lại: Quản lý trở lên. */
export async function crmPartner(x, u, d, log, staffNames) {
  const a = d.action;
  if (a === 'ref_code') return refCodeFor(x, u, d);
  if (a === 'ref_gift') return refGift(x, u, d, log);
  if (a === 'ref_told') { await run(x.db, 'UPDATE orders SET ref_told = 1 WHERE id = ?', String(d.id || '')); const o = await first(x.db, 'SELECT ref_phone, ref_gift, name FROM orders WHERE id = ?', String(d.id || '')); if (o) await log(x, u, 'Báo voucher cảm ơn', o.ref_phone, '', o.ref_gift, 'Giới thiệu ' + (o.name || '')); return { ok: true }; }
  if (a === 'ref_tiers') return tierList(x, u);
  if (a === 'ref_bonus') return bonusList(x, u);
  if (a === 'ref_find') return refFind(x, u, d);
  if (a === 'ref_goal') { // thưởng sale + mục tiêu nhóm: chỉ Quản lý trở lên
    if (u.level < 2) return { ok: false, error: 'Chỉ Quản lý và Quản trị đổi mục này.' };
    const c = await partnerCfg(x), raw = await rawPartnerCfg(x), saleSteps = c.saleOff ? stepsOf(raw.saleSteps || DEF_STEPS) : Array.isArray(d.saleSteps) ? stepsOf(d.saleSteps).slice(0, 4) : stepsOf(c.saleSteps), goalN = Math.round(Number(d.goalN)), goalGift = String(d.goalGift || '').trim().slice(0, 80);
    if (saleSteps.some(t => t[1] > 1000000 || t[0] > 100000000) || !(goalN >= 0 && goalN <= 1000)) return { ok: false, error: 'Kiểm tra lại: thưởng tối đa 1.000.000đ, mục tiêu nhóm 0–1000 khách.' };
    await kvSet(x.db, 'partner_cfg', JSON.stringify(Object.assign({}, c, { saleSteps, bonus: stepVal(saleSteps, Infinity), goalN, goalGift })));
    await log(x, u, 'Cài đặt CTV', '', '', 'Thưởng sale: ' + saleSteps.map(t => 'mua đủ ' + fmt(t[0]) + ' → ' + fmt(t[1])).join(', ') + ' · mục tiêu nhóm ' + goalN + ' khách / tháng' + (goalGift ? ' → ' + goalGift : ''), '');
    return bonusList(x, u);
  }
  if (a === 'ref_tier_done') {
    const note = String(d.note || '').trim().slice(0, 200);
    await run(x.db, 'UPDATE ref_tiers SET done_at = ?, done_by = ?, note = ? WHERE phone = ? AND tier = ?', Date.now(), u.name, note, normPhone(d.phone), Number(d.tier) || 0);
    await log(x, u, Number(d.tier) >= CTV_T ? 'Mời làm CTV' : 'Quà mốc giới thiệu', normPhone(d.phone), '', note || 'Đã làm', 'Mốc ' + (Number(d.tier) % CTV_T) + ' người');
    return tierList(x, u);
  }
  if (u.level < 2) return { ok: false, error: 'Chỉ Quản lý và Quản trị quản lý cộng tác viên.' };
  if (a === 'partner_list') return pList(x);
  if (a === 'partner_save') return pSave(x, u, d, log, staffNames);
  if (a === 'partner_orders') return pOrders(x, String(d.code || ''));
  if (a === 'partner_pay') return pPay(x, u, d, log);
  if (a === 'partner_claim') return pClaim(x, u, d, log);
  if (a === 'partner_app_ok') return appOk(x, u, d, log, staffNames);
  if (a === 'partner_app_no') return appNo(x, u, d, log);
  if (a === 'partner_cfg') {
    const c = await partnerCfg(x), rate = Number(d.rate), months = Math.round(Number(d.months)), refPct = Number(d.refPct);
    const rwPct = d.rwPct == null ? c.rwPct : Number(d.rwPct), tierN = d.tierN == null ? c.tierN : Math.round(Number(d.tierN)), ctvN = d.ctvN == null ? c.ctvN : Math.round(Number(d.ctvN));
    const tierGift = d.tierGift == null ? c.tierGift : String(d.tierGift).trim().slice(0, 80), auto = d.auto == null ? c.auto : d.auto ? 1 : 0;
    const rwAmt = d.rwAmt == null ? c.rwAmt : Math.round(Number(d.rwAmt) || 0), rwSteps = Array.isArray(d.rwSteps) ? stepsOf(d.rwSteps).slice(0, 4) : stepsOf(c.rwSteps), winDays = d.winDays == null ? c.winDays : Math.min(365, Math.max(7, Math.round(Number(d.winDays) || 60)));
    const appRate = d.appRate == null || d.appRate === '' ? c.appRate : Number(d.appRate), appVpct = d.appVpct == null || d.appVpct === '' ? c.appVpct : Number(d.appVpct);
    if (!(appRate >= 0 && appRate <= 50) || !(appVpct >= 0 && appVpct <= 30)) return { ok: false, error: 'Kiểm tra lại: hoa hồng CTV tự đăng ký 0–50%, khách của họ giảm 0–30%.' };
    const noXd = d.noXd == null ? c.noXd : d.noXd ? 1 : 0, codeXd = d.codeXd == null ? c.codeXd : d.codeXd ? 1 : 0, codeMin = d.codeMin == null ? c.codeMin : Math.round(Number(d.codeMin) || 0);
    if (!(codeMin >= 0 && codeMin <= 5000000)) return { ok: false, error: 'Kiểm tra lại: đơn tối thiểu để dùng mã của CTV từ 0 đến 5.000.000đ.' };
    const tiers = Array.isArray(d.tiers) ? d.tiers.map(t => [Math.round(Number(t[0]) || 0), String(t[1] || '').trim().slice(0, 100)]).filter(t => t[0] > 0 && t[1]).slice(0, 6) : c.tiers;
    if (!(rwAmt >= 0 && rwAmt <= 1000000) || tiers.some(t => t[0] > 100)) return { ok: false, error: 'Kiểm tra lại: voucher cảm ơn 0–1.000.000đ, mốc quà tối đa 100 người.' };
    if (!(rate >= 0 && rate <= 50) || !(months >= 1 && months <= 36) || !(refPct >= 0 && refPct <= 30)) return { ok: false, error: 'Kiểm tra lại: hoa hồng 0–50%, thời hạn 1–36 tháng, giảm cho bạn được giới thiệu 0–30%.' };
    if (!(rwPct >= 0 && rwPct <= 30) || !(tierN >= 0 && tierN <= 50) || !(ctvN >= 0 && ctvN <= 100)) return { ok: false, error: 'Kiểm tra lại: voucher cảm ơn 0–30%, mốc quà 0–50 người, mốc mời CTV 0–100 người.' };
    await kvSet(x.db, 'partner_cfg', JSON.stringify(Object.assign({}, c, { rate, months, refPct, rwPct, rwAmt, rwSteps, winDays, tiers, auto, tierN, tierGift, ctvN, appRate, appVpct, noXd, codeXd, codeMin }))); // giữ thưởng sale / mục tiêu nhóm
    if (refPct !== c.refPct) await run(x.db, "UPDATE vouchers SET value = ? WHERE coalesce(ref_phone, '') != '' AND kind = 'percent'", refPct); // mã giới thiệu đã phát theo % mới
    await log(x, u, 'Cài đặt CTV', '', '', 'Hoa hồng ' + rate + '%' + (noXd ? ' (CTV mới trừ xì dầu)' : '') + ' · ' + months + ' tháng · bạn được giới thiệu giảm ' + refPct + '% · voucher cảm ơn ' + rwSteps.map(t => 'bạn mua đủ ' + fmt(t[0]) + ' → ' + fmt(t[1])).join(', ') + ' (' + winDays + ' ngày)' + (auto ? '' : ' (tắt tự động)') + ' · ' + tiers.map(t => t[0] + ' bạn → ' + t[1]).join(' · ') + ' · ' + ctvN + ' bạn → mời CTV · CTV tự đăng ký: ' + appRate + '%, khách giảm ' + appVpct + '%' + (vcTerm(codeMin, codeXd ? XD_SLUG : '') ? ' (' + vcTerm(codeMin, codeXd ? XD_SLUG : '') + ')' : ''), '');
    return pList(x);
  }
  return { ok: false, error: 'Không rõ thao tác: ' + a };
}
