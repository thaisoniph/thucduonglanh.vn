/* ================================================================ ⇄ Chuyển qua lại giữa 2 CRM (Thực Dưỡng Lành ⇄ Việt An), 16/12/2026, anh Sơn duyệt
 * Cùng nhân sự dùng cả 2 CRM (2 tên miền, 2 máy chủ, 2 D1 riêng). Nút "⇄ CRM bên kia" ở đầu trang, chỉ hiện với người có tài khoản ở CẢ HAI bên.
 * Bấm nút → sang bên kia đã đăng nhập sẵn, không phải nhập mã email lần nữa.
 *
 * Không cần mã bí mật dùng chung: bên A tạo vé ngẫu nhiên 1 lần (kv, 2 phút) gắn email người bấm; bên B nhận vé từ trình duyệt rồi
 * TỰ HỎI LẠI máy chủ A (địa chỉ cố định trong biến PARTNER_API, HTTPS) xem vé đó của ai. Vé dùng xong là xoá. Không ai đoán / làm giả được vé.
 * Biến môi trường (wrangler [vars], mỗi công ty 1 bộ): PARTNER_API (máy chủ bên kia, …/api), PARTNER_URL (trang CRM bên kia), PARTNER_NAME (chữ trên nút).
 * Thiếu biến → không có nút, mọi lệnh xc_ trả "chưa bật". Bản xem thử (DEMO) không bật.
 * 25/12/2026: trong ứng dụng điện thoại, bản CRM bên kia nằm sẵn ở thư mục con cùng tên miền (build.py build_crm, crm/app.js XB) → máy chủ này nhận thêm lệnh từ tên miền CRM bên kia (xcOrigin).
 * Lệnh: xc_peer (có nút không), xc_go (lấy link sang), xc_in (bên nhận đổi vé lấy phiên), xc_check / xc_has (2 máy chủ hỏi nhau, không cần đăng nhập). */
import { first, kvGet, kvSet, randHex } from './lib.js';

const TTL = 120e3, HAS_TTL = 12 * 3600e3, NO_TTL = 1800e3; // có tài khoản: nhớ 12 tiếng · chưa có: 30 phút (đang thêm tài khoản thì nút hiện sớm)
const on = env => !!(env && env.PARTNER_API && env.PARTNER_URL && !env.DEMO);
const tk = t => /^[a-f0-9]{64}$/.test(String(t || '')) ? String(t) : '';

/** Tạo vé 1 lần. k = 'l' (đăng nhập) | 'p' (chỉ hỏi bên kia có tài khoản không). */
async function mkTicket(x, email, k) { const t = randHex(32); await kvSet(x.db, 'xct_' + t, JSON.stringify({ e: email, k }), TTL); return t; }
/** Lấy vé và xoá luôn trong 1 câu lệnh (không dùng lại được, kể cả gửi 2 lần cùng lúc). */
async function takeTicket(x, t) {
  if (!tk(t)) return null;
  const r = await first(x.db, 'DELETE FROM kv WHERE k = ? RETURNING v, exp', 'xct_' + t);
  if (!r || (r.exp && r.exp < Date.now())) return null;
  try { return JSON.parse(r.v); } catch (e) { return null; }
}
async function callPeer(x, d, ms = 4000) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(x.env.PARTNER_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ type: 'crm' }, d)), signal: ac.signal });
    return await r.json();
  } catch (e) { return null; } finally { clearTimeout(tm); }
}

/** Máy chủ bên kia hỏi: vé này của ai? (không cần đăng nhập; vé chỉ dùng được 1 lần) */
export async function xcCheck(x, d) {
  if (!on(x.env)) return { ok: false, error: 'off' };
  const v = await takeTicket(x, d.t);
  return v ? { ok: true, email: v.e, k: v.k } : { ok: false, error: 'Vé hết hạn hoặc đã dùng.' };
}
/** Máy chủ bên kia hỏi: người cầm vé 'p' có tài khoản đang dùng ở bên mình không? (tự hỏi lại bên kia để biết email) */
export async function xcHas(x, d, loginUser) {
  if (!on(x.env) || !tk(d.t)) return { ok: false, error: 'off' };
  const j = await callPeer(x, { action: 'xc_check', t: d.t });
  if (!j || !j.ok || j.k !== 'p') return { ok: false, error: 'Vé không hợp lệ.' };
  const u = await loginUser(x, j.email);
  return { ok: true, has: !!u };
}
/** Có hiện nút không: người này có tài khoản ở bên kia? Nhớ 12 tiếng nếu có, 30 phút nếu chưa có. */
export async function xcPeer(x, u) {
  if (!on(x.env) || u.viewAs) return { ok: true };
  const ck = 'xch_' + u.email, c = await kvGet(x.db, ck);
  let has = c === '1';
  if (c == null) {
    const t = await mkTicket(x, u.email, 'p'), j = await callPeer(x, { action: 'xc_has', t });
    if (!j || !j.ok) return { ok: true }; // bên kia không trả lời: lần sau hỏi lại, không nhớ
    has = !!j.has; await kvSet(x.db, ck, has ? '1' : '0', has ? HAS_TTL : NO_TTL);
  }
  return has ? { ok: true, name: x.env.PARTNER_NAME || 'CRM bên kia', url: x.env.PARTNER_URL } : { ok: true };
}
/** Bấm nút: tạo vé đăng nhập, trả link sang bên kia (#xc=<vé>, phần sau # không gửi lên máy chủ nào). */
export async function xcGo(x, u) {
  if (!on(x.env)) return { ok: false, error: 'Chưa bật chuyển sang CRM bên kia.' };
  if (u.viewAs) return { ok: false, error: '👁 Đang xem như nhân sự, không chuyển được.' };
  const t = await mkTicket(x, u.email, 'l');
  return { ok: true, url: String(x.env.PARTNER_URL).replace(/\/+$/, '') + '/#xc=' + t };
}
/** Bên nhận: đổi vé lấy phiên đăng nhập 30 ngày như nhập mã email. */
export async function xcIn(x, d, loginUser, newSession, pub) {
  if (!on(x.env) || !tk(d.t)) return { ok: false, error: 'Link chuyển CRM không hợp lệ. Bạn đăng nhập bằng email nhé.' };
  const j = await callPeer(x, { action: 'xc_check', t: d.t }, 6000);
  if (!j || !j.ok || j.k !== 'l' || !j.email) return { ok: false, error: 'Link chuyển CRM đã hết hạn (2 phút). Bạn quay lại bấm nút lần nữa, hoặc đăng nhập bằng email.' };
  const email = String(j.email).trim().toLowerCase(), u = await loginUser(x, email);
  if (!u) { return { ok: false, error: 'Email ' + email + ' chưa được cấp quyền vào CRM này. Bạn nhắn quản trị thêm email ở Cài đặt → Nhân sự nhé.' }; }
  // đang đăng nhập sẵn đúng người này ở đây (cùng máy) → giữ phiên cũ, không tạo thêm phiên mỗi lần chuyển
  const keep = tk(d.keep), old = keep ? await first(x.db, 'SELECT email FROM sessions WHERE token = ? AND exp > ?', keep, Date.now()) : null;
  const token = old && String(old.email).toLowerCase() === email ? keep : await newSession(x, email);
  return { ok: true, token, user: pub(u), xc: x.env.PARTNER_NAME || 'CRM bên kia' }; // xc: tên bên vừa rời, để CRM hiện thanh chuyển ngay, không phải hỏi lại
}
/** Tên miền CRM của bên kia (crm. quantri. kinhdoanh. kho. ketoan. mkt. hr.) gọi được máy chủ này: bản CRM của mình nằm sẵn trong ứng dụng bên kia (thư mục con, 25/12/2026).
 *  Chỉ các địa chỉ CRM của đúng công ty khai ở PARTNER_URL, không gồm web bán hàng. Mọi lệnh vẫn cần mã phiên của CRM này như thường. */
export function xcOrigin(env, origin) {
  if (!on(env)) return false;
  const d = (String(env.PARTNER_URL).match(/^https:\/\/crm\.([a-z0-9-]+(?:\.[a-z0-9-]+)+)\/*$/) || [])[1], h = (String(origin || '').match(/^https:\/\/(crm|quantri|kinhdoanh|kho|ketoan|mkt|hr)\.([a-z0-9.-]+)$/) || [])[2];
  return !!d && h === d;
}
export const XC_FREE = { xc_check: 1, xc_has: 1, xc_in: 1 }; // gọi được khi chưa đăng nhập
