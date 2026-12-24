// 🧪 Bản xem thử cho khách (demo.thucduonglanh.vn, anh Sơn 11/12/2026): cùng code máy chủ, chạy ở Worker riêng `thucduonglanh-api-demo`
// (wrangler --env demo, D1 riêng `thucduonglanh-crm-demo`), env.DEMO = '1'. Ai mở cũng vào quyền Quản trị (crm.js: crmSession / crmLogin / crmVerify),
// không gửi gì ra ngoài (demoGuard), AI trả lời soạn sẵn, dữ liệu bịa tạo lại mỗi ngày (demoDaily). Không có dữ liệu khách thật.
import { run, first, all, insertMany, kvSet, fmt, fmtDate, startOfDay, DAY } from './lib.js';
import { recalcAll } from './crm.js';
import { khoSync, khoStats, khoCheck, khoItems } from './kho.js';

export const DEMO_EMAIL = 'quantri@demo.thucduonglanh.vn'; // tên miền phụ không có hộp thư
export const DEMO_TOKEN = 'd'.repeat(64);

const AI_TXT = '✨ (Bản xem thử) Đây là câu trả lời mẫu soạn sẵn. Ở bản thật, trợ lý AI đọc dữ liệu khách, đơn hàng và lịch sử chăm sóc của chính doanh nghiệp để viết tin nhắn chăm khách, bài đăng, gợi ý việc cần làm hôm nay trong vài giây.';

/** Trả lời AI soạn sẵn đúng dạng Anthropic Messages (cả kiểu thường lẫn kiểu stream). */
function demoAi(init) {
  let b = {}; try { b = JSON.parse(String(init && init.body || '{}')); } catch (e) { }
  const msg = { id: 'msg_demo', type: 'message', role: 'assistant', model: b.model || 'demo', content: [{ type: 'text', text: AI_TXT }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } };
  if (!b.stream) return new Response(JSON.stringify(msg), { headers: { 'Content-Type': 'application/json' } });
  const ev = (t, d) => 'event: ' + t + '\ndata: ' + JSON.stringify(Object.assign({ type: t }, d)) + '\n\n';
  const sse = ev('message_start', { message: Object.assign({}, msg, { content: [], stop_reason: null }) }) + ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) +
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: AI_TXT } }) + ev('content_block_stop', { index: 0 }) +
    ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 0 } }) + ev('message_stop', {});
  return new Response(sse, { headers: { 'Content-Type': 'text/event-stream' } });
}

/** Chặn mọi lời gọi ra ngoài (Telegram, email, Meta, Google, Viettel Post, Zalo…): trả "ok" rỗng; AI → câu soạn sẵn. Gọi đầu mỗi lượt khi env.DEMO. */
let guarded = false;
export function demoGuard() {
  if (guarded) return; guarded = true;
  globalThis.fetch = async (u, init) => {
    let host = ''; try { host = new URL(typeof u === 'string' ? u : u.url).hostname; } catch (e) { }
    if (host === 'api.anthropic.com') return demoAi(init || (typeof u === 'object' ? { body: await u.text() } : null));
    return new Response(JSON.stringify({ ok: true, data: [], result: [] }), { headers: { 'Content-Type': 'application/json' } });
  };
}

/* ---------------------------------------------------------------- dữ liệu bịa */
const PRODUCTS = [ // tên + giá công khai trên thucduonglanh.vn; cycle = số ngày dùng hết để CRM nhắc đặt lại
  ['Trà Hòa Tan DILVANG – Đinh Lăng Chè Vằng', [['Hộp lẻ 75g (15 gói x 5g)', 155000, 15], ['Combo 3 hộp', 435000, 45], ['Combo 5 hộp', 699000, 75]], 30],
  ['Bữa Ăn Dinh Dưỡng VitaGreen', [['Hộp 500g (20 gói x 25g)', 450000, 20], ['Gói Trải nghiệm (5 gói *25g)', 139000, 5], ['Combo 2 hộp 500g', 799000, 40]], 30],
  ['Dinh Dưỡng Từ Hạt Và Curcumin', [['Hộp 400g', 450000, 25], ['Hộp 125g', 165000, 8], ['MUA 3 TẶNG 1', 1350000, 100]], 20],
  ['Ruốc Rong Biển Vị Sườn Non Thuần Chay', [['Hũ 165g', 75000, 15], ['Combo 3 hũ', 199000, 45]], 12],
  ['Xì Dầu 2S Đỗ Đen Ngưu Bàng', [['Chai 500ml', 189000, 30], ['Combo 2 chai', 349000, 60]], 8]
];
const STAFF = [ // [tên, vai trò, email]: email bịa, không ai nhận thư
  ['Thái Sơn', 'Quản trị', DEMO_EMAIL], ['Minh Anh', 'Quản lý', 'minhanh@demo.thucduonglanh.vn'],
  ['Thu Hà', 'Sale & CSKH', 'thuha@demo.thucduonglanh.vn'], ['Gia Huy', 'Sale & CSKH', 'giahuy@demo.thucduonglanh.vn'],
  ['Ngọc Lan', 'Sale & CSKH', 'ngoclan@demo.thucduonglanh.vn'], ['Đức Mạnh', 'Sale & CSKH', 'ducmanh@demo.thucduonglanh.vn'],
  ['Phương Linh', 'Marketing', 'phuonglinh@demo.thucduonglanh.vn'], ['Văn Toàn', 'Kho', 'vantoan@demo.thucduonglanh.vn'], ['Thanh Hương', 'Kế toán', 'thanhhuong@demo.thucduonglanh.vn']
];
const SALES = STAFF.filter(s => s[1] === 'Sale & CSKH').map(s => s[0]);
const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Dương', 'Lý'];
const DEM_NU = ['Thị', 'Thu', 'Ngọc', 'Thanh', 'Minh', 'Kim'], TEN_NU = ['Lan', 'Hoa', 'Mai', 'Hằng', 'Trang', 'Hương', 'Yến', 'Thảo', 'Linh', 'Nga', 'Vân', 'Hạnh', 'Dung', 'Phượng'];
const DEM_NAM = ['Văn', 'Đức', 'Minh', 'Quang', 'Hữu', 'Công'], TEN_NAM = ['Hùng', 'Nam', 'Tuấn', 'Hải', 'Long', 'Bình', 'Dũng', 'Sơn', 'Thắng', 'Khánh'];
const PLACES = [['Hà Nội', ['Phường Cầu Giấy', 'Phường Hoàng Mai', 'Phường Long Biên', 'Phường Hà Đông', 'Xã Gia Lâm']], ['TP Hồ Chí Minh', ['Phường Bến Thành', 'Phường Tân Định', 'Phường Bình Thạnh', 'Phường Thủ Đức']],
  ['Hải Phòng', ['Phường Lê Chân', 'Phường Hồng Bàng']], ['Bắc Ninh', ['Phường Kinh Bắc', 'Phường Từ Sơn']], ['Nghệ An', ['Phường Vinh Phú', 'Phường Trường Vinh']], ['Thanh Hóa', ['Phường Hạc Thành']],
  ['Đà Nẵng', ['Phường Hải Châu', 'Phường Sơn Trà']], ['Quảng Ninh', ['Phường Hạ Long']], ['Cần Thơ', ['Phường Ninh Kiều']], ['Lâm Đồng', ['Phường Xuân Hương - Đà Lạt']]];
const CHANNELS = ['Facebook', 'Facebook', 'Zalo', 'Website', 'TikTok', 'Khách giới thiệu'];
const CARE = [['Hỏi nhận hàng', 'Đã hỏi thăm'], ['Hỏi thăm sau 1 tuần', 'Đã hỏi thăm'], ['Nhắc đặt lại', 'Đã đặt lại'], ['Nhắc đặt lại', 'Không nghe máy'], ['Nhắc đặt lại', 'Hẹn gọi lại'], ['Xin cảm nhận', 'Đã hỏi thăm'], ['Giới thiệu sản phẩm', 'Không có nhu cầu']]; // đúng CARE_RESULTS trong crm.js

/** Số ngẫu nhiên lặp lại được theo ngày (cùng ngày = cùng dữ liệu). */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function demoData(now) {
  const today = startOfDay(now), r = rng(Math.floor(today / DAY)), pick = a => a[Math.floor(r() * a.length)], int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const users = STAFF.map((s, i) => ({ email: s[2], name: s[0], role: s[1], active: 1, recv: s[1] === 'Sale & CSKH' ? 'Có' : 'Không', ord: i }));
  const cycles = []; PRODUCTS.forEach(p => p[1].forEach(v => cycles.push({ name: p[0], variant: v[0], days: v[2], basis: '' })));
  const custs = [], used = {};
  for (let i = 0; i < 320; i++) {
    const nu = r() < 0.72, name = pick(HO) + ' ' + (nu ? pick(DEM_NU) + ' ' + pick(TEN_NU) : pick(DEM_NAM) + ' ' + pick(TEN_NAM));
    let phone; do { phone = '0123' + String(int(0, 999999)).padStart(6, '0'); } while (used[phone]); used[phone] = 1; // đầu 0123 không còn dùng ở Việt Nam: chắc chắn không trùng số thật
    const pl = pick(PLACES);
    custs.push({ name, phone, province: pl[0], ward: pick(pl[1]), address: 'Số ' + int(1, 199) + ' ngõ ' + int(2, 99), seller: pick(SALES), src: pick(CHANNELS), w: r() });
  }
  const orders = [], seq = {};
  const addOrder = (c, t, status) => {
    const n = r() < 0.25 ? 2 : 1, lines = []; let sub = 0;
    for (let k = 0; k < n; k++) { const p = pick(PRODUCTS), v = r() < 0.65 ? p[1][0] : pick(p[1]), q = r() < 0.15 ? 2 : 1; if (lines.some(l => l.indexOf(p[0]) === 0)) continue; lines.push(p[0] + ' (' + v[0] + ') x' + q + ' = ' + fmt(v[1] * q)); sub += v[1] * q; }
    const web = c.src === 'Website', day = fmtDate(t, 'yyMMdd'), pre = web ? 'TDL' : 'DH';
    seq[day] = (seq[day] || 0) + 1;
    const ck = r() < 0.4, ship = sub >= 500000 ? 0 : 30000, done = /Đã giao|Hoàn/.test(status);
    orders.push({ id: pre + day + String(seq[day]).padStart(4, '0'), time: t, name: c.name, phone: c.phone, province: c.province, ward: c.ward, address: c.address, items: lines.join('\n'),
      subtotal: sub, shipping: ship, total: sub + ship, payment: ck ? 'Chuyển khoản' : 'COD', paid: ck && now - t > DAY && r() < 0.97 ? 'Đã nhận tiền ' + fmtDate(t + DAY, 'dd/MM') : '', status, source: web ? 'Website' : 'Nhập tay – ' + c.src, first_source: c.src, consent: 1,
      seller: web ? '' : c.seller, carrier: status === 'Mới' ? '' : 'Viettel Post', tracking: status === 'Mới' ? '' : 'VTP' + int(10000000, 99999999), ship_at: status === 'Mới' ? null : t + DAY, received_at: done ? t + 3 * DAY : null });
  };
  custs.forEach(c => { // khách mới dồn về gần đây (doanh số đi lên), khách quen 2–5 đơn
    let t = today - Math.floor(Math.pow(c.w, 0.8) * 150) * DAY + int(8, 20) * 3600e3; const k = c.w < 0.25 ? 1 : c.w < 0.55 ? int(1, 2) : int(2, 5);
    for (let j = 0; j < k && t < now; j++) {
      const age = (now - t) / DAY, st = age < 1 ? 'Mới' : age < 2 ? 'Đã xác nhận' : age < 4 ? 'Đang giao' : r() < 0.04 ? 'Hoàn' : r() < 0.03 ? 'Huỷ' : 'Đã giao';
      addOrder(c, t, st); t += int(18, 40) * DAY;
    }
  });
  for (let k = 0; k < 6; k++) addOrder(pick(custs), now - int(1, 6) * 3600e3, 'Mới'); // vài đơn mới trong sáng nay
  const leads = [];
  for (let i = 0; i < 45; i++) {
    const nu = r() < 0.7, t = now - Math.floor(Math.pow(r(), 1.6) * 30 * DAY), age = (now - t) / DAY;
    let phone; do { phone = '0123' + String(int(0, 999999)).padStart(6, '0'); } while (used[phone]); used[phone] = 1;
    const p = pick(PRODUCTS), st = age < 2 ? 'Mới hỏi' : age < 7 ? (r() < 0.6 ? 'Đang tư vấn' : 'Đã chốt') : pick(['Đã chốt', 'Không mua', 'Đang tư vấn']);
    leads.push({ id: 'TN' + fmtDate(t, 'yyMMddHHmmss') + i, time: t, name: (nu ? 'Chị ' + pick(TEN_NU) : 'Anh ' + pick(TEN_NAM)) + ' (' + pick(['Facebook', 'Zalo', 'Website', 'TikTok']) + ')', phone,
      channel: pick(['Facebook', 'Zalo', 'Website', 'TikTok', 'Fanpage']), interest: p[0], status: st, owner: r() < 0.85 ? pick(SALES) : '', last_at: st === 'Mới hỏi' ? null : t + DAY,
      callback: st === 'Đang tư vấn' && r() < 0.5 ? today + int(9, 17) * 3600e3 : null, reason: st === 'Không mua' ? pick(['Chê giá cao', 'Chưa có nhu cầu', 'Không liên lạc được']) : '',
      note: pick(['Hỏi giá hộp lớn', 'Mua cho bố mẹ', 'Người tiểu đường dùng được không?', 'Muốn dùng thử trước', 'Hỏi cách pha']), order_id: '', by_name: 'Website' });
  }
  const logs = [], careUp = [];
  custs.forEach(c => {
    if (r() > 0.55) return; const n = int(1, 3); let last = null;
    for (let j = 0; j < n; j++) { const cr = pick(CARE), t = now - int(1, 40) * DAY + int(8, 18) * 3600e3; logs.push({ time: t, by_name: c.seller, what: cr[0], ref: c.phone, name: c.name, result: cr[1], note: '' }); if (!last || t > last.t) last = { t, res: cr[1] }; }
    careUp.push({ phone: c.phone, care_at: last.t, care_result: last.res, callback: r() < 0.12 ? today + int(9, 17) * 3600e3 : null });
  });
  const month = fmtDate(now, 'yyyy-MM'), m0 = Date.parse(fmtDate(now - 31 * DAY, 'yyyy-MM') + '-01T00:00:00+07:00'), m1 = Date.parse(month + '-01T00:00:00+07:00');
  const prev = orders.filter(o => o.time >= m0 && o.time < m1 && !/Huỷ|Hoàn/.test(o.status)).reduce((s, o) => s + o.total, 0); // mục tiêu = doanh số tháng trước + 10–30%, chia đều 4 sale
  const targets = SALES.map(s => ({ month, name: s, amount: Math.round(prev * (1.1 + r() * 0.2) / SALES.length / 1e6) * 1e6 || 10e6, by_name: 'Thái Sơn', at: now }));
  const contacts = [{ time: now - 5 * 3600e3, name: 'Chị Hằng', phone: '0123456780', email: '', message: 'Cho chị hỏi trà DILVANG người tiểu đường uống được không?', page: '/lien-he/', done: 0, note: '' },
    { time: now - 2 * DAY, name: 'Anh Nam', phone: '0123456781', email: '', message: 'Tư vấn giúp anh bữa ăn dinh dưỡng cho bố mẹ', page: '/lien-he/', done: 1, note: 'Đã gọi' }];
  return { users, cycles, orders, leads, logs, careUp, targets, contacts };
}

/* ---- 📣 Marketing + 📦 Kho bịa (anh Sơn 11/12/2026: tab Marketing / Kho của bản xem thử không còn trống) */
const ACC = 'act_100000000000001'; // tài khoản quảng cáo bịa, không có token → máy không gọi Facebook
const CAMPS = [ // [tên chiến dịch, sản phẩm (cột Nguồn quảng cáo), chi / ngày, mục tiêu]: chi ~25% doanh thu khách mới của dữ liệu bịa (cao quá CRM báo đỏ)
  ['DILVANG | Tin nhắn | Trung niên 45+', 'DILVANG', 60000, 'OUTCOME_ENGAGEMENT'], ['Bữa ăn VitaGreen | Tin nhắn | Mẹ sau sinh', 'Bữa ăn VitaGreen', 45000, 'OUTCOME_ENGAGEMENT'],
  ['Curcumin | Đơn trên web | Dân văn phòng', 'Curcumin', 30000, 'OUTCOME_SALES'], ['Ruốc rong biển | Video | Ăn chay', 'Ruốc rong biển', 20000, 'OUTCOME_ENGAGEMENT']];
const KHO = [ // [mã, tên (máy đọc loại + trọng lượng để khớp đơn), đơn vị, ngày NCC giao, dự phòng, số ngày muốn còn đủ bán → đèn khác nhau]
  ['kdil', 'Trà DILVANG hộp 75g', 'hộp', 10, 7, 45], ['kbua', 'Bữa ăn VitaGreen hộp 500g', 'hộp', 10, 7, 12], ['kbg', 'Bữa ăn VitaGreen gói 25g', 'gói', 10, 5, 0],
  ['kcur', 'Dinh dưỡng hạt Curcumin hộp 400g', 'hộp', 14, 7, 9], ['kcur2', 'Dinh dưỡng hạt Curcumin hộp 125g', 'hộp', 14, 7, 30], ['kruoc', 'Ruốc rong biển hũ 165g', 'hũ', 7, 5, 5], ['kxd', 'Xì dầu đỗ đen chai 500ml', 'chai', 12, 7, 60]];
const dayOf = t => startOfDay(t);
const iso = t => fmtDate(t, 'yyyy-MM-dd');

/** Chi phí quảng cáo 75 ngày (ad_spend), số điện thoại quảng cáo về (kv ads_rows), chiến dịch đang chạy (kv mkt_live). */
async function demoMkt(x, D, now) {
  const r = rng(Math.floor(now / DAY) + 7), int = (a, b) => a + Math.floor(r() * (b - a + 1)), today = startOfDay(now), part = Math.min(1, (now - today) / DAY + 0.05);
  const spend = [];
  for (let k = 74; k >= 0; k--) CAMPS.forEach(([n, , base], i) => {
    const f = (0.75 + r() * 0.5) * (k ? 1 : part) * (1 + (74 - k) / 300), s = Math.round(base * f / 1000) * 1000, im = Math.round(s / (55 + r() * 35)), cl = Math.round(im * (0.012 + r() * 0.014));
    spend.push({ day: iso(today - k * DAY), channel: 'Facebook', account: ACC, campaign: n, spend: s, impressions: im, clicks: cl, msgs: i === 2 ? 0 : Math.round(cl * (0.12 + r() * 0.1)), leads: 0, purchases: i === 2 ? Math.round(cl * 0.03) : 0, src: 'auto', batch: '', note: '', at: now });
  });
  await insertMany(x.db, 'ad_spend', ['day', 'channel', 'account', 'campaign', 'spend', 'impressions', 'clicks', 'msgs', 'leads', 'purchases', 'src', 'batch', 'note', 'at'], spend);
  const rows = [], seen = {}, camp = () => CAMPS[Math.floor(r() * (r() < 0.5 ? 2 : 4))], add = (t, ph, sale) => { if (seen[ph] || t < today - 74 * DAY || t > now) return; seen[ph] = 1; const c = camp(); rows.push([dayOf(t), ph, sale, c[1], c[0]]); };
  const first = {}; D.orders.forEach(o => { if (!first[o.phone] || o.time < first[o.phone].time) first[o.phone] = o; });
  Object.values(first).forEach(o => { if (/Facebook|Zalo/.test(o.first_source)) add(o.time - int(0, 2) * DAY, o.phone, o.seller || SALES[int(0, 3)]); }); // khách mua lần đầu nhờ quảng cáo
  D.leads.forEach(l => { if (/Facebook|Fanpage/.test(l.channel)) add(l.time, l.phone, l.owner || SALES[int(0, 3)]); });
  for (let k = 60; k >= 0; k--) for (let j = int(2, 4); j > 0; j--) { const ph = '0123' + String(int(0, 999999)).padStart(6, '0'); add(today - k * DAY + int(8, 21) * 3600e3, ph, SALES[int(0, 3)]); } // số hỏi rồi chưa mua
  rows.sort((a, b) => a[0] - b[0]);
  await kvSet(x.db, 'ads_rows', JSON.stringify(rows)); await kvSet(x.db, 'ads_rows_v', 'demo' + iso(now));
  await kvSet(x.db, 'mkt_cfg', JSON.stringify({ fb: { accounts: [ACC], all: [{ id: ACC, name: 'TK quảng cáo Thực Dưỡng Lành', cur: 'VND' }], last: now, listed: now, fx: 26500 } }));
  const camps = CAMPS.map(([n, , base, obj], i) => ({ acc: ACC, an: 'TK quảng cáo Thực Dưỡng Lành', id: '1200000000000' + i, n, st: 'ACTIVE', obj, start: new Date(today - int(20, 70) * DAY).toISOString(), stop: '', bud: [base, 0], cbo: true,
    sets: [{ id: '1201000000000' + i, n: 'Nhóm 1 · ' + (i === 1 ? '25–40 tuổi' : '40–65 tuổi'), st: 'ACTIVE', b: [0, 0], learn: i === 3 ? 'LEARNING' : 'SUCCESS', opt: i === 2 ? 'OFFSITE_CONVERSIONS' : 'CONVERSATIONS', bid: 'LOWEST_COST_WITHOUT_CAP', age: i === 1 ? [25, 40] : [40, 65], ca: 1, intr: 2, adv: 1 }],
    f7: [Math.round((1.3 + r() * 1.4) * 100) / 100, int(18000, 60000)], pages: [['100000000000009', 'Thực Dưỡng Lành']],
    ads: [1, 2].map(k => ({ id: '120200000000' + i + k, set: '1201000000000' + i, n: 'Mẫu ' + k + (k === 1 ? ' · video người thật' : ' · ảnh sản phẩm'), st: 'ACTIVE', post: '', ig: '', pv: '', th: '' })) }));
  await kvSet(x.db, 'mkt_live', JSON.stringify({ at: now, err: '', camps, accs: [{ id: ACC, n: 'TK quảng cáo Thực Dưỡng Lành', st: 1, dis: 0, cap: 0, spent: 0 }] }));
}

/** 7 sản phẩm kho: đếm kho 4 ngày trước, số còn chỉnh để mỗi sản phẩm một đèn (đủ, cần đặt, hết, đã đặt chờ về, gấp). */
async function demoKho(x, now) {
  const at = now - 4 * DAY, today = startOfDay(now);
  for (const [id, name, unit, lead, safety] of KHO) await run(x.db, 'INSERT INTO kho_items (id, name, unit, lead, safety, cover, min_qty, supplier, note, active, ord, by_name, at) VALUES (?, ?, ?, ?, ?, 30, 0, ?, ?, 1, ?, ?, ?)',
    id, name, unit, lead, safety, 'Nhà cung cấp (dữ liệu demo) · 0123 000 111', '', KHO.findIndex(k => k[0] === id), 'Văn Toàn', now - 60 * DAY);
  await run(x.db, "INSERT INTO kho_po (item, qty, eta, note, by_name, at, status, got, done_at) VALUES ('kdil', 300, ?, '', 'Văn Toàn', ?, 'done', 300, ?)", today - 12 * DAY, now - 22 * DAY, now - 12 * DAY);
  await run(x.db, "INSERT INTO kho_moves (item, kind, qty, reason, note, po, by_name, at, made) VALUES ('kdil', 'in', 300, '', 'Hàng về đủ', 1, 'Văn Toàn', ?, ?)", now - 12 * DAY, now - 12 * DAY);
  await run(x.db, "INSERT INTO kho_moves (item, kind, qty, reason, note, po, by_name, at, made) VALUES ('kruoc', 'out', 3, 'Quà tặng', 'Tặng khách dự workshop', NULL, 'Văn Toàn', ?, ?)", now - 2 * DAY, now - 2 * DAY);
  for (const k of KHO) await run(x.db, "INSERT INTO kho_moves (item, kind, qty, sys, note, by_name, at, made) VALUES (?, 'count', 100, NULL, 'Đếm kho định kỳ', 'Văn Toàn', ?, ?)", k[0], at, at);
  await khoSync(x, true);
  const st = await khoStats(x, (await khoItems(x)).filter(i => i.active));
  for (const s of st) { // số đếm = số đủ bán đúng số ngày đã chọn (máy tự trừ đơn sau lần đếm)
    const k = KHO.find(z => z[0] === s.id), want = s.rate > 0 ? Math.round(s.rate * k[5]) : k[5] ? 40 : 0;
    await run(x.db, "UPDATE kho_moves SET qty = max(0, qty + ?) WHERE item = ? AND kind = 'count'", want - (s.avail || 0), s.id);
    if (s.id === 'kcur') await run(x.db, "INSERT INTO kho_po (item, qty, eta, note, by_name, at, status, got) VALUES ('kcur', ?, ?, 'NCC hẹn giao trước 10h', 'Văn Toàn', ?, 'open', 0)", Math.max(20, Math.ceil(s.rate * 30)), today + 4 * DAY, now - 6 * DAY);
  }
  await run(x.db, "UPDATE users SET tg = '100000001' WHERE email = 'vantoan@demo.thucduonglanh.vn'"); // người lo kho "đã nối Telegram" (demoGuard chặn gửi thật)
  await kvSet(x.db, 'kho_star', JSON.stringify({ kcur2: { note: 'Lô mới về nhiều, ưu tiên giới thiệu', by: 'Văn Toàn', at: now - DAY } }));
  await khoCheck(x, { notify: false });
}

/* ---- 💵 Lãi lỗ bịa (anh Sơn 14/12/2026: màn quản trị cho chủ thấy lãi lỗ từng ngày, biểu đồ, hiệu quả từng nhân sự).
   Giá vốn = 35% giá bán công khai (con số bịa theo công thức, KHÔNG phải giá nhập thật: repo công khai); chi phí văn phòng 6 tháng, cỡ doanh số dữ liệu bịa (~45 tr / tháng), chỉnh để quanh mức hoà vốn: biểu đồ có cả ngày lãi lẫn ngày lỗ. */
async function demoFin(x, now) {
  const items = [];
  PRODUCTS.forEach(([n, vs]) => vs.forEach(([v, price]) => { if (/\d+\s*(g|ml)\b/i.test(v) && !/combo|mua|gói\s*\*/i.test(v)) items.push([n + ' ' + v, Math.round(price * 0.35 / 1000) * 1000]); }));
  items.push(['Bữa Ăn Dinh Dưỡng VitaGreen gói 25g', 10000]); // gói lẻ trong gói trải nghiệm 5 gói
  await kvSet(x.db, 'cost_cfg', JSON.stringify({ items, oh: 10, at: now, by: 'Thanh Hương' }));
  const O = {}, base = [['Thuê kho, văn phòng nhỏ', 2500000], ['Lương cố định (phần ngoài hoa hồng)', 2500000], ['Điện, nước, mạng', 500000], ['Phí ship trả hãng vận chuyển', 1200000], ['Phần mềm, điện thoại', 300000]];
  for (let k = 5; k >= 0; k--) {
    const m = fmtDate(Date.parse(fmtDate(now, 'yyyy-MM') + '-15T00:00:00+07:00') - k * 30 * DAY, 'yyyy-MM');
    O[m] = { items: base.map(([t, v], i) => [t, Math.round(v * (1 + ((k * 7 + i * 3) % 5 - 2) / 20) / 1000) * 1000]), at: now, by: 'Thanh Hương' };
  }
  await kvSet(x.db, 'opex_cfg', JSON.stringify(O));
}

const WIPE = ['orders', 'customers', 'leads', 'logs', 'contacts', 'targets', 'users', 'sessions', 'cycles', 'feedback', 'usage', 'perf', 'ad_spend', 'kho_items', 'kho_moves', 'kho_po', 'kho_out'];
/** Tạo lại dữ liệu bịa khi sang ngày mới (giờ VN). Lượt đầu tiên trong ngày giữ chỗ bằng kv để 2 lượt cùng lúc không tạo trùng. */
export async function demoDaily(x) {
  const day = fmtDate(Date.now(), 'yyyy-MM-dd') + '·3'; // ·3: đổi số khi thêm loại dữ liệu bịa → tạo lại ngay trong ngày
  const r = await run(x.db, "INSERT INTO kv (k, v, exp) VALUES ('demo_day', ?, NULL) ON CONFLICT(k) DO UPDATE SET v = excluded.v WHERE kv.v <> excluded.v", day);
  if (!r.meta.changes) return false;
  for (const t of WIPE) { try { await run(x.db, 'DELETE FROM ' + t); } catch (e) { } }
  await run(x.db, "DELETE FROM kv WHERE k != 'demo_day' AND (k LIKE 'kho%' OR k LIKE 'mk%' OR k LIKE 'smkt%' OR k LIKE 'ads_rows%')"); // số tính sẵn của Marketing / Kho hôm qua
  const D = demoData(Date.now());
  await insertMany(x.db, 'users', ['email', 'name', 'role', 'active', 'recv', 'ord'], D.users);
  await insertMany(x.db, 'cycles', ['name', 'variant', 'days', 'basis'], D.cycles);
  await insertMany(x.db, 'orders', ['id', 'time', 'name', 'phone', 'province', 'ward', 'address', 'items', 'subtotal', 'shipping', 'total', 'payment', 'paid', 'status', 'source', 'first_source', 'consent', 'seller', 'carrier', 'tracking', 'ship_at', 'received_at'], D.orders);
  await insertMany(x.db, 'leads', ['id', 'time', 'name', 'phone', 'channel', 'interest', 'status', 'owner', 'last_at', 'callback', 'reason', 'note', 'order_id', 'by_name'], D.leads);
  await insertMany(x.db, 'logs', ['time', 'by_name', 'what', 'ref', 'name', 'result', 'note'], D.logs);
  await insertMany(x.db, 'targets', ['month', 'name', 'amount', 'by_name', 'at'], D.targets);
  await insertMany(x.db, 'contacts', ['time', 'name', 'phone', 'email', 'message', 'page', 'done', 'note'], D.contacts);
  x._users = null; x._cycles = null;
  await recalcAll(x);
  await run(x.db, "UPDATE customers SET owner = last_seller WHERE coalesce(owner, '') = '' AND coalesce(last_seller, '') != ''");
  const sales = SALES; await run(x.db, "UPDATE customers SET owner = json_extract(?, '$[' || (abs(random()) % 4) || ']') WHERE coalesce(owner, '') = ''", JSON.stringify(sales)); // khách tự đặt web: chia đều cho sale
  for (let i = 0; i < D.careUp.length; i += 100) await run(x.db, "UPDATE customers SET care_at = json_extract(j.value, '$.care_at'), care_result = json_extract(j.value, '$.care_result'), callback = json_extract(j.value, '$.callback') FROM json_each(?) j WHERE customers.phone = json_extract(j.value, '$.phone')", JSON.stringify(D.careUp.slice(i, i + 100)));
  try { await demoMkt(x, D, Date.now()); } catch (e) { console.error('demoMkt', e.stack || e.message); }
  try { await demoKho(x, Date.now()); } catch (e) { console.error('demoKho', e.stack || e.message); }
  try { await demoFin(x, Date.now()); } catch (e) { console.error('demoFin', e.stack || e.message); }
  return true;
}
