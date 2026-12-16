// 🧮 Ngân sách marketing tối đa + giá trần 1 data, máy tự tính từ mục tiêu (16/12/2026, anh Sơn).
// Chuỗi tính (anh chốt qua cuộc gọi 16/12):
//   mục tiêu doanh thu tháng (tổng mục tiêu sale văn phòng) − tiền khách cũ mua lại (theo số thật tháng gần nhất) = tiền khách mới cần
//   → × % chi phí marketing tối đa (anh đặt, mặc định = mức đèn xanh quảng cáo) = NGÂN SÁCH TỐI ĐA tháng (marketing chỉ chạy trong số này)
//   → số data (SĐT) cần = tiền khách mới từ quảng cáo ÷ đơn đầu trung bình ÷ tỷ lệ chốt thật của sale (saleToMkt, mktv.js)
//   → GIÁ TRẦN 1 data = phần ngân sách của tiền khách mới từ quảng cáo ÷ số data cần = đơn đầu TB × tỷ lệ chốt × %.
//   Giá tốt 1 data = 80% giá trần (rẻ hơn trần 1/5 → nên tăng tiền).
// Hàm thuần, không đọc D1: dùng chung cho máy chủ (mktv.js budgetOf, mktg.js mkSnapBuild) và test (scripts/test-mkcap.mjs).
// Thiếu số thì trả null ở phần đó → CRM dùng lại ô nhập tay (Cài đặt → 📊 Mức tốt chỉ số quảng cáo, 💰 Ngân sách) làm dự phòng.

export const CAP_GOOD = 0.8;
const r1e5 = v => Math.round(v / 1e5) * 1e5, r1e3 = v => Math.round(v / 1e3) * 1e3;

/** fs = kết quả saleToMkt(tháng) · pct = % chi phí marketing tối đa / tiền khách mới.
 *  → { pct, saleT, oldRev, newRev, budget, adRev, aov, cr, needData, sdtMax, sdt, miss: [lý do thiếu] } */
export function mkCapCalc(fs, pct) {
  pct = Math.min(100, Math.max(0, Number(pct) || 0));
  const out = { pct, saleT: 0, oldRev: null, newRev: null, budget: null, adRev: null, aov: null, cr: null, needData: null, sdtMax: null, sdt: null, miss: [] };
  if (!pct) { out.miss.push('chưa đặt % chi phí marketing tối đa'); return out; }
  if (!fs || !fs.saleT) { out.miss.push('sale chưa đặt mục tiêu tháng'); return out; }
  out.saleT = fs.saleT; out.oldRev = fs.old ? fs.old.need : null; out.newRev = fs.needRev;
  if (fs.needRev === null || fs.needRev === undefined) { out.miss.push('chưa đủ số tháng trước để tách khách cũ / khách mới'); return out; }
  out.budget = r1e5(fs.needRev * pct / 100);
  out.adRev = fs.needAdRev; out.aov = fs.aov || null; out.cr = fs.cr; out.needData = fs.needData;
  if (!fs.aov) out.miss.push('chưa đủ 5 khách mới từ quảng cáo (3 tháng) để tính đơn đầu trung bình');
  if (fs.cr === null || fs.cr === undefined) out.miss.push('chưa đủ 20 số quảng cáo (3 tháng) để tính tỷ lệ chốt');
  if (fs.aov && fs.cr) { out.sdtMax = r1e3(fs.aov * fs.cr / 100 * pct / 100); out.sdt = r1e3(out.sdtMax * CAP_GOOD); }
  return out;
}

/** Ngân sách đang dùng: máy tính được thì lấy số máy, không thì số Quản trị gõ tay. */
export function mkCapBudget(cap, manual) {
  const m = Math.max(0, Math.round(Number(manual) || 0));
  return cap && cap.budget ? { amt: cap.budget, auto: 1, man: m } : { amt: m, auto: 0, man: m };
}

/** Đèn giá 1 data: ≤ giá tốt 🟢 (tăng tiền được) · ≤ trần 🟠 (giữ) · > trần 🔴 (giảm tiền). */
export function mkCapLv(cps, sdt, sdtMax) {
  if (!cps || !sdtMax) return '';
  return cps <= (sdt || sdtMax * CAP_GOOD) ? 'ok' : cps <= sdtMax ? 'mid' : 'bad';
}
