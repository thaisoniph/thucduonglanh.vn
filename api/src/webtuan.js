/* 📈 Lượt vào web 7 ngày qua so 7 ngày trước (24/12/2026, anh Sơn: "nắm bắt được nhanh… tinh thần Kaizen… để cải tiến được thì mình cần phải đo lường được").
 * Nguồn: Cloudflare Web Analytics (miễn phí, không cookie, đếm cả khách không bấm Đồng ý cookie; Cloudflare chỉ giữ 6 tháng). Chỉ đọc.
 * File này giống hệt nhau ở 2 kho: dinhminhthaison.com worker/webtuan.js (số nằm trong Solo) và thucduonglanh.vn api/src/webtuan.js (số nằm trong CRM từng công ty). Sửa bên này thì chép sang bên kia.
 * Bẫy: 1 mã site Cloudflare đếm chung mọi tên miền con (toi., crm., viec.…) → luôn lọc đúng tên miền web (hosts), không thì lượt anh tự mở hệ thống lẫn vào lượt khách.
 * Bẫy (25/12/2026): Cloudflare chỉ giữ số ĐẾM ĐỦ 7 ngày, cũ hơn chỉ còn mẫu ~10% rồi nhân lên (số toàn tròn chục, 134 lượt hiện thành 120). Nên câu hỏi chính chỉ hỏi trong 7 ngày, xong
 * ngày nào thì hệ thống chủ TỰ LƯU ngày đó (kho = { ngày: [lượt vào, lượt xem, { trang giới thiệu: lượt }] }). Tuần trước chỉ so khi đủ 7 ngày đã lưu, không so với số ước tính.
 * Bẫy (25/12/2026, chiều): Cloudflare còn tự đổi độ mịn (100%, 10%, 1%) mỗi lần hỏi, web ít người có thể trả RỖNG → từng lưu nhầm 0 cho cả 7 ngày. Nên hỏi từng ngày, xem sampleInterval,
 * ngày nào chưa chắc đếm đủ (cờ thứ 4 = 0) thì lần sau đọc lại; cả 7 ngày trống mà trước đó có đo thì báo lỗi, không báo 0.
 * Kỳ = 7 ngày trọn, tới hết hôm qua (giờ VN), để so công bằng; hôm nay chưa hết ngày nên không tính. */
const DAY = 864e5, VN = 7 * 36e5, GQL = 'https://api.cloudflare.com/client/v4/graphql';
const iso = t => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
const vnDay = t => new Date(t + VN).toISOString().slice(0, 10);
const startVN = t => Math.floor((t + VN) / DAY) * DAY - VN;

export async function cfGql(token, query) {
  const r = await fetch(GQL, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(7000) });
  const j = await r.json().catch(() => ({})), er = (j.errors || []).map(e => e.message).join('; ');
  if (r.status === 401 || r.status === 403 || /not authorized|unauthorized|permission|authentication/i.test(er)) throw Object.assign(new Error('Mã Cloudflare không đọc được số. Tạo mã mới có quyền Account Analytics: Read rồi dán lại.'), { token: 1 });
  if (er || !r.ok) throw new Error('Cloudflare báo lỗi: ' + (er || r.status).toString().slice(0, 160));
  return (((j.data || {}).viewer || {}).accounts || [])[0] || {};
}
const q = (acct, body) => `{ viewer { accounts(filter: {accountTag: "${acct}"}) { ${body} } } }`;
const rum = (as, f, extra, fields) => `${as}: rumPageloadEventsAdaptiveGroups(filter: ${f}, ${extra}) { ${fields} }`;

/** Tìm mã site đang đếm đúng tên miền web (nhiều lượt nhất trong 30 ngày) → siteTag hoặc '' */
export async function wkSite({ token, acct, hosts }, now = Date.now()) {
  const a = await cfGql(token, q(acct, rum('s', `{datetime_geq: "${iso(now - 30 * DAY)}", datetime_lt: "${iso(now)}", requestHost_in: ${JSON.stringify(hosts)}}`, 'limit: 20, orderBy: [sum_visits_DESC]', 'dimensions { siteTag } sum { visits }')));
  return ((a.s || [])[0] || { dimensions: {} }).dimensions.siteTag || '';
}

/** 1 lượt đọc các ngày ks (mỗi ngày 1 câu riêng, khoảng ngắn thì Cloudflare đỡ lấy mẫu) + thêm câu phụ → { phu, d: { ngày: [lượt vào, lượt xem, { trang giới thiệu: lượt }, 1 nếu chắc chắn đếm đủ] } } */
async function docNgay({ token, acct }, F, ks, phu = []) {
  const one = si => cfGql(token, q(acct, [...ks.map((k, i) => rum('n' + i, F(k[1], k[1] + DAY), 'limit: 500, orderBy: [sum_visits_DESC]', 'dimensions { refererHost } count sum { visits }' + (si ? ' avg { sampleInterval }' : ''))), ...phu].join(' ')));
  let a; try { a = await one(1); } catch (e) { if (e.token || !/sampleInterval|avg|unknown (field|arg)/i.test(e.message)) throw e; a = await one(0); } // Cloudflare bỏ ô sampleInterval thì vẫn đọc được số
  const d = {};
  ks.forEach(([k], i) => {
    const L = a['n' + i] || [], x = d[k] = [0, 0, {}, 0];
    for (const r of L) { const h = r.dimensions.refererHost || ''; x[0] += r.sum.visits; x[1] += r.count; if (r.sum.visits) x[2][h] = (x[2][h] || 0) + r.sum.visits; }
    x[2] = Object.fromEntries(Object.entries(x[2]).sort((m, n) => n[1] - m[1]).slice(0, 12));
    x[3] = L.length && L.every(r => r.avg ? r.avg.sampleInterval <= 1 : r.count % 10) ? 1 : 0; // không có dòng nào: có thể vắng thật, có thể mẫu thưa rơi mất → chưa chắc
  });
  return { phu: a, d };
}

/** Đọc Cloudflare, ghi các ngày đã trọn vào kho (sửa thẳng kho truyền vào; hệ thống chủ lưu lại) → số thô cho wkSum. */
export async function wkFetch({ token, acct, site, hosts }, kho = {}, now = Date.now()) {
  const t0 = startVN(now), F = (a, b) => `{siteTag: "${site}", requestHost_in: ${JSON.stringify(hosts)}, datetime_geq: "${iso(a)}", datetime_lt: "${iso(b)}"}`;
  const all = Array.from({ length: 7 }, (_, i) => { const t = t0 - (7 - i) * DAY; return [vnDay(t + 1), t]; }), can = () => all.filter(([k]) => !kho[k] || !kho[k][3]);
  const lay = d => { for (const [k, x] of Object.entries(d)) if (x[3] || !kho[k] || !kho[k][0]) kho[k] = x; }; // số đếm đủ thay số cũ; số chưa chắc chỉ thay chỗ trống hoặc 0
  const a = await docNgay({ token, acct }, F, can(), [
    rum('cu', F(t0 - 28 * DAY, t0 - 7 * DAY), 'limit: 1, orderBy: [datetimeHour_ASC]', 'dimensions { datetimeHour } count'), // chỉ để biết web đo từ bao giờ
    rum('pages', F(t0 - 7 * DAY, t0), 'limit: 5, orderBy: [count_DESC]', 'dimensions { requestPath } count'),
  ]);
  lay(a.d);
  for (let i = 0; i < 2 && can().length; i++) try { lay((await docNgay({ token, acct }, F, can())).d); } catch (e) { break; } // Cloudflare tự đổi độ mịn mỗi lần hỏi: ngày chưa chắc thì hỏi lại
  const co = k => kho[k] && (kho[k][0] || kho[k][1]), cu = (a.phu.cu || []).map(r => vnDay(Date.parse(r.dimensions.datetimeHour)));
  const since = [...cu, ...Object.keys(kho).filter(co)].sort()[0] || '';
  for (const k of Object.keys(kho)) if (!since || k < since) delete kho[k]; // trước ngày web bắt đầu đo: để trống, không ghi 0
  for (const k of Object.keys(kho).sort().slice(0, -400)) delete kho[k];
  if (since && !all.some(([k]) => co(k))) throw new Error('Cloudflare chưa trả số của 7 ngày qua. Lát nữa bấm lấy lại.'); // không báo 0 khi chưa chắc
  return { kho, since, pages: (a.phu.pages || []).map(r => [r.dimensions.requestPath || '/', r.count]) };
}

/** Các mốc của 2 kỳ (mili giây + ngày VN) để hệ thống chủ đếm khách để lại số cùng kỳ */
export function wkRange(now = Date.now()) { const t0 = startVN(now); return { a: t0 - 7 * DAY, b: t0, pa: t0 - 14 * DAY, from: vnDay(t0 - 7 * DAY), to: vnDay(t0 - 1), pfrom: vnDay(t0 - 14 * DAY) }; }

const REF = [[/(^|\.)(chatgpt\.com|perplexity\.ai|gemini\.google\.com|claude\.ai)$/, 'trợ lý AI'], [/^$/, 'vào thẳng, Zalo, tin nhắn'], [/(^|\.)(facebook\.com|fb\.me|instagram\.com|messenger\.com)$/, 'Facebook'], [/(^|\.)google\./, 'Google'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(zalo\.me|zaloapp\.com)$/, 'Zalo'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)(bing\.com|coccoc\.com|duckduckgo\.com|yahoo\.com)$/, 'tìm kiếm khác']];
export function refName(h, hosts = []) {
  h = String(h || '').toLowerCase().replace(/^www\./, ''); const own = String(hosts[0] || '-').replace(/^www\./, '');
  if (h === own || h.endsWith('.' + own)) return 'trang khác của mình';
  const x = REF.find(r => r[0].test(h)); return x ? x[1] : h;
}
export const pathName = p => !p || p === '/' ? 'trang chủ' : String(p).replace(/\/$/, '');
/** So 2 kỳ: kỳ trước ít (< 20 lượt) thì nói số chênh, không nói % cho khỏi giật mình; null = chưa đủ 2 tuần để so */
export function wkCmp(v, p) { if (p == null) return null; const d = v - p; return { d, up: d > 0, eq: !d, txt: !d ? 'bằng tuần trước' : p >= 20 ? Math.round(Math.abs(d) * 100 / p) + '%' : (d > 0 ? '+' : '−') + Math.abs(d) + ' lượt' }; }

/** Số thô + khách để lại số → tóm tắt 1 web. lh / lhP = số khách để lại số (kèm đơn web) 2 kỳ, null = không đếm được. p = null: chưa so được, tu = ngày bắt đầu so được. */
export function wkSum(raw, { hosts = [], lh = null, lhP = null, now = Date.now() } = {}) {
  const R = wkRange(now), kho = raw.kho || {}, since = raw.since || '', list = n => Array.from({ length: 7 }, (_, i) => vnDay(n + i * DAY + 1)), add = (L, k) => L.reduce((s, d) => s + (kho[d] ? kho[d][k] : 0), 0);
  if (!since) return { ok: true, none: 1, from: R.from, to: R.to, at: now }; // Cloudflare không có lượt nào 28 ngày: coi là CHƯA ĐO ĐƯỢC, không báo 0
  const D = list(R.a), DP = list(R.pa), v = add(D, 0), p = DP.every(k => kho[k]) ? add(DP, 0) : null;
  let first = R.to; for (let t = R.b - DAY; kho[vnDay(t + 1)]; t -= DAY) first = vnDay(t + 1); // ngày đầu của chuỗi ngày đã lưu liền nhau
  const refs = L => { const o = {}; for (const k of L) for (const [h, n] of Object.entries((kho[k] || [])[2] || {})) o[h] = (o[h] || 0) + n; return Object.entries(o); };
  const g = {}, put = (L, i) => (L || []).forEach(([h, n]) => { const k = refName(h, hosts); (g[k] = g[k] || [k, 0, 0])[i] += n; }); put(refs(D), 1); if (p != null) put(refs(DP), 2);
  const ref = Object.values(g).filter(x => x[0] !== 'trang khác của mình').sort((x, y) => y[1] - x[1] || y[2] - x[2]).slice(0, 5);
  const o = { ok: true, v, xem: add(D, 1), p, since, tu: p == null ? vnDay(Date.parse(first) + 14 * DAY) : '', from: R.from, to: R.to, d14: [...DP, ...D].map(k => [k, kho[k] ? kho[k][0] : null]), ref, pages: (raw.pages || []).slice(0, 3), lh, lhP: since <= R.pfrom ? lhP : null, at: now };
  o.tip = wkTip(o); return o;
}

/** 👉 1 gợi ý cải tiến, chỉ dựa trên số đang có (quy tắc cố định, không gọi AI) */
export function wkTip(o) {
  const { v, p, lh, lhP } = o, top = o.pages && o.pages[0] ? pathName(o.pages[0][0]) : 'trang chủ', d = p == null ? 0 : v - p;
  const by = s => (o.ref || []).map(x => [x[0], x[1] - x[2]]).sort((a, b) => s * (b[1] - a[1]))[0] || null;
  if (v < 50) return `Còn ít người vào nên chưa vội sửa trang. Kéo thêm người trước: gắn link web vào mỗi bài đăng, tin Zalo.`;
  if (p != null && d <= -15 && -d >= p * 0.15) { const w = by(-1); return w && w[1] < 0 ? `Giảm nhiều nhất ở nguồn ${w[0]} (−${-w[1]} lượt). Tuần này ưu tiên đăng, gửi link web ở đó trước.` : 'Lượt vào giảm đều ở mọi nguồn. Xem lại tuần qua có bớt bài đăng, bớt quảng cáo không.'; }
  if (lh === 0) return `Có ${v} lượt vào mà chưa ai để lại số. Sửa trước ${top === 'trang chủ' ? 'trang chủ' : 'trang ' + top}, nơi đông người xem nhất: đặt nút để lại số ngay đầu trang.`;
  if (lh != null && lhP >= 5 && p && lh / v < lhP / p * 0.7) return `Người vào không giảm mấy nhưng khách để lại số giảm từ ${lhP} xuống ${lh}. Mở thử form trên điện thoại xem có chỗ nào vướng.`;
  if (p != null && d >= 15 && d >= p * 0.15) { const w = by(1); return w && w[1] > 0 ? `Tăng nhờ nguồn ${w[0]} (+${w[1]} lượt). Làm tiếp cách đang làm ở đó.` : 'Đang tăng ở nhiều nguồn. Giữ nhịp đang làm.'; }
  return `Đang đều. Muốn nhích lên thì sửa tiếp ${top === 'trang chủ' ? 'trang chủ' : 'trang ' + top}, nơi đông người xem nhất.`;
}
