/* ================================================================ 🔤 Mã nhân sự trong mã đơn (24/12/2026, anh Sơn, CRM Việt An)
 * Mã đơn = <V nếu Viettel Post><mã người lên đơn><ddMMyy>-<số thứ tự trong ngày>, vd Lng241226-03. Mỗi người 1 mã 3 chữ, kiểu quen bên Thực Dưỡng Lành
 * (codePre: Lương → Lng). Trùng mã người khác thì thêm chữ đầu của tên đệm: Hồng Phương → HPg (Phg đã có người), vẫn trùng thì HPhg, rồi thêm chữ B, C…
 * Mã cấp xong ghi vào users.prefix (ô Tiền tố ở Cài đặt → Nhân sự) nên KHÔNG đổi nữa: người có trước giữ mã, người vào sau mới phải thêm chữ. Tài khoản khoá vẫn giữ mã.
 * Bật bằng biến CODE_NAME = "tat" trong wrangler (chỉ Việt An); CODE_PIN = "Tên=Mã, …" chọn trước mã cho vài người. Không đặt (Thực Dưỡng Lành):
 * codePre như cũ, không cấp mã, không chặn trùng. */
import { codePre, run, all, kvGet, kvSet } from './lib.js';

export const codeOn = env => !!env && env.CODE_NAME === 'tat';
const words = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').split(/[^A-Za-z0-9]+/).filter(Boolean).map(t => t.charAt(0).toUpperCase() + t.slice(1));
const pins = env => Object.fromEntries(String(env.CODE_PIN || '').normalize('NFC').split(',').map(t => t.split('=').map(v => v.trim())).filter(t => t[0] && t[1]));
/** 2 mã dễ lẫn: giống nhau không kể hoa thường, hoặc chỉ khác chữ V ở đầu (đơn Viettel Post của An là "VAn…", đọc giống mã của Văn). */
export const codeClash = (a, b) => { a = String(a).toLowerCase(); b = String(b).toLowerCase(); return a === b || 'v' + a === b || a === 'v' + b; };
/** Mã cho những người chưa có (prefix trống): trả { email: mã }. list = mọi tài khoản, cả đang khoá; ai đứng trước được chọn trước. */
export function giveCodes(env, list) {
  const taken = list.map(u => u.prefix).filter(Boolean), out = {}, free = c => c && !taken.some(t => codeClash(t, c)), P = pins(env), put = (u, c) => { taken.push(c); out[u.email] = c; };
  const need = list.filter(u => !u.prefix), pin = u => P[String(u.name || '').normalize('NFC').trim()];
  need.forEach(u => { if (free(pin(u))) put(u, pin(u)); });
  need.filter(u => !out[u.email]).forEach(u => {
    const s = codePre(u.name), m = (words(u.name).slice(-2, -1)[0] || '').charAt(0), cand = m ? [s, m + s.charAt(0) + s.slice(-1), m + s] : [s];
    put(u, cand.find(free) || 'BCDEFGHIKLMNOPQRSTUXYZ'.split('').map(k => s + k).find(free) || s);
  });
  return out;
}
/** Gắn u.pre0 = mã tự đặt khi ô Tiền tố trống (dùng trong usersFrom). */
export function setPre0(env, list) { const m = codeOn(env) ? giveCodes(env, list) : null; list.forEach(u => { u.pre0 = m ? m[u.email] || '' : codePre(u.name); }); }
/** Ghi cố định mã cho người chưa có, để sau này thêm người trùng tên không làm đổi mã cũ. */
export async function fixCodes(x, list) {
  if (!codeOn(x.env)) return;
  for (const u of list) if (!u.prefix && u.pre0) { await run(x.db, "UPDATE users SET prefix = ? WHERE email = ? AND coalesce(prefix, '') = ''", u.pre0, u.email); u.prefix = u.pre0; }
}
/** Chạy 1 lần (kv ma_don_tat): bản chiều 24/12/2026 có thể đã ghi mã cả tên (Luong, ThuThuy) vào ô Tiền tố → thay bằng mã viết tắt, ghi cố định cho mọi người. Mã người dùng tự gõ khác kiểu đó thì giữ. */
let migOk = false;
export async function codeMig(x) {
  if (migOk || !codeOn(x.env)) return;
  if (!(await kvGet(x.db, 'ma_don_tat'))) {
    const list = await all(x.db, 'SELECT email, name, prefix FROM users ORDER BY ord, rowid');
    list.forEach(u => { const w = words(u.name); if (u.prefix && [1, 2, w.length].some(k => w.slice(-k).join('') === u.prefix)) u.prefix = ''; });
    const m = giveCodes(x.env, list);
    for (const e of Object.keys(m)) await run(x.db, 'UPDATE users SET prefix = ? WHERE email = ?', m[e], e);
    if (list.length) await kvSet(x.db, 'ma_don_tat', '1');
    x._users = null;
  }
  migOk = true;
}
/** Lưu nhân sự: người cũ giữ mã đang có, người mới được cấp mã, 2 người trùng mã → trả câu báo lỗi. rows: các dòng sắp ghi; cur: { email: tài khoản hiện tại }. */
export function codesOnSave(env, rows, cur) {
  if (!codeOn(env)) return '';
  rows.forEach(r => { const o = cur[r.email]; if (!r.prefix && o) r.prefix = o.prefix || o.pre0 || ''; });
  const m = giveCodes(env, rows); rows.forEach(r => { if (!r.prefix) r.prefix = m[r.email]; });
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < i; j++) if (codeClash(rows[i].prefix, rows[j].prefix)) return 'Mã đơn “' + rows[i].prefix + '” của ' + rows[i].name + ' dễ lẫn với mã “' + rows[j].prefix + '” của ' + rows[j].name + '. Sửa ô Tiền tố mã đơn của 1 trong 2 người rồi lưu lại.';
  return '';
}
