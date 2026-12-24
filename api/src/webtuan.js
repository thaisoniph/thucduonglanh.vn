/* 📈 Lượt vào web 7 ngày qua so 7 ngày trước (24/12/2026, anh Sơn: "nắm bắt được nhanh… tinh thần Kaizen… để cải tiến được thì mình cần phải đo lường được").
 * Nguồn: Cloudflare Web Analytics (miễn phí, không cookie, đếm cả khách không bấm Đồng ý cookie; Cloudflare chỉ giữ 6 tháng). Chỉ đọc.
 * File này giống hệt nhau ở 2 kho: dinhminhthaison.com worker/webtuan.js (số nằm trong Solo) và thucduonglanh.vn api/src/webtuan.js (số nằm trong CRM từng công ty). Sửa bên này thì chép sang bên kia.
 * Bẫy: 1 mã site Cloudflare đếm chung mọi tên miền con (toi., crm., viec.…) → luôn lọc đúng tên miền web (hosts), không thì lượt anh tự mở hệ thống lẫn vào lượt khách.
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

/** Đọc Cloudflare → số thô: days [[ngày VN, lượt vào, lượt xem]] 28 ngày; ref, refP nguồn 2 kỳ; pages trang xem nhiều */
export async function wkFetch({ token, acct, site, hosts }, now = Date.now()) {
  const t0 = startVN(now), F = (a, b) => `{siteTag: "${site}", requestHost_in: ${JSON.stringify(hosts)}, datetime_geq: "${iso(a)}", datetime_lt: "${iso(b)}"}`, cur = F(t0 - 7 * DAY, t0), prev = F(t0 - 14 * DAY, t0 - 7 * DAY);
  const a = await cfGql(token, q(acct, [
    rum('days', F(t0 - 28 * DAY, t0), 'limit: 1000, orderBy: [datetimeHour_ASC]', 'dimensions { datetimeHour } count sum { visits }'),
    rum('ref', cur, 'limit: 50, orderBy: [sum_visits_DESC]', 'dimensions { refererHost } sum { visits }'),
    rum('refP', prev, 'limit: 50, orderBy: [sum_visits_DESC]', 'dimensions { refererHost } sum { visits }'),
    rum('pages', cur, 'limit: 5, orderBy: [count_DESC]', 'dimensions { requestPath } count'),
  ].join(' ')));
  const d = {}; for (const r of a.days || []) { const k = vnDay(Date.parse(r.dimensions.datetimeHour)); (d[k] = d[k] || [k, 0, 0]); d[k][1] += r.sum.visits; d[k][2] += r.count; }
  const rf = L => (L || []).map(r => [r.dimensions.refererHost || '', r.sum.visits]);
  return { days: Object.values(d).sort((x, y) => x[0] < y[0] ? -1 : 1), ref: rf(a.ref), refP: rf(a.refP), pages: (a.pages || []).map(r => [r.dimensions.requestPath || '/', r.count]) };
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

/** Số thô + khách để lại số → tóm tắt 1 web. lh / lhP = số khách để lại số (kèm đơn web) 2 kỳ, null = không đếm được */
export function wkSum(raw, { hosts = [], lh = null, lhP = null, now = Date.now() } = {}) {
  const R = wkRange(now), day = Object.fromEntries((raw.days || []).map(x => [x[0], x])), list = n => Array.from({ length: 7 }, (_, i) => vnDay(n + i * DAY + 1)), add = (L, k) => L.reduce((s, d) => s + (day[d] ? day[d][k] : 0), 0);
  const D = list(R.a), DP = list(R.pa), since = (raw.days || []).length ? raw.days[0][0] : '', v = add(D, 1);
  if (!since) return { ok: true, none: 1, from: R.from, to: R.to, at: now }; // Cloudflare không có lượt nào 28 ngày: coi là CHƯA ĐO ĐƯỢC, không báo 0
  const p = since <= R.pfrom ? add(DP, 1) : null; // mới đo chưa đủ 2 tuần → chưa so
  const g = {}, put = (L, i) => (L || []).forEach(([h, n]) => { const k = refName(h, hosts); (g[k] = g[k] || [k, 0, 0])[i] += n; }); put(raw.ref, 1); put(raw.refP, 2);
  const ref = Object.values(g).filter(x => x[0] !== 'trang khác của mình').sort((x, y) => y[1] - x[1] || y[2] - x[2]).slice(0, 5);
  const o = { ok: true, v, xem: add(D, 2), p, since, from: R.from, to: R.to, d14: [...DP, ...D].map(k => [k, k < since ? null : day[k] ? day[k][1] : 0]), ref, pages: (raw.pages || []).slice(0, 3), lh, lhP: p == null ? null : lhP, at: now };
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
