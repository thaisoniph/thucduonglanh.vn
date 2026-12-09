// Đồng bộ dữ liệu từ file Google Sheet của sale (lên đơn, cop số, từ chối) và file số quảng cáo chung.
// Đọc bằng Google Sheets API (nhanh, không phải mở cả file như Apps Script). Nhập nhiều lần không trùng.
import { addrJoin, normPhone, esc, fmtDate, monthStartVN, nrm, isVoid, hashKey, hashKeyLegacy, all, first, run, insertMany, allIn, kvGet, kvSet, kvDel, kvJson, CRM_URL, DAY } from './lib.js';
import { sheetMeta, sheetValues, sheetBatchGet, sheetWrite, sheetAppend, a1, serialToMs, telegram } from './google.js';
import { wbKeys, wbHas, wbPending } from './wb.js';
import { adsTier, tierOf, TIER, adsDutyPool } from './salemkt.js';
import { flRegRows, adsPick } from './fblead.js';
import { mkAutoCamp, mkAutoPick, mkListSync } from './mkcamp.js';
import { addLead, ownerOf, mainPhone, phoneAlias, crmUsers, crmLog, recalc, deletedOrderIds, delMark, setCallbacks, caCfg, caOf, normLine, itemsText, shipText, ORDER_COLS, srcList, adsCfg, telegramUser, unifyNames, prodKey, canonItems } from './crm.js';

const FIELD_LABEL = { date: 'Ngày', name: 'Tên khách', phone: 'SĐT', address: 'Địa chỉ', product: 'Sản phẩm', qty: 'Số lượng', gift1: 'Quà tặng 1', gift1qty: 'SL quà 1', gift2: 'Quà tặng 2', gift2qty: 'SL quà 2',
  status: 'Trạng thái', ctype: 'Phân loại khách / ca', line: 'Dòng SP (nguồn)', code: 'Mã đơn', amount: 'Số tiền', shipText: 'Lên đơn (mô tả)', callback: 'Lịch gọi lại', note: 'Ghi chú / nhật ký', health: 'Tình trạng sức khoẻ',
  sale: 'Sale được chia', dup: 'Trùng sale', src: 'Nguồn quảng cáo', camp: 'Chiến dịch' };
const LEAD_COLS = ['id', 'time', 'name', 'phone', 'channel', 'interest', 'status', 'owner', 'last_at', 'callback', 'reason', 'note', 'order_id', 'by_name'];

export function fileIdOf(url) { const m = String(url || '').match(/\/d\/([a-zA-Z0-9_-]{20,})/) || String(url || '').match(/^([a-zA-Z0-9_-]{25,})$/); return m ? m[1] : ''; }
function colLetter(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
const isSerial = v => typeof v === 'number' && v > 20000 && v < 80000;
function cellText(v) { return String(v == null ? '' : v); }
function avgLen(S, i) { let n = 0, t = 0; S.forEach(r => { const v = r[i]; if (v !== '' && v != null) { n++; t += String(v).length; } }); return n ? t / n : 0; }
function isDateLike(v) { return /^\d{1,2}\/\d{1,2}(\/\d{2,4})?/.test(String(v || '').trim()) || /^\d{4}-\d{2}-\d{2}/.test(String(v || '').trim()); }
const pad = (r, n) => { r = (r || []).slice(0, n); while (r.length < n) r.push(''); return r; };

/* ---------- đọc giá trị trong file cũ */
function toPhone(v) { let p = String(v == null ? '' : v).split('.')[0].replace(/\D/g, ''); if (p.indexOf('84') === 0 && p.length === 11) p = '0' + p.slice(2); if (p.length === 9) p = '0' + p; return /^0\d{9,10}$/.test(p) ? p : ''; }
function toMoney(v) {
  if (typeof v === 'number') return Math.round(v);
  const s = String(v || '').toLowerCase().replace(/\s/g, '').replace(/đ|vnd/g, ''); if (!s) return 0;
  const m = s.match(/^(\d+)(?:[.,](\d+))?(tr|trieu|triệu|m|k|nghin|nghìn|ngan|ngàn)(\d*)$/); // 1tr8, 1,8tr, 800k
  if (m) { const mul = /^(k|ng)/.test(m[3]) ? 1e3 : 1e6; return Math.round(parseFloat(m[1] + '.' + (m[2] || m[4] || '0')) * mul); }
  const n = parseInt(s.replace(/\D/g, ''), 10); return isNaN(n) ? 0 : n;
}
function toQty(v) { const n = parseInt(String(v == null ? '' : v), 10); return n > 0 ? n : 0; }
const yearOf = t => new Date(t + 7 * 3600e3).getUTCFullYear();
/** Ngày trong file: số sê-ri (ô ngày thật) hoặc chữ "30/9", "30/09/2026". Trả về mili giây hoặc null. */
function toDate(v, ctx, code) {
  ctx.sw = 0;
  if (isSerial(v)) {
    let t = serialToMs(v); const d = new Date(t + 7 * 3600e3);
    if (ctx.us && d.getUTCDate() <= 12 && !codeNear(code, d.getUTCDate(), d.getUTCMonth() + 1)) { t = Date.UTC(d.getUTCFullYear(), d.getUTCDate() - 1, d.getUTCMonth() + 1) - 7 * 3600e3; ctx.sw = 1; } // file để định dạng Mỹ: gõ "7/3" bị hiểu là 3/7 → đảo lại
    if (t > Date.now() + 30 * DAY) return null; ctx.y = yearOf(t); return t; // ngày tương lai xa = gõ nhầm → bỏ dòng
  }
  const s = String(v == null ? '' : v).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (iso) { const t = new Date(iso[1] + '-' + iso[2] + '-' + iso[3] + 'T09:00:00+07:00').getTime(); if (isNaN(t)) return null; ctx.y = +iso[1]; return t; }
  const m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/); if (!m) return null;
  let y = m[3] ? (m[3].length === 2 ? 2000 + (+m[3]) : +m[3]) : ctx.y || yearOf(Date.now()); ctx.y = y;
  let t = new Date(y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) + 'T09:00:00+07:00').getTime(); if (isNaN(t)) return null;
  if (!m[3] && t > Date.now() + 2 * DAY) { t = new Date((y - 1) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) + 'T09:00:00+07:00').getTime(); ctx.y = y - 1; } // "31/12" gõ không kèm năm → năm trước
  return t;
}
/** Cột ngày của file để định dạng Mỹ (tháng/ngày)? Gõ "23/1" không thành ngày (giữ chữ), gõ "7/3" thành ngày 3/7.
 *  Dấu hiệu: có ≥ 3 ô chữ kiểu "23/1" (số đầu > 12) và gần như mọi ô ngày thật đều có ngày ≤ 12 (12/10/2026: file Chang, sheet Lên đơn). */
function usDates(vals) {
  let ser = 0, big = 0, txt = 0;
  vals.forEach(v => { if (isSerial(v)) { ser++; if (new Date(serialToMs(v) + 7 * 3600e3).getUTCDate() > 12) big++; } else { const m = String(v == null ? '' : v).trim().match(/^(\d{1,2})\/(\d{1,2})/); if (m && +m[1] > 12 && +m[2] <= 12) txt++; } });
  return ser >= 3 && txt >= 3 && big <= ser * 0.02;
}
function dateCtx(rows, m) { return { us: usDates(rows.map(r => cell(r, m, 'date'))) }; }
/** Ngày trong mã đơn: tên + ngày + tháng + số thứ tự trong ngày ("Chang090601" = 09/06 đơn 01). Tên có thể có dấu, dấu chấm, khoảng trắng
 *  ("Lương 010401", "T.THUY240701"), sau số có thể có chữ ("Chang250401A", "THU120501 - 1 GAFO 500G"). 7 chữ số: ddMM + 3 số hoặc 0 + ddMM + 2 số
 *  ("TUAN0141101"), hoặc gõ thừa số → trả mọi cách đọc hợp lệ [[ngày, tháng]]. */
const CODE_RE = /^[\p{L}.\s]{2,16}?(\d{5,8})(?!\d)/u; // 8 chữ số: mã CRM tạo từ 20/10/2026 = ddMMyy + số thứ tự (Phuong20102601)
function codeDays(code) {
  const m = String(code || '').trim().match(CODE_RE); if (!m) return [];
  const D = m[1], out = [];
  if (D.length === 8 && !(+D.substr(4, 2) >= 24 && +D.substr(4, 2) <= +fmtDate(Date.now(), 'yy') + 1)) return []; // 8 số mà năm không hợp lý → gõ thừa số, không đọc ngày
  // 8 số: ddMMyyNN → ngày, tháng ở 4 số đầu
  for (const i of D.length === 7 ? [0, 1] : [0]) { const d = +D.substr(i, 2), mo = +D.substr(i + 2, 2); if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) out.push([d, mo]); }
  return out;
}
/** Mã đơn của người khác (nhân sự cũ đã bàn giao khách, sale khác) → ghi chú "Đơn của TUAN (bàn giao)" (anh Sơn chọn 12/10/2026: đơn vẫn tính
 *  cho sale giữ file, chỉ ghi chú để xem lịch sử biết đơn từ ai). Tên trong mã gần giống tên sale (gõ thiếu chữ "PHUOG", "TRANG" của Chang,
 *  thêm chữ "TPPHUOG", "THUYVP", "T.THUY") coi là của chính sale. Mã Viettel Post / GHTK ("VP…", "GHTK…") bỏ qua. */
const CODE_NAMES = { HIEU: 'Văn Hiếu', TUAN: '', LAN: '', THAO: '' }; // tên trong mã của nhân sự cũ (gõ thừa / sai 1 chữ: "TTUAN", "HIEUU" → TUAN, HIEU)
const OWN_ALIAS = { CHANG: ['TRANG'] }; // sale ghi mã bằng tên khác (anh Sơn xác nhận 12/10/2026: TRANG trong file Chang là Chang)
const unsign = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').replace(/[^A-Za-z]/g, '').toUpperCase();
function lev(a, b) { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
function codeOwner(code, sale) {
  const m = String(code || '').trim().match(/^([\p{L}.\s]{2,16}?)\s*\d{5,8}(?!\d)/u); if (!m) return '';
  let pre = unsign(m[1]).replace(/^V(?=[A-Z]{3})/, ''); // "VTrang…", "VLuong…": đơn gửi lại
  if (!pre || /VP|GHTK|DOI/.test(pre)) return ''; // mã Viettel Post / GHTK / "đã đổi VP"
  const last = unsign(String(sale || '').trim().split(/\s+/).pop()); if (!last) return '';
  if ((OWN_ALIAS[last] || []).some(a => pre.indexOf(a) >= 0)) return '';
  const near = w => lev(w, last) <= (last.length >= 5 ? 1 : 0);
  for (let i = 0; i < pre.length; i++) for (let L = last.length - 1; L <= last.length + 1; L++) if (L >= 3 && i + L <= pre.length && near(pre.substr(i, L))) return '';
  if (pre.length < last.length - 1 && near(pre)) return '';
  const known = Object.keys(CODE_NAMES).find(k => k === pre || (pre.length > 3 && lev(k, pre) <= 1)); if (known) pre = known;
  return 'Đơn của ' + (CODE_NAMES[pre] || pre) + ' (bàn giao)';
}
function codeDay(code) { const c = codeDays(code)[0]; return c ? c[0] + '/' + c[1] : ''; }
/** Ngày của từng dòng sheet đơn hàng. Có mã đơn đọc được ngày → ngày/tháng theo mã đơn (anh Sơn chọn 12/10/2026, mã do sale điền khi lên đơn).
 *  Năm: ô ngày có năm (ô ngày thật / "30/9/2025") → năm làm ngày gần ô đó nhất; ô trống / không có năm → suy từ dưới lên (đơn mới ở dưới):
 *  năm của các dòng bên dưới (`anchor`), ngày sau anchor quá 20 ngày thì lùi 1 năm.
 *  Mã lệch ô ngày quá 45 ngày (1 trong 2 gõ nhầm): lấy bên nào gần các dòng xung quanh hơn (`far`).
 *  Trả về [{ t, sw (ô bị đảo kiểu Mỹ), old (ngày theo ô như bản cũ), code (1 = ngày đổi theo mã), far }]. */
function orderDatesByCode(rows, m) {
  const ctx = dateCtx(rows, m), now = Date.now(), out = rows.map(r => {
    const raw = cell(r, m, 'date'), code = String(cell(r, m, 'code') || '').trim(), t = toDate(raw, ctx, code);
    const full = !!t && (isSerial(raw) || /^\s*\d{1,2}\/\d{1,2}\/\d{2,4}/.test(String(raw)) || /^\d{4}-\d{2}-\d{2}/.test(String(raw).trim()));
    return { t, sw: ctx.sw, old: t, cds: codeDays(code), full };
  });
  const day = t => fmtDate(t, 'yyyyMMdd');
  // anchor: ngày của các dòng bên dưới. 1 dòng gõ nhầm không được kéo lệch năm các dòng trên: ngày sớm hơn anchor quá 60 ngày
  // chỉ nhận làm anchor khi 3 dòng liền nhau đều như vậy (sheet thật sự lùi về quá khứ).
  let anchor = now + 2 * DAY, low = [];
  const byAnchor = ([d, mo]) => { let y = vnYear(anchor), c = vnMs(y, mo, d); if (c > anchor + 20 * DAY) c = vnMs(--y, mo, d); if (c > now + 2 * DAY) c = vnMs(y - 1, mo, d); return c; };
  const nearest = (L, ref) => L.slice().sort((a, b) => Math.abs(a - ref) - Math.abs(b - ref))[0];
  for (let i = out.length - 1; i >= 0; i--) {
    const o = out[i]; if (!o.cds.length && !o.t) continue;
    let t = o.t;
    if (o.cds.length) {
      if (o.t) { // có ô ngày: mã gần ô ngày (≤ 45 ngày) → theo mã
        const y0 = vnYear(o.t), c = nearest(o.cds.flatMap(([d, mo]) => [y0 - 1, y0, y0 + 1].map(y => vnMs(y, mo, d))), o.t);
        if (Math.abs(c - o.t) <= 45 * DAY) t = o.full ? c : byAnchor(fmtDate(c, 'dd/MM').split('/').map(Number));
        else { o.far = 1; const cand = o.cds.map(byAnchor).concat([o.full ? o.t : byAnchor(fmtDate(o.t, 'dd/MM').split('/').map(Number))]); t = nearest(cand, anchor); }
      } else t = nearest(o.cds.map(byAnchor), anchor); // ô ngày trống
    } else if (!o.full) t = byAnchor(fmtDate(o.t, 'dd/MM').split('/').map(Number));
    if (!o.t || day(t) !== day(o.t)) { o.t = t; o.code = 1; o.byCode = o.cds.length > 0; }
    if (o.t > now + 30 * DAY) { o.t = null; continue; }
    if (o.t >= anchor - 60 * DAY) { anchor = Math.min(Math.max(o.t, anchor - 60 * DAY), now + 2 * DAY); low = []; }
    else if (low.push(o.t) >= 3) { anchor = low[low.length - 1]; low = []; }
  }
  return out;
}
/** Ngày theo cột ngày (rule 'cell', anh Sơn chọn 16/10/2026: marketing đo doanh thu theo ngày chốt; Phương chốt tối 14/10 nhưng mã đơn ghi 15 = ngày gửi).
 *  Gốc là ngày theo mã đơn (orderDatesByCode, đã suy đúng năm). Ô ngày có ngày/tháng → ngày đó (ô không có năm: năm gần ngày gốc nhất).
 *  Lệch ngày gốc > 7 ngày (gõ nhầm tháng ở ô ngày hoặc ở mã) → bên nào gần ngày các dòng xung quanh hơn.
 *  Ô ngày trống → ngày của dòng gần nhất phía trên; mã đơn lệch dòng trên ngoài 0–1 ngày (sheet nhảy ngày, nhiều dòng trống liền) → theo mã. */
function orderDates(rows, m, rule) {
  const out = orderDatesByCode(rows, m); if (rule === 'code') return out;
  const dn = t => Math.floor((t + 7 * 3600e3) / DAY), base = out.map(o => o.t);
  const nearY = (d, mo, ref) => { const y = vnYear(ref); return [y - 1, y, y + 1].map(v => vnMs(v, mo, d)).sort((a, b) => Math.abs(a - ref) - Math.abs(b - ref))[0]; };
  const around = i => { const L = []; for (let k = i - 1; k >= 0 && L.length < 3; k--) if (base[k]) L.push(base[k]); for (let k = i + 1; k < out.length && L.length < 6; k++) if (base[k]) L.push(base[k]); L.sort((a, b) => a - b); return L.length ? L[L.length >> 1] : null; };
  out.forEach((o, i) => {
    if (!o.old || !o.t) return;
    const [d, mo] = fmtDate(o.old, 'dd/MM').split('/').map(Number); let c = o.full ? o.old : nearY(d, mo, o.t);
    if (Math.abs(c - o.t) > 7 * DAY) { const a = around(i); if (a != null && Math.abs(o.t - a) < Math.abs(c - a)) return; } // ô ngày gõ nhầm → giữ ngày theo mã
    if (dn(c) !== dn(o.t)) { o.t = c; o.byCode = false; o.code = dn(c) !== dn(o.old) ? 1 : 0; }
  });
  let prev = null;
  out.forEach(o => {
    if (!o.old) { const cd = o.t; if (prev && (cd == null || (dn(cd) - dn(prev) >= 0 && dn(cd) - dn(prev) <= 1))) { o.t = prev; o.fill = 1; o.code = 0; } }
    if (o.t) prev = o.t;
  });
  return out;
}
function codeNear(code, day, mon) { // ngày trong mã đơn cách ngày/tháng này ≤ 4 ngày (trong năm)
  const c = codeDay(code); if (!c) return false; const [d, m] = c.split('/').map(Number);
  return Math.abs(Date.UTC(2001, m - 1, d) - Date.UTC(2001, mon - 1, day)) <= 4 * DAY;
}
/* ---------- ô ghi chú kiểu Sheet "21/7 kh nhận hàng, 9/8 knm, 16/5 kh hết tiền" → từng lần chăm sóc có ngày (năm tự suy theo thứ tự) */
function vnMs(y, mo, d) { return Date.UTC(y, mo - 1, d, 2); } // 9h sáng giờ VN
function vnYear(t) { return new Date(t + 7 * 3600e3).getUTCFullYear(); }
function splitNote(text, base, now) {
  text = String(text || '').trim(); if (!text) return [];
  var re = /(?:^|[,;\n]|\.\s)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d\/])/g, marks = [], k;
  while ((k = re.exec(text))) if (+k[1] >= 1 && +k[1] <= 31 && +k[2] >= 1 && +k[2] <= 12) marks.push({ at: k.index, end: re.lastIndex, d: +k[1], mo: +k[2], y: k[3] ? (k[3].length === 2 ? 2000 + (+k[3]) : +k[3]) : 0 });
  var out = [], prev = base || now, clean = function (s) { return s.replace(/^[\s,;.:\-–]+|[\s,;.\-–]+$/g, ''); };
  var head = clean(text.slice(0, marks.length ? marks[0].at : text.length)); if (head) out.push({ t: base || null, text: head, res: noteResult(head) });
  marks.forEach(function (m, i) {
    var body = clean(text.slice(m.end, i + 1 < marks.length ? marks[i + 1].at : text.length)); if (!body) return;
    var t = vnMs(m.y || vnYear(prev), m.mo, m.d);
    if (!m.y) { if (t < prev - 20 * 864e5) t = vnMs(vnYear(prev) + 1, m.mo, m.d); while (t > now + 2 * 864e5) t = vnMs(vnYear(t) - 1, m.mo, m.d); } // 16/5 sau 15/12 → năm sau
    prev = t; out.push({ t: t, text: body, res: noteResult(body) });
  });
  return out;
}
/** Kết quả của 1 lần ghi (theo cách viết tắt quen dùng của sale). */
function noteResult(s) {
  var n = nrm(s);
  if (/^(kh )?(toi|cn|le|chu nhat|ngay)$/.test(n)) return ''; // "kh tối", "kh lễ" = ghi ca, không phải lần chăm sóc
  if (/(^|[^a-z])(knm|kbm|tb)([^a-z]|$)|thue bao|(k|ko|khong|chua) (nghe|bat may)|tat may|may ban|tu choi nghe|(k|ko|khong) lien lac/.test(n)) return 'Không nghe máy';
  if (/(k|ko|khong) (dung|mua|lay)( gi)? nua|(k|ko|khong) (co )?nhu cau|tu choi/.test(n)) return 'Không có nhu cầu';
  if (/(^|[^a-z])hen([^a-z]|$)/.test(n)) return 'Hẹn gọi lại';
  if (/mua lai|dat lai|lay them|lay tiep|mua tiep|dat them|len don|chot don/.test(n)) return 'Đã đặt lại';
  return 'Đã hỏi thăm';
}
/** Ký hiệu trong tên khách: "(cô Bình gt)" = người giới thiệu, "(0961912253)" = số điện thoại khác. */
function nameMarks(name) {
  var out = [];
  String(name || '').replace(/\(([^)]*)\)/g, function (all, x) {
    var ph = toPhone(x.replace(/\s/g, '')); if (ph) out.push('SĐT khác: ' + ph);
    else if (/(^|\s)gt(\s|$)|gioi thieu/.test(nrm(x))) out.push('Người giới thiệu: ' + x.replace(/\s*(gt|giới thiệu)\s*$/i, '').trim());
    return all;
  });
  return out;
}
const EXPLICIT = /hoan|huy|bom|doi|giao thanh cong|da giao|thanh cong/, FILE_BY = 'File sale'; // trạng thái sale ghi rõ trong file (không phải để trống)
function mapStatus(v, when) {
  const s = nrm(v);
  if (/hoan (thanh|tat)/.test(s)) return 'Đã giao'; // "Hoàn thành" / "Hoàn tất" = giao xong, không phải hoàn hàng
  if (/(dang|chuyen) hoan|cho hoan/.test(s)) return 'Đang chuyển hoàn'; // 05/11/2026: hàng đang trả về, chưa về kho
  if (/hoan/.test(s)) return 'Hoàn';
  if (/huy|bom/.test(s)) return 'Huỷ';
  if (/doi/.test(s)) return 'Đổi hàng';
  if (/giao thanh cong|da giao|thanh cong/.test(s)) return 'Đã giao';
  if (/dang giao/.test(s)) return 'Đang giao';
  return when && Date.now() - when > 14 * DAY ? 'Đã giao' : 'Đang giao'; // "Đã lên đơn" / trống: đơn cũ coi như đã giao
}
function otFromText(v) { // 09/12/2026: giữ loại khách sale ghi trong file (“kh cũ”, “kh mới tối”, “Khách lễ”) – kế toán tính hoa hồng theo cột này
  const s = nrm(v); return /(^| )le( |$)|tet/.test(s) ? 'Ngày lễ' : /toi|(^| )cn( |$)|chu nhat/.test(s) ? 'Ngoài giờ' : /(^| )cu( |$)/.test(s) ? 'Khách cũ' : /moi/.test(s) ? 'Khách mới' : '';
}
function caFromText(v, when, cfg) {
  const s = nrm(v);
  if (/(^| )le( |$)/.test(s)) return 'Lễ';
  if (/toi|(^| )cn( |$)|chu nhat/.test(s)) return 'Tối/CN';
  return when ? caOf(when, { evening: '23:59', holidays: cfg.holidays }) : 'Ngày'; // file cũ không có giờ: chỉ xét Chủ nhật & ngày lễ
}
/** Tên sản phẩm chính của đơn đã nhập (dòng đầu của items, bỏ " x4 = …"), chữ thường không dấu để so với file. */
const prodOf = items => prodKey(String(items || '').split('\n')[0].replace(/^🎁\s*/, '').replace(/\s+x\d+\s*=.*$/, ''));
function cell(r, m, k) { if (m[k] === undefined || m[k] === null || m[k] === '') return ''; const v = r[m[k]]; return v === undefined || v === null ? '' : v; }
function neededCols(shCfg) {
  let mx = 0; Object.keys(shCfg.map || {}).forEach(k => { const v = Number(shCfg.map[k]); if (v + 1 > mx) mx = v + 1; });
  (shCfg.extra || []).concat(shCfg.care || []).forEach(v => { if (Number(v) + 1 > mx) mx = Number(v) + 1; });
  return Math.max(mx, 1);
}
const nonEmpty = r => (r || []).some(c => c !== '' && c != null);

/** Đoán cột theo tiêu đề + dữ liệu mẫu. */
function detectMap(H, S, sheetName, ads) {
  const m = {}, used = {}, h = H.map(nrm);
  const find = (re, from) => { for (let i = from || 0; i < h.length; i++) if (!used[i] && re.test(h[i])) return i; return -1; };
  const set = (k, i) => { if (i >= 0 && i < H.length) { m[k] = i; used[i] = 1; } };
  set('phone', find(/sdt|so dt|dien thoai|so dien/));
  set('name', find(/^ten|ho ten|khach hang/));
  if (ads) {
    set('camp', find(/chien dich/)); set('src', find(/^nguon/)); set('sale', find(/^sale/)); set('dup', find(/trung/)); set('ctype', find(/^nguon|phan loai/)); set('amount', find(/don hang|so tien/)); set('note', find(/ghi chu/));
  } else {
    set('code', find(/ma don/)); set('amount', find(/so tien|thanh tien|tong tien/)); set('status', find(/tra?n?g thai/)); set('ctype', find(/phan loai khach/));
    set('line', find(/phan loai nguon|dong sp|^nguon/)); set('shipText', find(/^len don$/)); set('callback', find(/lich goi lai|hen goi/)); set('address', find(/dia chi/)); set('health', find(/tinh trang sk|suc khoe/));
    const p = find(/san pham/); set('product', p); if (p >= 0) set('qty', find(/so l[uo]+ng|^sl$/, p + 1));
    const g1 = find(/qua tang/); set('gift1', g1); if (g1 >= 0) set('gift1qty', find(/so l[uo]+ng|^sl$/, g1 + 1));
    const g2 = find(/qua tang/); set('gift2', g2); if (g2 >= 0) set('gift2qty', find(/so l[uo]+ng|^sl$/, g2 + 1));
    if (m.gift1 === undefined && m.qty !== undefined && !h[m.qty + 1] && avgLen(S, m.qty + 1) > 3) { set('gift1', m.qty + 1); if (!h[m.qty + 2]) set('gift1qty', m.qty + 2); }
    set('note', find(/ghi chu/));
    if (m.address === undefined && m.phone !== undefined && !used[m.phone + 1] && avgLen(S, m.phone + 1) > 15) set('address', m.phone + 1);
  }
  let d = find(/thoi gian|^ngay/); if (d < 0 && !used[0] && S.filter(r => isDateLike(r[0])).length >= Math.min(2, S.length)) d = 0; set('date', d);
  if (!ads) { // ghi chú: cột chữ dài nhất còn lại nếu cột "ghi chú" gần như trống
    let best = -1, bl = 0; for (let i = 0; i < H.length; i++) if (!used[i]) { const l = S.some(r => isDateLike(r[i])) ? 0 : avgLen(S, i); if (l > bl) { bl = l; best = i; } }
    if ((m.note === undefined || avgLen(S, m.note) < 5) && best >= 0 && bl > 20) { if (m.note !== undefined) delete used[m.note]; m.note = best; used[best] = 1; }
    // cột "ghi chú" thực chất là mô tả lên đơn ("4 hộp …", "7 lon …") → dùng làm Lên đơn
    if (m.note !== undefined && m.shipText === undefined) { const sv = S.map(r => String(r[m.note] || '')).filter(String); if (sv.length && sv.filter(x => /^\d+\s*(hộp|hop|lon|gói|goi|hũ|hu|chai|thùng|thung|túi)/i.test(x)).length >= sv.length * 0.6) { m.shipText = m.note; delete m.note; } }
  }
  const role = ads ? (m.phone !== undefined ? 'ads' : 'skip') : /tu choi|bom/.test(nrm(sheetName)) ? 'reject' : m.code !== undefined && m.product !== undefined ? 'orders' : m.phone !== undefined && m.name !== undefined ? 'care' : 'skip';
  return { map: m, role };
}

/** Xem file: danh sách sheet (d.list), hoặc 1 sheet (d.sheet): dòng tiêu đề, cột đoán được, vài dòng mẫu. */
async function inspect(x, u, d, ads) {
  const id = fileIdOf(d.url); if (!id) return { ok: false, error: 'Link file Google Sheet chưa đúng.' };
  const isReport = nm => /^(bcdt|bao cao|bc )/.test(nrm(nm)); // sheet báo cáo: không cần đọc
  const meta = await sheetMeta(x.env, id), names = (meta.sheets || []).slice(0, 60).map(s => s.properties.title), fileName = meta.properties.title;
  if (d.list) return { ok: true, fileId: id, fileName, sheets: names.map(nm => ({ name: nm, report: isReport(nm) })), fields: FIELD_LABEL };
  const out = [];
  for (const nm of (d.sheet ? names.filter(n => n === d.sheet) : names)) {
    if (!d.sheet && isReport(nm)) { out.push({ name: nm, rows: '', role: 'skip', headers: [], unread: true }); continue; }
    const rows = await sheetValues(x.env, id, a1(nm, 'A1:AD'), 'FORMATTED_VALUE');
    const lr = rows.length, lc = Math.min(30, Math.max(0, ...rows.slice(0, 50).map(r => r.length)));
    if (lr < 2 || lc < 2) { out.push({ name: nm, rows: lr, role: 'skip', headers: [] }); continue; }
    const top = rows.slice(0, 8).map(r => pad(r, lc)); let hr = -1;
    for (let i = 0; i < Math.min(5, top.length); i++) { const t = top[i].map(nrm).join('|'); if (/sdt|dien thoai/.test(t) && /ten|khach/.test(t)) { hr = i; break; } }
    if (hr < 0) { out.push({ name: nm, rows: lr, role: 'skip', headers: [] }); continue; }
    const H = top[hr].map(cellText), n = Math.min(lr - hr - 1, 6);
    const tail = lr - hr - 1 > 6 ? rows.slice(Math.max(hr + 1 + n, lr - 12)).filter(nonEmpty).slice(-4).map(r => pad(r, lc)) : [];
    const S = top.slice(hr + 1, hr + 1 + n).concat(tail);
    const det = detectMap(H, S, nm, ads);
    out.push({ name: nm, rows: lr - hr - 1, header: hr + 1, headers: H.map((v, k) => colLetter(k) + (v ? ' · ' + v : '')), samples: S.map(r => r.map(c => cellText(c).slice(0, 60))), role: det.role, map: det.map });
  }
  return { ok: true, fileId: id, fileName, sheets: out, fields: FIELD_LABEL };
}

/* ---------- danh sách nguồn (file sale) */
async function srcSave(x, u, d) {
  const list = await srcList(x), id = d.id || 'SRC' + Date.now().toString(36), cur = list.find(s => s.id === id);
  const cfg = d.cfg || (cur && cur.cfg) || {}; if (cur && cur.cfg && cur.cfg.done && !cfg.done) cfg.done = cur.cfg.done;
  if (cur && cur.cfg && cur.cfg.orderSheet && !cfg.orderSheet) cfg.orderSheet = cur.cfg.orderSheet; // sheet ghi đơn CRM (04/11/2026: VTG_lendon) – màn cấu hình không có ô này, lưu lại không được làm mất
  const sale = d.sale || (cur && cur.sale) || '', url = d.url || (cur && cur.url) || '', fileName = d.fileName || (cur && cur.fileName) || '';
  if (cur) await run(x.db, 'UPDATE sources SET sale = ?, url = ?, file_name = ?, cfg = ? WHERE id = ?', sale, url, fileName, JSON.stringify(cfg), id);
  else await run(x.db, "INSERT INTO sources (id, sale, url, file_name, cfg, last, result) VALUES (?, ?, ?, ?, ?, NULL, '')", id, sale, url, fileName, JSON.stringify(cfg));
  await crmLog(x, u, 'Nguồn dữ liệu', id, sale, cur ? 'Sửa cấu hình' : 'Thêm file ' + fileName, '');
  return { ok: true, id };
}
async function srcDelete(x, u, d) {
  const cur = (await srcList(x)).find(s => s.id === d.id); if (!cur) return { ok: false, error: 'Không tìm thấy' };
  await run(x.db, 'DELETE FROM sources WHERE id = ?', d.id); await crmLog(x, u, 'Nguồn dữ liệu', d.id, cur.sale, 'Xoá nguồn (dữ liệu đã nhập vẫn giữ)', ''); return { ok: true };
}
async function sha1(t) { const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function srcRows(x, src, shCfg) {
  const hr = shCfg.header || 1, lc = neededCols(shCfg); // chỉ đọc đúng số cột cần
  const vals = await sheetValues(x.env, fileIdOf(src.url), a1(shCfg.name, 'A' + hr + ':' + colLetter(lc - 1)), 'UNFORMATTED_VALUE');
  if (!vals.length) return { rows: [], headers: [] };
  return { headers: pad(vals[0], lc), rows: vals.slice(1).map(r => pad(r, lc)) };
}

/** Đồng bộ 1 sheet của 1 file sale. d = { id, name (tên sheet), dry }. */
const DATE_RULE = 'cell'; // 'cell': ngày theo cột ngày, ô trống theo dòng trên · 'code': ngày theo mã đơn (12/10/2026)
async function srcSync(x, u, d) {
  const src = (await srcList(x)).find(s => s.id === d.id); if (!src) return { ok: false, error: 'Không tìm thấy nguồn.' };
  const sheets = src.cfg.sheets || [];
  if (d.name) { d.sheet = -1; sheets.forEach((s, i) => { if (s.name === d.name) d.sheet = i; }); }
  let shCfg = sheets[d.sheet]; if (d.dry && /^(cell|code)$/.test(d.rule || '') && shCfg) shCfg = Object.assign({}, shCfg, { rule: d.rule }); // xem trước quy tắc ngày khác
  if (!shCfg || shCfg.role === 'skip') return { ok: false, error: 'Sheet "' + (d.name || d.sheet) + '" không được chọn để nhập.' };
  const sale = src.sale; if (!(await crmUsers(x)).some(y => y.name === sale)) return { ok: false, error: 'Chưa có nhân sự tên "' + sale + '" trong CRM. Thêm ở Cài đặt → Nhân sự trước.' };
  if (Number(d.offset) > 0) return { ok: true, role: shCfg.role, sheetName: shCfg.name, total: 0, newOrders: 0, dup: 0, skip: 0, customers: 0, newCustomers: 0, conflicts: [], conflictCount: 0, revenue: 0, summary: '' }; // bản cũ gửi từng phần: phần đầu đã xử lý hết
  const data = await srcRows(x, src, shCfg), total = data.rows.length; let res;
  // tự nhập 25 phút/lần: sheet không đổi chữ nào so với lần trước → bỏ qua, không đọc / ghi máy chủ dữ liệu
  const auto = u.name === 'Tự động' && !d.dry, sigKey = 'ss_' + hashKey(src.id + '|' + shCfg.name);
  const sig = auto ? await sha1('d10#' + src.sale + '#' + (src.cfg.until || '') + '#' + JSON.stringify(shCfg) + '#' + JSON.stringify(data.rows)) : '';
  if (auto && await kvGet(x.db, sigKey) === sig) return { ok: true, role: shCfg.role, sheetName: shCfg.name, total, skipped: true, summary: 'không đổi' };
  if (!d.dry && (shCfg.role === 'orders' || shCfg.role === 'care')) { try { await notePhones(x, src, shCfg, data.rows); } catch (e) { console.error('notePhones', sale, shCfg.name, e.message); } }
  if (shCfg.role === 'orders') {
    res = await importOrders(x, src, shCfg, data, !!d.dry);
    const cc = (shCfg.care || []).map(Number).filter(i => i >= 0), mm = shCfg.map || {}; // cột chăm sóc sau bán trong sheet đơn (vd "ghi chú", "gọi chăm sóc") → lịch sử chăm sóc của khách
    if (cc.length) { const rc = await importCare(x, src, { name: shCfg.name, role: 'care', map: { date: mm.date, name: mm.name, phone: mm.phone, note: cc[0] }, extra: cc.slice(1) }, data, !!d.dry, d.sheet, true); res.summary += ' · nhật ký chăm sóc: ' + rc.notes + ' khách'; }
  }
  else if (shCfg.role === 'care') res = await importCare(x, src, shCfg, data, !!d.dry, d.sheet);
  else if (shCfg.role === 'reject') res = await importReject(x, src, shCfg, data, !!d.dry);
  else return { ok: false, error: 'Vai trò sheet không hợp lệ' };
  if (!d.dry) {
    const cfg = src.cfg; if (res.done !== undefined) { cfg.done = cfg.done || {}; cfg.done[d.sheet] = res.done; }
    await run(x.db, 'UPDATE sources SET cfg = ?, last = ?, result = ? WHERE id = ?', JSON.stringify(cfg), Date.now(), shCfg.name + ': ' + res.summary, src.id);
    await crmLog(x, u, 'Đồng bộ file', src.id, sale, shCfg.name, res.summary);
    if (auto) await kvSet(x.db, sigKey, sig, 2 * 86400e3);
  }
  return Object.assign(res, { ok: true, role: shCfg.role, sheetName: shCfg.name, total });
}
async function ownersOf(x, phones) {
  const o = {}; (await allIn(x.db, 'SELECT phone, owner, name FROM customers WHERE phone IN (SELECT value FROM json_each(?))', phones)).forEach(r => { o[r.phone] = { owner: r.owner || '', name: r.name }; }); return o;
}

/** Sheet đơn hàng ("lên đơn", "VTG_lendon"…). */
async function importOrders(x, src, shCfg, data, dry) {
  const m = shCfg.map || {}, sale = src.sale, extra = (shCfg.extra || []).filter(i => i >= 0), H = data.headers, label = 'File ' + sale + ' – ' + shCfg.name, ca = await caCfg(x);
  const until = src.cfg.until ? new Date(src.cfg.until + 'T00:00:00+07:00').getTime() : 0, FINAL = { 'Đã giao': 1, 'Hoàn': 1, 'Huỷ': 1, 'Đổi hàng': 1 };
  const parsed = [], rule = shCfg.rule || DATE_RULE, days = orderDates(data.rows, m, rule), far = [], AL = await phoneAlias(x), skipCodes = {};
  let skip = 0;
  for (const [ri, r] of data.rows.entries()) {
    const fp = toPhone(cell(r, m, 'phone')), phone = AL[fp] || fp, codeRaw = String(cell(r, m, 'code') || '').trim(), product = String(cell(r, m, 'product') || '').trim(), amount = toMoney(cell(r, m, 'amount'));
    const D = days[ri], when = D.t, sw = D.sw || D.code; // ngày theo mã đơn (ô trống / lệch ô ngày); 12/10/2026: sheet VTG_lendon của Chang bỏ trống ngày 260 dòng
    // Doanh thu sự kiện (29/10/2026, anh Sơn): tiền bán ở sự kiện chia đều cho các sale đi cùng, mỗi sale ghi 1 dòng "khách sự kiện" có ngày + số tiền, không có SĐT → vẫn tính doanh số cho sale
    const ev = !phone && amount > 0 && /su kien/.test(nrm(cell(r, m, 'name') + ' ' + cell(r, m, 'note') + ' ' + product + ' ' + cell(r, m, 'address')));
    if ((!phone && !ev) || !when || (!product && !amount)) { if (nonEmpty(r)) { skip++; if (codeRaw) skipCodes[codeRaw] = 1; } continue; }
    if (when > Date.now() + DAY) { skip++; continue; } // 27/11/2026: ngày đặt ở tương lai (THUY261204 ghi 26/12, chưa có đơn) → không nhập; đơn đã nhập tự xoá ở bước "không còn trong file"
    if (D.far && far.length < 30) far.push({ row: ri + (shCfg.header || 1) + 1, code: codeRaw, date: fmtDate(D.old, 'dd/MM/yyyy') });
    const valid = CODE_RE.test(codeRaw) || /^\p{L}{2,}\d{5,}/u.test(codeRaw);
    const nkOf = t => { const hk = sale + '|' + fmtDate(t, 'yyyyMMdd') + '|' + (fp || 'SK') + '|' + amount + '|' + nrm(product); return ['NK' + hashKey(hk), 'NK' + hashKeyLegacy(hk)]; };
    const [nk, old] = nkOf(when), prev = D.old && fmtDate(D.old, 'yyyyMMdd') !== fmtDate(when, 'yyyyMMdd') ? nkOf(D.old) : [];
    const key = valid ? codeRaw : nk, alt = (valid ? [nk, old] : [old]).concat(prev); // alt: mã NK… cùng dòng (Apps Script cũ băm chữ có dấu thành "?"; sale điền mã đơn sau khi đã nhập; ngày cũ theo ô trước khi lấy theo mã)
    parsed.push({ r, phone, when, sw, fill: D.fill, dc: D.code && D.old ? (D.byCode ? 1 : 2) : 0, product, amount, codeRaw, valid, key, alt, yk: valid ? codeRaw + '-' + fp.slice(-4) : '', sig: fp + '|' + fmtDate(when, 'yyyyMMdd') + '|' + amount + '|' + nrm(product || cell(r, m, 'gift1')) });
  }
  const ex = {}; (await allIn(x.db, 'SELECT rid, id, status, source, seller, name, phone, time, total, shipping, items, line, ship, note, address, ward, province, adj_type FROM orders WHERE id IN (SELECT value FROM json_each(?))', [...new Set(parsed.flatMap(p => [p.key, p.yk].concat(p.alt)).filter(String))])).forEach(o => { ex[o.id] = o; });
  // Mã đơn không có năm → trùng giữa các năm / giữa các sheet ("Chang101001" năm 2025 và 2026 là 2 khách khác nhau). Mã đã thuộc đơn của khách khác
  // (khác SĐT) → đơn này dùng mã + 4 số cuối SĐT. 12/10/2026: 64 đơn VTG_lendon của Chang bị coi là "đã có", 8 đơn cũ bị ghi đè.
  // Nhưng sale sửa SĐT của chính đơn đó (16/10/2026: Phương sửa số Thầy Chùa An 0395045379 → 0395045179 → CRM tạo thêm Phuong051004-5179, doanh số dư 1,8 triệu):
  // cùng mã + cùng tiền + cách ≤ 7 ngày + cùng tên khách hoặc SĐT chỉ khác ≤ 2 chữ số → cùng đơn: giữ đơn cũ, không tạo đơn mới, báo Quản trị (phChg).
  // Chỉ cùng mã + ngày + tiền thì chưa đủ: Lương 080804 là 2 khách khác nhau, cùng ngày, cùng 900.000đ.
  const owner = {}, phChg = []; Object.keys(ex).forEach(k => { owner[k] = ex[k]; });
  parsed.forEach(p => {
    if (!p.valid) return;
    const o0 = ex[p.codeRaw];
    if (o0 && o0.phone !== p.phone && sameOrder(o0, p, cell(p.r, m, 'name'))) {
      if (!phChg.some(c => c.rid === o0.rid)) phChg.push({ rid: o0.rid, id: o0.id, name: o0.name, from: o0.phone, to: p.phone, dup: ex[p.yk] ? ex[p.yk].id : '' });
      if (!ex[p.yk]) return; // giữ mã cũ (p.key = mã đơn) → dòng này là đơn đã có
    }
    if (ex[p.yk]) { p.key = p.yk; return; } // đơn trùng tạo trước đây: để nguyên, chờ Quản trị xoá (đã báo ở trên)
    const o = owner[p.codeRaw];
    if (!o) { owner[p.codeRaw] = { phone: p.phone }; return; }
    if (o.phone !== p.phone) p.key = p.yk;
  });
  const gone = {}; (await deletedOrderIds(x)).forEach(i => { gone[i] = 1; }); // đơn Quản trị đã xoá trên CRM → không nhập lại
  // Ghép dòng file ↔ đơn đã nhập. Sale hay sửa dòng sau khi CRM đã nhập (điền mã đơn, sửa sản phẩm / số tiền / ngày) → mã NK… tính lại khác:
  // phải nhận lại đơn cũ, không tạo đơn thứ 2 (12/10/2026: Phương sửa 900g → 400g lúc điền mã đơn → đơn Đào Văn Nhật bị tính 2 lần).
  const claimed = {}; parsed.forEach(p => [p.key].concat(p.alt).forEach(k => { if (ex[k]) claimed[ex[k].rid] = 1; }));
  const pool = {}; // đơn NK… của chính sheet này chưa dòng nào nhận, theo SĐT
  (await allIn(x.db, "SELECT rid, id, status, source, seller, name, phone, time, total, items, note FROM orders WHERE phone IN (SELECT value FROM json_each(?)) AND id LIKE 'NK%' AND source LIKE 'File %'", [...new Set(parsed.map(p => p.phone))])).forEach(o => {
    if (claimed[o.rid] || o.seller !== sale || !String(o.source).endsWith(' – ' + shCfg.name)) return; // cùng sheet (tên sale trong nhãn có thể đã đổi)
    o.day = fmtDate(o.time, 'yyyyMMdd'); o.prod = prodOf(o.items); (pool[o.phone] = pool[o.phone] || []).push(o);
  });
  const take = (p, ok) => { const L = pool[p.phone] || [], i = L.findIndex(ok); return i < 0 ? null : L.splice(i, 1)[0]; };
  // 1 đơn cũ chỉ cho 1 dòng nhận qua mã NK… (sale tách 1 lần mua thành nhiều dòng cùng ngày / tiền / sản phẩm, mỗi dòng 1 mã đơn: trước đây mã NK
  // giống nhau nên chỉ nhập 1 đơn; nay mỗi mã 1 đơn, dòng thứ 2 trở đi là đơn mới). Dòng trùng hẳn mã đơn vẫn coi là 1 đơn.
  const used = {};
  parsed.forEach(p => { p.day = fmtDate(p.when, 'yyyyMMdd'); p.prod = prodKey(p.product || cell(p.r, m, 'gift1')); if (ex[p.key]) { p.o = ex[p.key]; used[p.o.rid] = 1; } });
  parsed.forEach(p => {
    if (p.o) return;
    const a = p.alt.find(k => ex[k] && !used[ex[k].rid]);
    p.o = a ? ex[a] : take(p, o => o.day === p.day && o.total === p.amount && o.prod === p.prod); // khớp hẳn (mã băm cũ, đổi tên nhân sự…)
    if (p.o) used[p.o.rid] = 1;
  });
  // Lượt 2: dòng chưa ghép (dòng mới, hoặc dòng đã sửa) nhận đơn NK… còn thừa của cùng SĐT, giống nhất trước
  const rest = parsed.filter(p => !p.o && !gone[p.key] && !p.alt.some(k => gone[k]));
  const near = (p, o) => Math.abs(o.time - p.when) <= 7 * DAY, cnt = (L, f) => L.filter(f).length;
  [(p, o) => o.day === p.day && o.total === p.amount, // sửa sản phẩm
    (p, o) => o.day === p.day && o.prod === p.prod, // sửa số tiền
    (p, o) => o.total === p.amount && o.prod === p.prod && near(p, o), // sửa ngày
    (p, o) => o.day === p.day && cnt(pool[p.phone] || [], q => q.day === p.day) === 1 && cnt(rest, q => !q.o && q.phone === p.phone && q.day === p.day) === 1] // cùng ngày chỉ có 1 đơn cũ và 1 dòng
    .forEach(rule => rest.forEach(p => { if (!p.o) { const o = take(p, o => rule(p, o)); if (o) { p.o = o; p.edited = 1; } } }));
  // đơn file đã ghép có mã đơn thật: sale sửa ngày / tiền / sản phẩm trong file (đơn 60 ngày gần đây, chưa ai sửa đơn trên CRM) → CRM theo file
  // Ngày theo cột ngày (rule 'cell', anh Sơn chọn 16/10/2026): ngày lệch file thì sửa theo file ở mọi đơn file, kể cả đơn cũ
  // Ghi 2 chiều (30/10/2026 anh Sơn: "sửa ở đâu cũng được"): đơn CRM đang chờ ghi vào file (sửa / đổi trạng thái / xoá) → lượt này file chưa đè lên;
  // đơn tạo trên CRM đã ghi thành dòng trong sheet này (WP.added) → sale sửa tiền / ngày / sản phẩm, xoá dòng trong file thì CRM theo như đơn file.
  let WP = { pend: {}, added: {} }; try { WP = await wbPending(x, src.id, shCfg.name); } catch (e) { console.error('wbPending', e.message); }
  const multiP = o => String(o.items || '').split('\n').filter(l => l.trim() && !/^🎁/.test(l.trim())).length > 1; // đơn CRM nhiều sản phẩm: file chỉ có 1 ô sản phẩm → không lấy sản phẩm theo file
  const isFileO = o => String(o.source || '').indexOf('File ') === 0, crmOwn = o => !isFileO(o) && o.seller === sale && !!WP.added[o.id], sync2 = o => !WP.pend[o.id] && (isFileO(o) || crmOwn(o));
  const chkIds = parsed.filter(p => p.o && !p.edited && sync2(p.o) && ((rule !== 'code' && fmtDate(p.o.time, 'yyyyMMdd') !== p.day) || ((p.when > Date.now() - 60 * DAY || p.o.time > Date.now() - 60 * DAY || p.sw) && ((prodOf(p.o.items) !== p.prod && (isFileO(p.o) || !multiP(p.o))) || Number(p.o.total) !== p.amount || fmtDate(p.o.time, 'yyyyMMdd') !== p.day)))).map(p => p.o.id);
  const handEdit = {}; // 30/10/2026 anh Sơn: doanh số sale theo file → đơn file sửa trên CRM vẫn theo file (trước đây giữ bản sửa trên CRM)
  const crmDay = {}, webOf = {}, webRid = {}; (await allIn(x.db, "SELECT rid, id, phone, time, total, subtotal, status, seller, name, source, note FROM orders WHERE phone IN (SELECT value FROM json_each(?)) AND source NOT LIKE 'File %'", [...new Set(parsed.map(p => p.phone))])).forEach(o => { crmDay[o.phone + '|' + fmtDate(o.time, 'yyyyMMdd') + '|' + (Number(o.total) || 0)] = o.rid; (webOf[o.phone] = webOf[o.phone] || []).push(o); webRid[o.rid] = o; }); // đơn tạo trên CRM / web (đã ghi ngược vào file)
  // Đơn web / CRM chưa giao mà sale lên lại trong file vài ngày sau (12/10/2026: chị Vân đặt web 05/10, Phương lên đơn trong file 07/10 → bị tính 2 đơn).
  // Dòng file cùng SĐT + cùng tiền, ngày từ 1 ngày trước tới 10 ngày sau đơn web → là đơn web đó: không tạo đơn file (đơn file đã nhập thì xoá), trạng thái theo file.
  // Đã ghép thì nhớ ở kv wlink {mã dòng file: rid đơn web} để sau khi đơn web đã giao vẫn nhận ra.
  const wlink = (await kvJson(x.db, 'wlink', {})) || {}, wTaken = {}; let wlDirty = 0; Object.values(wlink).forEach(r => { wTaken[r] = 1; });
  // 21/11/2026: dòng file mang đúng mã của 1 đơn CRM cùng SĐT (đơn CRM tự ghi vào file) → chính là đơn đó, không ghép theo tiền.
  // Trước đây Lương lên 3 đơn cùng khách cùng 799.000đ (Lng201126-03 huỷ, -04 huỷ, -05 giao): dòng -03 ghép nhầm vào đơn -04, dòng -04 (Hủy) vào đơn -05 → đơn -05 bị tự Huỷ.
  const ownOf = p => { if (!p.valid) return null; const o = (webOf[p.phone] || []).find(o => o.id === p.codeRaw); return o || null; };
  parsed.forEach(p => { const own = ownOf(p); if (own) { p.web = own; wTaken[own.rid] = 1; if (wlink[p.key] && wlink[p.key] !== own.rid) { wlink[p.key] = own.rid; wlDirty = 1; } return; } const k = [p.key].concat(p.alt).find(k => wlink[k] && webRid[wlink[k]]); if (k) p.web = webRid[wlink[k]]; });
  const ownIds = {}; parsed.forEach(p => { const own = ownOf(p); if (own) ownIds[own.rid] = 1; }); // đơn CRM đã có dòng riêng trong file: dòng khác không được nhận
  Object.keys(ownIds).forEach(r => { wTaken[r] = 1; });
  parsed.forEach(p => { if (p.web && ownIds[p.web.rid] && p.web.id !== p.codeRaw) p.noSt = 1; }); // dòng khác cũng trỏ vào đơn đó: vẫn coi là đã có, nhưng không lấy trạng thái
  parsed.forEach(p => {
    if (p.web || !p.amount) return;
    const L = (webOf[p.phone] || []).filter(o => !wTaken[o.rid] && !FINAL[o.status] && !isVoid(o.status) && (Number(o.total) === p.amount || Number(o.subtotal) === p.amount) && p.when >= o.time - DAY && p.when - o.time <= 10 * DAY);
    if (!L.length) return; L.sort((a, b) => Math.abs(a.time - p.when) - Math.abs(b.time - p.when)); p.web = L[0]; wTaken[p.web.rid] = 1;
  });
  const wMerge = [], wDel = [];
  parsed.forEach(p => {
    if (!p.web) return; const o = p.web;
    p.webId0 = o.id; if (!wlink[p.key]) { wlink[p.key] = o.rid; wlDirty = 1; wMerge.push(p); }
    const f = p.o || ex[p.key]; if (f && String(f.source || '').indexOf('File ') === 0 && !wDel.some(d => d.rid === f.rid)) wDel.push(f); // đơn file trùng đã nhập trước đây
  });
  const out = [], seen = {}, noteAdd = [], phones = {}, callbacks = {}, upd = [], ren = [], fix = [], chg = [], chgPh = {}; let dup = 0, revenue = 0, minD = null, maxD = null, afterCut = 0;
  const PC = await kvJson(x.db, 'prod_canon', {}); // tên sản phẩm chuẩn (unifyProducts)
  const rowItems = (r, product, amount) => {
    const items = [];
    if (product) items.push({ name: product, variant: '', qty: toQty(cell(r, m, 'qty')) || 1, price: 0, subtotal: amount });
    [['gift1', 'gift1qty'], ['gift2', 'gift2qty']].forEach(g => { const n = String(cell(r, m, g[0]) || '').trim(); if (n) items.push({ name: n, variant: '', qty: toQty(cell(r, m, g[1])) || 1, gift: true, subtotal: 0 }); });
    return canonItems(items, PC);
  };
  const crmKeep = {}, infoUpd = [], wUpd = []; // đơn web ghép với dòng file: cập nhật trạng thái theo file, gán sale nếu đơn chưa có người bán; dòng có mã đơn sale (tên + ngày + số) → đơn đổi sang mã đó, giữ nguồn Website, mã web cũ ghi vào ghi chú
  for (const p of parsed) {
    const { r, phone, when, product, amount, codeRaw, valid, key, alt } = p;
    if (p.web) {
      const o = p.web, st1 = mapStatus(cell(r, m, 'status'), when), set = {};
      if (FINAL[st1] && st1 !== o.status && !FINAL[o.status] && !p.noSt) set.status = st1;
      if (!o.seller) set.seller = sale;
      if (valid && o.id !== key && !String(o.source || '').match(/^(Nhập tay|Tiềm năng)/)) { set.id = key; set.from_id = o.id; if (/^TDL\d/.test(o.id) && String(o.note || '').indexOf('Mã web ' + o.id) < 0) set.note = (o.note ? o.note + ' · ' : '') + 'Mã web ' + o.id; }
      if (Object.keys(set).length && !seen['w' + o.rid]) { seen['w' + o.rid] = 1; wUpd.push(Object.assign({ rid: o.rid, id: o.id, name: o.name, from: o.status, status: o.status, seller: o.seller || sale, note: o.note || '', phone }, set)); delete set.from_id; Object.assign(o, set); }
      dup++; continue;
    }
    if (p.o && !ex[key]) { ex[key] = p.o; if (p.o.id !== key && (valid || p.edited)) ren.push({ rid: p.o.rid, from: p.o.id, to: key }); } // sale đã điền mã đơn / sửa dòng → đổi mã cũ thành mã hiện tại
    if (ex[key] && !seen['n' + ex[key].rid]) { const co = codeOwner(codeRaw, sale), cur = ex[key]; seen['n' + cur.rid] = 1; if (co && String(cur.note || '').indexOf(co) < 0) noteAdd.push({ rid: cur.rid, note: co + (cur.note ? ' · ' + cur.note : '') }); }
    if (ex[key]) { // đã nhập: file cũ đổi sang Đã giao / Hoàn / Huỷ / Đổi hàng thì cập nhật theo (không đè thay đổi làm trên CRM)
      const st1 = mapStatus(cell(r, m, 'status'), when), cur = ex[key];
      if (sync2(cur) && (p.edited || chkIds.indexOf(cur.id) >= 0) && !handEdit[cur.id] && !cur.adj_type && !seen['c' + cur.rid]) { // đơn đã ✏️ Hạ COD / Ký 1 phần / Đổi hàng trên CRM: giữ tiền thực thu, không lấy lại tiền trong file
        seen['c' + cur.rid] = 1; const amt = amount, items = rowItems(r, product, amt); // ô tiền trống / 0 → đơn 0đ (30/10/2026 anh Sơn: theo file)
        if (!isFileO(cur)) { // đơn tạo trên CRM: tiền gồm ship; cùng sản phẩm thì giữ nguyên các dòng hàng / quà; cùng ngày thì giữ giờ
          const sameP = multiP(cur) || prodOf(cur.items) === p.prod, sh = Math.min(Number(cur.shipping) || 0, amt);
          chg.push({ t0: Number(cur.time) || 0, tot0: Math.round(Number(cur.total) || 0), why: 'Sale sửa dòng đơn CRM trong file ' + shCfg.name, rid: cur.rid, time: fmtDate(cur.time, 'yyyyMMdd') === p.day ? cur.time : when, total: amt, subtotal: amt - sh, items: sameP ? cur.items : itemsText(items), line: sameP ? cur.line : normLine(cell(r, m, 'line'), product), ship: sameP ? cur.ship : String(cell(r, m, 'shipText') || '').trim() || shipText(items), name: cur.name, id: key,
            from: fmtDate(cur.time, 'dd/MM') + ' ' + (Number(cur.total) || 0).toLocaleString('vi-VN') + 'đ ' + String(cur.items || '').split('\n')[0].replace(/\s+x\d+\s*=.*$/, ''), to: fmtDate(when, 'dd/MM') + ' ' + amt.toLocaleString('vi-VN') + 'đ ' + product });
          chgPh[phone] = 1;
        } else {
        chg.push({ t0: Number(cur.time) || 0, tot0: Math.round(Number(cur.total) || 0), why: rule !== 'code' && fmtDate(cur.time, 'yyyyMMdd') !== p.day && !p.dc && !p.sw ? (p.fill ? 'Ô ngày trống: lấy ngày dòng trên (file ' + shCfg.name + ')' : 'Ngày theo cột ngày trong file ' + shCfg.name + ' (trước đây theo mã đơn)') : p.dc === 1 ? 'Ngày theo mã đơn ' + p.codeRaw + ' (file ' + shCfg.name + ')' : p.dc === 2 ? 'Năm của ngày ' + fmtDate(when, 'dd/MM') + ' suy theo các dòng xung quanh (file ' + shCfg.name + ')' : p.sw ? 'Ngày trong file ' + shCfg.name + ' bị đảo ngày/tháng (định dạng Mỹ)' : String(cur.source || '').endsWith(' – ' + shCfg.name) ? '' : 'Mã đơn trùng với dòng sheet khác (' + String(cur.source).replace(/^File .* – /, '') + ')', rid: cur.rid, time: when, total: amt, subtotal: amt, items: itemsText(items), line: normLine(cell(r, m, 'line'), product), ship: String(cell(r, m, 'shipText') || '').trim() || shipText(items), name: cur.name, id: key, from: fmtDate(cur.time, 'dd/MM') + ' ' + (Number(cur.total) || 0).toLocaleString('vi-VN') + 'đ ' + String(cur.items || '').split('\n')[0].replace(/\s+x\d+\s*=.*$/, ''), to: fmtDate(when, 'dd/MM') + ' ' + amt.toLocaleString('vi-VN') + 'đ ' + product });
        chgPh[phone] = 1;
        }
      }
      if (sync2(cur) && st1 !== cur.status && FINAL[st1]) {
        if (!FINAL[cur.status]) { upd.push({ rid: cur.rid, status: st1 }); cur.status = st1; }
        else if (EXPLICIT.test(nrm(cell(r, m, 'status')))) fix.push({ cur, status: st1 }); // sale sửa trạng thái đã chốt (vd nhập nhầm Hoàn → Đã giao): chỉ theo file nếu chưa ai đổi trên CRM / Viettel Post
      }
      // tên / địa chỉ khách sửa trong file (30/10/2026 anh Sơn: sửa ở đâu cũng được) → đơn CRM theo file; khách lấy tên, địa chỉ theo đơn gần nhất. Ô trống: giữ như cũ.
      if (sync2(cur) && !WP.pendPh[phone] && !seen['i' + cur.rid] && (when > Date.now() - 60 * DAY || Number(cur.time) > Date.now() - 60 * DAY)) {
        const nm1 = String(cell(r, m, 'name') || '').trim(), ad1 = String(cell(r, m, 'address') || '').trim().replace(/\s+/g, ' '), ad0 = (isFileO(cur) ? String(cur.address || '') : addrJoin(cur.address, cur.ward, cur.province)).trim().replace(/\s+/g, ' ');
        const iu = {}; if (nm1 && nm1 !== String(cur.name || '').trim()) iu.name = nm1; if (ad1 && ad1 !== ad0 && addrJoin(ad1) !== addrJoin(ad0)) { iu.address = ad1; iu.ward = isFileO(cur) ? cur.ward || '' : ''; iu.province = isFileO(cur) ? cur.province || '' : ''; }
        if (Object.keys(iu).length) { seen['i' + cur.rid] = 1; infoUpd.push(Object.assign({ rid: cur.rid, id: cur.id, from: cur.name }, iu)); Object.assign(cur, iu); chgPh[phone] = 1; }
      }
      dup++; continue;
    }
    if (gone[key] || alt.some(k => gone[k])) { dup++; continue; }
    if (crmDay[phone + '|' + fmtDate(when, 'yyyyMMdd') + '|' + amount]) { crmKeep[crmDay[phone + '|' + fmtDate(when, 'yyyyMMdd') + '|' + amount]] = 1; dup++; continue; } // đơn CRM / web đã ghi ngược vào file → không nhập lại
    if (seen[key]) { dup++; continue; } seen[key] = 1;
    if (until && when >= until) { afterCut++; continue; } // từ ngày này sale lên đơn trên CRM → không nhập để tránh trùng
    const items = rowItems(r, product, amount);
    const ctype = String(cell(r, m, 'ctype') || '').trim(), notes = [String(cell(r, m, 'note') || '').trim()];
    if (!valid && codeRaw) notes.push(codeRaw);
    const co = codeOwner(codeRaw, sale); if (co) notes.unshift(co);
    if (ctype && !/^(kh|khach)? ?(moi|cu|cu mua lai)$/.test(nrm(ctype)) && !/toi|cn|le/.test(nrm(ctype))) notes.push('Phân loại: ' + ctype);
    extra.forEach(i => { if (r[i] !== '' && r[i] != null) notes.push(cellText(H[i]) + ': ' + (isSerial(r[i]) && /ngay|lich|hen/.test(nrm(H[i])) ? fmtDate(serialToMs(r[i]), 'dd/MM/yyyy') : cellText(r[i]))); });
    const cb = cell(r, m, 'callback'); if (isSerial(cb) && serialToMs(cb) > Date.now()) callbacks[phone] = serialToMs(cb);
    const status = mapStatus(cell(r, m, 'status'), when);
    if (!phone) notes.unshift('Doanh thu sự kiện chia cho sale, không có SĐT khách');
    out.push({ id: key, time: when, name: String(cell(r, m, 'name') || '').trim() || 'Khách sự kiện', phone, email: '', province: '', ward: '', address: String(cell(r, m, 'address') || '').trim(), items: itemsText(items), subtotal: amount, shipping: 0, total: amount,
      payment: 'COD', note: notes.filter(String).join(' · '), status, source: label, first_source: label, consent: 1 /* khách trong file sale: mặc định đồng ý nhận ưu đãi (anh Sơn chọn 11/10/2026) */, paid: '', carrier: '', tracking: '', seller: sale, ca: caFromText(ctype, when, ca), line: normLine(cell(r, m, 'line'), product),
      ship: String(cell(r, m, 'shipText') || '').trim() || shipText(items), otype: otFromText(ctype) });
    if (!isVoid(status)) revenue += amount;
    if (phone) phones[phone] = String(cell(r, m, 'name') || '');
    if (!minD || when < minD) minD = when; if (!maxD || when > maxD) maxD = when;
  }
  const owners = await ownersOf(x, Object.keys(phones));
  const settled = await settledOf(x, Object.keys(phones), sale);
  const conflicts = Object.keys(phones).filter(p => owners[p] && owners[p].owner && owners[p].owner !== sale && settled[p] !== owners[p].owner).map(p => ({ phone: p, name: phones[p], owner: owners[p].owner }));
  const newCus = Object.keys(phones).filter(p => !owners[p]).length;
  if (fix.length) {
    const hand = {}; (await allIn(x.db, "SELECT ref, result FROM logs WHERE what = 'Đơn hàng' AND ref IN (SELECT value FROM json_each(?)) AND by_name != ?", [...new Set(fix.map(f => f.cur.id))], FILE_BY)).forEach(l => { if (/→ (Mới|Đã xác nhận|Đang giao|Đã giao|Huỷ|Hoàn|Đổi hàng)$/.test(l.result || '')) hand[l.ref] = 1; });
    fix.forEach(f => { if (hand[f.cur.id] || f.cur.status === f.status) return; upd.push({ rid: f.cur.rid, status: f.status, id: f.cur.id, name: f.cur.name, from: f.cur.status }); f.cur.status = f.status; });
  }
  // Đơn NK… của sheet này (30 ngày gần đây) không còn dòng nào trong file nhận, mà cùng SĐT có dòng khác cách ≤ 3 ngày: bản cũ của dòng đã sửa (nhập trước khi có lượt 2) → xoá cho khỏi tính 2 lần
  const orphan = []; Object.keys(pool).forEach(ph => pool[ph].forEach(o => { if (o.time > Date.now() - 30 * DAY && parsed.some(p => p.phone === ph && Math.abs(p.when - o.time) <= 3 * DAY && (!p.o || p.o.rid !== o.rid))) orphan.push(o); }));
  // Đơn mất khỏi file (29/10/2026: CRM tính dư cho Lương 25,9 triệu tháng 10): sale xoá dòng đơn huỷ (chuyển sang tab "Khách huỷ"), đánh lại mã đơn
  // (231004 → 231003), gộp 2 dòng thành 1 → đơn cũ vẫn nằm trên CRM. Đơn của sheet này từ đầu tháng trước, không dòng nào trong file nhận → xoá, báo Quản trị.
  // 30/10/2026 anh Sơn: doanh số sale theo file → xoá cả đơn đã giao / hoàn / có vận đơn / đã sửa trên CRM. Chỉ giữ: mã còn ở dòng file bị bỏ qua (sale đang sửa dở SĐT…); mất > 15 đơn 1 lượt (file hỏng / đổi cột) → chỉ báo.
  const keepRid = {}; Object.keys(claimed).forEach(r => { keepRid[r] = 1; }); parsed.forEach(p => { [p.o, ex[p.key], p.web].forEach(o => { if (o) keepRid[o.rid] = 1; }); }); orphan.concat(wDel).forEach(o => { keepRid[o.rid] = 1; }); Object.keys(crmKeep).forEach(r => { keepRid[r] = 1; });
  const lost = [], lostHold = [];
  if (parsed.length >= 10) {
    const vn = new Date(Date.now() + 7 * 3600e3), from = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - 1, 1) - 7 * 3600e3; // 0h ngày 1 tháng trước, giờ VN
    const L = (await all(x.db, "SELECT rid, id, status, source, seller, name, phone, time, total, tracking, trk FROM orders WHERE seller = ? AND time >= ?", sale, from))
      .filter(o => !keepRid[o.rid] && !WP.pend[o.id] && (isFileO(o) ? String(o.source).endsWith(' – ' + shCfg.name) : WP.added[o.id]) && !skipCodes[o.id] && !skipCodes[String(o.id).replace(/-\d{4}$/, '')]);
    lost.push(...L);
    if (lost.length > 15) { lostHold.push(...lost); lost.length = 0; }
  }
  const summary = out.length + ' đơn mới, ' + dup + ' đã có' + (upd.length ? ' (' + upd.length + ' cập nhật trạng thái)' : '') + (ren.length ? ', ' + ren.length + ' đơn nhận mã đơn mới' : '') + (chg.length ? ', ' + chg.length + ' đơn sửa theo file' : '') + (orphan.length ? ', xoá ' + orphan.length + ' đơn trùng' : '') + (lost.length ? ', xoá ' + lost.length + ' đơn không còn trong file' : '') + (lostHold.length ? ', ' + lostHold.length + ' đơn không còn trong file cần xem (đã báo Quản trị)' : '') + (afterCut ? ', ' + afterCut + ' đơn sau ngày chốt bỏ qua' : '') + ', ' + skip + ' dòng bỏ qua' + (far.length ? ', ' + far.length + ' mã đơn lệch ô ngày quá 45 ngày (lấy theo mã)' : '');
  const res = { updated: upd.length, renamed: ren.length, changed: chg.length, removed: orphan.length, lost: lost.length, lostHold: lostHold.length, afterCut, rows: data.rows.length, newOrders: out.length, dup, skip, customers: Object.keys(phones).length, newCustomers: newCus, conflicts: conflicts.slice(0, 50), conflictCount: conflicts.length, revenue, from: minD, to: maxD, far, summary };
  // SĐT sửa trong file (cùng đơn: cùng mã, tiền, tên / SĐT gần giống) → 30/10/2026 anh Sơn: đơn CRM đổi theo file. Còn đơn trùng mã + SĐT mới (tạo trước đây) → chỉ báo Quản trị xoá.
  const phFix = phChg.filter(c => !c.dup && !WP.pend[c.id] && !WP.pendPh[c.from]), phAsk = phChg.filter(c => phFix.indexOf(c) < 0);
  if (phFix.length) res.summary += ', ' + phFix.length + ' đơn đổi SĐT theo file';
  if (phAsk.length) { res.phChg = phAsk.slice(0, 50); res.summary += ', ' + phAsk.length + ' đơn file ghi SĐT khác CRM (giữ đơn cũ, đã báo Quản trị)'; if (!dry) await phChgAlert(x, sale, shCfg.name, phAsk); }
  if (infoUpd.length) res.summary += ', ' + infoUpd.length + ' đơn sửa tên / địa chỉ theo file';
  if (dry && shCfg.rule) res.chgList = chg.map(c => ({ id: c.id, name: c.name, from: c.from, to: c.to, why: c.why, t0: Number((ex[c.id] || {}).time) || 0, t1: c.time, total: c.total })); // xem trước quy tắc ngày
  res.merged = wMerge.length; res.mergedDel = wDel.length; if (wMerge.length) res.summary += ', ' + wMerge.length + ' dòng là đơn web/CRM sale lên lại (không tính thêm đơn' + (wDel.length ? ', xoá ' + wDel.length + ' đơn trùng' : '') + ')';
  if (!dry && (lost.length || lostHold.length)) await lostAlert(x, sale, shCfg.name, lost, lostHold);
  if (dry || (!out.length && !upd.length && !ren.length && !chg.length && !orphan.length && !lost.length && !wDel.length && !wUpd.length && !wlDirty && !noteAdd.length && !phFix.length && !infoUpd.length)) return res;
  for (const c of phFix) { await run(x.db, 'UPDATE orders SET phone = ? WHERE rid = ?', c.to, c.rid); chgPh[c.from] = 1; chgPh[c.to] = 1; await crmLog(x, { name: FILE_BY }, 'Đơn hàng', c.id, c.name, 'SĐT ' + c.from + ' → ' + c.to, 'Sale sửa SĐT trong file ' + shCfg.name); }
  for (let i = 0; i < infoUpd.length; i += 200) await run(x.db, "UPDATE orders SET name = coalesce(json_extract(j.value, '$.name'), orders.name), address = coalesce(json_extract(j.value, '$.address'), orders.address), ward = coalesce(json_extract(j.value, '$.ward'), orders.ward), province = coalesce(json_extract(j.value, '$.province'), orders.province) FROM json_each(?) j WHERE orders.rid = json_extract(j.value, '$.rid')", JSON.stringify(infoUpd.slice(i, i + 200)));
  if (infoUpd.length) await insertMany(x.db, 'logs', ['time', 'by_name', 'what', 'ref', 'name', 'result', 'note'], infoUpd.map(c => ({ time: Date.now(), by_name: FILE_BY, what: 'Đơn hàng', ref: String(c.id), name: c.name || c.from || '', result: 'Sửa theo file: ' + [c.name ? 'tên ' + c.from + ' → ' + c.name : '', c.address ? 'địa chỉ → ' + c.address : ''].filter(String).join(' · ').slice(0, 280), note: 'Sale sửa trong file ' + shCfg.name })));
  for (let i = 0; i < noteAdd.length; i += 300) await run(x.db, "UPDATE orders SET note = json_extract(j.value, '$.note') FROM json_each(?) j WHERE orders.rid = json_extract(j.value, '$.rid')", JSON.stringify(noteAdd.slice(i, i + 300)));
  if (wlDirty) { const ks = Object.keys(wlink); ks.slice(0, Math.max(0, ks.length - 5000)).forEach(k => { delete wlink[k]; }); await kvSet(x.db, 'wlink', JSON.stringify(wlink)); }
  if (wDel.length) {
    await run(x.db, 'DELETE FROM orders WHERE rid IN (SELECT value FROM json_each(?))', JSON.stringify(wDel.map(o => o.rid)));
    await delMark(x, wDel.map(o => Object.assign({}, o, { source: '' })), []); // không ghi mã vào danh sách "đã xoá": đơn web nhận lại chính mã này
    for (const o of wDel) { const p = parsed.find(q => (q.o && q.o.rid === o.rid) || ex[q.key] === o); chgPh[o.phone] = 1; await crmLog(x, { name: FILE_BY }, 'Xoá dữ liệu', '', o.name, 'Xoá đơn trùng ' + o.id, (Number(o.total) || 0).toLocaleString('vi-VN') + 'đ · ' + o.phone + ' · là đơn ' + (p ? p.webId0 : 'web') + ' (' + (p ? fmtDate(p.web.time, 'dd/MM') : '') + ') sale lên lại trong file ' + shCfg.name); }
  }
  for (const p of wMerge) if (!wDel.some(o => p.o && o.rid === p.o.rid)) await crmLog(x, { name: FILE_BY }, 'Đơn hàng', p.web.id, p.web.name, 'Ghép dòng file ' + (p.codeRaw || fmtDate(p.when, 'dd/MM')) + ' vào đơn này', 'Sale lên lại đơn trong file ' + shCfg.name + ', không tính thêm đơn');
  for (const u of wUpd) {
    chgPh[u.phone] = 1; await run(x.db, 'UPDATE orders SET id = ?, status = ?, seller = ?, note = ? WHERE rid = ?', u.id, u.status, u.seller, u.note, u.rid);
    if (u.from_id) { await run(x.db, 'UPDATE logs SET ref = ? WHERE ref = ?', u.id, u.from_id); await crmLog(x, { name: FILE_BY }, 'Đơn hàng', u.id, u.name, 'Đổi mã đơn ' + u.from_id + ' → ' + u.id, 'Khách đặt web, sale lên đơn trong file ' + shCfg.name + ' (vẫn tính là đơn Website)'); }
    if (u.status !== u.from) await crmLog(x, { name: FILE_BY }, 'Đơn hàng', u.id, u.name, u.from + ' → ' + u.status, 'Theo dòng sale lên trong file ' + shCfg.name);
  }
  for (let i = 0; i < ren.length; i += 300) { // gộp: lần đầu đọc mã có dấu / khoảng trắng ("Lương 010401") → hàng trăm đơn đổi mã 1 lượt
    const part = JSON.stringify(ren.slice(i, i + 300));
    await run(x.db, "UPDATE orders SET id = json_extract(j.value, '$.to') FROM json_each(?) j WHERE orders.rid = json_extract(j.value, '$.rid')", part);
    await run(x.db, "UPDATE logs SET ref = json_extract(j.value, '$.to') FROM json_each(?) j WHERE logs.ref = json_extract(j.value, '$.from')", part);
  }
  // 25/11/2026 (rà soát bảo mật): đơn từ tháng trước (lương tháng đó có thể đã chốt) mà sale sửa TIỀN trong file → CRM giữ số cũ, ghi nhật ký 1 lần (giống chặn ✏️ Sửa đơn trên CRM). Quản lý sửa trên CRM.
  const mS0 = monthStartVN(Date.now()), lockC = chg.filter(c => c.t0 && c.t0 < mS0 && Math.round(Number(c.total) || 0) !== c.tot0);
  if (lockC.length) {
    for (const c of lockC) chg.splice(chg.indexOf(c), 1);
    const newL = []; for (const c of lockC) { const k = 'lkchg_' + c.rid + '_' + Math.round(Number(c.total) || 0); if (!(await kvGet(x.db, k))) { await kvSet(x.db, k, '1', 60 * DAY); newL.push(c); } }
    if (newL.length) await insertMany(x.db, 'logs', ['time', 'by_name', 'what', 'ref', 'name', 'result', 'note'], newL.map(c => ({ time: Date.now(), by_name: FILE_BY, what: 'Đơn hàng', ref: String(c.id || ''), name: c.name || '', result: 'KHÔNG sửa tiền theo file (đơn tháng trước): ' + (c.from || '') + ' → ' + (c.to || ''), note: 'Sale sửa tiền đơn tháng trước trong file ' + shCfg.name + '. CRM giữ số cũ; cần sửa thì quản lý sửa trên CRM.' })));
  }
  for (let i = 0; i < chg.length; i += 200) await run(x.db, "UPDATE orders SET time = json_extract(j.value, '$.time'), total = json_extract(j.value, '$.total'), subtotal = json_extract(j.value, '$.subtotal'), items = json_extract(j.value, '$.items'), line = json_extract(j.value, '$.line'), ship = json_extract(j.value, '$.ship') FROM json_each(?) j WHERE orders.rid = json_extract(j.value, '$.rid')", JSON.stringify(chg.slice(i, i + 200)));
  const now0 = Date.now(); await insertMany(x.db, 'logs', ['time', 'by_name', 'what', 'ref', 'name', 'result', 'note'], chg.map(c => ({ time: now0, by_name: FILE_BY, what: 'Đơn hàng', ref: String(c.id), name: c.name || '', result: 'Sửa theo file: ' + c.from + ' → ' + c.to, note: c.why || 'Sale sửa dòng trong file ' + shCfg.name })));
  if (orphan.length) {
    await run(x.db, 'DELETE FROM orders WHERE rid IN (SELECT value FROM json_each(?))', JSON.stringify(orphan.map(o => o.rid)));
    await delMark(x, orphan, []);
    for (const o of orphan) { chgPh[o.phone] = 1; await crmLog(x, { name: FILE_BY }, 'Xoá dữ liệu', '', o.name, 'Xoá đơn trùng ' + o.id, (Number(o.total) || 0).toLocaleString('vi-VN') + 'đ · ' + o.phone + ' · dòng trong file ' + shCfg.name + ' đã sửa'); }
  }
  if (lost.length) {
    await run(x.db, 'DELETE FROM orders WHERE rid IN (SELECT value FROM json_each(?))', JSON.stringify(lost.map(o => o.rid)));
    await delMark(x, lost.map(o => Object.assign({}, o, { source: '' })), []); // không ghi mã vào danh sách "đã xoá": sale dán lại dòng vào file thì nhập lại được
    for (const o of lost) { if (o.phone) chgPh[o.phone] = 1; await crmLog(x, { name: FILE_BY }, 'Xoá dữ liệu', '', o.name, 'Xoá đơn ' + o.id, (Number(o.total) || 0).toLocaleString('vi-VN') + 'đ · ' + o.phone + ' · không còn trong file ' + shCfg.name + ' (sale xoá dòng / đổi mã đơn)'); }
  }
  out.sort((a, b) => a.time - b.time);
  await insertMany(x.db, 'orders', ORDER_COLS, out);
  const ots = out.filter(o => o.otype).map(o => ({ id: o.id, s: o.source, t: o.otype }));
  for (let i = 0; i < ots.length; i += 500) await run(x.db, "UPDATE orders SET otype = json_extract(j.value, '$.t') FROM json_each(?) j WHERE orders.id = json_extract(j.value, '$.id') AND orders.source = json_extract(j.value, '$.s') AND COALESCE(orders.otype,'') = ''", JSON.stringify(ots.slice(i, i + 500)));
  for (const u of upd) if (u.from) await crmLog(x, { name: FILE_BY }, 'Đơn hàng', u.id, u.name, u.from + ' → ' + u.status, 'Sale sửa trong file ' + shCfg.name);
  for (let i = 0; i < upd.length; i += 500) await run(x.db, "UPDATE orders SET status = json_extract(j.value, '$.status') FROM json_each(?) j WHERE orders.rid = json_extract(j.value, '$.rid')", JSON.stringify(upd.slice(i, i + 500)));
  const own = {}, keep = await keepOf(x); Object.keys(phones).forEach(p => { own[p] = keep[p] || sale; });
  const updPhones = upd.length ? (await allIn(x.db, 'SELECT DISTINCT phone FROM orders WHERE rid IN (SELECT value FROM json_each(?))', upd.map(u => u.rid))).map(r => r.phone) : [];
  await recalc(x, [...new Set(Object.keys(phones).concat(updPhones, Object.keys(chgPh)))], { owners: own });
  await setCallbacks(x, callbacks);
  return res;
}
const nameKey = n => nrm(n).replace(/\(\s*[x×]\s*\)/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/0\d{9,10}/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const digitDiff = (a, b) => a.length === b.length ? [...a].filter((c, i) => c !== b[i]).length : 99;
/** Đơn đã nhập (o) và dòng file (p) cùng mã đơn nhưng khác SĐT: có phải cùng 1 đơn, sale chỉ sửa số? */
function sameOrder(o, p, name) {
  if (String(o.source || '').indexOf('File ') !== 0 || Math.abs(Number(o.time) - p.when) > 7 * DAY || (p.amount && Number(o.total) !== p.amount)) return false;
  const a = nameKey(o.name), b = nameKey(name);
  return digitDiff(o.phone, p.phone) <= 2 || (!!a && a === b);
}
/** Báo Quản trị (Telegram + Nhật ký) đơn file đổi SĐT. Mỗi mã đơn + số mới chỉ báo 1 lần. */
async function phChgAlert(x, sale, sheet, list) {
  try {
    const K = 'ph_chg_seen', seen = (await kvJson(x.db, K, {})) || {}, now = Date.now(), fresh = list.filter(c => !seen[c.id + '|' + c.to]);
    if (!fresh.length) return;
    fresh.forEach(c => { seen[c.id + '|' + c.to] = now; }); Object.keys(seen).forEach(k => { if (now - seen[k] > 90 * DAY) delete seen[k]; });
    await kvSet(x.db, K, JSON.stringify(seen));
    for (const c of fresh) await crmLog(x, { name: FILE_BY }, 'Đơn hàng', c.id, c.name, 'File ghi SĐT ' + c.to + ' (CRM: ' + c.from + ')', 'Cùng mã đơn trong file ' + sheet + ' của ' + sale + ': không tạo đơn mới' + (c.dup ? '; đang có đơn trùng ' + c.dup : ''));
    const msg = '⚠️ <b>File ' + esc(sale) + ' (' + esc(sheet) + '): ' + fresh.length + ' đơn đổi số điện thoại</b>\n' +
      fresh.slice(0, 15).map(c => '• ' + esc(c.id) + ' – ' + esc(c.name) + ': CRM ' + c.from + ' → file ' + c.to + (c.dup ? ' (có đơn trùng <b>' + esc(c.dup) + '</b>, nên xoá)' : '')).join('\n') + (fresh.length > 15 ? '\n…' : '') +
      '\n\nCRM giữ đơn cũ, không tạo đơn mới.\n• Số trong file đúng → mở đơn trên CRM, sửa SĐT.\n• Số trong file sai → nhắc sale sửa lại file.\n' + CRM_URL + '/#don-hang';
    for (const u of (await crmUsers(x)).filter(u => u.active && u.role === 'Quản trị' && u.tg)) await telegramUser(x, u.name, msg);
  } catch (e) { console.log('phChgAlert', e && e.message); }
}

/** Báo Quản trị (Telegram) đơn file không còn trong file: đã xoá (lost) và cần người xem (hold). Mỗi đơn chỉ báo 1 lần. */
async function lostAlert(x, sale, sheet, lost, hold) {
  try {
    const K = 'lost_seen', seen = (await kvJson(x.db, K, {})) || {}, now = Date.now(), h = hold.filter(o => !seen[o.rid]);
    if (!lost.length && !h.length) return;
    h.forEach(o => { seen[o.rid] = now; }); Object.keys(seen).forEach(k => { if (now - seen[k] > 90 * DAY) delete seen[k]; });
    await kvSet(x.db, K, JSON.stringify(seen));
    const line = o => '• ' + esc(o.id) + ' – ' + esc(o.name) + ' – ' + fmtDate(o.time, 'dd/MM') + ' – ' + (Number(o.total) || 0).toLocaleString('vi-VN') + 'đ (' + esc(o.status) + ')';
    const msg = '🧹 <b>File ' + esc(sale) + ' (' + esc(sheet) + '): đơn không còn trong file</b>\n' +
      (lost.length ? '\nĐã xoá khỏi CRM ' + lost.length + ' đơn (sale xoá dòng / đổi mã đơn), doanh số của sale tự trừ:\n' + lost.slice(0, 15).map(line).join('\n') + (lost.length > 15 ? '\n…' : '') + '\n' : '') +
      (h.length ? '\nCần xem ' + h.length + ' đơn (mất quá nhiều đơn 1 lúc, có thể file bị hỏng / đổi cột), CRM chưa xoá:\n' + h.slice(0, 15).map(line).join('\n') + (h.length > 15 ? '\n…' : '') + '\nĐơn đúng → nhắc sale thêm lại dòng vào file. Đơn thừa → Quản trị xoá trên CRM.\n' : '') + CRM_URL + '/#don-hang';
    for (const u of (await crmUsers(x)).filter(u => u.active && u.role === 'Quản trị' && u.tg)) await telegramUser(x, u.name, msg);
  } catch (e) { console.log('lostAlert', e && e.message); }
}

/** Sau khi nhập các sheet đơn hàng: khách chưa ai phụ trách mà đơn gần nhất do sale này bán → giao cho sale. */
async function srcFinish(x, u, d) {
  const src = (await srcList(x)).find(s => s.id === d.id); if (!src) return { ok: false, error: 'Không tìm thấy nguồn.' };
  await run(x.db, "UPDATE customers SET owner = ? WHERE (owner = '' OR owner IS NULL) AND last_seller = ?", src.sale, src.sale);
  return { ok: true };
}

/** Sheet khách & nhật ký chăm sóc ("cop số"…): ghép nhật ký vào hồ sơ khách; người chưa mua → khách tiềm năng. */
async function importCare(x, src, shCfg, data, dry, idx, onlyCus) { // onlyCus: chỉ ghi vào hồ sơ khách đã có (cột chăm sóc trong sheet đơn), không tạo khách tiềm năng
  const m = shCfg.map || {}, ex = (shCfg.extra || []).map(Number).filter(i => i >= 0), sale = src.sale, ctx = dateCtx(data.rows, shCfg.map || {}), per = {}, order = [], nowMs = Date.now(), wbk = await wbKeys(x, src.id), AL = await phoneAlias(x); let skip = 0;
  data.rows.forEach((r, i) => {
    const when = toDate(cell(r, m, 'date'), ctx); // đọc mọi dòng: sale hay ghi tiếp vào dòng cũ; chỉ khách có thay đổi mới xử lý (xem cs_)
    const fp = toPhone(cell(r, m, 'phone')), phone = AL[fp] || fp; if (!phone) { if (nonEmpty(r)) skip++; return; }
    let p = per[phone]; if (!p) { p = per[phone] = { name: '', entries: [], seen: {}, extra: [], last: null, status: '', product: '', amount: 0 }; order.push(phone); }
    p.name = String(cell(r, m, 'name') || p.name).trim(); if (when && (!p.last || when > p.last)) p.last = when;
    const hl = String(cell(r, m, 'health') || '').trim();
    [cell(r, m, 'note')].concat(ex.map(i => r[i])).map(v => isSerial(v) ? fmtDate(serialToMs(v), 'dd/MM/yyyy') : String(v == null ? '' : v).trim()).filter(String).forEach(n => splitNote(n, when || null, nowMs).forEach(e => { const key = e.t + '|' + e.text; if (!p.seen[key] && !wbHas(wbk, phone, e.text) && !wbHas(wbk, fp, e.text)) { p.seen[key] = 1; p.entries.push(e); } })); // dòng do CRM ghi ngược: bỏ; cột thêm (vd "CS 1", "CS 2") cũng là nhật ký
    nameMarks(cell(r, m, 'name')).concat(hl ? ['Sức khoẻ: ' + hl] : []).forEach(v => { if (p.extra.indexOf(v) < 0) p.extra.push(v); });
    p.status = String(cell(r, m, 'status') || p.status); p.product = String(cell(r, m, 'product') || p.product); p.amount = p.amount || toMoney(cell(r, m, 'amount'));
  });
  order.forEach(ph => { // nhật ký mới nhất lên đầu; lần cuối khách có phản hồi → care_at
    const p = per[ph]; p.entries.sort((a, b) => (b.t || 0) - (a.t || 0));
    p.notes = p.extra.concat(p.entries.map(e => (e.t ? fmtDate(e.t, 'dd/MM/yy') + ': ' : '') + e.text));
    const rp = p.entries.filter(e => e.t && e.res && e.res !== 'Không nghe máy')[0]; if (rp) { p.replyAt = rp.t; p.replyRes = rp.res; }
  });
  const sigK = 'cs_' + hashKey(src.id + '|' + shCfg.name), oldSig = (await kvJson(x.db, sigK, {})) || {}, newSig = {};
  order.forEach(ph => { const p = per[ph]; newSig[ph] = hashKey(p.name + '#' + p.status + '#' + p.notes.join('\n')); });
  const allPh = order.splice(0); allPh.filter(ph => oldSig[ph] !== newSig[ph]).forEach(ph => order.push(ph)); // khách không đổi chữ nào: bỏ qua, đỡ lượt đọc máy chủ
  const owners = await ownersOf(x, order);
  if (dry) for (const sc of src.cfg.sheets || []) { // xem trước: coi như các sheet đơn hàng đã được nhập
    if (sc.role !== 'orders') continue; const dd = await srcRows(x, src, sc), mm = sc.map || {};
    dd.rows.forEach(r => { const f0 = toPhone(cell(r, mm, 'phone')), ph = AL[f0] || f0; if (ph && !owners[ph] && per[ph]) owners[ph] = { owner: sale, name: '' }; });
  }
  const ids = order.map(ph => 'CS' + hashKey(sale + '|' + ph)), oldIds = order.map(ph => 'CS' + hashKeyLegacy(sale + '|' + ph)); // oldIds: mã do Apps Script cũ tạo
  const have = {}; (await allIn(x.db, 'SELECT id FROM leads WHERE id IN (SELECT value FROM json_each(?))', ids.concat(oldIds))).forEach(r => { have[r.id] = 1; });
  (await allIn(x.db, "SELECT phone FROM leads WHERE id LIKE 'CS%' AND phone IN (SELECT value FROM json_each(?))", order)).forEach(r => { have['p' + r.phone] = 1; }); // đã nhập từ file (tên sale lúc đó có thể khác)
  const openP = {}; (await allIn(x.db, "SELECT phone FROM leads WHERE status IN ('Mới hỏi', 'Đang tư vấn') AND phone IN (SELECT value FROM json_each(?))", order)).forEach(r => { openP[r.phone] = 1; });
  const settled = await settledOf(x, order, sale), keep = await keepOf(x);
  const toNote = [], toLead = [], leads = [], conflicts = [], now = Date.now(), head = '— Nhật ký cũ (' + shCfg.name + ') —';
  order.forEach((ph, k) => {
    const p = per[ph];
    if (onlyCus && !owners[ph]) { delete newSig[ph]; return; } // khách chưa có hồ sơ (đơn vừa nhập): lần sau ghi
    if (owners[ph]) { if (owners[ph].owner && owners[ph].owner !== sale && settled[ph] !== owners[ph].owner) conflicts.push({ phone: ph, name: p.name, owner: owners[ph].owner }); if (p.notes.length) toNote.push(ph); return; }
    const id = ids[k]; if (have[id] || have[oldIds[k]] || have['p' + ph] || openP[ph]) { if (p.notes.length) toLead.push(ph); return; }
    const st = nrm(p.status), recent = p.last && now - p.last <= 30 * DAY;
    const status = /huy/.test(st) ? 'Không mua' : /chot|len don/.test(st) ? 'Đã chốt' : recent ? 'Đang tư vấn' : 'Không mua';
    const reason = status === 'Không mua' ? (/huy/.test(st) ? 'Huỷ' : 'Chưa mua (dữ liệu cũ)') : '';
    leads.push({ id, time: p.last || now, name: p.name, phone: ph, channel: 'File cũ – ' + shCfg.name, interest: p.product, status, owner: keep[ph] || sale, last_at: p.last || null, callback: null, reason, note: p.notes.join('\n').slice(0, 45000), order_id: '', by_name: 'Đồng bộ ' + sale });
  });
  const open = leads.filter(l => l.status === 'Đang tư vấn').length;
  const summary = toNote.length + ' khách được thêm nhật ký cũ, ' + leads.length + ' người chưa mua → tiềm năng (' + open + ' còn theo dõi), ' + skip + ' dòng bỏ qua';
  const res = { rows: data.rows.length, from: 0, people: order.length, notes: toNote.length, newLeads: leads.length, openLeads: open, conflicts: conflicts.slice(0, 50), conflictCount: conflicts.length, skip, summary, done: data.rows.length };
  if (dry) return res;
  if (toNote.length) {
    const cur = {}; (await allIn(x.db, 'SELECT phone, note FROM customers WHERE phone IN (SELECT value FROM json_each(?))', toNote)).forEach(r => { cur[r.phone] = r.note || ''; });
    const up = toNote.map(ph => { const c = cur[ph] || '', add = per[ph].notes.filter(l => c.indexOf(l) < 0).join('\n'); if (!add) return null; return { p: ph, n: (c.indexOf(head) >= 0 ? c + '\n' + add : (c ? c + '\n' : '') + head + '\n' + add).slice(0, 45000), a: per[ph].replyAt || null, r: per[ph].replyRes || '' }; }).filter(Boolean); // đọc lại sheet: dòng đã có thì không chép lần nữa
    const newer = "json_extract(j.value, '$.a') IS NOT NULL AND (customers.care_at IS NULL OR customers.care_at < json_extract(j.value, '$.a'))";
    for (let i = 0; i < up.length; i += 300) await run(x.db, "UPDATE customers SET note = json_extract(j.value, '$.n'), owner = CASE WHEN customers.owner IS NULL OR customers.owner = '' THEN ? ELSE customers.owner END, care_at = CASE WHEN " + newer + " THEN json_extract(j.value, '$.a') ELSE customers.care_at END, care_result = CASE WHEN " + newer + " THEN json_extract(j.value, '$.r') ELSE customers.care_result END FROM json_each(?) j WHERE customers.phone = json_extract(j.value, '$.p')", sale, JSON.stringify(up.slice(i, i + 300)));
  }
  if (toLead.length) {
    const lu = await allIn(x.db, "SELECT id, phone, note FROM leads WHERE phone IN (SELECT value FROM json_each(?)) AND (id LIKE 'CS%' OR status IN ('Mới hỏi', 'Đang tư vấn'))", toLead);
    const up = lu.map(l => { const c = l.note || '', add = per[l.phone].notes.filter(v => c.indexOf(v) < 0).join('\n'); return add ? { k: l.id, n: (c ? c + '\n' : '') + (c.indexOf(head) >= 0 ? '' : head + '\n') + add } : null; }).filter(Boolean);
    for (let i = 0; i < up.length; i += 300) await run(x.db, "UPDATE leads SET note = substr(json_extract(j.value, '$.n'), 1, 45000) FROM json_each(?) j WHERE leads.id = json_extract(j.value, '$.k')", JSON.stringify(up.slice(i, i + 300)));
  }
  await insertMany(x.db, 'leads', LEAD_COLS, leads, 'ON CONFLICT(id) DO NOTHING');
  await kvSet(x.db, sigK, JSON.stringify(newSig));
  return res;
}

/** Sheet khách từ chối / bom hàng: gắn nhãn ⚠️ cho khách, người chưa mua → tiềm năng "Không mua". */
async function importReject(x, src, shCfg, data, dry) {
  const m = shCfg.map || {}, sale = src.sale, per = {}, AL = await phoneAlias(x);
  data.rows.forEach(r => { const f0 = toPhone(cell(r, m, 'phone')), ph = AL[f0] || f0; if (!ph) return; per[ph] = per[ph] || { name: String(cell(r, m, 'name') || ''), why: [] }; const n = String(cell(r, m, 'note') || cell(r, m, 'status') || '').trim(); if (n) per[ph].why.push(n); });
  const phs = Object.keys(per), owners = await ownersOf(x, phs), flags = [], leads = [];
  const have = {}; (await allIn(x.db, 'SELECT id FROM leads WHERE id IN (SELECT value FROM json_each(?))', phs.flatMap(ph => ['TC' + hashKey(sale + '|' + ph), 'TC' + hashKeyLegacy(sale + '|' + ph)]))).forEach(r => { have[r.id] = 1; });
  (await allIn(x.db, "SELECT phone FROM leads WHERE id LIKE 'TC%' AND phone IN (SELECT value FROM json_each(?))", phs)).forEach(r => { have['p' + r.phone] = 1; }); // đã nhập (tên sale lúc đó có thể khác)
  phs.forEach(ph => {
    const bom = /bom/i.test(per[ph].why.join(' '));
    if (owners[ph]) flags.push({ p: ph, f: bom ? 'Bom hàng' : 'Từ chối' });
    else { const id = 'TC' + hashKey(sale + '|' + ph); if (!have[id] && !have['TC' + hashKeyLegacy(sale + '|' + ph)] && !have['p' + ph]) leads.push({ id, time: Date.now(), name: per[ph].name, phone: ph, channel: 'File cũ – ' + shCfg.name, interest: '', status: 'Không mua', owner: sale, last_at: null, callback: null, reason: bom ? 'Bom hàng' : 'Từ chối', note: per[ph].why.join('\n'), order_id: '', by_name: 'Đồng bộ ' + sale }); }
  });
  const res = { rows: data.rows.length, people: phs.length, flagged: flags.length, newLeads: leads.length, summary: flags.length + ' khách gắn nhãn cảnh báo, ' + leads.length + ' người vào danh sách "Không mua"' };
  if (dry) return res;
  for (let i = 0; i < flags.length; i += 500) await run(x.db, "UPDATE customers SET flag = json_extract(j.value, '$.f') FROM json_each(?) j WHERE customers.phone = json_extract(j.value, '$.p') AND (customers.flag IS NULL OR customers.flag = '')", JSON.stringify(flags.slice(i, i + 500)));
  await insertMany(x.db, 'leads', LEAD_COLS, leads, 'ON CONFLICT(id) DO NOTHING');
  return res;
}

/* ---------- file số quảng cáo chung */
async function adsSave(x, u, d) {
  const cfg = d.cfg || {}; cfg.fileId = fileIdOf(cfg.url); if (!cfg.fileId) return { ok: false, error: 'Link file chưa đúng.' };
  cfg.mode = cfg.mode === 'crm' ? 'crm' : 'staff';
  const old = await adsCfg(x); if (old && old.last) cfg.last = old.last;
  if (old && old.crmAt && cfg.mode !== 'crm' && !('crmAt' in (d.cfg || {}))) cfg.crmAt = old.crmAt; // 20/11/2026: giữ hẹn giờ bật CRM tự chia (adsCrmAt) khi lưu cài đặt file
  await kvSet(x.db, 'ads_cfg', JSON.stringify(cfg));
  await crmLog(x, u, 'Cài đặt', '-', '', 'File số QC: ' + (cfg.mode === 'crm' ? 'CRM tự chia' : 'nhân sự chia') + (cfg.auto ? ', tự đồng bộ 10 phút/lần' : ''), '');
  return { ok: true };
}
/** Ngày của từng dòng file số quảng cáo. Ngày ghi ở 1 dòng áp dụng cho các dòng bên dưới tới khi gặp ngày mới (nhân sự thường chỉ ghi ở dòng đầu,
 *  hoặc quên ghi). Ngày tương lai hoặc gõ đảo (vd 10/2 thành 2/10, nằm giữa dữ liệu cũ) bị coi như ô trống: ngày coi là sai khi bên dưới có từ
 *  5 dòng sớm hơn nó trên 2 ngày (file ghi theo thứ tự thời gian; 1–2 dòng gõ nhầm bên dưới không làm hỏng ngày đúng). Trả về mili giây hoặc 0. */
function adsDays(raw) {
  const ctx = { us: usDates(raw) }, t = raw.map(v => toDate(v, ctx) || 0), lim = Date.now() + DAY, low = []; // low: 5 ngày sớm nhất ở các dòng bên dưới
  for (let i = t.length - 1; i >= 0; i--) {
    const v = t[i]; if (!v) continue;
    if (v > lim || (low.length >= 5 && low[4] < v - 2 * DAY)) t[i] = 0;
    low.push(v); low.sort((a, b) => a - b); if (low.length > 5) low.pop();
  }
  let last = 0; return t.map(v => (last = v || last));
}
/** Cột "Trùng sale" của file số quảng cáo = sale phụ trách khách, đồng bộ 2 chiều: sửa ở đâu sau cùng thì lấy theo đó.
 *  keep = {sđt: tên CRM} đọc từ file; kv ads_keep = trạng thái lần trước. Bảng owner_chg (trigger) ghi các lần đổi người phụ trách trên CRM.
 *  - Đổi trên CRM sau lần đọc trước → ghi tên (alias) vào cột Trùng sale của file (các dòng đã ghi + dòng dưới cùng của số đó), keep theo CRM.
 *  - Cột trong file đổi so với lần trước (lần đầu: mọi số) → đổi người phụ trách khách đã mua + khách hỏi đang mở, ghi Khách trùng sale như đã chốt.
 *  rowsOf = {sđt: [{sheet, row, col, has}]} các dòng có số đó trong file. Sửa keep tại chỗ (khách hỏi mới từ file lấy theo keep). */
async function syncKeep(x, keep, rowsOf, users, dry) {
  const prevRaw = await kvGet(x.db, 'ads_keep'), prev = prevRaw ? JSON.parse(prevRaw) : {}, fresh = !prevRaw; // lần đầu: file là gốc
  const ocLast = +(await kvGet(x.db, 'oc_last')) || 0, active = {}; users.forEach(y => { active[y.name] = y; });
  const chg = await all(x.db, 'SELECT id, phone, owner FROM owner_chg WHERE id > ? ORDER BY id', ocLast), crm = {};
  let ocMax = ocLast; chg.forEach(r => { ocMax = Math.max(ocMax, r.id); if (!fresh && rowsOf[r.phone] && active[r.owner]) crm[r.phone] = r.owner; });
  const back = Object.keys(crm).filter(p => keep[p] !== crm[p]); // đổi trên CRM → ghi ra file (đổi cả 2 nơi cùng lúc: lấy CRM)
  back.forEach(p => { keep[p] = crm[p]; });
  const fromFile = Object.keys(keep).filter(p => keep[p] !== prev[p] && !crm[p]);
  const out = { phones: Object.keys(keep).length, customers: 0, leads: 0, toFile: back.length };
  const cur = {};
  if (fromFile.length) (await allIn(x.db, 'SELECT phone, owner, name FROM customers WHERE phone IN (SELECT value FROM json_each(?))', fromFile)).forEach(r => { cur[r.phone] = r; });
  const leads = fromFile.length ? (await allIn(x.db, "SELECT id, phone, owner FROM leads WHERE status IN ('Mới hỏi', 'Đang tư vấn') AND phone IN (SELECT value FROM json_each(?))", fromFile)).filter(r => r.owner !== keep[r.phone]) : [];
  const cus = fromFile.filter(p => cur[p] && cur[p].owner !== keep[p]);
  out.customers = cus.length; out.leads = leads.length;
  if (dry) return out;
  const save = Object.assign({}, keep);
  if (back.length) { // ghi tên sale vào cột Trùng sale
    const wd = [];
    back.forEach(p => { const rs = rowsOf[p], u = active[keep[p]], val = String(u.alias || '').split(',')[0].trim() || u.name;
      rs.forEach((r, k) => { if (r.has || k === rs.length - 1) wd.push({ range: a1(r.sheet, colLetter(r.col) + r.row), values: [[val]] }); }); });
    const cfg = await adsCfg(x);
    try { await sheetWrite(x.env, cfg.fileId, wd); } catch (e) { out.writeError = e.message; back.forEach(p => { if (prev[p]) save[p] = prev[p]; else delete save[p]; }); ocMax = ocLast; } // chưa ghi được → lần sau thử lại
  }
  const now = Date.now();
  if (cus.length || leads.length) {
    for (let i = 0; i < cus.length; i += 300) await run(x.db, "UPDATE customers SET owner = json_extract(j.value, '$.o') FROM json_each(?) j WHERE customers.phone = json_extract(j.value, '$.p')", JSON.stringify(cus.slice(i, i + 300).map(p => ({ p, o: keep[p] }))));
    for (let i = 0; i < leads.length; i += 300) await run(x.db, "UPDATE leads SET owner = json_extract(j.value, '$.o') FROM json_each(?) j WHERE leads.id = json_extract(j.value, '$.k')", JSON.stringify(leads.slice(i, i + 300).map(l => ({ k: l.id, o: keep[l.phone] }))));
    await insertMany(x.db, 'logs', ['time', 'by_name', 'what', 'ref', 'name', 'result', 'note'], cus.map(p => ({ time: now, by_name: 'File QC', what: 'Giao khách', ref: p, name: cur[p].name || '',
      result: 'Theo cột Trùng sale → ' + keep[p] + (cur[p].owner ? ' (trước: ' + cur[p].owner + ')' : ''), note: '' })));
  }
  const has = Object.keys(cur).concat(back);
  if (has.length) { // ghi nhận ở màn hình Khách trùng sale như đã chốt
    const done = {}, sales = {};
    (await allIn(x.db, 'SELECT phone, owner, sales FROM dup_done WHERE phone IN (SELECT value FROM json_each(?))', has)).forEach(r => { done[r.phone] = r; });
    (await allIn(x.db, 'SELECT DISTINCT phone, sale FROM sale_phones WHERE phone IN (SELECT value FROM json_each(?))', has)).forEach(r => { (sales[r.phone] = sales[r.phone] || []).push(r.sale); });
    const dd = [];
    has.forEach(p => { const want = save[p]; if (!want) return; const d = done[p], al = [...new Set((sales[p] || []).concat(want, (cur[p] && cur[p].owner) || ''))].filter(String), ds = d ? String(d.sales || '').split('|') : [];
      if (!d || d.owner !== want || al.some(n => ds.indexOf(n) < 0)) dd.push({ phone: p, owner: want, sales: al.join('|'), by_name: crm[p] ? 'Đổi trên CRM' : 'Cột Trùng sale (file QC)', at: now }); });
    await insertMany(x.db, 'dup_done', ['phone', 'owner', 'sales', 'by_name', 'at'], dd, 'ON CONFLICT(phone) DO UPDATE SET owner = excluded.owner, sales = excluded.sales, by_name = excluded.by_name, at = excluded.at');
  }
  const js = JSON.stringify(save); if (js !== prevRaw) await kvSet(x.db, 'ads_keep', js);
  if (ocMax !== ocLast) { await kvSet(x.db, 'oc_last', String(ocMax)); await run(x.db, 'DELETE FROM owner_chg WHERE id <= ?', ocMax); }
  return out;
}
/** Đầu ngày (giờ VN) của mốc thời gian, mili giây. */
function dayOf(t) { return Math.floor((t + 7 * 3600e3) / DAY) * DAY - 7 * 3600e3; }
/** Sửa 1 lần khách hỏi cũ (anh Sơn đồng ý 12/10/2026): (1) ngày hỏi ở tương lai (nhập trước khi adsDays lọc ngày sai, vd 11/3 gõ đảo thành 3/11)
 *  → đảo ngày/tháng, vẫn tương lai thì lấy hôm nay; (2) khách hỏi file QC có số tiền đơn ("Đơn: 900000") mà vẫn Mới hỏi / Đang tư vấn → Đã chốt.
 *  Chạy trước autoCloseLeads (gắn mã đơn khi ngày khớp). */
export async function fixAdsLeads(x) {
  if (await kvGet(x.db, 'fix_qc_1012')) return;
  const lim = Date.now() + DAY, today = dayOf(Date.now()), fix = [];
  (await all(x.db, 'SELECT id, time FROM leads WHERE time > ?', lim)).forEach(r => {
    const d = new Date(r.time + 7 * 3600e3), dd = d.getUTCDate(), mm = d.getUTCMonth() + 1;
    let t = dd <= 12 ? Date.UTC(d.getUTCFullYear(), dd - 1, mm) - 7 * 3600e3 : 0; if (!t || t > lim) t = today;
    fix.push({ k: r.id, t });
  });
  if (fix.length) await run(x.db, "UPDATE leads SET time = json_extract(j.value, '$.t') FROM json_each(?) j WHERE leads.id = json_extract(j.value, '$.k')", JSON.stringify(fix));
  const r = await run(x.db, "UPDATE leads SET status = 'Đã chốt', last_at = coalesce(last_at, time), callback = NULL WHERE by_name = 'File QC' AND status IN ('Mới hỏi', 'Đang tư vấn') AND note GLOB '*Đơn: [1-9]*'");
  await kvSet(x.db, 'fix_qc_1012', JSON.stringify({ at: Date.now(), dates: fix.length, closed: r.meta.changes || 0 }));
}
/** Lấy số quảng cáo vào "Khách tiềm năng". Nhân sự chia: đọc tên sale ở cột Sale. CRM chia: số chưa có sale → giao theo lượt từng sheet (trùng số → sale cũ) và ghi tên vào cột Sale. */
export async function adsSync(x, u, dry, fast) { // fast: lượt 1 phút (cron.js adsFast) → bỏ việc ghi nặng (phone_seen, danh sách chiến dịch)
  const cfg = await adsCfg(x); if (!cfg || !cfg.fileId) return { ok: false, error: 'Chưa cài file số quảng cáo.' };
  const users = (await crmUsers(x)).filter(y => y.active), byAlias = {};
  users.forEach(y => { [y.name].concat(String(y.alias || '').split(',')).forEach(a => { a = nrm(a); if (a) byAlias[a] = y.name; }); });
  const who = t => { t = nrm(t); return byAlias[t] || byAlias[t.replace(/\s+t\d+$/, '')] || ''; }; // "Phương T2" = Phương
  const since = cfg.since ? new Date(cfg.since + 'T00:00:00+07:00').getTime() : Date.now() - 3 * DAY;
  const rows = [], perSale = {}, perSheet = {}, writes = [], rr = {}; let skipped = 0, merged = 0;
  const nextFrom = async (pool, key) => { if (!(key in rr)) rr[key] = (await kvGet(x.db, key)) || ''; const n = pool[(pool.indexOf(rr[key]) + 1) % pool.length]; rr[key] = n; return n; };
  /* 🅰️🅱️©️ 16/11/2026: CRM tự chia theo nhóm A/B/C (adsTier, salemkt.js): A 3 lượt, B 2, C 1 mỗi vòng, chung mọi tab sản phẩm.
   * Cách chia đều có trọng số (smooth weighted round robin), trạng thái ở kv ads_wrr. Trần 10 số / người / ngày, ai đủ trần thì chia người khác. */
  let wrr = null; const WCAP = 10;
  const pickW = async pool => {
    if (!wrr) { wrr = (await kvJson(x.db, 'ads_wrr', null)) || {}; wrr.cur = wrr.cur || {}; wrr.tier = await adsTier(x); }
    const day = fmtDate(Date.now(), 'yyyyMMdd'); if (wrr.day !== day) { wrr.day = day; wrr.cnt = {}; }
    let cand = pool.filter(n => (wrr.cnt[n] || 0) < WCAP); if (!cand.length) cand = pool;
    const w = n => (TIER[tierOf(wrr.tier, n).g] || TIER.B).w, sum = cand.reduce((a, n) => a + w(n), 0); let best = cand[0];
    cand.forEach(n => { wrr.cur[n] = (wrr.cur[n] || 0) + w(n); if (wrr.cur[n] > wrr.cur[best]) best = n; });
    wrr.cur[best] -= sum; wrr.cnt[best] = (wrr.cnt[best] || 0) + 1; wrr.dirty = 1; return best;
  };
  const scan = [], reg = [], seen = {}, regFrom = Date.now() - 100 * DAY; // reg: mọi dòng có SĐT trong 100 ngày → đếm data quảng cáo (tỷ lệ chốt), không phụ thuộc việc tạo khách hỏi
  const keep = {}, keepRaw = {}, rowsOf = {}, AL = await phoneAlias(x), mp = p => AL[p] || p; // mp: số phụ của khách đã gộp → số chính. Cột Trùng sale: {sđt: sale phụ trách khách} (dòng dưới cùng có ghi thắng) – không phụ thuộc file sale nào nhập trước
  const sheets = [], missing = [], onS = (cfg.sheets || []).filter(s => s.on);
  let pre = null; // ⚡ 19/11/2026: đọc mọi tab bằng 1 lần gọi (lượt 1 phút không vượt hạn mức Google 60 lần / phút); tab bị xoá → đọc từng tab như cũ
  try { pre = await sheetBatchGet(x.env, cfg.fileId, onS.map(sc => { const m = sc.map || cfg.map || {}, hr = sc.header || 1; return a1(sc.name, 'A' + (hr + 1) + ':' + colLetter(neededCols({ map: m }) - 1)); })); } catch (e) { if (!/Unable to parse range/i.test(e.message)) console.error('ads batchGet', e.message); pre = null; } // lỗi gì cũng quay về đọc từng tab (cách cũ đã chạy ổn)
  for (const [si, sc] of onS.entries()) {
    const m = sc.map || cfg.map || {}, hr = sc.header || 1;
    let vals;
    if (pre) vals = pre[si] || [];
    else try { vals = await sheetValues(x.env, cfg.fileId, a1(sc.name, 'A' + (hr + 1) + ':' + colLetter(neededCols({ map: m }) - 1)), 'UNFORMATTED_VALUE'); }
    catch (e) { if (!/Unable to parse range/i.test(e.message)) throw e; missing.push(sc.name); continue; } // tab bị xoá / đổi tên (26/10/2026: xoá tab "Sữa CurCumin" làm dừng cả file 10 ngày) → bỏ qua tab đó, các tab khác vẫn chạy
    sheets.push({ sc, m, hr, vals });
    if (m.dup !== undefined) vals.forEach((r, i) => {
      const ph = mp(toPhone(cell(r, m, 'phone'))), t = String(cell(r, m, 'dup') || '').trim(); if (!ph) return;
      (rowsOf[ph] = rowsOf[ph] || []).push({ sheet: sc.name, row: hr + 1 + i, col: m.dup, has: !!t }); if (!t) return;
      const n = who(t); if (n) { keep[ph] = n; delete keepRaw[ph]; } else if (!keep[ph]) keepRaw[ph] = t;
    });
  }
  const kres = await syncKeep(x, keep, rowsOf, users, dry); const odd = Object.values(keepRaw); if (odd.length) kres.unknown = [...new Set(odd)].slice(0, 20); // tên ở cột Trùng sale không khớp nhân sự nào
  const auto = await mkAutoCamp(x, regFrom - 5 * DAY).catch(() => ({})), campW = []; // 🎯 chiến dịch máy biết (Messenger, biểu mẫu) → điền ô "Chiến dịch" còn trống (mkcamp.js)
  for (const { sc, m, hr, vals } of sheets) {
    const days = adsDays(vals.map(r => cell(r, m, 'date')));
    vals.forEach((r, i) => {
      const when = days[i], fp = toPhone(cell(r, m, 'phone')), phone = mp(fp); if (!when || !phone) return;
      for (const p of phone === fp ? [phone] : [phone, fp]) if (!seen[p] || when < seen[p][0]) seen[p] = [when, String(cell(r, m, 'src') || sc.name).trim().slice(0, 60)];
      if (when >= regFrom) {
        const st = String(cell(r, m, 'sale') || '').trim(); let cp = String(cell(r, m, 'camp') || '').trim().slice(0, 200);
        if (!cp && m.camp !== undefined) { cp = mkAutoPick(auto, phone, dayOf(when)) || mkAutoPick(auto, fp, dayOf(when)); if (cp && campW.length < 300) campW.push({ range: a1(sc.name, colLetter(m.camp) + (hr + 1 + i)), values: [[cp]] }); }
        reg.push([dayOf(when), phone, keep[phone] || who(st) || st, String(cell(r, m, 'src') || sc.name).trim(), cp]);
      }
      if (when < since) return; scan.push({ sc, m, hr, r, i, when, phone, id: 'QC' + hashKey(sc.name + '|' + fp + '|' + fmtDate(when, 'yyyyMMdd')) });
    });
  }
  if (!dry) { const had = new Set(reg.map(r => r[1] + '|' + r[0])); (await flRegRows(x, regFrom)).forEach(r => { if (![0, DAY, -DAY].some(k => had.has(r[1] + '|' + (r[0] + k)))) reg.push(r); }); } // 📋 số biểu mẫu Facebook (fblead.js) không nằm trong file → vẫn tính là số quảng cáo
  if (!dry && campW.length) try { await sheetWrite(x.env, cfg.fileId, campW); } catch (e) { console.error('mk camp write', e.message); } // ô trống → tên chiến dịch máy biết (lần sau đọc lại thấy có ghi, không ghi lại)
  if (!dry && !fast && cfg.campTab) try { await mkListSync(x, cfg); } catch (e) { console.error('mkListSync', e.message); } // danh sách thả xuống: chỉ ghi khi đổi
  if (!dry) { const js = JSON.stringify(reg), v = hashKey(js); if ((await kvGet(x.db, 'ads_rows_v')) !== v) { await kvSet(x.db, 'ads_rows', js); await kvSet(x.db, 'ads_rows_v', v); } }
  if (!dry && !fast) try { // 11/11/2026: nhớ lần đầu mỗi số có trong file quảng cáo (mọi ngày) → bảng phone_seen cho crmSeen. Ghi cả file 1 lần / 7 ngày, còn lại chỉ dòng 10 ngày gần đây (đỡ ghi)
    const full = Date.now() - (Number(await kvGet(x.db, 'phone_seen_full')) || 0) >= 7 * DAY, from = full ? 0 : Date.now() - 10 * DAY;
    const sv = Object.keys(seen).filter(p => seen[p][0] >= from).map(p => ({ phone: p, at: seen[p][0], src: seen[p][1] }));
    await insertMany(x.db, 'phone_seen', ['phone', 'at', 'src'], sv, 'ON CONFLICT(phone) DO UPDATE SET at = excluded.at, src = excluded.src WHERE excluded.at < phone_seen.at');
    if (full) await kvSet(x.db, 'phone_seen_full', String(Date.now()));
  } catch (e) { console.error('phone_seen', e.message); }
  const ids = {}, openBy = {}, qd = (await kvJson(x.db, 'qc_done', null)) || {};
  (await allIn(x.db, 'SELECT id FROM leads WHERE id IN (SELECT value FROM json_each(?))', scan.map(s => s.id))).forEach(r => { ids[r.id] = 1; });
  const phones = [...new Set(scan.map(s => s.phone))];
  const fbOpen = {}; (await allIn(x.db, "SELECT phone, owner, by_name, time FROM leads WHERE status IN ('Mới hỏi', 'Đang tư vấn') AND phone IN (SELECT value FROM json_each(?))", phones)).forEach(r => { openBy[r.phone] = r.owner || ''; if (r.by_name === 'Form FB' && Date.now() - (r.time || 0) < 5 * DAY) fbOpen[r.phone] = 1; });
  const owners = await ownersOf(x, phones), pool = users.filter(y => y.recv && y.alias).map(y => y.name); let dutyP = null; const assign = [];
  const openDb = Object.assign({}, openBy), tell = [], tellFrom = dayOf(Date.now()) - DAY; // 📣 dòng hôm qua / hôm nay cần báo Telegram (adsTell)
  const tellRow = (s, k, owner) => { if (s.when >= tellFrom) tell.push({ k, id: s.id, phone: s.phone, owner, tab: s.sc.name, name: String(cell(s.r, s.m, 'name') || '').trim(), sale: String(cell(s.r, s.m, 'sale') || '').trim() }); };
  for (const s of scan) {
    const { sc, m, hr, r, i, when, phone, id } = s; if (ids[id] || qd[id]) continue; // qd: dòng do ⚡ Nhập số nhanh ghi (đã tạo khách hỏi + báo sale)
    if (fbOpen[phone]) { merged++; ids[id] = 1; continue; } // số biểu mẫu Facebook đã vào CRM (fblead.js), người trực chép lại vào file → không tạo trùng
    if (openBy[phone] === '') { // 🤖 29/11/2026: khách hỏi đã vào CRM trước (trợ lý Fanpage / web) nhưng chưa ai phụ trách → sale điền tên ở ô Sale thì giao khách đó cho sale, không tạo trùng
      const st0 = String(cell(r, m, 'sale') || '').trim(); let o = keep[phone] || who(st0);
      if (!o && !st0 && cfg.mode === 'crm' && pool.length) { // khi bật CRM tự chia (sau họp sale): chia nhóm A/B/C như số khác
        o = (owners[phone] && owners[phone].owner) || ''; if (!o) { if (!dutyP) dutyP = (await adsDutyPool(x, pool, users)).pool; o = await pickW(dutyP); }
        const ux = o && users.find(y => y.name === o); if (ux) writes.push({ sheet: sc.name, row: hr + 1 + i, col: m.sale, val: String(ux.alias || '').split(',')[0].trim() || o });
      }
      if (o) { assign.push({ phone, owner: o, name: String(cell(r, m, 'name') || '').trim(), src: String(cell(r, m, 'src') || sc.name).trim() }); openBy[phone] = o; }
      merged++; ids[id] = 1; continue; // chưa điền Sale → chờ (cảnh báo số chưa giao: salemkt.js adsNoOwnerCheck)
    }
    if (openBy[phone] !== undefined && cfg.mode !== 'crm') { if (openDb[phone] && !/^🤖/.test(String(cell(r, m, 'note') || ''))) tellRow(s, 'lai', openDb[phone]); merged++; ids[id] = 1; continue; } // số này đang được chăm sóc (tiềm năng còn mở) → không tạo trùng (🤖: dòng trợ lý ghi, đã báo rồi)
    const saleTxt = String(cell(r, m, 'sale') || '').trim(); let owner = keep[phone] || who(saleTxt);
    if (cfg.mode === 'crm' && !saleTxt && !keep[phone]) { // CRM chia
      const old = (owners[phone] && owners[phone].owner) || openBy[phone] || '';
      if (!old && pool.length && !dutyP) dutyP = (await adsDutyPool(x, pool, users)).pool; // 🌙 tối / CN / lễ: chỉ người trực
      owner = old || (pool.length ? await pickW(dutyP) : ''); // trước 16/11/2026: chia đều lần lượt từng tab (nextFrom)
      if (owner) { const ux = users.find(y => y.name === owner); writes.push({ sheet: sc.name, row: hr + 1 + i, col: m.sale, val: (String(ux.alias || '').split(',')[0].trim() || owner), dupCol: old ? m.dup : undefined }); }
    }
    if (!owner) { if (!saleTxt && cfg.mode !== 'crm') tellRow(s, 'trong', (owners[phone] && owners[phone].owner) || ''); skipped++; continue; } // sale chưa có trong CRM (giai đoạn thử nghiệm) → bỏ qua
    const type = String(cell(r, m, 'ctype') || ''), note = String(cell(r, m, 'note') || '').trim(), nn = nrm(note + ' ' + type), srcName = String(cell(r, m, 'src') || sc.name).trim();
    const amt = toMoney(cell(r, m, 'amount')); // dòng có số tiền đơn = sale đã chốt (12/10/2026: trước để "Mới hỏi" → nhân sự bị nhắc gọi khách đã mua)
    const status = /rac/.test(nn) ? 'Không mua' : amt > 0 || /chot/.test(nn) ? 'Đã chốt' : /knm|khong nghe|thue bao|tb/.test(nn) ? 'Đang tư vấn' : 'Mới hỏi';
    rows.push({ id, time: when, name: String(cell(r, m, 'name') || '').trim(), phone, channel: 'Quảng cáo – ' + srcName, interest: srcName, status, owner, last_at: status === 'Mới hỏi' ? null : when, callback: null, reason: status === 'Không mua' ? 'Số rác' : '',
      note: [note, type ? 'Phân loại: ' + type : '', amt > 0 ? 'Đơn: ' + String(amt).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ' : cell(r, m, 'amount') ? 'Đơn: ' + cellText(cell(r, m, 'amount')) : ''].filter(String).join(' · '), order_id: '', by_name: 'File QC' });
    ids[id] = 1; openBy[phone] = owner; perSale[owner] = (perSale[owner] || 0) + 1; perSheet[sc.name] = (perSheet[sc.name] || 0) + 1;
  }
  const res = { ok: true, newLeads: rows.length, merged, perSale, perSheet, skipped, writes: writes.length, mode: cfg.mode, since };
  res.keep = kres; if (missing.length) { res.missing = missing; console.error('ads', 'Không thấy tab: ' + missing.join(', ')); }
  if (!dry && assign.length) { res.assigned = 0; for (const a of assign) {
    const ch = await run(x.db, "UPDATE leads SET owner = ?, own_at = ? WHERE phone = ? AND owner = '' AND status IN ('Mới hỏi', 'Đang tư vấn')", a.owner, Date.now(), a.phone);
    if (!ch.meta || !ch.meta.changes) continue; res.assigned++;
    try { await telegramUser(x, a.owner, '🙋 <b>Số mới cho bạn</b> (bạn đã nhận trong file số quảng cáo)\n👤 ' + esc(a.name || 'Khách') + ' – <a href="https://zalo.me/' + a.phone + '">' + a.phone + '</a> · ' + esc(a.src) + '\n👉 ' + CRM_URL + '/#tiem-nang'); } catch (e) { console.error('ads assign tg', e.message); }
  } }
  if (!dry) try { await adsTell(x, tell, users); } catch (e) { console.error('adsTell', e.message); }
  if (!dry && !rows.length && writes.length) { try { await sheetWrite(x.env, cfg.fileId, writes.filter(w => w.col !== undefined).map(w => ({ range: a1(w.sheet, colLetter(w.col) + w.row), values: [[w.val]] }))); } catch (e) { res.writeError = e.message; } } // chỉ có lượt giao khách trợ lý (CRM tự chia) → vẫn ghi tên sale vào file
  if (!dry && !rows.length && wrr && wrr.dirty) { const { tier, dirty, ...st } = wrr; await kvSet(x.db, 'ads_wrr', JSON.stringify(st)); }
  if (dry || !rows.length) return res;
  await insertMany(x.db, 'leads', LEAD_COLS, rows, 'ON CONFLICT(id) DO NOTHING');
  const wd = []; writes.forEach(w => { if (w.col !== undefined) wd.push({ range: a1(w.sheet, colLetter(w.col) + w.row), values: [[w.val]] }); if (w.dupCol !== undefined) wd.push({ range: a1(w.sheet, colLetter(w.dupCol) + w.row), values: [[w.val]] }); });
  if (wd.length) { try { await sheetWrite(x.env, cfg.fileId, wd); } catch (e) { res.writeError = e.message; } }
  for (const n of Object.keys(perSale)) {
    const fresh = rows.filter(r => r.owner === n && r.status === 'Mới hỏi');
    if (fresh.length) await telegramUser(x, n, '🙋 <b>' + fresh.length + ' số quảng cáo mới</b> cho bạn:\n' + fresh.slice(0, 15).map(r => '• ' + esc(r.name) + ' – <a href="https://zalo.me/' + r.phone + '">' + r.phone + '</a> · ' + esc(r.interest)).join('\n') + '\n\n👉 ' + CRM_URL + '/#tiem-nang');
  }
  for (const k of Object.keys(rr)) await kvSet(x.db, k, rr[k]);
  if (wrr && wrr.dirty) { const { tier, dirty, ...st } = wrr; await kvSet(x.db, 'ads_wrr', JSON.stringify(st)); }
  cfg.last = Date.now(); await kvSet(x.db, 'ads_cfg', JSON.stringify(cfg));
  if (u && u.email) await crmLog(x, u, 'Đồng bộ file', 'QC', '', rows.length + ' số mới', JSON.stringify(perSale));
  return res;
}

/* 📣 29/11/2026 (chị Thủy hỏi, anh Sơn duyệt): số trong file chưa ai điền Sale → báo nhóm Telegram ngay; khách đang chăm bị ghi lại vào file → báo sale phụ trách
 * (sale chưa nối Telegram thì báo nhóm, ghi tên). Chờ 90 giây để người trực gõ xong dòng. Lần chạy đầu chỉ ghi nhớ, không báo dồn số cũ.
 * kv ads_told = { loại + mã dòng: [lần đầu thấy, đã báo] } */
export function adsTellPick(state, list, now) { // tách riêng để thử
  const st = state || {}, send = [];
  for (const r of list) { const key = r.k + r.id, s = st[key] || (st[key] = [now, state ? 0 : 1]); if (!s[1] && now - s[0] >= 90e3) { s[1] = 1; send.push(r); } }
  for (const k of Object.keys(st)) if (now - st[k][0] > 3 * DAY) delete st[k];
  return { st, send };
}
async function adsTell(x, list, users) {
  const was = await kvGet(x.db, 'ads_told'), { st, send } = adsTellPick(was ? JSON.parse(was) : null, list, Date.now());
  const js = JSON.stringify(st); if (js !== was) await kvSet(x.db, 'ads_told', js); // lưu trước khi gửi: gửi lỗi cũng không báo lặp mỗi phút
  if (!send.length) return;
  for (const r of send) if (!r.name) { const c = await first(x.db, "SELECT name FROM customers WHERE phone = ? AND name != ''", r.phone) || await first(x.db, "SELECT name FROM leads WHERE phone = ? AND name != '' ORDER BY rid DESC LIMIT 1", r.phone); r.name = (c && c.name) || ''; }
  const line = r => '• ' + esc(r.name || 'Chưa có tên') + ' – <a href="https://zalo.me/' + r.phone + '">' + r.phone + '</a> · ' + esc(r.tab);
  const hasTg = n => users.some(y => y.name === n && y.tg);
  const free = send.filter(r => r.k === 'trong');
  if (free.length) await telegram(x.env, '📥 <b>' + free.length + ' số trong file CHƯA ai nhận</b> (ô Sale đang trống)\n' + free.slice(0, 12).map(r => line(r) + (r.owner ? ' · khách cũ của <b>' + esc(r.owner) + '</b>' : '')).join('\n') + (free.length > 12 ? '\n… và ' + (free.length - 12) + ' số nữa' : '') + '\n\n👉 Sale nhận số: điền tên mình vào ô Sale, CRM giao trong khoảng 1 phút.');
  for (const n of [...new Set(send.filter(r => r.owner).map(r => r.owner))]) {
    const mine = send.filter(r => r.owner === n);
    const msg = mine.slice(0, 12).map(r => line(r) + (r.k === 'lai' ? ' · đang chăm, vừa có dòng mới' : ' · khách cũ, file chưa điền Sale') + (r.sale ? ' (ô Sale ghi ' + esc(r.sale) + ')' : '')).join('\n');
    if (hasTg(n)) await telegramUser(x, n, '🔔 <b>Khách của bạn vừa nhắn lại</b>\n' + msg + '\n👉 Gọi / nhắn Zalo ngay khi khách còn nóng.');
    else { const again = mine.filter(r => r.k === 'lai'); if (again.length) await telegram(x.env, '🔔 <b>Khách của ' + esc(n) + ' vừa nhắn lại</b> (' + esc(n) + ' chưa nối Telegram)\n' + again.slice(0, 12).map(line).join('\n')); }
  }
}
/** Khách gửi tên sau khi để số (trợ lý Fanpage) → điền vào ô Tên còn trống của dòng hôm qua / hôm nay trong file số quảng cáo. */
export async function qcSetName(x, phone, name) {
  const cfg = await adsCfg(x); if (!cfg || !cfg.fileId) return;
  const from = dayOf(Date.now()) - DAY;
  for (const sc of (cfg.sheets || []).filter(s => s.on)) {
    const m = sc.map || cfg.map || {}, hr = sc.header || 1; if (m.name === undefined || m.phone === undefined) continue;
    const vals = await sheetValues(x.env, cfg.fileId, a1(sc.name, 'A' + (hr + 1) + ':' + colLetter(neededCols({ map: m }) - 1)), 'UNFORMATTED_VALUE'), days = adsDays(vals.map(r => cell(r, m, 'date'))), w = [];
    vals.forEach((r, i) => { if (toPhone(cell(r, m, 'phone')) === phone && days[i] >= from && !String(cell(r, m, 'name') || '').trim()) w.push({ range: a1(sc.name, colLetter(m.name) + (hr + 1 + i)), values: [[name]] }); });
    if (w.length) await sheetWrite(x.env, cfg.fileId, w, 'USER_ENTERED');
  }
}

/* ⚡ Nhập số nhanh (19/11/2026, anh Sơn): người nhặt số dán tin nhắn khách vào CRM → giao sale ngay (vài giây) + Telegram + tự ghi 1 dòng vào file số quảng cáo.
 * Khách cũ / đang có khách hỏi mở → về người đang phụ trách; khách mới → adsPick (nhóm A/B/C, tối / CN / lễ người trực, chung kv ads_wrr). Quản lý / Quản trị chọn tay được.
 * Mã dòng 'QC' + hash(tab, SĐT, ngày) giống adsSync, ghi vào kv qc_done (giữ 3 ngày) → lượt đọc file bỏ qua, không tạo trùng / chia lại. */
async function qcCan(x, u) {
  if (u.role === 'Kho' || u.role === 'Kế toán') return false;
  return true; // sale đang cùng trực page → ai cũng nhập được; CRM chia, người nhập không tự chọn được sale (trừ Quản lý / Quản trị)
}
async function qcInfo(x, u, d) {
  if (!await qcCan(x, u)) return { ok: false, error: 'Bạn chưa có quyền nhập số quảng cáo.' };
  const cfg = await adsCfg(x); if (!cfg || !cfg.fileId) return { ok: false, error: 'Chưa kết nối file số quảng cáo (Cài đặt → Đồng bộ).' };
  const tabs = (cfg.sheets || []).filter(s => s.on).map(s => s.name), out = { ok: true, tabs, mode: cfg.mode || 'staff', pick: u.level >= 2 };
  const p0 = toPhone(d.phone); if (!p0) return out;
  const phone = await mainPhone(x, p0), owner = await ownerOf(x, phone);
  const open = await first(x.db, "SELECT owner, status, time, interest FROM leads WHERE phone = ? AND status IN ('Mới hỏi', 'Đang tư vấn') ORDER BY rid DESC LIMIT 1", phone);
  const cust = await first(x.db, 'SELECT name, orders, last FROM customers WHERE phone = ?', phone);
  return Object.assign(out, { phone, owner: owner || (open && open.owner) || '', open: open || null, cust: cust || null });
}
async function qcQuick(x, u, d) {
  if (!await qcCan(x, u)) return { ok: false, error: 'Bạn chưa có quyền nhập số quảng cáo.' };
  const cfg = await adsCfg(x); if (!cfg || !cfg.fileId) return { ok: false, error: 'Chưa kết nối file số quảng cáo.' };
  const fp = toPhone(d.phone); if (!fp) return { ok: false, error: 'Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).' };
  const sc = (cfg.sheets || []).find(s => s.on && s.name === d.tab); if (!sc) return { ok: false, error: 'Chọn sản phẩm (tab trong file).' };
  const m = sc.map || cfg.map || {}, hr = sc.header || 1, name = String(d.name || '').trim().slice(0, 80), note = String(d.note || '').trim().slice(0, 300);
  if (m.phone === undefined) return { ok: false, error: 'Tab ' + sc.name + ' chưa khai cột SĐT (Cài đặt → File số quảng cáo).' };
  for (let i = 0; i < 10 && await kvGet(x.db, 'qc_lock'); i++) await new Promise(r => setTimeout(r, 400)); // 2 người bấm cùng lúc → lần lượt, không ghi đè cùng 1 dòng
  await kvSet(x.db, 'qc_lock', '1', 15e3);
  try {
    const now = Date.now(), id = 'QC' + hashKey(sc.name + '|' + fp + '|' + fmtDate(now, 'yyyyMMdd'));
    const qd = (await kvJson(x.db, 'qc_done', null)) || {};
    if (qd[id] || await first(x.db, 'SELECT 1 FROM leads WHERE id = ?', id)) return { ok: false, error: 'Số này hôm nay đã nhập vào tab ' + sc.name + ' rồi.' };
    const phone = await mainPhone(x, fp), users = (await crmUsers(x)).filter(y => y.active);
    const open = await first(x.db, "SELECT owner FROM leads WHERE phone = ? AND status IN ('Mới hỏi', 'Đang tư vấn') ORDER BY rid DESC LIMIT 1", phone);
    const old = (await ownerOf(x, phone)) || (open && open.owner) || '';
    const manual = u.level >= 2 && d.sale && users.some(y => y.name === d.sale) ? d.sale : '';
    const owner = manual || old || await adsPick(x); if (!owner) return { ok: false, error: 'Chưa có sale nào bật Nhận khách mới (Cài đặt → Nhân sự).' };
    const ld = await addLead(x, { name: name || 'Khách nhắn page', phone, channel: 'Quảng cáo – ' + sc.name, interest: sc.name, owner, by: 'Nhập nhanh', addInterest: true, note: [note, 'Nhập nhanh bởi ' + u.name].filter(String).join(' · ') });
    const realOwner = ld.owner || owner, ux = users.find(y => y.name === realOwner), alias = (ux && String(ux.alias || '').split(',')[0].trim()) || realOwner;
    // dòng mới trong file: sau dòng cuối cùng có SĐT (giữ ô thả xuống / định dạng có sẵn, chỉ ghi các cột cần)
    const cols = neededCols({ map: m }), vals = await sheetValues(x.env, cfg.fileId, a1(sc.name, 'A' + (hr + 1) + ':' + colLetter(cols - 1)), 'UNFORMATTED_VALUE');
    let last = -1; vals.forEach((r, i) => { if (toPhone(cell(r, m, 'phone'))) last = i; });
    const row = hr + 2 + last, w = [], put = (k, v) => { if (m[k] !== undefined && v !== '') w.push({ range: a1(sc.name, colLetter(m[k]) + row), values: [[v]] }); };
    put('date', fmtDate(now, 'dd/MM/yyyy')); put('name', name); put('phone', "'" + fp); put('sale', alias); if (old && !manual) put('dup', alias); put('note', note);
    let fileErr = '';
    try { await sheetWrite(x.env, cfg.fileId, w, 'USER_ENTERED'); } catch (e) { fileErr = e.message; console.error('qcQuick write', e.message); }
    qd[id] = now; for (const k of Object.keys(qd)) if (now - qd[k] > 3 * DAY) delete qd[k];
    await kvSet(x.db, 'qc_done', JSON.stringify(qd));
    const msg = '⚡ <b>Số quảng cáo mới cho bạn</b>' + (ld.merged || old ? ' (khách cũ của bạn nhắn lại)' : '') + '\n👤 ' + esc(name || 'Khách nhắn page') + ' – <a href="https://zalo.me/' + phone + '">' + phone + '</a> · ' + esc(sc.name.replace(/^N\d+_+/i, '').replace(/_+/g, ' ')) + (note ? '\n📝 ' + esc(note) : '') + '\n👉 Gọi ngay: khách vừa nhắn page, đang nhớ mình\n' + CRM_URL + '/#tiem-nang';
    try { await telegramUser(x, realOwner, msg); } catch (e) { console.error('qcQuick tg', e.message); }
    await crmLog(x, u, 'Nhập số nhanh', phone, name, 'Giao ' + realOwner + (old ? ' (khách cũ)' : manual ? ' (chọn tay)' : ''), sc.name + ' · dòng ' + row);
    return { ok: true, owner: realOwner, old: !!old, merged: !!ld.merged, row, tab: sc.name, fileErr };
  } finally { await kvDel(x.db, 'qc_lock'); }
}
/** 🤖 29/11/2026 (anh Sơn): khách để số qua trợ lý Fanpage → ghi 1 dòng vào file số quảng cáo (ngày, tên, SĐT, ghi chú), ô Sale ĐỂ TRỐNG cho sale tự nhận
 *  (khách cũ thì điền sẵn sale đang phụ trách). Sale điền tên → adsSync giao khách hỏi (đã do trợ lý tạo) cho sale đó. Chọn tab theo sản phẩm (hint: chiến dịch, câu khách hỏi, tên trang). */
const QC_TABS = [[/gafo|fucoidan|progomax/, /gafo|fucoidan/], [/che vang|dilvang|dinh lang/, /che vang|dilvang/], [/curcumin|nghe/, /curcumin/], [/bua an|ngu coc|sua hat|vitagreen|vtg/, /bua an|vtg/]];
export function qcTabOf(tabs, hints) {
  for (const h of hints.map(t => nrm(t || ''))) for (const [k, t] of QC_TABS) if (k.test(h)) { const f = tabs.find(n => t.test(nrm(n))); if (f) return f; }
  return tabs.find(n => /bua an|vtg/.test(nrm(n))) || tabs[0] || '';
}
export async function qcBotRow(x, o) {
  const cfg = await adsCfg(x); if (!cfg || !cfg.fileId) return { ok: false, error: 'Chưa kết nối file số quảng cáo.' };
  const ons = (cfg.sheets || []).filter(s => s.on), tab = qcTabOf(ons.map(s => s.name), o.hints || []), sc = ons.find(s => s.name === tab); if (!sc) return { ok: false, error: 'Không có tab nào đang bật.' };
  const m = sc.map || cfg.map || {}, hr = sc.header || 1, fp = toPhone(o.phone); if (!fp || m.phone === undefined) return { ok: false, error: 'Thiếu SĐT / cột SĐT.' };
  for (let i = 0; i < 10 && await kvGet(x.db, 'qc_lock'); i++) await new Promise(r => setTimeout(r, 400));
  await kvSet(x.db, 'qc_lock', '1', 15e3);
  try {
    const now = Date.now(), vals = await sheetValues(x.env, cfg.fileId, a1(sc.name, 'A' + (hr + 1) + ':' + colLetter(neededCols({ map: m }) - 1)), 'UNFORMATTED_VALUE');
    let last = -1, dup = false; const today = fmtDate(now, 'yyyyMMdd'), days = adsDays(vals.map(r => cell(r, m, 'date')));
    vals.forEach((r, i) => { if (toPhone(cell(r, m, 'phone'))) { last = i; if (toPhone(cell(r, m, 'phone')) === fp && days[i] && fmtDate(days[i], 'yyyyMMdd') === today) dup = true; } });
    if (dup) return { ok: true, tab, dup: true }; // người trực đã chép số này hôm nay
    let alias = ''; if (o.owner) { const ux = (await crmUsers(x)).find(y => y.name === o.owner); alias = (ux && String(ux.alias || '').split(',')[0].trim()) || o.owner; }
    const row = hr + 2 + last, w = [], put = (k, v) => { if (m[k] !== undefined && v) w.push({ range: a1(sc.name, colLetter(m[k]) + row), values: [[v]] }); };
    put('date', fmtDate(now, 'dd/MM/yyyy')); put('name', String(o.name || '').slice(0, 80)); put('phone', "'" + fp); put('note', String(o.note || '').slice(0, 300)); if (alias) { put('sale', alias); put('dup', alias); }
    await sheetWrite(x.env, cfg.fileId, w, 'USER_ENTERED');
    return { ok: true, tab, row, owner: alias };
  } finally { await kvDel(x.db, 'qc_lock'); }
}
/** 30/11/2026 (chị Thủy): 00:46 bot không ghi được số Kiên Đặng vào file mà sale không biết → giữ số trong kv qc_retry, cron 10 phút ghi lại (tối đa 12 lần ≈ 2 tiếng), xong / bỏ cuộc thì báo nhóm. */
export async function qcBotQueue(x, o, err) {
  const q = (await kvJson(x.db, 'qc_retry', null)) || [];
  if (!q.some(z => z.phone === o.phone)) q.push(Object.assign({}, o, { at: Date.now(), n: 0, err: String(err || '').slice(0, 200) }));
  await kvSet(x.db, 'qc_retry', JSON.stringify(q.slice(-30)));
}
export async function qcRetryTick(x) {
  const q = (await kvJson(x.db, 'qc_retry', null)) || []; if (!q.length) return;
  const keep = [];
  for (const o of q) {
    const ld = await first(x.db, "SELECT owner FROM leads WHERE phone = ? AND owner != '' ORDER BY rid DESC LIMIT 1", o.phone); // sale có thể đã nhận trong CRM
    let r; try { r = await qcBotRow(x, Object.assign({}, o, { owner: (ld && ld.owner) || o.owner || '' })); } catch (e) { r = { ok: false, error: e.message }; }
    const who = '<b>' + esc(o.phone) + '</b> (' + esc(o.name || 'chưa có tên') + ')';
    if (r.ok) { if (!r.dup) await telegram(x.env, '📝 Đã ghi bù số khách fanpage ' + who + ' vào file số QC, tab <b>' + esc(r.tab) + '</b> dòng ' + r.row + (r.owner ? ' – Sale: ' + esc(r.owner) : '. Sale nhận số điền tên mình vào ô Sale.')); continue; }
    o.n = (o.n || 0) + 1; o.err = String(r.error || '').slice(0, 200);
    if (o.n < 12) keep.push(o); else await telegram(x.env, '⚠️ Thử ghi số khách fanpage ' + who + ' vào file số QC 12 lần vẫn lỗi (' + esc(o.err) + ') – chép tay giúp.');
  }
  await kvSet(x.db, 'qc_retry', JSON.stringify(keep));
}
export async function srcAutoTick(x, force) {
  const now = Date.now(), vn = new Date(now + 7 * 3600e3), h = vn.getUTCHours();
  if (force !== true && (h < 7 || h > 21)) return;
  const sources = (await srcList(x)).filter(s => s.cfg && s.cfg.autoSync);
  if (!sources.length) return;
  const u = { name: 'Tự động', level: 3, email: '' };
  // Mỗi lượt chạy tối đa ~20 giây rồi dừng, lượt sau làm tiếp từ sheet kế (12/10/2026: lần đầu lấy ngày theo mã đơn sửa hàng nghìn đơn,
  // 1 lượt chạy hết mọi file thì máy chủ dừng giữa chừng ở file Lương → các file sau không bao giờ tới lượt).
  const list = sources.flatMap(src => (src.cfg.sheets || []).filter(s => s.role && s.role !== 'skip').map(s => ({ id: src.id, sale: src.sale, name: s.name })));
  let pos = Number(await kvGet(x.db, 'src_tick_pos') || 0) % (list.length || 1), done = 0;
  while (done < list.length) {
    if (done && Date.now() - now > 20e3) break;
    const it = list[pos]; await kvSet(x.db, 'src_tick_pos', String(pos)); // sheet làm máy chủ dừng: lượt sau chạy lại đúng sheet đó
    try { await srcSync(x, u, { id: it.id, name: it.name }); } catch (e) { console.error('srcAutoTick', it.sale, it.name, e.message); }
    pos = (pos + 1) % list.length; done++;
  }
  await kvSet(x.db, 'src_tick_pos', String(pos));
  return done < list.length; // còn sheet chưa tới lượt → cron chạy tiếp ở lần 10 phút sau
}

/* ---------- khách trùng sale: 1 khách có trong file của nhiều sale (trước khi gộp văn phòng mỗi người chăm riêng) → quản lý chốt 1 người giữ */
/** Ghi lại các số có trong 1 sheet file sale. Chỉ ghi phần thay đổi; sheet không đổi thì bỏ qua. */
async function notePhones(x, src, shCfg, rows) {
  const m = shCfg.map || {}, ctx = dateCtx(rows, shCfg.map || {}), per = {}, AL = await phoneAlias(x);
  for (const r of rows) {
    const when = toDate(cell(r, m, 'date'), ctx), f0 = toPhone(cell(r, m, 'phone')), ph = AL[f0] || f0; if (!ph) continue;
    const p = per[ph] || (per[ph] = { n: 0, last: null }); p.n++; if (when && (!p.last || when > p.last)) p.last = when;
  }
  const sheet = shCfg.name, keys = Object.keys(per).sort(), kk = 'sp_' + hashKey(src.id + '|' + sheet);
  const sig = hashKey(src.sale + '#' + keys.map(k => k + ':' + per[k].n + ':' + (per[k].last || '')).join(','));
  if (await kvGet(x.db, kk) === sig) return;
  const cur = {}; (await all(x.db, 'SELECT phone, sale, rows, last FROM sale_phones WHERE src = ? AND sheet = ?', src.id, sheet)).forEach(r => { cur[r.phone] = r; });
  const put = keys.filter(k => !cur[k] || cur[k].sale !== src.sale || cur[k].rows !== per[k].n || (cur[k].last || null) !== per[k].last).map(k => ({ phone: k, src: src.id, sheet, sale: src.sale, last: per[k].last, rows: per[k].n }));
  const del = Object.keys(cur).filter(k => !per[k]); // sale đã xoá dòng khỏi file
  await insertMany(x.db, 'sale_phones', ['phone', 'src', 'sheet', 'sale', 'last', 'rows'], put, 'ON CONFLICT(phone, src, sheet) DO UPDATE SET sale = excluded.sale, last = excluded.last, rows = excluded.rows');
  for (let i = 0; i < del.length; i += 500) await run(x.db, 'DELETE FROM sale_phones WHERE src = ? AND sheet = ? AND phone IN (SELECT value FROM json_each(?))', src.id, sheet, JSON.stringify(del.slice(i, i + 500)));
  await kvSet(x.db, kk, sig);
}
/** Sale phụ trách theo cột Trùng sale của file số quảng cáo (syncKeep lưu): {sđt: tên}. */
async function keepOf(x) { return (await kvJson(x.db, 'ads_keep')) || {}; }
/** Khách quản lý đã chốt người giữ, có tính cả sale này: {sđt: người giữ}. Dùng để không báo trùng lại khi nhập file. */
async function settledOf(x, phones, sale) {
  const o = {}, keep = await keepOf(x); phones.forEach(p => { if (keep[p]) o[p] = keep[p]; }); (await allIn(x.db, 'SELECT phone, owner, sales FROM dup_done WHERE phone IN (SELECT value FROM json_each(?))', phones)).forEach(r => { if (!o[r.phone] && String(r.sales || '').split('|').indexOf(sale) >= 0) o[r.phone] = r.owner; }); return o;
}
/** Đọc lại cột SĐT của mọi sheet đơn hàng / chăm sóc trong file sale (không nhập gì). */
async function dupScan(x, u) {
  const live = {}, errors = []; let n = 0;
  for (const src of await srcList(x)) for (const sc of src.cfg.sheets || []) {
    if (sc.role !== 'orders' && sc.role !== 'care') continue;
    live[src.id + '|' + sc.name] = 1;
    try { await notePhones(x, src, sc, (await srcRows(x, src, sc)).rows); n++; } catch (e) { errors.push(src.sale + ' – ' + sc.name + ': ' + e.message); }
  }
  for (const o of await all(x.db, 'SELECT DISTINCT src, sheet FROM sale_phones')) if (!live[o.src + '|' + o.sheet]) { // file / sheet không còn nhập
    await run(x.db, 'DELETE FROM sale_phones WHERE src = ? AND sheet = ?', o.src, o.sheet); await kvDel(x.db, 'sp_' + hashKey(o.src + '|' + o.sheet));
  }
  await crmLog(x, u, 'Khách trùng sale', '-', '', 'Quét lại ' + n + ' sheet', errors.join('; '));
  return Object.assign(await dupList(x), { scanned: n, errors });
}
/** Danh sách khách trùng: có trong file của ≥ 2 sale, hoặc trong file của 1 sale nhưng đang do người khác phụ trách. */
async function dupList(x) {
  await unifyNames(x);
  const phones = (await all(x.db, `SELECT sp.phone FROM sale_phones sp JOIN customers c ON c.phone = sp.phone WHERE (c.orders > 0 OR c.flag != '')
    GROUP BY sp.phone HAVING count(DISTINCT sp.sale) >= 2 OR sum(coalesce(c.owner, '') != '' AND sp.sale != c.owner) > 0`)).map(r => r.phone);
  const tracked = (await first(x.db, 'SELECT count(DISTINCT src || sheet) AS n FROM sale_phones') || {}).n || 0;
  if (!phones.length) return { ok: true, items: [], tracked };
  const q = sql => allIn(x.db, sql, phones);
  const [cs, sp, os, dn] = [await q('SELECT phone, name, owner, orders, spent, last, products FROM customers WHERE phone IN (SELECT value FROM json_each(?))'),
    await q('SELECT phone, sale, sheet, last FROM sale_phones WHERE phone IN (SELECT value FROM json_each(?))'),
    await q("SELECT phone, seller, count(*) AS n, sum(total) AS s, max(time) AS t FROM orders WHERE phone IN (SELECT value FROM json_each(?)) AND status NOT IN ('Huỷ', 'Hủy', 'Hoàn', 'Đang chuyển hoàn') GROUP BY phone, seller"),
    await q('SELECT phone, owner, sales, by_name, at FROM dup_done WHERE phone IN (SELECT value FROM json_each(?))')];
  const S = {}, O = {}, D = {}, keep = await keepOf(x);
  sp.forEach(r => { const a = S[r.phone] = S[r.phone] || {}, s = a[r.sale] = a[r.sale] || { sheets: [], last: null }; if (s.sheets.indexOf(r.sheet) < 0) s.sheets.push(r.sheet); if (r.last && (!s.last || r.last > s.last)) s.last = r.last; });
  os.forEach(r => { (O[r.phone] = O[r.phone] || {})[r.seller || ''] = { n: r.n, s: r.s || 0, t: r.t }; });
  dn.forEach(r => { D[r.phone] = r; });
  const items = cs.map(c => {
    const inFile = S[c.phone] || {}, names = Object.keys(inFile); if (c.owner && names.indexOf(c.owner) < 0) names.unshift(c.owner);
    const sales = names.map(n => { const f = inFile[n], o = (O[c.phone] || {})[n]; return { sale: n, sheets: f ? f.sheets : [], last: f ? f.last : null, orders: o ? o.n : 0, spent: o ? o.s : 0, lastOrder: o ? o.t : null }; });
    const d = D[c.phone], ds = d ? String(d.sales || '').split('|') : [];
    return { phone: c.phone, name: c.name || '', owner: c.owner || '', orders: c.orders || 0, spent: c.spent || 0, last: c.last, products: String(c.products || '').split('; ').filter(String).slice(0, 4), sales,
      done: d ? { owner: d.owner, by: d.by_name, at: d.at } : null, qc: keep[c.phone] || '', ok: !!(d && d.owner === c.owner && names.every(n => ds.indexOf(n) >= 0)) };
  }).sort((a, b) => (a.ok - b.ok) || ((b.last || 0) - (a.last || 0)));
  return { ok: true, items, tracked };
}
/** Quản lý chốt người giữ: d.items = [{phone, owner}]. Khách hỏi đang theo dõi của số đó chuyển theo. */
async function dupSet(x, u, d) {
  const names = (await crmUsers(x)).filter(y => y.active).map(y => y.name);
  const list = (d.items || []).map(i => ({ phone: String(i.phone || '').replace(/\D/g, ''), owner: String(i.owner || '') })).filter(i => i.phone && names.indexOf(i.owner) >= 0);
  if (!list.length) return { ok: false, error: 'Chưa chọn người giữ khách.' };
  const phones = list.map(i => i.phone), sales = {}, cur = {};
  (await allIn(x.db, 'SELECT DISTINCT phone, sale FROM sale_phones WHERE phone IN (SELECT value FROM json_each(?))', phones)).forEach(r => { (sales[r.phone] = sales[r.phone] || []).push(r.sale); });
  (await allIn(x.db, 'SELECT phone, owner, name FROM customers WHERE phone IN (SELECT value FROM json_each(?))', phones)).forEach(r => { cur[r.phone] = r; });
  const now = Date.now(), ok = list.filter(i => cur[i.phone]), gain = {};
  const done = ok.map(i => ({ phone: i.phone, owner: i.owner, sales: [...new Set((sales[i.phone] || []).concat(i.owner, cur[i.phone].owner || ''))].filter(String).join('|'), by_name: u.name, at: now }));
  const logs = ok.map((i, k) => {
    const was = cur[i.phone].owner || ''; if (was !== i.owner) gain[i.owner] = (gain[i.owner] || 0) + 1;
    return { time: now, by_name: u.name, what: 'Giao khách', ref: i.phone, name: cur[i.phone].name || '', result: 'Khách trùng sale → ' + i.owner + (was === i.owner ? ' (giữ nguyên)' : was ? ' (trước: ' + was + ')' : ''), note: 'Có trong file: ' + done[k].sales.split('|').join(', ') };
  });
  for (let i = 0; i < ok.length; i += 300) {
    const part = JSON.stringify(ok.slice(i, i + 300));
    await run(x.db, "UPDATE customers SET owner = json_extract(j.value, '$.owner') FROM json_each(?) j WHERE customers.phone = json_extract(j.value, '$.phone')", part);
    await run(x.db, "UPDATE leads SET owner = json_extract(j.value, '$.owner') FROM json_each(?) j WHERE leads.phone = json_extract(j.value, '$.phone') AND leads.status IN ('Mới hỏi', 'Đang tư vấn')", part);
  }
  await insertMany(x.db, 'dup_done', ['phone', 'owner', 'sales', 'by_name', 'at'], done, 'ON CONFLICT(phone) DO UPDATE SET owner = excluded.owner, sales = excluded.sales, by_name = excluded.by_name, at = excluded.at');
  await insertMany(x.db, 'logs', ['time', 'by_name', 'what', 'ref', 'name', 'result', 'note'], logs);
  for (const n of Object.keys(gain)) x.later(telegramUser(x, n, '👥 ' + esc(u.name) + ' vừa giao cho bạn <b>' + gain[n] + ' khách</b> (khách trước đây có trong file của nhiều sale). Từ nay bạn là người phụ trách chính.\n\n👉 ' + CRM_URL + '/#khach-hang'));
  return { ok: true, n: ok.length, moved: Object.keys(gain).reduce((t, n) => t + gain[n], 0) };
}

export { srcSync };
export const SRC_UTIL = { toPhone, toDate, usDates, codeDay, codeOwner, orderDates, toMoney, splitNote, neededCols, colLetter }; // cho wb.js (ghi ngược file sale)
export const DUPS = { dups: x => dupList(x), dup_scan: dupScan, dup_set: dupSet };

export const SYNC = {
  src_inspect: (x, u, d) => inspect(x, u, d, false), ads_inspect: (x, u, d) => inspect(x, u, d, true),
  src_save: srcSave, src_delete: srcDelete, src_sync: srcSync, src_finish: srcFinish,
  qc_info: qcInfo, qc_quick: qcQuick, // ⚡ Nhập số nhanh (ai cũng gọi được, crm.js cho qua trước khi chặn Quản trị)
  ads_save: adsSave, ads_sync: (x, u, d) => adsSync(x, u, !!d.dry)
};
