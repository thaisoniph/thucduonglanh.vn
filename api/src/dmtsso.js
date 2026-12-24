/* ================================================================ 📊 Số nhanh cho Bàn làm việc cá nhân của anh Sơn (toi.dinhminhthaison.com)
 * 13/12/2026, anh Sơn duyệt: "Bàn làm việc hiển thị nhanh doanh thu từ đầu tháng / hôm nay" (sách Tuần làm việc 4 giờ: chỉ nhìn vài số chính).
 * GET /dmts-so, header Authorization: Bearer <secret DMTS_SO_KEY> (đặt bằng wrangler secret, KHÔNG ghi vào repo công khai).
 * Chỉ trả các con số tổng, không có tên / số điện thoại khách. Doanh số = cách tính của Tổng quan CRM / ask.js:
 * văn phòng = SUM(total) đơn không huỷ / hoàn theo thời điểm lên đơn (time) + sàn = SUM(gmv - refund) san_orders state 'ok' theo day. */
import { first, kvJson, startOfDay, monthStartVN, TZ_MS, DAY } from './lib.js';
import { GOAL_KEYS } from './san.js';
import { plMtd } from './fin.js';
import { cfWeek } from './cfweb.js';

const VOID = "status NOT LIKE '%uỷ%' AND status NOT LIKE '%ủy%' AND status NOT LIKE '%oàn%'"; // như crm.js (Huỷ / Hoàn / Đang chuyển hoàn)
const ymd = t => new Date(t + TZ_MS).toISOString().slice(0, 10);

// so sánh không lộ thời gian (chống dò mã từng ký tự)
function same(a, b) { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export async function dmtsSo(x, req, now = Date.now()) {
  const key = x.env.DMTS_SO_KEY, tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const res = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (!key || !same(tok, key)) return res({ ok: false, error: 'unauthorized' }, 401);
  const d0 = startOfDay(now), m0 = monthStartVN(now), dDay = ymd(now), mDay = ymd(m0);
  const off = async from => first(x.db, `SELECT COALESCE(SUM(total), 0) AS s, COUNT(*) AS n FROM orders WHERE time >= ? AND ${VOID}`, from);
  const san = async from => { try { return await first(x.db, "SELECT COALESCE(SUM(gmv - refund), 0) AS s, COUNT(*) AS n FROM san_orders WHERE state = 'ok' AND day >= ? AND day <= ?", from, dDay); } catch (e) { return null; } }; // chưa có bảng sàn
  const [oD, oM, sD, sM] = await Promise.all([off(d0), off(m0), san(dDay), san(mDay)]);
  const pack = (o, s) => ({ ds: (o.s || 0) + (s ? s.s || 0 : 0), n: (o.n || 0) + (s ? s.n || 0 : 0), vp: o.s || 0, san: s ? s.s || 0 : null });
  // sàn nhập theo file / Sheet nên thường trễ 1–2 ngày: báo ngày có số sàn mới nhất
  let sanLast = ''; try { const r = await first(x.db, "SELECT MAX(day) AS d FROM san_orders WHERE state = 'ok'"); sanLast = (r && r.d) || ''; } catch (e) { }
  // 16/12/2026, anh Sơn duyệt: "chỗ nào có doanh số thì ghi lãi đến tháng này + so với cùng kỳ tháng trước".
  // prev = cùng kỳ tháng trước: ngày 1 → cùng ngày tháng trước (tháng trước ngắn hơn thì tới hết tháng). Phần sàn chỉ so tới đúng ngày có số sàn tháng này (sàn nhập trễ) để so công bằng.
  const D = +dDay.slice(8, 10), pm0 = monthStartVN(m0 - 1), dd = Math.min(D, Math.round((m0 - pm0) / DAY)), pEnd = pm0 + dd * DAY, pTo = ymd(pEnd - 1);
  const sd = !sanLast || sanLast >= dDay ? dd : sanLast >= mDay ? Math.min(dd, +sanLast.slice(8, 10)) : 0;
  const [oP, sP] = await Promise.all([
    first(x.db, `SELECT COALESCE(SUM(total), 0) AS s, COUNT(*) AS n FROM orders WHERE time >= ? AND time < ? AND ${VOID}`, pm0, pEnd),
    sd ? (async () => { try { return await first(x.db, "SELECT COALESCE(SUM(gmv - refund), 0) AS s, COUNT(*) AS n FROM san_orders WHERE state = 'ok' AND day >= ? AND day <= ?", ymd(pm0), ymd(pm0 + (sd - 1) * DAY)); } catch (e) { return null; } })() : null]);
  // pl = lãi tạm tính từ đầu tháng tới hết hôm qua, đúng số dòng "Từ đầu tháng" tin Tài chính 8h (fin.js plMtd); chưa có số kế toán thì không gửi
  const p = await plMtd(x, now).catch(e => { console.error('dmts-so pl', e && e.message); return null; });
  const pl = p ? { profit: p.profit, open: true, to: p.to, note: 'đến ' + +p.to.slice(8, 10) + '/' + +p.to.slice(5, 7) + ', chưa tính sàn' } : null;
  // ket = chỗ đang kẹt (24/12/2026, anh Sơn duyệt "Thêm vào 2 CRM"): chỉ đếm, không đổi đơn hay khách nào. Lỗi thì null, ô bên kia tự ẩn dòng, doanh số vẫn có.
  // don = đơn Mới / Đã xác nhận mà CRM chưa ghi đã gửi (chưa có mã vận đơn, chưa bấm Đã gửi); don3 = trong đó lên đơn quá 3 ngày;
  // khach = khách 'Mới hỏi' chưa có sale phụ trách (như tin 🚨 chưa có sale nhận, nhưng không giới hạn 3 ngày); khach30 = trong đó hỏi trong 30 ngày qua.
  const [kO, kL] = await Promise.all([
    first(x.db, "SELECT COUNT(*) AS n, COALESCE(SUM(time < ?), 0) AS n3 FROM orders WHERE status IN ('Mới', 'Đã xác nhận') AND COALESCE(tracking, '') = '' AND ship_at IS NULL AND received_at IS NULL", now - 3 * DAY),
    first(x.db, "SELECT COUNT(*) AS n, COALESCE(SUM(time >= ?), 0) AS n30 FROM leads WHERE status = 'Mới hỏi' AND COALESCE(owner, '') = ''", now - 30 * DAY),
  ]).catch(e => { console.error('dmts-so ket', e && e.message); return []; });
  const ket = kO && kL ? { don: kO.n || 0, don3: kO.n3 || 0, khach: kL.n || 0, khach30: kL.n30 || 0 } : null;
  // goal = mục tiêu doanh số tháng này của cả công ty (24/12/2026: mục tiêu đặt ở CRM, Bàn làm việc chỉ hiện lại). Đúng cách cộng của Tổng quan → 🎯 Đặt mục tiêu
  // (crm/app.js goalRows): kv san_targets từng mảng; ô Sale để trống thì = tổng mục tiêu các nhân viên (bảng targets). Chưa đặt gì hoặc lỗi thì null. Chỉ đọc.
  const goal = await (async () => {
    const m = dDay.slice(0, 7), T = (await kvJson(x.db, 'san_targets', {}) || {})[m] || {}, ppl = await first(x.db, 'SELECT COALESCE(SUM(amount), 0) AS s FROM targets WHERE month = ?', m);
    const v = GOAL_KEYS.reduce((s, k) => s + (Number(T[k]) || (k === 'Sale' ? (ppl && ppl.s) || 0 : 0)), 0); return v > 0 ? { v, m } : null;
  })().catch(e => { console.error('dmts-so goal', e && e.message); return null; });
  // web = lượt vào website 7 ngày qua so 7 ngày trước + khách để lại số + 1 gợi ý (24/12/2026, số nằm ở khối 🌐 Website của CRM, Bàn làm việc chỉ hiện lại). Chỉ đọc, chỉ số đếm.
  // Chờ tối đa 2,5 giây để doanh số không bị trễ theo; lần sau có sẵn bản lưu tạm.
  const wk = cfWeek(x, false, now), web = await Promise.race([wk, new Promise(ok => setTimeout(() => ok({ cho: 1 }), 2500))]); if (web && web.cho && x.later) x.later(wk);
  return res({ ok: true, day: dDay, t: now, today: pack(oD, sD), month: pack(oM, sM), sanLast, prev: Object.assign(pack(oP, sP), { to: pTo }), pl, ket, goal, web });
}
