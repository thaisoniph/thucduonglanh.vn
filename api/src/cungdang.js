/* ================================================================ 📣 Ai đã xem, copy, đăng bài quà Tết (31/12/2026, anh Sơn hỏi "có thống kê được ai đã nhập tên xem và làm không")
 * Trang /qua-tet/cung-dang/ (build_tet_dang.py) gửi {type:'cd_ev', m: mã người, d: tối nào, a: việc, on} → bảng D1 cd_ev, mỗi (người, tối, việc) 1 dòng.
 * CRM: thẻ 📣 ở màn hình đầu của Quản lý / Quản trị (app.js cdMount), lệnh cd_view.
 * Repo công khai: ở đây chỉ có mã (băm tên, đã nằm sẵn trên trang), tên thật ghép từ tài khoản CRM lúc quản lý mở bảng. Trang không nhận lại dữ liệu của ai.
 * Kiểm trang thật: mở /qua-tet/cung-dang/?thu=1, mọi lượt ghi vào mã 'thu', không tính cho ai và không hiện trong bảng.
 * Mốc ngày + mã phải khớp data/tet-cung-dang.json: thiếu thì build.py báo lỗi (build_tet_dang.py kiem_may_chu). */
import { all, run, fmtDate } from './lib.js';
import { crmUsers } from './crm.js';

export const CD = {
  dem: ['2026-12-31', '2027-01-02', '2027-01-04', '2027-01-08'],
  het: Date.UTC(2027, 0, 15, 17), // sau 15/1/2027: thôi ghi
  nguoi: ['0c72a328039cd747', '52754f8cc953346e', '51727eeec11b13a3', 'fcc135f0d1ee3740', 'da3b5b772af7ecfd', '9e0d195b6327e013', '80aa8aaf79be466f', '2496becc19065647', '2c5c8f350a845d28', '2dbec9c12b460ab8']
};
const VIEC = { mo: 1, bai: 1, cmt: 1, anh: 1, dang: 1 }; // mở trang · copy bài · copy bình luận · lưu ảnh · báo đã đăng

/** Mã người: cùng công thức ma() trong build_tet_dang.py và trên trang. */
export async function cdMa(ten) {
  const s = String(ten || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[^a-z]/g, '');
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('qua-tet-2027|' + s)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

let ready = false;
async function schema(db) {
  if (ready) return;
  await run(db, `CREATE TABLE IF NOT EXISTS cd_ev (ma TEXT, dem TEXT, viec TEXT, n INTEGER DEFAULT 0, t0 INTEGER, t1 INTEGER, bo INTEGER DEFAULT 0, PRIMARY KEY (ma, dem, viec))`);
  ready = true;
}

/** Trang gửi về. Trả { ok } để nút "Em đã đăng" báo đúng thành công / lỗi. */
export async function cdEv(x, d, now) {
  now = now || Date.now();
  const ma = String(d.m || ''), dem = String(d.d || ''), viec = String(d.a || '');
  if (x.env.OFF || now > CD.het || (ma !== 'thu' && !CD.nguoi.includes(ma)) || !CD.dem.includes(dem) || !VIEC[viec]) return { ok: false, error: 'Chưa ghi nhận được.' };
  if (viec === 'dang' && dem > fmtDate(now, 'yyyy-MM-dd')) return { ok: false, error: 'Bài này chưa tới tối đăng.' };
  await schema(x.db);
  if (viec === 'dang' && d.on === 0) { await run(x.db, "UPDATE cd_ev SET bo = 1, t1 = ? WHERE ma = ? AND dem = ? AND viec = 'dang'", now, ma, dem); return { ok: true, on: 0 }; }
  await run(x.db, 'INSERT INTO cd_ev (ma, dem, viec, n, t0, t1) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT(ma, dem, viec) DO UPDATE SET n = n + 1, t1 = excluded.t1, bo = 0', ma, dem, viec, now, now);
  return { ok: true, on: 1 };
}

/** CRM (Quản lý trở lên): mỗi người 1 dòng, mỗi tối 1 mức: 0 chưa mở · 1 đã mở · 2 đã copy hoặc lưu ảnh · 3 đã báo đăng. */
export async function cdView(x, u, now) {
  if (u.level < 2) return { ok: false, error: 'Chỉ Quản lý / Quản trị xem được.' };
  if (x.env.OFF) return { ok: false, error: 'Tính năng này chưa bật cho công ty mình.' };
  now = now || Date.now(); await schema(x.db);
  const ten = {}; for (const v of await crmUsers(x)) if (v.active) ten[await cdMa(v.name)] = v.name;
  const ev = {}; for (const r of await all(x.db, 'SELECT ma, dem, viec, t1, bo FROM cd_ev')) if (!r.bo) ((ev[r.ma] = ev[r.ma] || {})[r.dem] = ev[r.ma][r.dem] || {})[r.viec] = r.t1;
  const muc = e => e.dang ? [3, e.dang] : e.bai || e.cmt || e.anh ? [2, Math.max(e.bai || 0, e.cmt || 0, e.anh || 0)] : e.mo ? [1, e.mo] : [0, 0];
  const rows = CD.nguoi.filter(m => ten[m]).map(m => ({ ten: ten[m], dem: CD.dem.map(k => muc((ev[m] || {})[k] || {})) }));
  return { ok: true, dem: CD.dem, nay: fmtDate(now, 'yyyy-MM-dd'), at: now, rows, thieu: CD.nguoi.length - rows.length };
}
