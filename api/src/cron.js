// Việc chạy theo lịch: 8h sáng gửi danh sách chăm sóc + báo mức dùng CRM + tin Marketing sáng nay, 10 phút/lần lấy số quảng cáo, 30 phút/lần tự nhập file sale + Google Sheet báo cáo sàn, 6 tiếng 1 lần chép bản sao dữ liệu sang Google Sheet.
import { cfWeek } from './cfweb.js';
import { normPhone, esc, fmtDate, startOfDay, all, kvGet, kvSet, kvDel, kvJson, CRM_URL, DAY } from './lib.js';
import { telegram, telegramTo, gInfo, sheetMeta, sheetClear, sheetWrite, sheetAddTabs, sheetBatch, a1 } from './google.js';
import { ensureSchema, recalcAll, crmUsers, unifyNames, unifyProducts, autoCloseLeads, fixBestTiepNhan, rulesCfg, careTask, groupOf, leadsData, leadDue, adsCfg, usageAlert, poolTick, ownTick, crmLog, telegramUser } from './crm.js';
import { adsSync, srcAutoTick, fixAdsLeads, qcRetryTick } from './sync.js';
import { sanSheetTick } from './san.js';
import { sanAiMorning, sanAiEvening } from './sanai.js';
import { shpTick } from './sanshp.js';
import { mktTick, mktFbEdit, mktAdText } from './mkt.js';
import { scoreAuto } from './score.js';
import { mkSchTick } from './mksch.js';
import { mkSnapBuild, mkPhatAlert, mkSoOk } from './mktg.js';
import { mktDailyMsgs, capNow } from './mktv.js';
import { wbTick } from './wb.js';
import { backfillCustomerExtras } from './migrate.js';
import { zbotTick, zValueMig, zFix1 } from './zbot.js';
import { zsaleTick } from './zsale.js';
import { blogTick } from './blog.js';
import { spRepurposeTick, spFillTick } from './spost.js';
import { aiTick } from './aiuse.js';
import { fpTick } from './fb.js';
import { flTick } from './fblead.js';
import { refAuto, refSaleAuto } from './partner.js';
import { finSync, finMorning } from './fin.js';
import { khoTick, khoMorning } from './kho.js';
import { insWeekly } from './insight.js';
import { insMonthly } from './inskill.js';
import { stRemind, stTuVan } from './sotay.js';
import { vqTick } from './voc.js';
import { ytWeekly, kenhMonthly } from './yt.js';
import { ytcTick } from './ytc.js';
import { ttcTick } from './ttc.js';
import { ttmTick } from './ttm.js';
import { vhLine } from './vanhoa.js';
import { tbDaily, tbTick } from './thongbao.js';
import { pmTick } from './phongai.js';
import { gvTick, gvMorning } from './giaoviec.js';
import { hrTick } from './hr.js';
import { snhTick } from './sinhnhat.js'; // 🎂 ngày 25 + trước 3 ngày
import { dutyTick } from './salemkt.js'; // 🌙 nhắc người trực số tối / CN / lễ
import { ship500, ship500Pub, ruoc320, dd500 } from './shipmig.js'; // 🚚 sửa 1 lần mức miễn phí ship cũ trong chữ đã lưu (24/12/2026)
import { nccDriveTick } from './ncc.js'; // ☁️ thứ Hai chép chứng từ nhà cung cấp lên Drive

function careMessage(items, leads, today, isGroup, who, R) {
  const block = (title, arr, tip) => !arr.length ? '' : '\n\n<b>' + title + ' (' + arr.length + ')</b> – ' + tip + '\n' + arr.slice(0, 25).map(c =>
    '• ' + esc(c.name) + ' – <a href="https://zalo.me/' + c.phone + '">' + c.phone + '</a>' + (c.group !== 'Mới' ? ' [' + c.group + ']' : '') + (isGroup ? (c.owner ? ' 👤' + esc(c.owner) : ' ⚠️chưa ai phụ trách') : '') +
    '\n   ' + esc(c.products) + (c.late ? ' <b>– đã quá ' + c.late + ' ngày</b>' : '') + (c.ok ? '' : ' <i>(chưa đồng ý nhận tin – chỉ hỏi thăm)</i>')).join('\n') + (arr.length > 25 ? '\n   … và ' + (arr.length - 25) + ' khách khác (xem CRM)' : '');
  const by = k => items.filter(i => i.type === k);
  const lb = leads.length ? '\n\n<b>🙋 Khách tiềm năng cần liên hệ (' + leads.length + ')</b>\n' + leads.slice(0, 25).map(l => '• ' + esc(l.name) + ' – <a href="https://zalo.me/' + l.phone + '">' + l.phone + '</a>' + (l.interest ? ' · ' + esc(l.interest) : '') + (isGroup ? (l.owner ? ' 👤' + esc(l.owner) : ' ⚠️chưa ai phụ trách') : '')).join('\n') : '';
  const total = items.length + leads.length;
  return '📋 <b>' + (who ? 'Việc của ' + esc(who) + ' ' : 'CSKH hôm nay ') + fmtDate(today, 'dd/MM') + '</b> – ' + items.length + ' khách cần chăm sóc' + (leads.length ? ', ' + leads.length + ' khách tiềm năng' : '') +
    block('📞 Hẹn gọi lại', by('callback'), 'khách đã hẹn') + block('📦 Hỏi nhận hàng, hướng dẫn dùng', by('d1'), 'đơn mới giao') + block('⏰ Sắp hết / đã hết sản phẩm', by('runout'), 'nhắc đặt lại, gửi link web: khách tự đặt đơn từ 500K được freeship') +
    block('🤝 Hỏi thăm sau 1 tuần', by('d7'), 'khách mua lần đầu, 7 ngày sau khi nhận hàng') +
    block('💬 Xin cảm nhận', by('d14'), '14 ngày sau khi mua') + block('🌿 Giới thiệu sản phẩm phù hợp', by('d30'), '30 ngày sau khi mua') + block('💌 Mời quay lại', by('winback'), R.atRisk + ' ngày chưa mua') + lb +
    (total ? '\n\n✍️ Làm trên CRM: ' + CRM_URL : '\n\nHôm nay không có khách đến lịch chăm sóc 🎉');
}

/** 8h sáng: danh sách cần chăm sóc vào nhóm Telegram (quản lý) và riêng cho từng nhân viên + cảnh báo mức dùng CRM. */
export async function dailyCare(x) {
  const today = startOfDay(Date.now()), R = await rulesCfg(x), items = [];
  for (const v of await all(x.db, 'SELECT phone, name, orders, spent, last, runout, care_at, care_result, last_status, callback, products, consent, owner, fam, recv, zone, stop, stop_at FROM customers WHERE orders > 0')) {
    const t = careTask(v, today, R); if (!t) continue;
    items.push({ type: t.type, name: v.name, phone: v.phone, products: String(v.products || '').split('; ').slice(-2).join(', '), group: groupOf(v.orders, v.spent, v.last, R), ok: !!v.consent, owner: v.owner || '', late: t.late });
  }
  const leads = (await leadsData(x, "status IN ('Mới hỏi', 'Đang tư vấn')")).filter(l => leadDue(l, today));
  let vh = ''; try { vh = await vhLine(x.db) + '\n\n'; } catch (e) { console.error('vhLine', e.message); } // 🌿 Quy tắc của ngày (vanhoa.js)
  await telegram(x.env, vh + careMessage(items, leads, today, true, '', R));
  for (const u of await crmUsers(x)) {
    if (!u.active || !u.tg) continue;
    const mine = items.filter(i => i.owner === u.name), ml = leads.filter(l => l.owner === u.name);
    if (mine.length || ml.length) await telegramTo(x.env, u.tg, vh + careMessage(mine, ml, today, false, u.name, R));
  }
  try { await usageAlert(x); } catch (e) { console.error('usageAlert', e.message); }
  try { await tbDaily(x); } catch (e) { console.error('tbDaily', e.message); } // 📢 nhắc người chưa đọc thông báo (thongbao.js)
  return { items: items.length, leads: leads.length };
}

/* ---------- bản sao sang Google Sheet (để xem, lọc, xuất báo cáo; sửa trên Sheet không có tác dụng) */
const T = t => t ? fmtDate(t, 'yyyy-MM-dd HH:mm') : '';
const MIRROR = [
  ['CRM · Đơn hàng', ['Thời gian', 'Mã đơn', 'Khách hàng', 'Điện thoại', 'Email', 'Tỉnh/TP', 'Phường/Xã', 'Địa chỉ', 'Sản phẩm', 'Tạm tính', 'Phí ship', 'Tổng', 'Thanh toán', 'Ghi chú', 'Trạng thái', 'Nguồn', 'Nguồn đầu tiên', 'Đồng ý nhận tin', 'Đã nhận tiền', 'Đơn vị vận chuyển', 'Mã vận đơn', 'NV bán', 'Ca', 'Dòng SP', 'Lên đơn', 'Ngày nhận', 'Ngày gửi', 'Loại đơn', 'Kiểm tra loại đơn', 'Hành trình VC', 'Cập nhật VC', 'Mã TT VC'],
    'SELECT * FROM orders ORDER BY time, rid', r => [T(r.time), r.id, r.name, r.phone, r.email, r.province, r.ward, r.address, r.items, r.subtotal, r.shipping, r.total, r.payment, r.note, r.status, r.source, r.first_source, r.consent ? 'Có' : 'Không', r.paid, r.carrier, r.tracking, r.seller, r.ca, r.line, r.ship, T(r.received_at), T(r.ship_at), r.otype || '', r.oflag || '', r.trk || '', T(r.trk_at), r.trk_code || '']],
  ['CRM · Khách hàng', ['Điện thoại', 'Tên', 'Địa chỉ', 'Tỉnh/TP', 'Phường/Xã', 'Số đơn', 'Tổng chi', 'Đơn đầu', 'Đơn gần nhất', 'Sản phẩm đã mua', 'Dự kiến hết hàng', 'Đồng ý nhận tin', 'Nguồn đầu tiên', 'Phụ trách', 'Lần CSKH gần nhất', 'Kết quả CSKH', 'Ghi chú CSKH', 'Hẹn gọi lại', 'Nhãn', 'Nhãn màu', 'Zalo', 'Cộng đồng', 'Ngày sinh', 'Nhận hàng', 'Số đơn hoàn', 'Khách quen SP', 'Trạng thái đơn gần nhất'],
    "SELECT * FROM customers WHERE orders > 0 OR flag != '' ORDER BY last", r => [r.phone, r.name, r.address, r.province, r.ward, r.orders, r.spent, T(r.first), T(r.last), r.products, T(r.runout), r.consent ? 'Có' : 'Không', r.source, r.owner, T(r.care_at), r.care_result, String(r.note || '').slice(0, 45000), T(r.callback), r.flag, r.tag,
      r.zalo ? 'Có' : '', r.community || '', r.dob ? "'" + r.dob : '', T(r.recv), r.back_n || '', r.fam ? 'Có' : '', r.last_status || '']],
  ['CRM · Khách tiềm năng', ['Mã', 'Thời gian', 'Tên', 'Điện thoại', 'Kênh', 'Quan tâm', 'Trạng thái', 'Phụ trách', 'Lần liên hệ gần nhất', 'Hẹn liên hệ lại', 'Lý do không mua', 'Ghi chú', 'Mã đơn', 'Người tạo', 'Người giới thiệu'],
    'SELECT * FROM leads ORDER BY rid', r => [r.id, T(r.time), r.name, r.phone, r.channel, r.interest, r.status, r.owner, T(r.last_at), T(r.callback), r.reason, String(r.note || '').slice(0, 45000), r.order_id, r.by_name, [r.ref_name, r.ref_phone].filter(Boolean).join(' · ')]],
  ['CRM · Nhật ký CSKH', ['Thời gian', 'Người làm', 'Việc', 'SĐT / Mã đơn', 'Khách', 'Kết quả', 'Ghi chú'], 'SELECT * FROM logs ORDER BY rid', r => [T(r.time), r.by_name, r.what, r.ref, r.name, r.result, r.note]],
  ['CRM · Liên hệ', ['Thời gian', 'Họ tên', 'Điện thoại', 'Email', 'Nội dung', 'Trang', 'Đã trả lời', 'Ghi chú'], 'SELECT * FROM contacts ORDER BY rid', r => [T(r.time), r.name, r.phone, r.email, r.message, r.page, r.done ? 'Có' : '', r.note]],
  ['CRM · Mục tiêu', ['Tháng', 'Nhân viên', 'Mục tiêu doanh số', 'Người đặt', 'Cập nhật lúc'], 'SELECT * FROM targets ORDER BY month, name', r => [r.month, r.name, r.amount, r.by_name, T(r.at)]],
  ['CRM · Hoạt động CRM', ['Ngày', 'Email', 'Tên', 'Lần mở', 'Phút dùng', 'Màn hình đã xem', 'Thiết bị', 'Vào lúc', 'Lần cuối'],
    'SELECT * FROM usage ORDER BY day DESC, last_time DESC', r => [r.day, r.email, r.name, r.opens, r.mins, r.screens, r.dev, T(r.first_time), T(r.last_time)]],
  ['CRM · Đo tốc độ CRM', ['Thời gian', 'Người', 'Vai trò', 'Thao tác', 'Tổng (giây)', 'Máy chủ (giây)', 'Dữ liệu', 'KB', 'Thiết bị'],
    'SELECT * FROM perf ORDER BY time DESC LIMIT 500', r => [T(r.time), r.by_name, r.role, r.what, r.total, r.server, r.data, r.kb, r.dev]],
  ['CRM · Góp ý', ['Mã', 'Thời gian', 'Người gửi', 'Email', 'Phân loại', 'Nội dung', 'Màn hình', 'Trình duyệt/Thiết bị', 'Phiên bản', 'Trạng thái', 'Phản hồi', 'Người xử lý', 'Cập nhật lúc'],
    'SELECT * FROM feedback ORDER BY time DESC', r => [r.id, T(r.time), r.by_name, r.email, r.kind, r.text, r.route, r.ua, r.ver, r.status, r.reply, r.handler, T(r.updated)]],
  ['CRM · Nhân sự', ['Email', 'Tên', 'Vai trò', 'Đang dùng', 'Nhận khách mới', 'Telegram', 'Tên khác (trong file sale)', 'Tiền tố mã đơn'],
    'SELECT * FROM users ORDER BY ord, name', r => [r.email, r.name, r.role, r.active ? 'Có' : 'Không', r.recv, r.tg ? 'Đã kết nối' : '', r.alias, r.prefix]],
  ['CRM · Chu kỳ dùng', ['Sản phẩm', 'Quy cách', 'Số ngày dùng', 'Ghi chú'], 'SELECT * FROM cycles ORDER BY rid', r => [r.name, r.variant, r.days, r.basis]],
  ['CRM · Mẫu tin nhắn', ['Khi nào', 'Mục đích', 'Nội dung'], 'SELECT * FROM templates ORDER BY rid', r => [r.when_txt, r.purpose, r.text]],
  ['CRM · Chi phí marketing', ['Ngày', 'Kênh', 'Tài khoản', 'Chiến dịch', 'Chi phí', 'Hiển thị', 'Lượt bấm', 'Tin nhắn', 'Khách để lại số', 'Đơn (theo kênh)', 'Nguồn', 'Ghi chú'],
    'SELECT * FROM ad_spend ORDER BY day DESC, channel, campaign', r => [r.day, r.channel, r.account, r.campaign, r.spend, r.impressions, r.clicks, r.msgs, r.leads, r.purchases, r.src, r.note]],
  ['CRM · Đơn sàn TMĐT', ['Ngày đặt', 'Sàn', 'Mã đơn', 'Trạng thái trên sàn', 'Tính doanh thu', 'Doanh thu đặt hàng', 'Hoàn tiền', 'Tiền về', 'Tiền về là số thật', 'Số lượng', 'Sản phẩm'],
    'SELECT * FROM san_orders ORDER BY day DESC, shop, id', r => [r.day, r.shop, r.id, r.status, { ok: 'Có', cancel: 'Huỷ', 'return': 'Hoàn', wait: 'Chờ thanh toán' }[r.state] || r.state, r.gmv, r.refund, r.net, r.net_real ? 'Có' : 'Ước tính', r.qty, (() => { try { return JSON.parse(r.items || '[]').map(i => i[0] + ' x' + i[1]).join('; '); } catch (e) { return ''; } })()]],
  ['CRM · Kho nhập xuất', ['Thời gian', 'Sản phẩm', 'Việc', 'Số lượng', 'Đơn vị', 'Máy tính lúc kiểm', 'Lý do', 'Ghi chú', 'Người ghi'], // 📦 kho.js: nhập hàng, xuất khác, kiểm kho
    'SELECT m.*, i.name AS iname, i.unit AS iunit FROM kho_moves m LEFT JOIN kho_items i ON i.id = m.item ORDER BY m.at', r => [T(r.at), r.iname || r.item, { in: 'Hàng về kho', out: 'Lấy hàng ra', count: 'Đếm kho' }[r.kind] || r.kind, r.qty, r.iunit || '', r.sys === null ? '' : r.sys, r.reason, r.note, r.by_name]],
  ['CRM · Kho đặt NCC', ['Ngày đặt', 'Sản phẩm', 'Số lượng', 'Đơn vị', 'Hẹn về', 'Trạng thái', 'Đã nhận', 'Ngày nhận', 'Ghi chú', 'Người đặt'],
    'SELECT p.*, i.name AS iname, i.unit AS iunit FROM kho_po p LEFT JOIN kho_items i ON i.id = p.item ORDER BY p.at', r => [T(r.at), r.iname || r.item, r.qty, r.iunit || '', r.eta ? fmtDate(r.eta, 'yyyy-MM-dd') : '', { open: 'Chờ hàng về', done: 'Đã nhập kho', cancel: 'Đã huỷ' }[r.status] || r.status, r.got, T(r.done_at), r.note, r.by_name]]
];
const MIRROR_COLS = 35; // A…AI (ô AI1 của tab đầu ghi giờ sao lưu)
/** Chép toàn bộ dữ liệu sang các tab "CRM · …" của file Sheet chính.
 *  Ghi đè lên bản cũ rồi mới xoá phần thừa (trước đây xoá trước → lỗi giữa chừng là mất sạch bản sao).
 *  Nới số dòng / cột của tab trước khi ghi: Google không cho ghi bắt đầu từ dòng nằm ngoài khung tab (lỗi cũ: chỉ chép được 2.000 đơn đầu, các tab sau trống). */
export async function mirror(x) {
  const info = await gInfo(x.env), id = info.sheetId; if (!id) throw new Error('Chưa biết file Sheet chính');
  let meta = await sheetMeta(x.env, id);
  const missing = MIRROR.map(m => m[0]).filter(t => !(meta.sheets || []).some(s => s.properties.title === t));
  if (missing.length) { await sheetAddTabs(x.env, id, missing); meta = await sheetMeta(x.env, id); }
  const prop = t => ((meta.sheets || []).find(s => s.properties.title === t) || {}).properties || {};
  const tabs = [], counts = {};
  for (const [tab, head, sql, row] of MIRROR) {
    const rows = (await all(x.db, sql)).map(r => row(r).map(v => v == null ? '' : v));
    counts[tab] = rows.length; tabs.push({ tab, values: [head, ...rows] });
  }
  const grow = [], extra = [];
  for (const t of tabs) {
    const p = prop(t.tab), g = p.gridProperties || {}, rowsHave = g.rowCount || 0, colsHave = g.columnCount || 0;
    if (rowsHave < t.values.length || colsHave < MIRROR_COLS) grow.push({ updateSheetProperties: { properties: { sheetId: p.sheetId, gridProperties: { rowCount: Math.max(rowsHave, t.values.length), columnCount: Math.max(colsHave, MIRROR_COLS) } }, fields: 'gridProperties.rowCount,gridProperties.columnCount' } });
    if (rowsHave > t.values.length) extra.push(a1(t.tab, 'A' + (t.values.length + 1) + ':AI' + rowsHave)); // dòng cũ thừa (dữ liệu đã bị xoá bớt)
  }
  await sheetBatch(x.env, id, grow);
  for (const t of tabs) for (let i = 0; i < t.values.length; i += 2000) await sheetWrite(x.env, id, [{ range: a1(t.tab, 'A' + (i + 1)), values: t.values.slice(i, i + 2000) }]); // từng phần cho khỏi quá giới hạn Google
  if (extra.length) await sheetClear(x.env, id, extra);
  await sheetWrite(x.env, id, [{ range: a1(MIRROR[0][0], 'AI1'), values: [['Bản sao tự động từ CRM lúc ' + fmtDate(Date.now(), 'HH:mm dd/MM/yyyy') + ' – sửa ở đây không có tác dụng, hãy sửa trên crm.thucduonglanh.vn']] }]);
  await kvSet(x.db, 'mirror_last', String(Date.now())); await kvDel(x.db, 'mirror_err');
  return counts;
}

/** 🌱 Đại sứ Sống Lành (partner.js refAuto): tự phát voucher cảm ơn người giới thiệu + mốc quà, báo nhóm Telegram và người phụ trách. */
async function refThanks(x, saleOnly) { // saleOnly: lượt mỗi giờ chỉ ghi thưởng sale (09/12/2026: ghi ngay khi giao thành công)
  let msgs = saleOnly ? [] : await refAuto(x);
  try { msgs = msgs.concat(await refSaleAuto(x)); } catch (e) { console.error('refSaleAuto', e.message); } // 🌱 thưởng sale khách mới nhờ giới thiệu
  if (!msgs.length) return;
  await telegram(x.env, '<b>🌱 Cảm ơn khách giới thiệu</b>\n' + msgs.map(m => '• ' + esc(m.text) + (m.owner ? ' 👤' + esc(m.owner) : '')).join('\n') + '\n\n' + CRM_URL);
  const by = {}; msgs.forEach(m => { if (m.owner) (by[m.owner] = by[m.owner] || []).push(m.text); });
  for (const u of await crmUsers(x)) if (u.active && u.tg && by[u.name]) await telegramTo(x.env, u.tg, '<b>🌱 Cảm ơn khách giới thiệu</b>\n' + by[u.name].map(t => '• ' + esc(t)).join('\n') + '\n\n' + CRM_URL);
}

/** Mỗi 10 phút từ 7h đến 22h (giờ VN), ban đêm nghỉ. 8h sáng: gửi danh sách chăm sóc. */
/** ⚡ 19/11/2026 (anh Sơn): số quảng cáo đắt → 7h–22h đọc file số quảng cáo mỗi phút (cron '* * * * *'), sale có Telegram ≤ 1 phút sau khi dán số.
 *  Phút chẵn 10 để lượt 10 phút làm. Khoá kv ads_lock 55 giây: 2 lượt không chạy chồng (tránh chia 1 số 2 lần). */
async function adsRun(x, fast) {
  if (await kvGet(x.db, 'ads_lock')) return;
  await kvSet(x.db, 'ads_lock', '1', 55e3);
  try { await adsSync(x, { name: 'Tự động', level: 3 }, false, fast); } catch (e) { console.error('ads', e.message); } finally { await kvDel(x.db, 'ads_lock'); }
}
export async function adsFast(x) {
  const vn = new Date(Date.now() + 7 * 3600e3); if (vn.getUTCHours() < 7 || vn.getUTCHours() >= 22 || vn.getUTCMinutes() % 10 === 0) return;
  if (!await kvGet(x.db, 'migrated')) return;
  const ads = await adsCfg(x); if (ads && ads.auto) { await adsRun(x, true); await kvSet(x.db, 'ads_fast_at', String(Date.now())); } // ads_fast_at: biết lượt 1 phút có chạy
}
export async function scheduled(x, cron) {
  const on = f => !(x.env.OFF || '').split(',').includes(f); // 🏢 tính năng tắt theo công ty: biến OFF trong wrangler (CRM Việt An 10/12/2026), Thực Dưỡng Lành để trống = chạy hết
  if (cron === '* * * * *') { if (on('tiktok')) try { await ttmTick(x); } catch (e) { console.error('ttmTick', e.message); } return on('marketing') ? adsFast(x) : undefined; } // 💬 tin nhắn TikTok mỗi phút, cả đêm (ttm.js)
  if (!await kvGet(x.db, 'migrated')) { if (x.env.ZS_KEY_CRM && on('zalo-sale')) try { await ensureSchema(x.db); await zsaleTick(x); } catch (e) { console.error('zsaleTick', e.message); } return; } // 🏢 CRM Việt An chưa bật lịch chung: riêng Zalo của sale vẫn cần dọn tin quá 12 tháng, báo khách chờ (27/12/2026)
  if (!x.env.OFF && !x.env.DEMO) try { await ship500(x); await ship500Pub(x); await ruoc320(x); await dd500(x); } catch (e) { console.error('ship500', e.message); } // 🚚 24/12/2026: chỉ Thực Dưỡng Lành, chạy 1 lần
  if (!x.env.OFF && !x.env.DEMO) try { await stTuVan(x); } catch (e) { console.error('stTuVan', e.message); } // 🗣 24/12/2026: Sổ tay đồng nhất xưng hô + câu hỏi dạ dày, chạy 1 lần
  const now = Date.now(), vn = new Date(now + 7 * 3600e3);
  if (on('marketing')) try { await mkSchTick(x, { mktFbEdit, crmLog, crmUsers, telegramUser }); } catch (e) { console.error('mkSchTick', e.message); } // 🕛 áp thay đổi quảng cáo lúc 0h theo múi giờ tài khoản (mksch.js), chạy cả đêm
  if (vn.getUTCHours() === 3 && vn.getUTCMinutes() < 10) x.later(x.db.prepare("DELETE FROM kv WHERE exp IS NOT NULL AND exp < ? AND (k LIKE 'rl\\_%' ESCAPE '\\' OR k LIKE 'otpn\\_%' ESCAPE '\\' OR k LIKE 'cotpn\\_%' ESCAPE '\\' OR k LIKE 'reff\\_%' ESCAPE '\\' OR k LIKE 'chat\\_ip\\_%' ESCAPE '\\')").bind(now).run().catch(e => console.error('kv clean', e.message))); // 🧹 3h sáng: xoá bộ đếm giới hạn đã hết hạn (kvIncr, 25/11/2026)
  if (vn.getUTCHours() < 7 || vn.getUTCHours() >= 22) return; // ban đêm
  if (vn.getUTCMinutes() >= 20 && vn.getUTCMinutes() < 30) on('marketing') && x.later(mkSnapBuild(x, capNow).catch(e => console.error('mkSnap', e.message))); // 📊 bảng số cho lệnh /so Telegram (mktg.js), 1 tiếng / lần (22h–7h) không ai làm việc → nghỉ, đỡ tốn lượt đọc
  if (vn.getUTCDay() === 1 && vn.getUTCHours() >= 9) x.later(nccDriveTick(x).catch(e => console.error('nccDrive', e.message))); // ☁️ thứ Hai: chép chứng từ nhà cung cấp lên Google Drive (ncc.js)
  if (vn.getUTCHours() === 7 && vn.getUTCMinutes() >= 30 && vn.getUTCMinutes() < 50) { // 💼 7h30: tự đọc link Google Sheet kế toán (lượt riêng, lỗi không ảnh hưởng tin 8h)
    const fk = 'finsync_' + fmtDate(now, 'yyyyMMdd');
    if (!await kvGet(x.db, fk)) { await kvSet(x.db, fk, '1', 2 * DAY); try { await finSync(x); } catch (e) { console.error('finSync', e.message); } return; }
  }
  if (vn.getUTCHours() !== 8 && vn.getUTCMinutes() < 10) { // 🌱 mỗi giờ: thưởng sale khách giới thiệu / tự mang về đã giao thành công (8h đã có trong refThanks)
    const rk = 'rsale_' + fmtDate(now, 'yyyyMMddHH');
    if (!await kvGet(x.db, rk)) { await kvSet(x.db, rk, '1', DAY); x.later(refThanks(x, 1).catch(e => console.error('refSale', e.message))); }
  }
  if (vn.getUTCHours() === 8 && vn.getUTCMinutes() < 10) x.later(cfWeek(x)); // 📈 lưu số lượt vào web của hôm qua: Cloudflare chỉ giữ số đếm đủ 7 ngày (webtuan.js)
  if (vn.getUTCHours() === 8 && vn.getUTCMinutes() < 10) {
    const key = 'care_' + fmtDate(now, 'yyyyMMdd');
    if (!await kvGet(x.db, key)) { await kvSet(x.db, key, '1', 2 * DAY); try { await refThanks(x); } catch (e) { console.error('refAuto', e.message); } try { await dailyCare(x); } catch (e) { console.error('dailyCare', e.message); } }
    const fm = 'fin_' + fmtDate(now, 'yyyyMMdd'); // 💼 tin tài chính buổi sáng: riêng cho Quản trị đã nối Telegram
    if (!await kvGet(x.db, fm)) { await kvSet(x.db, fm, '1', 2 * DAY); try { const t = await finMorning(x); if (t) for (const u of await crmUsers(x)) if (u.active && u.tg && (u.level >= 3 || u.role === 'Kế toán')) await telegramTo(x.env, u.tg, t); } catch (e) { console.error('finMorning', e.message); } }
    const kk = 'kho_' + fmtDate(now, 'yyyyMMdd'); // 📦 tin kho buổi sáng: cần đặt NCC, hàng trễ, thứ 6 kiểm kho (kho.js)
    if (!await kvGet(x.db, kk)) { await kvSet(x.db, kk, '1', 2 * DAY); try { await khoMorning(x); } catch (e) { console.error('khoMorning', e.message); } }
    const wk = 'insw_' + fmtDate(now, 'yyyyMMdd'); // 📊 thứ Hai: tin content tuần (insight.js insWeekly) cho Quản trị, Quản lý, Marketing
    const imk = 'insm_' + fmtDate(now, 'yyyyMM'); // 🔍 mùng 1: tự tìm tension mới từ lời khách (inskill.js insMonthly, 02/12/2026)
    if (on('noi-dung') && vn.getUTCDate() === 1 && !await kvGet(x.db, imk)) { await kvSet(x.db, imk, '1', 40 * DAY); x.later((async () => { const t = await insMonthly(x); if (t) for (const u of await crmUsers(x)) if (u.active && u.tg && (u.level >= 2 || u.role === 'Marketing')) await telegramTo(x.env, u.tg, t); })().catch(e => console.error('insMonthly', e.message))); }
    if (on('noi-dung') && vn.getUTCDay() === 1 && !await kvGet(x.db, wk)) { await kvSet(x.db, wk, '1', 2 * DAY); try { const t = await insWeekly(x); for (const u of await crmUsers(x)) if (u.active && u.tg && (u.level >= 2 || u.role === 'Marketing')) await telegramTo(x.env, u.tg, t); } catch (e) { console.error('insWeekly', e.message); } }
    if (on('youtube')) x.later(ytWeekly(x).catch(e => console.error('ytWeekly', e.message))); // ▶️ thứ Hai: báo cáo YouTube (yt.js), chạy nền 1–2 phút
    if (on('youtube')) x.later(kenhMonthly(x).catch(e => console.error('kenhMonthly', e.message))); // 📺 mùng 1: lấy video nhiều view của kênh mẫu + nhắc Marketing (yt.js)
    try { await stRemind(x); } catch (e) { console.error('stRemind', e.message); } // 📗 thứ Hai: Sổ tay doanh nghiệp còn mục chưa xác nhận / quá 90 ngày → Telegram Quản trị (sotay.js)
    const gk = 'gvm_' + fmtDate(now, 'yyyyMMdd'); // ✅ 8h: danh sách việc từng người + nhóm, thứ Hai tổng kết tuần (giaoviec.js)
    if (!await kvGet(x.db, gk)) { await kvSet(x.db, gk, '1', 2 * DAY); try { await gvMorning(x); } catch (e) { console.error('gvMorning', e.message); } }
    const sk = 'sanai_m_' + fmtDate(now, 'yyyyMMdd'); // 🛒 8h: nhắc người phụ trách sàn chấm sức khoẻ shop, thứ Hai xem đối thủ (sanai.js)
    if (on('san') && !await kvGet(x.db, sk)) { await kvSet(x.db, sk, '1', 2 * DAY); try { await sanAiMorning(x, await crmUsers(x), telegramTo); } catch (e) { console.error('sanAiMorning', e.message); } }
    const pk = 'phat_' + fmtDate(now, 'yyyyMMdd'); // 🚨 8h: Phát báo giá 1 SĐT thật vượt trần (mktg.js mkPhatAlert, không AI) → Quản trị, Quản lý, Marketing
    if (on('marketing') && !await kvGet(x.db, pk)) { await kvSet(x.db, pk, '1', 2 * DAY); try { const t = mkPhatAlert(await kvJson(x.db, 'mk_snap', null)); if (t) for (const u of await crmUsers(x)) if (u.active && u.tg && mkSoOk(u)) await telegramTo(x.env, u.tg, t); } catch (e) { console.error('phat', e.message); } }
    const mk = 'mktd_' + fmtDate(now, 'yyyyMMdd'); // tin Telegram marketing buổi sáng
    if (on('marketing') && !await kvGet(x.db, mk)) { await kvSet(x.db, mk, '1', 2 * DAY); try { for (const m of await mktDailyMsgs(x, await crmUsers(x))) await telegramTo(x.env, m.tg, m.text); } catch (e) { console.error('mktDaily', e.message); } }
  }
  if (on('san') && vn.getUTCHours() === 21 && vn.getUTCMinutes() < 10) { const ek = 'sanai_e_' + fmtDate(now, 'yyyyMMdd'); if (!await kvGet(x.db, ek)) { await kvSet(x.db, ek, '1', 2 * DAY); try { await sanAiEvening(x, await crmUsers(x), telegramTo); } catch (e) { console.error('sanAiEvening', e.message); } } } // 📒 21h nhắc ghi sổ Shopee (sanai.js)
  if (on('san')) try { await shpTick(x, false); } catch (e) { console.error('shpTick', e.message); } // 🔗 Shopee chính chủ: tự lấy số 30 phút / lần khi đã nối (sanshp.js)
  if (vn.getUTCHours() >= 8 && vn.getUTCHours() <= 20) { // 💼 ngoài 7h30: đọc lại file kế toán 3 tiếng / lần (gói Workers $5 đủ sức, đọc ~70ms)
    const L = await kvJson(x.db, 'kt_link', null);
    if (L && L.link && now - (L.last || 0) > 3 * 3600e3 && now - (L.errAt || 0) > 3 * 3600e3) { try { await finSync(x); } catch (e) { console.error('finSync', e.message); } }
  }
  try { await dutyTick(x, telegramUser); } catch (e) { console.error('dutyTick', e.message); }
  if (on('fanpage')) try { await qcRetryTick(x); } catch (e) { console.error('qcRetry', e.message); } // 📝 ghi bù số trợ lý Fanpage chưa vào được file số QC (sync.js qcBotQueue)
  const ads = await adsCfg(x);
  if (on('marketing') && ads && ads.auto) await adsRun(x, false);
  const lastAuto = Number(await kvGet(x.db, 'auto_tick_last') || 0);
  if (now - lastAuto > 25 * 60e3 && vn.getUTCHours() >= 7 && vn.getUTCHours() <= 21) {
    await kvSet(x.db, 'auto_tick_last', String(now));
    if (on('file-sale')) try { if (await srcAutoTick(x)) await kvSet(x.db, 'auto_tick_last', String(now - 20 * 60e3)); } catch (e) { console.error('srcAutoTick', e.message); } // chưa hết sheet → 10 phút sau làm tiếp
    const lastUni = Number(await kvGet(x.db, 'unify_last') || 0); // gộp tên đọc hết các bảng → 6 tiếng 1 lần là đủ
    if (now - lastUni > 6 * 3600e3) { await kvSet(x.db, 'unify_last', String(now)); try { await unifyNames(x); } catch (e) { console.error('unifyNames', e.message); } try { await unifyProducts(x); } catch (e) { console.error('unifyProducts', e.message); } }
    try { await fixAdsLeads(x); } catch (e) { console.error('fixAdsLeads', e.message); } // 1 lần: khách hỏi ngày tương lai / file QC đã có số tiền đơn
    try { await autoCloseLeads(x, null); } catch (e) { console.error('autoCloseLeads', e.message); } // quét bù khách hỏi đã có đơn (25 phút 1 lần)
    try { await poolTick(x); } catch (e) { console.error('poolTick', e.message); } // 🧺 số công ty giao quá N ngày chưa chốt → báo trước 1 ngày rồi về Kho chung
    try { await ownTick(x); } catch (e) { console.error('ownTick', e.message); } // 🙋 khách mới có đơn đầu: sale tự mang về? → hoa hồng payplan.own % (6% từ 13/11/2026) trong 6 tháng, báo sale
  }
  try { await hrTick(x, await crmUsers(x)); } catch (e) { console.error('hrTick', e.message); } // 🧑‍💼 AI đọc CV ứng viên mới (≤ 3 hồ sơ / lượt), báo Quản trị; dọn hồ sơ quá 12 tháng (hr.js)
  try { await snhTick(x); } catch (e) { console.error('snhTick', e.message); } // 🎂 sinh nhật nhân sự: ngày 25 báo tháng sau, báo trước 3 ngày (Trưởng ban đời sống + Quản lý)
  try { await gvTick(x); } catch (e) { console.error('gvTick', e.message); } // ✅ việc sắp tới hạn / quá hạn → nhắc qua bot giao việc
  if (on('phong-ai')) try { await pmTick(x); } catch (e) { console.error('pmTick', e.message); } // 📣 việc Phòng Marketing AI chờ mà Mac của Lành tắt > 1 tiếng → báo anh 1 lần
  try { await tbTick(x); } catch (e) { console.error('tbTick', e.message); } // 📢 thông báo hẹn giờ tới giờ hiện → gửi Telegram (thongbao.js)
  if (on('san')) try { await sanSheetTick(x); } catch (e) { console.error('sanSheet', e.message); } // Google Sheet báo cáo sàn, 30 phút/lần
  try { await fixBestTiepNhan(x); } catch (e) { console.error('fixBestTiepNhan', e.message); } // 1 lần 14/11/2026: trả 7 đơn bị đọc nhầm Đã giao (Best "Tiếp nhận đơn hàng thành công")
  if (on('file-sale')) try { await wbTick(x); } catch (e) { console.error('wbTick', e.message); } // ghi ngược vào file sale (hàng trống: 1 câu đọc theo chỉ mục)
  try { await khoTick(x); } catch (e) { console.error('khoTick', e.message); } // 📦 trừ kho theo đơn vừa đổi, báo ngay khi sản phẩm chạm mức cần đặt
  if (!await kvGet(x.db, 'cus_src_v2')) { await kvSet(x.db, 'cus_src_v2', '1'); await kvSet(x.db, 'recalc_all', '1'); } // 12/10/2026: tính lại Nguồn khách cho mọi khách (custSource)
  if (!await kvGet(x.db, 'fam_v2')) { await kvSet(x.db, 'fam_v2', '1'); await kvSet(x.db, 'recalc_all', '1'); } // 11/11/2026: khách quen sản phẩm bỏ giới hạn 180 ngày → tính lại mọi khách 1 lần
  if (await kvGet(x.db, 'recalc_all') === '1') { await kvSet(x.db, 'recalc_all', '0'); try { await recalcAll(x); } catch (e) { console.error('recalcAll', e.message); } } // 1 lần sau khi thêm cột ngày nhận / đơn hoàn / khách quen
  try { await backfillCustomerExtras(x); } catch (e) { console.error('backfill', e.message); } // 1 lần: Zalo / cộng đồng / ngày sinh từ Sheet cũ
  if (on('marketing')) try { await mktTick(x); } catch (e) { console.error('mktTick', e.message); } // chi phí Facebook Ads: 3 tiếng 1 lần
  if (on('noi-dung') && Date.now() - Number(await kvGet(x.db, 'sc_auto_at') || 0) > 3 * 3600e3) { await kvSet(x.db, 'sc_auto_at', String(Date.now()), 2 * DAY); x.later((async () => { // 🤖 tự chấm quảng cáo mới + tự lấy kết quả (score.js scoreAuto, 26/11/2026)
    for (const r of await scoreAuto(x, mktAdText)) {
      const L = { ok: '🟢', sua: '🟡', lai: '🔴', luat: '⛔' }[r.v] || '•', t = '<b>🧪 Đã tự chấm quảng cáo mới</b>\n' + esc(r.camp) + '\n' + L + ' <b>' + r.score + '/100</b>' + (r.v === 'luat' ? ' · có chữ dễ phạm luật quảng cáo' : '') + (r.top ? '\n👉 Sửa trước: ' + esc(r.top) : '') + (r.video ? '\n(Máy mới đọc chữ + ảnh bìa, chưa xem video)' : '') + '\n\nXem chi tiết: CRM → 🎯 Insight & nội dung → 🧪 Chấm bài\n' + CRM_URL;
      for (const u of await crmUsers(x)) if (u.active && u.tg && (u.level >= 3 || u.role === 'Marketing')) await telegramTo(x.env, u.tg, t);
    }
  })().catch(e => console.error('scoreAuto', e.message))); }
  if (on('noi-dung')) x.later(spRepurposeTick(x).catch(e => console.error('spRepurposeTick', e.message)));
  if (on('noi-dung')) x.later(spFillTick(x).catch(e => console.error('spFillTick', e.message))); // 🗂 viết dần kho bài cho sale (spf_fill, 23/11/2026) // ♻️ bài web / nhóm Zalo → bài FB cá nhân + tin Zalo cho sale (13/11/2026)
  if (on('noi-dung')) x.later(vqTick(x).catch(e => console.error('vqTick', e.message))); // 🗣 9h mỗi ngày: gom lời khách nguyên văn vào kho + AI phân loại (voc.js)
  if (on('bai-web')) x.later(blogTick(x)); // 📝 trợ lý viết bài web (blog.js): viết nháp trước 1 ngày, đăng bài đã duyệt đúng giờ. Chạy song song vì 1 bài mất 2–5 phút, không để chậm các việc khác
  if (!x.env.OFF && !x.env.DEMO) try { await zValueMig(x); } catch (e) { console.error('zValueMig', e.message); } // 🎁 24/12/2026: soạn lại 1 lần các bài Zalo AI đã viết sẵn theo cách cũ
  if (!x.env.OFF && !x.env.DEMO) try { await zFix1(x); } catch (e) { console.error('zFix1', e.message); } // ✍️ 24/12/2026: thay 1 lần câu chữ 3 bài
  if (on('tro-ly-zalo')) try { await zbotTick(x); } catch (e) { console.error('zbotTick', e.message); } // 🤖 trợ lý Zalo: soạn bài đăng nhóm trước 3 ngày (cfg.lead), 📋 tự lập / nhắc duyệt kế hoạch chủ đề, báo khi mất kết nối
  if (on('zalo-sale')) try { await zsaleTick(x); } catch (e) { console.error('zsaleTick', e.message); } // 👀 Zalo của sale: báo khách chưa được trả lời, báo người đọc mất kết nối, dọn tin cũ
  try { await aiTick(x); } catch (e) { console.error('aiTick', e.message); } // 💳 tiền AI ước tính sắp hết → nhắc Telegram (aiuse.js)
  if (on('fanpage')) try { await flTick(x); } catch (e) { console.error('flTick', e.message); } // 📋 quét biểu mẫu Facebook → CRM + 📡 báo kết quả về Facebook (fblead.js)
  if (on('youtube')) try { await ytcTick(x); } catch (e) { console.error('ytcTick', e.message); }
  if (on('tiktok')) try { await ttcTick(x); } catch (e) { console.error('ttcTick', e.message); } // 🎵 trợ lý TikTok: đọc bình luận mới, AI soạn trả lời (ttc.js) // ▶️ trợ lý YouTube: đọc bình luận mới, AI soạn trả lời (ytc.js)
  if (on('fanpage')) try { await fpTick(x); } catch (e) { console.error('fpTick', e.message); } // 📘 trợ lý Fanpage: nhắc khách chưa để số, đăng bài tới giờ, soạn bài trước
  const last = Number(await kvGet(x.db, 'mirror_last') || 0);
  if (on('file-sale') && now - last > 6 * 3600e3 - 5 * 60e3) { try { // đọc toàn bộ dữ liệu → 6 tiếng 1 lần
     await mirror(x); } catch (e) { console.error('mirror', e.message); await kvSet(x.db, 'mirror_last', String(now)); await kvSet(x.db, 'mirror_err', fmtDate(now, 'HH:mm dd/MM') + ': ' + String(e.message).slice(0, 300)); } } // lỗi thì 6 tiếng sau mới thử lại (mỗi lần thử đọc hết dữ liệu)
}
