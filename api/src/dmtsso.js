/* ================================================================ 📊 Số nhanh cho Bàn làm việc cá nhân của anh Sơn (toi.dinhminhthaison.com)
 * 13/12/2026, anh Sơn duyệt: "Bàn làm việc hiển thị nhanh doanh thu từ đầu tháng / hôm nay" (sách Tuần làm việc 4 giờ: chỉ nhìn vài số chính).
 * GET /dmts-so, header Authorization: Bearer <secret DMTS_SO_KEY> (đặt bằng wrangler secret, KHÔNG ghi vào repo công khai).
 * Chỉ trả 4 con số tổng, không có tên / số điện thoại khách. Doanh số = cách tính của Tổng quan CRM / ask.js:
 * văn phòng = SUM(total) đơn không huỷ / hoàn theo thời điểm lên đơn (time) + sàn = SUM(gmv - refund) san_orders state 'ok' theo day. */
import { first, startOfDay, monthStartVN, TZ_MS } from './lib.js';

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
  return res({ ok: true, day: dDay, t: now, today: pack(oD, sD), month: pack(oM, sM), sanLast });
}
