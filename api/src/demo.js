// 🧪 Bản xem thử cho khách (demo.thucduonglanh.vn, anh Sơn 11/12/2026): cùng code máy chủ, chạy ở Worker riêng `thucduonglanh-api-demo`
// (wrangler --env demo, D1 riêng `thucduonglanh-crm-demo`), env.DEMO = '1'. Ai mở cũng vào quyền Quản trị (crm.js: crmSession / crmLogin / crmVerify),
// không gửi gì ra ngoài (demoGuard), AI trả lời soạn sẵn, dữ liệu bịa tạo lại mỗi ngày (demoDaily). Không có dữ liệu khách thật.
import { run, first, all, insertMany, fmt, fmtDate, startOfDay, DAY } from './lib.js';
import { recalcAll } from './crm.js';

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
    const ck = r() < 0.4, ship = sub >= 300000 ? 0 : 30000, done = /Đã giao|Hoàn/.test(status);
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

const WIPE = ['orders', 'customers', 'leads', 'logs', 'contacts', 'targets', 'users', 'sessions', 'cycles', 'feedback', 'usage', 'perf'];
/** Tạo lại dữ liệu bịa khi sang ngày mới (giờ VN). Lượt đầu tiên trong ngày giữ chỗ bằng kv để 2 lượt cùng lúc không tạo trùng. */
export async function demoDaily(x) {
  const day = fmtDate(Date.now(), 'yyyy-MM-dd');
  const r = await run(x.db, "INSERT INTO kv (k, v, exp) VALUES ('demo_day', ?, NULL) ON CONFLICT(k) DO UPDATE SET v = excluded.v WHERE kv.v <> excluded.v", day);
  if (!r.meta.changes) return false;
  for (const t of WIPE) { try { await run(x.db, 'DELETE FROM ' + t); } catch (e) { } }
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
  return true;
}
