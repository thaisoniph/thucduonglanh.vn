/* ================================================================ 🔤 Mã nhân sự trong mã đơn (24/12/2026, anh Sơn, CRM Việt An)
 * Mã đơn = <V nếu Viettel Post><mã người lên đơn><ddMMyy>-<số thứ tự trong ngày>, vd Luong241226-03. Mỗi người 1 mã, ngắn nhất có thể, bỏ dấu:
 * chỉ tên (Luong); trùng tên với người khác thì tên đệm + tên (ThuThuy, ThiThuy); vẫn trùng thì đủ họ tên, rồi thêm chữ B, C…
 * Mã cấp xong ghi vào users.prefix (ô Tiền tố ở Cài đặt → Nhân sự) nên KHÔNG đổi nữa: người vào sau trùng tên mới phải thêm tên đệm. Tài khoản khoá vẫn giữ mã.
 * Bật bằng biến CODE_NAME = "ten" trong wrangler (chỉ Việt An). Không đặt (Thực Dưỡng Lành): codePre rút gọn 3 chữ như cũ, không cấp mã, không chặn trùng. */
import { codePre, run } from './lib.js';

export const codeOn = env => !!env && env.CODE_NAME === 'ten';
const words = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').split(/[^A-Za-z0-9]+/).filter(Boolean).map(t => t.charAt(0).toUpperCase() + t.slice(1));
const given = n => (words(n).pop() || '').toLowerCase();
/** 2 mã dễ lẫn: giống nhau không kể hoa thường, hoặc chỉ khác chữ V ở đầu (đơn Viettel Post của An là "VAn…", đọc giống mã của Văn). */
export const codeClash = (a, b) => { a = String(a).toLowerCase(); b = String(b).toLowerCase(); return a === b || 'v' + a === b || a === 'v' + b; };
/** Mã cho những người chưa có (prefix trống): trả { email: mã }. list = mọi tài khoản, cả đang khoá. */
export function giveCodes(list) {
  const taken = list.map(u => u.prefix).filter(Boolean), out = {}, free = c => c && !taken.some(t => codeClash(t, c));
  list.filter(u => !u.prefix).forEach(u => {
    const w = words(u.name), g = given(u.name), same = list.some(z => z !== u && given(z.name) === g), cut = a => a.join('').slice(0, 15);
    const cand = [cut(w.slice(-2)), cut(w)]; if (!same || w.length < 2) cand.unshift(cut(w.slice(-1)));
    let c = cand.find(free); if (!c) { const b = (cand[0] || 'NV').slice(0, 14); c = 'BCDEFGHIKLMNOPQRSTUXYZ'.split('').map(k => b + k).find(free) || b; }
    taken.push(c); out[u.email] = c;
  });
  return out;
}
/** Gắn u.pre0 = mã tự đặt khi ô Tiền tố trống (dùng trong usersFrom). */
export function setPre0(env, list) { const m = codeOn(env) ? giveCodes(list) : null; list.forEach(u => { u.pre0 = m ? m[u.email] || '' : codePre(u.name); }); }
/** Ghi cố định mã cho người chưa có, để sau này thêm người trùng tên không làm đổi mã cũ. */
export async function fixCodes(x, list) {
  if (!codeOn(x.env)) return;
  for (const u of list) if (!u.prefix && u.pre0) { await run(x.db, "UPDATE users SET prefix = ? WHERE email = ? AND coalesce(prefix, '') = ''", u.pre0, u.email); u.prefix = u.pre0; }
}
/** Lưu nhân sự: người cũ giữ mã đang có, người mới được cấp mã, 2 người trùng mã → trả câu báo lỗi. rows: các dòng sắp ghi; cur: { email: tài khoản hiện tại }. */
export function codesOnSave(env, rows, cur) {
  if (!codeOn(env)) return '';
  rows.forEach(r => { const o = cur[r.email]; if (!r.prefix && o) r.prefix = o.prefix || o.pre0 || ''; });
  const m = giveCodes(rows); rows.forEach(r => { if (!r.prefix) r.prefix = m[r.email]; });
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < i; j++) if (codeClash(rows[i].prefix, rows[j].prefix)) return 'Mã đơn “' + rows[i].prefix + '” của ' + rows[i].name + ' dễ lẫn với mã “' + rows[j].prefix + '” của ' + rows[j].name + '. Sửa ô Tiền tố mã đơn của 1 trong 2 người rồi lưu lại.';
  return '';
}
