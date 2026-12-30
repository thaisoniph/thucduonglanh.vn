// Dựng các trang vietanbio.vn. 30/12/2026: chuyển từ build.py (dựng sẵn) sang dựng tại chỗ, để nhân sự sửa ở /admin là web đổi ngay.
// site(data, {ver, rev, posts, now}) → { page(path), paths, …}. data do src/store.js ghép: bản mặc định trong data/*.json + phần nhân sự đã sửa (D1).
// Luật giữ nguyên (anh Sơn): chỉ công khai giá lẻ, không ghi mức chiết khấu hay ngưỡng số kg; trang /doanh-nghiep/ không hiện giá; không ghi phòng / trị bệnh.
// Học từ 10 web mẫu (Pivot Bio, Indigo Ag, Novonesis, dsm-firmenich, Purina, ARBICO, INVE, Vemedim, Dobio, Fugreen).
import { e, html as blocks, lead as blockLead, hoiDap } from './blocks.js';

export const vnd = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const map = (a, f) => a.map(f).join('');
const dmy = s => String(s || '').split('-').reverse().join('/');
const SV = 'viewBox="0 0 32 32" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICON = {
  pig: `<svg ${SV}><path d="M6 17c0-5 4.5-8 10-8s10 3 10 8-4.5 7-10 7c-1.5 0-3-.2-4.3-.6L10 26H8l.5-4C7 20.6 6 19 6 17z"/><path d="M26 15h2v4h-2"/><circle cx="20" cy="15" r="1"/><path d="M11 10l-1-4 4 3"/></svg>`,
  shrimp: `<svg ${SV}><path d="M8 9c8-3 18 1 18 9 0 5-4 8-9 8-3 0-5-1-6-3"/><path d="M11 23l-4 3 1-5"/><path d="M14 12c0 4 2 7 6 8M18 10c0 3 1 6 4 7"/><path d="M8 9L4 6M8 9L3 10"/></svg>`,
  leaf: `<svg ${SV}><path d="M7 25C7 13 14 6 26 6c0 12-7 19-19 19z"/><path d="M7 25L19 13"/><path d="M5 27h22"/></svg>`,
  factory: `<svg ${SV}><path d="M4 27V14l7 4v-4l7 4v-4l7 4V6h3v21z"/><path d="M9 22h2M15 22h2M21 22h2"/></svg>`
};
const ADV_IMG = '/assets/co-van-thanh-chan-dung.webp';
const ADV = { name: 'GS.TS. NGƯT. Nguyễn Văn Thanh', path: '/gioi-thieu/#co-van' };
const QUOTE_BTN = '<a class="btn" href="#bao-gia" data-kind="Báo giá theo số lượng">Nhận báo giá theo số lượng</a>';

export function site(D, O = {}) {
  const SITE = D.site, SEGS = D.segs, GROUPS = D.groups, COA = D.coa, VER = O.ver || '0', POSTS = O.posts || [], DOMAIN = 'https://' + SITE.domain;
  const PRODUCTS = D.products.filter(p => !p.hidden), SEGN = Object.fromEntries(SEGS.map(s => [s.key, s.name])), CATN = Object.assign({}, SEGN, { chung: 'Kiến thức chung' });
  const now = O.now || Date.now(), year = new Date(now + 7 * 3600e3).getUTCFullYear(), hot = SITE.hotline || '', tel = hot.replace(/ /g, '');
  /** Giá bán lẻ hiện trên web. Không bật show_price thì 0 = "Liên hệ báo giá". */
  const priceFrom = p => SITE.show_prices && p.show_price ? p.price || 0 : 0;
  /** Giá niêm yết gạch ngang, chỉ hiện khi cao hơn giá bán đang hiện. */
  const listLine = (p, label) => { const lp = p.list_price || 0, pf = priceFrom(p); return pf && lp > pf ? `<div class="was">${label} <s>${vnd(lp)}</s></div>` : ''; };
  const coaLine = p => { const r = COA.rows.find(z => z.slug === p.slug && z.short); return r ? `Phiếu kiểm nghiệm lô ${COA.lot}: ${r.short} (hạn ${COA.exp})` : ''; };

  function head(title, desc, path, extra = '', o = {}) {
    const url = DOMAIN + path;
    return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(title)}</title><meta name="description" content="${e(desc)}">${o.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="${o.type || 'website'}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${DOMAIN}${e(o.img || '/assets/icon-512.png')}"><meta property="og:locale" content="vi_VN">
<meta name="theme-color" content="#2e7488"><link rel="icon" href="/assets/icon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="stylesheet" href="/assets/style.css?v=${VER}">${extra}</head><body>`;
  }
  function header(on = '') {
    const items = [['/gioi-thieu/', 'Giới thiệu'], ...SEGS.slice(0, 3).map(s => [`/${s.key}/`, s.name]), ['/san-pham/', 'Sản phẩm'], ...(POSTS.length ? [['/kien-thuc/', 'Kiến thức']] : []), ['/kiem-nghiem/', 'Kiểm nghiệm'], ['/doanh-nghiep/', 'Đại lý'], ['/lien-he/', 'Liên hệ']];
    const nav = map(items, ([h, n]) => `<a href="${h}"${h === on ? ' class=on' : ''}>${e(n)}</a>`);
    return `<header class="hd"><div class="wrap"><a class="logo" href="/" aria-label="Việt An – trang chủ"><img src="/assets/logo.webp" alt="Việt An" width="102" height="40"></a>
<button class="menu-btn" aria-expanded="false" aria-controls="nav">Menu</button><nav class="nav" id="nav">${nav}</nav><a class="btn" href="#bao-gia">Nhận báo giá</a></div></header><main>`;
  }
  const contactLinks = (cls = 'btn o') => (SITE.zalo ? `<a class="${cls}" href="https://zalo.me/${e(SITE.zalo)}">Nhắn Zalo</a>` : '') + (hot ? `<a class="${cls}" href="tel:${e(tel)}">Gọi ${e(hot)}</a>` : '');
  const zaloBtn = (cls = 'btn o') => SITE.zalo ? `<a class="${cls}" href="https://zalo.me/${e(SITE.zalo)}">Nhận tư vấn qua Zalo</a>` : `<a class="${cls}" href="#bao-gia">Nhận tư vấn</a>`;

  function formBlock({ kind = 'Nhận báo giá', title = 'Nhận báo giá và tư vấn liều dùng', sub = 'Để lại số điện thoại, kỹ thuật Việt An gọi lại tính liều theo trại, ao của anh chị và gửi báo giá kèm phiếu kiểm nghiệm.', who = '' } = {}) {
    const opts = map(SEGS, s => `<option${s.name === who ? ' selected' : ''}>${e(s.name)}</option>`), dl = map(PRODUCTS, p => `<option value="${e(p.name)}">`);
    return `<section class="sec cta" id="bao-gia"><div class="wrap two"><div><h2>${e(title)}</h2><p class="lead">${e(sub)}</p>
<ul class="ticks"><li>Không cần mua nhiều: chia lẻ từ 1 kg</li><li>Mua số lượng nhiều: có báo giá riêng</li><li>Phiếu kiểm nghiệm (COA) theo từng lô hàng</li></ul>
<div class="btns">${contactLinks('btn w')}</div></div>
<form class="form va-form" data-kind="${e(kind)}" novalidate><div class="f"><label for="f-name">Tên anh chị</label><input id="f-name" name="name" autocomplete="name" required></div>
<div class="f"><label for="f-phone">Số điện thoại / Zalo</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required></div>
<div class="f"><label for="f-who">Anh chị là</label><select id="f-who" name="who">${opts}</select></div>
<div class="f"><label for="f-product">Sản phẩm quan tâm (không bắt buộc)</label><input id="f-product" name="product" list="dl-prod" placeholder="Ví dụ: Bacillus subtilis"><datalist id="dl-prod">${dl}</datalist></div>
<div class="f"><label for="f-qty">Số lượng dự kiến (không bắt buộc)</label><input id="f-qty" name="qty" placeholder="Ví dụ: 10 kg / tháng"></div>
<div class="f"><label for="f-msg">Ao, trại của anh chị (không bắt buộc)</label><textarea id="f-msg" name="message" rows="2" placeholder="Ví dụ: 2 ao tôm thẻ 3.000 m², hoặc 500 heo thịt"></textarea></div>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn" type="submit" style="width:100%">Gửi yêu cầu</button><div class="err" role="alert"></div>
<p class="note">Thông tin chỉ dùng để Việt An gọi lại tư vấn, báo giá. Xem <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>.</p>
<div class="ok">Việt An đã nhận yêu cầu. Kỹ thuật sẽ gọi lại cho anh chị trong giờ làm việc.</div></form></div></section>`;
  }
  function footer() {
    const info = [SITE.company, SITE.tax_id && 'Mã số doanh nghiệp: ' + SITE.tax_id, SITE.address, hot && 'Điện thoại: ' + hot, SITE.email].filter(Boolean);
    const soc = map([['Facebook', SITE.facebook], ['TikTok', SITE.tiktok]].filter(x => x[1]), ([n, u]) => `<li><a href="${e(u)}" rel="noopener">${n}</a></li>`);
    const mbar = contactLinks('btn o') + '<a class="btn" href="#bao-gia">Báo giá</a>';
    return `</main><footer class="ft"><div class="wrap"><div class="cols"><div><img src="/assets/logo.webp" alt="Việt An" width="102" height="40" style="background:#fff;border-radius:8px;padding:4px 8px;margin-bottom:12px"><p>${e(SITE.tagline)}.</p>${map(info, x => `<div>${e(x)}</div>`)}</div>
<div><h4>Giải pháp</h4><ul>${map(SEGS, s => `<li><a href="/${s.key}/">${e(s.name)}</a></li>`)}<li><a href="/moi-truong/">Môi trường</a></li><li><a href="/san-pham/">Tất cả sản phẩm</a></li></ul></div>
<div><h4>Việt An</h4><ul><li><a href="/gioi-thieu/">Giới thiệu</a></li>${POSTS.length ? '<li><a href="/kien-thuc/">Kiến thức</a></li>' : ''}<li><a href="/kiem-nghiem/">Kiểm nghiệm</a></li><li><a href="/lien-he/">Liên hệ</a></li>${soc}<li><a href="/chinh-sach-bao-mat/">Chính sách bảo mật</a></li></ul></div></div>
<div class="disc">Sản phẩm là nguyên liệu vi sinh và enzyme, không phải thuốc thú y, không thay thuốc khi vật nuôi, cây trồng đang bệnh. Liều trên web là liều tham khảo của nhà sản xuất; hiệu quả phụ thuộc điều kiện nuôi trồng. © ${year} Việt An.</div></div></footer>
${SITE.zalo ? `<a class="zfab" href="https://zalo.me/${e(SITE.zalo)}" aria-label="Nhắn Zalo Việt An">Zalo</a>` : ''}<div class="mbar">${mbar}</div>
<script>window.VA=${JSON.stringify({ api: SITE.api, zalo: SITE.zalo || '' }).replace(/</g, '\\u003c')}</script><script src="/assets/main.js?v=${VER}" defer></script><script src="/assets/le-hoi.js?v=${VER}" data-z="15" data-off="^/chinh-sach" defer></script></body></html>${O.rev ? `<!--r:${O.rev}-->` : ''}`;
  }
  function card(p, hidePrice) {
    const pf = priceFrom(p), price = hidePrice ? '' : pf ? `<div>${listLine(p, 'Niêm yết')}<div class="price">${vnd(pf)}<small>/${e(p.unit || 'kg')}</small></div></div>` : '<div class="price" style="font-size:15px">Liên hệ báo giá</div>';
    return `<article class="card" data-seg="${p.seg.join(' ')}"><span class="tag">${e(GROUPS[p.group] || '')}</span><h3><a href="/san-pham/${p.slug}/">${e(p.name)}</a></h3>${p.spec ? `<span class="spec">${e(p.spec)}</span>` : ''}<p>${e(p.short)}</p>
<div class="row2">${price}<a class="btn o" style="padding:9px 14px;font-size:14px" href="/san-pham/${p.slug}/">Xem chi tiết</a></div></article>`;
  }
  const chipBar = L => `<div class="chips"><button class="chip on" data-f="all">Tất cả</button>${map(L, ([k, n]) => `<button class="chip" data-f="${k}">${e(n)}</button>`)}</div>`;
  const productGrid = (seg, chips = true, hidePrice = false) => (chips ? chipBar(SEGS.slice(0, 3).map(s => [s.key, s.name])) : '') + `<div class="grid">${map(PRODUCTS.filter(p => !seg || p.seg.includes(seg)), p => card(p, hidePrice))}</div>`;
  /** Mời khách mua nhiều gửi yêu cầu. Không ghi mức giảm hay ngưỡng số kg nào ở đây (29/12/2026). */
  const quoteBlock = () => `<section class="sec alt" id="mua-nhieu"><div class="wrap quote"><div><h2>Mua số lượng nhiều? Việt An báo giá riêng</h2><p class="lead">Trang trại, đại lý, nhà máy cho biết sản phẩm và số kg cần dùng. Việt An gửi báo giá theo đúng nhu cầu, kèm phiếu kiểm nghiệm lô.</p></div><div>${QUOTE_BTN}</div></div></section>`;
  function coaBlock() {
    const L = PRODUCTS.map(p => [p.name.split(' (')[0], (COA.rows.find(r => r.slug === p.slug) || {}).short]).filter(x => x[1]); if (!L.length) return '';
    return `<section class="sec"><div class="wrap"><h2>Số liệu kiểm nghiệm thật, không phải lời quảng cáo</h2><p class="lead">Phiếu kiểm nghiệm (COA) của nhà sản xuất, lô ${e(COA.lot)}, hạn dùng ${e(COA.exp)}. Kim loại nặng và Salmonella đạt. Anh chị cần bản đầy đủ, Việt An gửi kèm báo giá.</p>
<div class="coa">${map(L, ([n, v]) => `<div><b>${e(v)}</b><span>${e(n)}</span></div>`)}</div></div></section>`;
  }
  function faqBlock() {
    if (!D.faq.length) return '';
    return `<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Câu hỏi thường gặp</h2>${map(D.faq, ([q, a]) => `<details class="qa"><summary>${e(q)}</summary><p>${e(a)}</p></details>`)}</div></section>` + ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: D.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  }
  const ORG = { '@context': 'https://schema.org', '@type': 'Organization', '@id': DOMAIN + '/#org', name: SITE.brand, legalName: SITE.company, url: DOMAIN, logo: DOMAIN + '/assets/icon-512.png', email: SITE.email, telephone: '+84' + tel.replace(/^0+/, '') };
  function cycleSvg() {
    const nodes = [['Đất', 100, 28], ['Cây', 172, 100], ['Vật nuôi', 100, 172], ['Phụ phẩm', 28, 100]];
    const arrows = map(['M122 40 A72 72 0 0 1 160 78', 'M160 122 A72 72 0 0 1 122 160', 'M78 160 A72 72 0 0 1 40 122', 'M40 78 A72 72 0 0 1 78 40'], d => `<path d="${d}" fill="none" stroke="#2e7488" stroke-width="2" marker-end="url(#ah)"/>`);
    return `<svg class="cyc" viewBox="-10 -10 220 220" role="img" aria-label="Vòng tuần hoàn: đất nuôi cây, cây nuôi vật nuôi, phụ phẩm trở về nuôi đất"><defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#2e7488"/></marker></defs>${arrows}${map(nodes, ([n, x, y]) => `<circle cx="${x}" cy="${y}" r="29" fill="#e8f3f6" stroke="#2e7488"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="600" fill="#1d4f5e">${n}</text>`)}</svg>`;
  }
  const cycleBlock = (cls = 'sec alt') => `<section class="${cls}"><div class="wrap two"><div><h2>Tuần hoàn xanh. Thuận theo tự nhiên.</h2><p class="lead">Đất nuôi cây, cây nuôi vật nuôi, phụ phẩm trở về nuôi đất. Trong vòng quay ấy, vi sinh có lợi phân giải chất hữu cơ và trả dinh dưỡng về cho đất.</p><p>Việt An chọn đi cùng nhịp của tự nhiên: tận dụng phụ phẩm tại chỗ, giữ đất và nước sạch hơn qua từng vụ.</p></div><div style="max-width:300px;margin:auto">${cycleSvg()}</div></div></section>`;
  function whyBlock() {
    const items = [['Hàng nhập khẩu, rõ gốc', 'Mỗi sản phẩm kèm phiếu thông số và liều dùng để đối chiếu.'], ['Kho quản lý theo lô', 'Theo dõi hạn dùng và điều kiện bảo quản.'], ['Cố vấn chuyên môn', `Có giáo sư ngành thú y đồng hành: <a href="${ADV.path}">${e(ADV.name)}</a>.`], ['Tính liều theo thực tế', 'Theo số con, diện tích ao, vườn và lượng cám.'], ['Hỗ trợ sau bán', 'Giải đáp cách dùng, điều chỉnh liều khi chuồng, ao, vườn thay đổi.']];
    return `<section class="sec"><div class="wrap"><h2>Vì sao chọn Việt An</h2><div class="needs" style="margin-top:16px">${map(items, ([a, b]) => `<div class="need"><b>${e(a)}</b><span>${b}</span></div>`)}</div></div></section>`;
  }
  const ph = (title, lead, crumb) => `<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › ${e(crumb)}</p><h1>${e(title)}</h1><p class="lead">${e(lead)}</p></div></section>`;
  const needs = L => `<div class="needs" style="margin-top:16px">${map(L, ([a, b]) => `<div class="need"><b>${e(a)}</b><span>${e(b)}</span></div>`)}</div>`;

  /* ---------- bài viết. Bố cục theo bản anh Sơn đưa lên 30/12/2026: thẻ có nút Đọc bài, cột bên có thầy Thanh khi bài ghi công thầy */
  const CREDIT = { 'bien-soan': 'Việt An biên soạn. Cố vấn chuyên môn: ' + ADV.name + '.', 'gop-y': 'Việt An biên soạn, có sự góp ý chuyên môn của ' + ADV.name + '.' };
  const postCard = p => `<article class="card${p.cover ? ' post-card' : ''}" data-seg="${p.cat}">${p.cover ? `<a class="thumb" href="/kien-thuc/${p.slug}/" tabindex="-1" aria-hidden="true"><img src="${e(p.cover)}" alt="" loading="lazy"></a>` : ''}<span class="tag">${e(SEGN[p.cat] || 'Kiến thức')}</span><h3><a href="/kien-thuc/${p.slug}/">${e(p.title)}</a></h3><p>${e(p.sum)}</p><div class="row2"><span></span><a class="btn o" style="padding:9px 14px;font-size:14px" href="/kien-thuc/${p.slug}/">Đọc bài</a></div></article>`;
  const postsBlock = (title, L) => L.length ? `<section class="sec"><div class="wrap"><h2>${e(title)}</h2><div class="grid" style="margin-top:20px">${map(L, postCard)}</div></div></section>` : '';
  const homePosts = () => POSTS.length ? `<section class="sec alt"><div class="wrap"><h2>Kiến thức chăn nuôi từ cố vấn chuyên môn</h2><p class="lead">Bài viết dễ hiểu cho người nuôi, do Việt An biên soạn cùng sự đồng hành của <a href="${ADV.path}">${e(ADV.name)}</a>, giảng viên cao cấp ngành thú y.</p><div class="grid" style="margin-top:20px">${map(POSTS.slice(0, 3), postCard)}</div><div class="btns"><a class="btn o" href="/kien-thuc/">Xem tất cả bài viết</a></div></div></section>` : '';
  function pagePosts() {
    const cats = Object.entries(CATN).filter(([k]) => POSTS.some(p => p.cat === k));
    return head('Kiến thức chăn nuôi từ cố vấn chuyên môn – Việt An', 'Bài viết về bệnh lợn, an toàn sinh học và cách dùng men vi sinh đúng, do Việt An biên soạn cùng GS.TS. NGƯT. Nguyễn Văn Thanh.', '/kien-thuc/', '', { noindex: !POSTS.length }) + header('/kien-thuc/') + ph('Kiến thức chăn nuôi', 'Bài viết ngắn, dễ hiểu cho người nuôi, do Việt An biên soạn cùng cố vấn chuyên môn GS.TS. NGƯT. Nguyễn Văn Thanh.', 'Kiến thức')
      + `<section class="sec" style="padding-top:20px"><div class="wrap">${POSTS.length ? (cats.length > 1 ? chipBar(cats) : '') + `<div class="grid">${map(POSTS, postCard)}</div>` : '<p class="lead">Bài viết đang được chuẩn bị. Anh chị cần hỏi gì, gửi giúp Việt An ở khung bên dưới nhé.</p>'}<p class="mut sm" style="margin-top:20px">Cố vấn chuyên môn: <a href="${ADV.path}">${e(ADV.name)}</a>, giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam.</p></div></section>${formBlock()}` + footer();
  }
  /** Trang 1 bài. p có body (khối). Dùng cả cho bản xem trước trong /admin. */
  function pagePost(p) {
    const path = `/kien-thuc/${p.slug}/`, body = p.body || [], sum = p.sum || p.lead || blockLead(body), L = (p.prods || []).map(s => PRODUCTS.find(x => x.slug === s)).filter(Boolean), qa = hoiDap(body), more = POSTS.filter(x => x.slug !== p.slug).slice(0, 3);
    const art = { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: sum, inLanguage: 'vi', url: DOMAIN + path, datePublished: p.day, dateModified: p.at ? new Date(p.at + 7 * 3600e3).toISOString().slice(0, 10) : p.day, mainEntityOfPage: DOMAIN + path, author: { '@type': 'Organization', '@id': DOMAIN + '/#org', name: SITE.brand }, publisher: { '@id': DOMAIN + '/#org' } };
    if (CREDIT[p.credit]) art.contributor = { '@type': 'Person', '@id': DOMAIN + ADV.path, name: 'Nguyễn Văn Thanh' }; if (p.cover || CREDIT[p.credit]) art.image = DOMAIN + (p.cover || ADV_IMG);
    const fq = qa.length ? ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }) : '';
    return head(`${p.title} – Việt An`, sum, path, ld(art) + fq, { type: p.cover ? 'article' : '', img: p.cover }) + header('/kien-thuc/')
      + `<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › <a href="/kien-thuc/">Kiến thức</a> › ${e(p.title)}</p><h1>${e(p.title)}</h1><p class="lead">${e(p.lead || sum)}</p></div></section>
<section class="sec" style="padding-top:20px"><div class="wrap kt"><article class="post">${p.cover ? `<img class="cover" src="${e(p.cover)}" alt="${e(p.title)}">` : ''}${blocks(body, true)}${p.note ? `<p class="mut sm" style="margin-top:20px"><i>${e(p.note)}</i></p>` : ''}</article>
<aside class="side">${CREDIT[p.credit] ? `<div class="box adv-mini"><img src="${ADV_IMG}" alt="${e(ADV.name)}" width="640" height="830" loading="lazy"><p><b>${e(ADV.name)}</b><br><span class="mut sm">Cố vấn chuyên môn của Việt An. Giảng viên cao cấp ngành thú y, Học viện Nông nghiệp Việt Nam.</span></p><p class="mut sm">${e(CREDIT[p.credit])}</p><a class="btn o" style="padding:9px 14px;font-size:14px" href="${ADV.path}">Xem hồ sơ của thầy</a></div>
` : ''}${more.length ? `<div class="box"><b>Bài khác</b><ul>${map(more, x => `<li><a href="/kien-thuc/${x.slug}/">${e(x.title)}</a></li>`)}</ul></div>` : ''}</aside></div></section>`
      + (L.length ? `<section class="sec alt"><div class="wrap"><h2>Sản phẩm nói tới trong bài</h2><div class="grid" style="margin-top:16px">${map(L, x => card(x))}</div></div></section>` : '') + formBlock({ who: SEGN[p.cat] || '' }) + footer();
  }

  /* ---------- các trang */
  function pageHome() {
    const top = PRODUCTS.filter(p => p.top).slice(0, 3);
    return head('Việt An – men vi sinh, enzyme cho chăn nuôi, thủy sản, trồng trọt', SITE.hero_sub, '/', ld(ORG)) + header()
      + `<section class="hero"><div class="wrap"><div><span class="eyebrow">Nguyên liệu vi sinh nhập khẩu</span><h1>${e(SITE.hero_title)}</h1><p class="lead">${e(SITE.hero_sub)}</p>
<div class="btns"><a class="btn" href="/san-pham/">Xem ${PRODUCTS.length} sản phẩm</a>${zaloBtn()}</div></div>
<div class="proof"><div><b>≥ 1×10¹¹</b><span>CFU/g, mật độ các chủng Bacillus</span></div><div><b>COA</b><span>phiếu kiểm nghiệm theo từng lô</span></div><div><b>Từ 1 kg</b><span>chia lẻ cho hộ nuôi nhỏ</span></div><div><b>Báo giá riêng</b><span>khi mua số lượng nhiều</span></div></div></div></section>
${cycleBlock()}
<section class="sec"><div class="wrap"><h2>Anh chị nuôi trồng gì?</h2><p class="lead">Chọn đúng lối để xem sản phẩm, liều dùng và cách pha phù hợp.</p><div class="segs">${map(SEGS, s => `<a class="seg" href="/${s.key}/"><div class="ic">${ICON[s.icon]}</div><h3>${e(s.name)}</h3><p>${e(s.who)}</p><span class="go">Xem giải pháp →</span></a>`)}<a class="seg" href="/moi-truong/"><div class="ic">${ICON.leaf}</div><h3>Môi trường</h3><p>Ủ phân, ủ phụ phẩm, giảm mùi chuồng trại</p><span class="go">Xem giải pháp →</span></a></div></div></section>
<section class="sec alt"><div class="wrap"><h2>Sản phẩm được hỏi nhiều nhất</h2><p class="lead">Ba chủng vi sinh dùng rộng nhất cho cả chăn nuôi, thủy sản và trồng trọt.</p><div class="grid" style="margin-top:20px">${map(top, p => card(p))}</div><div class="btns"><a class="btn o" href="/san-pham/">Xem tất cả sản phẩm</a></div></div></section>
${whyBlock()}${homePosts()}${coaBlock()}${quoteBlock()}
<section class="sec"><div class="wrap"><h2>Đặt hàng thế nào?</h2><div class="steps" style="margin-top:20px"><div class="step"><h3>Gửi nhu cầu</h3><p class="mut">Để lại số điện thoại kèm ao, trại hoặc sản phẩm cần mua. Mất chưa tới 1 phút.</p></div><div class="step"><h3>Kỹ thuật gọi lại</h3><p class="mut">Tính liều theo diện tích ao, số con hoặc lượng thức ăn; báo giá theo đúng số kg.</p></div><div class="step"><h3>Giao hàng kèm COA</h3><p class="mut">Hàng giao tận nơi, kèm phiếu kiểm nghiệm lô và hướng dẫn dùng.</p></div></div></div></section>
${faqBlock()}${formBlock()}` + footer();
  }
  const pageProducts = () => head('Sản phẩm men vi sinh, enzyme – Việt An', 'Bảng giá men vi sinh Bacillus, Saccharomyces, enzyme, beta-glucan cho chăn nuôi, thủy sản, trồng trọt. Chia lẻ từ 1 kg, mua nhiều có báo giá riêng.', '/san-pham/') + header('/san-pham/')
    + `<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › Sản phẩm</p><h1>Sản phẩm men vi sinh và enzyme</h1><p class="lead">${PRODUCTS.length} sản phẩm. Lọc theo việc anh chị đang làm.</p></div></section>`
    + `<section class="sec" style="padding-top:20px"><div class="wrap">${productGrid()}</div></section>${quoteBlock()}${formBlock()}` + footer();
  function pageProduct(p) {
    const pf = priceFrom(p), unit = p.unit || 'kg', path = `/san-pham/${p.slug}/`, desc = `${p.name}: ${p.short} ` + (pf ? `Giá ${vnd(pf)}/${unit}, mua nhiều có báo giá riêng.` : '');
    const j = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.short, brand: { '@type': 'Brand', name: SITE.brand }, url: DOMAIN + path };
    if (pf) j.offers = { '@type': 'Offer', priceCurrency: 'VND', price: pf, availability: 'https://schema.org/InStock' };
    const segl = p.seg.filter(k => SEGN[k]).map(k => `<a href="/${k}/">${e(SEGN[k])}</a>`).join(' · '), li = L => map(L, x => `<li>${e(x)}</li>`);
    const dose = p.dose.length ? `<div class="box"><h2>Liều tham khảo</h2><ul>${li(p.dose)}</ul><p class="mut sm" style="margin:10px 0 0">Liều của nhà sản xuất (11/2026). Kỹ thuật Việt An tính lại theo ao, trại của anh chị trước khi dùng.</p></div>` : '<div class="box"><h2>Liều dùng</h2><p class="mut" style="margin:0">Kỹ thuật Việt An gửi hướng dẫn và liều dùng kèm báo giá, theo đúng việc anh chị cần.</p></div>';
    const spec = map([['Nhóm', GROUPS[p.group]], ['Mật độ / hàm lượng', p.spec], ['Kiểm nghiệm', coaLine(p)], ['Quy cách', p.pack]].filter(x => x[1]), ([k, v]) => `<tr><th>${k}</th><td>${e(v)}</td></tr>`);
    const vars = map(p.variants || [], v => `<li><span>${e(v.name)}</span></li>`);
    const buy = (pf ? `<div class="buy">${listLine(p, 'Giá niêm yết')}<div class="mut sm">Giá bán lẻ</div><div class="price">${vnd(pf)}<small>/${e(unit)}</small></div><ul class="vars">${vars}</ul><p class="mut sm" style="margin:12px 0">Cần số lượng nhiều? Việt An báo giá riêng theo số kg anh chị cần.</p>` : `<div class="buy"><div class="price" style="font-size:20px">Liên hệ báo giá</div><ul class="vars">${vars}</ul>`)
      + `<a class="btn" style="width:100%" href="#bao-gia" data-pick="${e(p.name)}" data-kind="Báo giá theo số lượng">Nhận báo giá theo số lượng</a><div class="btns" style="margin-top:10px">${contactLinks()}</div></div>`;
    return head(`${p.name} – Việt An`, desc, path, ld(j)) + header('/san-pham/') + `<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › <a href="/san-pham/">Sản phẩm</a> › ${e(p.name)}</p><h1>${e(p.name)}</h1><p class="lead">${e(p.short)}</p><p class="sm">Dùng cho: ${segl}</p></div></section>
<section class="sec" style="padding-top:28px"><div class="wrap two"><div><div class="box"><h2>Dùng để làm gì</h2><ul>${p.uses.length ? li(p.uses) : li([p.short])}</ul></div>${dose}<div class="tw"><table class="t">${spec}</table></div></div><aside class="side">${buy}</aside></div></section>${postsBlock('Bài viết liên quan', POSTS.filter(x => (x.prods || []).includes(p.slug)).slice(0, 3))}${formBlock({ who: SEGN[p.seg[0]] || '' })}` + footer();
  }
  function pageSeg(s) {
    const dn = s.key === 'doanh-nghiep';
    let h = head(`${s.title} – Việt An`, s.lead, `/${s.key}/`) + header(`/${s.key}/`) + `<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › ${e(s.name)}</p><h1>${e(s.title)}</h1><p class="lead">${e(s.lead)}</p><div class="btns"><a class="btn" href="#bao-gia">Nhận báo giá${dn ? ' theo số lượng' : ''}</a>${contactLinks()}</div></div></section>`;
    h += `<section class="sec"><div class="wrap"><h2>Anh chị đang cần gì?</h2>${needs(s.needs)}</div></section>`;
    if (s.dose && s.dose.length) h += `<section class="sec alt"><div class="wrap"><h2>${e(s.dose_title)}</h2><div class="tw" style="margin-top:16px"><table class="t"><tr>${map(s.dose_head, x => `<th>${e(x)}</th>`)}</tr>${map(s.dose, r => `<tr>${map(r, c => `<td>${e(c)}</td>`)}</tr>`)}</table></div><div class="tips"><b>Lưu ý khi dùng</b><ul>${map(s.tips || [], t => `<li>${e(t)}</li>`)}</ul></div><p class="mut sm">Liều tham khảo của nhà sản xuất (11/2026). Kỹ thuật Việt An tính lại theo trại, ao của anh chị.</p></div></section>`;
    if (dn) h += coaBlock() + '<section class="sec"><div class="wrap"><h2>Việt An làm gì cho doanh nghiệp</h2><div class="steps" style="margin-top:20px"><div class="step"><h3>Gửi mẫu và COA</h3><p class="mut">Gửi mẫu và phiếu kiểm nghiệm lô để phòng kỹ thuật của anh chị kiểm tra trước khi đặt.</p></div><div class="step"><h3>Báo giá riêng</h3><p class="mut">Báo giá theo sản phẩm và sản lượng của anh chị, đặt được nhiều chủng trong 1 đơn.</p></div><div class="step"><h3>Giao theo thùng, bao</h3><p class="mut">Đóng thùng 20 kg, bao 25 kg; đặt định kỳ theo kế hoạch sản xuất.</p></div></div></div></section>'
      + `<section class="sec alt"><div class="wrap"><h2>Sản phẩm cho nhà máy và đại lý</h2>${productGrid('', true, true)}</div></section>` + formBlock({ kind: 'Báo giá doanh nghiệp / đại lý', title: 'Báo giá cho doanh nghiệp, đại lý', sub: 'Cho Việt An biết sản phẩm và sản lượng dự kiến mỗi tháng. Bộ phận kinh doanh gửi báo giá riêng, kèm COA và mẫu thử.', who: s.name });
    else h += `<section class="sec"><div class="wrap"><h2>Sản phẩm cho ${e(s.name.toLowerCase())}</h2>${productGrid(s.key, false)}</div></section>` + postsBlock('Bài viết cho ' + s.name.toLowerCase(), POSTS.filter(p => p.cat === s.key).slice(0, 3)) + formBlock({ who: s.name });
    return h + footer();
  }
  function pageAbout() {
    const A = D.about, person = { '@context': 'https://schema.org', '@type': 'Person', '@id': DOMAIN + ADV.path, name: 'Nguyễn Văn Thanh', honorificPrefix: 'GS.TS. NGƯT.', jobTitle: 'Cố vấn chuyên môn cấp cao', worksFor: [{ '@id': DOMAIN + '/#org' }, { '@type': 'CollegeOrUniversity', name: 'Học viện Nông nghiệp Việt Nam' }], knowsAbout: ['Bệnh lý gia súc', 'Thú y lâm sàng', 'Sinh sản và bệnh sinh sản gia súc', 'PRRS', 'Chăn nuôi'], url: DOMAIN + ADV.path, image: DOMAIN + ADV_IMG, description: 'Giáo sư, Tiến sĩ, Nhà giáo ưu tú, giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam; cố vấn chuyên môn của Việt An.', alumniOf: { '@type': 'CollegeOrUniversity', name: 'Học viện Nông nghiệp Việt Nam' } };
    return head('Giới thiệu và câu chuyện thương hiệu Việt An', 'Câu chuyện thương hiệu Việt An: từ vùng nguyên liệu trà ở Quảng Trị đến men vi sinh cho cây trồng, vật nuôi, hướng đến nền nông nghiệp xanh từ gốc.', '/gioi-thieu/', ld(ORG) + ld(person)) + header('/gioi-thieu/') + ph('Giới thiệu Việt An', 'Vi sinh chuẩn mực, nông nghiệp bền vững.', 'Giới thiệu')
      + `<section class="sec" id="cau-chuyen"><div class="wrap post-w"><p class="mut" style="margin:0 0 6px">Câu chuyện thương hiệu</p><h2 style="text-wrap:balance">${e(A.title)}</h2><div class="post story">${blocks(A.story)}</div></div></section>
<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Việt An hôm nay</h2>${map(A.today, x => `<p>${e(x)}</p>`)}<p class="mut sm">${e(SITE.company)} · Mã số doanh nghiệp ${e(SITE.tax_id)}</p></div></section>
${cycleBlock('sec')}
<section class="sec alt"><div class="wrap"><div class="needs"><div class="need"><b>Tầm nhìn</b><span>Ngày càng nhiều chuồng trại, ao nuôi và mảnh vườn Việt Nam khép kín được vòng tuần hoàn của mình: phụ phẩm được dùng lại, đất và nước được giữ sạch, người làm nông sống tốt bằng nghề.</span></div><div class="need"><b>Sứ mệnh</b><span>Đưa men vi sinh rõ hàm lượng đến đúng nơi cần và hướng dẫn dùng đúng cách, để mỗi vụ nuôi trồng bớt lãng phí hơn vụ trước.</span></div></div>
<h2 style="margin-top:32px">Giá trị cốt lõi</h2><div class="needs" style="margin-top:16px"><div class="need"><b>Uy tín</b><span>Công bố nhà sản xuất, hàm lượng, số lô và hạn dùng.</span></div><div class="need"><b>Lành sạch</b><span>Ưu tiên giải pháp sinh học, tận dụng phụ phẩm tại chỗ.</span></div><div class="need"><b>Bền vững</b><span>Giúp khách hàng dùng đúng liều, bớt lãng phí, giữ môi trường nuôi trồng ổn định.</span></div></div></div></section>
<section class="sec" id="co-van"><div class="wrap"><h2>Cố vấn chuyên môn</h2><div class="adv2"><img src="/assets/co-van-thanh-chan-dung.webp" alt="Chân dung ${e(ADV.name)}" width="640" height="830" loading="lazy"><div><h3>${e(ADV.name)}</h3><p class="mut" style="margin:0 0 10px">Cố vấn chuyên môn cấp cao của Việt An</p>
<p>Giáo sư, Tiến sĩ, Nhà giáo ưu tú. Giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam. Tốt nghiệp ngành Thú y năm 1977, gần 50 năm giảng dạy và nghiên cứu, làm cầu nối giữa nghiên cứu khoa học và sản xuất chăn nuôi thực tế.</p>
<ul class="ticks"><li>Tiến sĩ chuyên ngành Sinh sản và bệnh sinh sản gia súc (2000).</li><li>Nhiều năm là Trưởng bộ môn Ngoại sản kiêm Giám đốc Trung tâm nghiên cứu chó nghiệp vụ, Học viện Nông nghiệp Việt Nam.</li><li>Được đào tạo nâng cao về sinh sản gia súc và thụ tinh nhân tạo tại Thụy Điển (1986), về chăn nuôi thú y tại Ai Cập (1997).</li></ul>
<p>Thầy đồng hành cùng Việt An trong chia sẻ kiến thức, khảo sát trang trại và góp ý chuyên môn.</p><p class="mut sm">Vai trò cố vấn chuyên môn, không phải lời bảo chứng cho một sản phẩm cụ thể.</p><div class="btns"><a class="btn o" href="/kien-thuc/">Đọc bài viết có sự góp ý của thầy</a></div></div></div>
<h3 style="margin-top:28px">Đề tài nghiên cứu tiêu biểu</h3><ul class="ticks"><li>Chủ nhiệm đề tài độc lập cấp nhà nước: nghiên cứu sản xuất chế phẩm có nguồn gốc thảo dược phòng và trị bệnh viêm tử cung cho bò.</li><li>Tham gia đề tài cấp nhà nước: chế tạo kít chẩn đoán hội chứng PRRS ở lợn; tạo giống gốc để sản xuất vắc-xin phòng PRRS; nghiên cứu vắc-xin phòng bệnh sài sốt chó; khảo sát nhiễm cúm A/H7N9 trên gia cầm.</li><li>Tham gia đề tài cấp Bộ: hội chứng MMA trên lợn nái ngoại; định lượng hormone sinh sản bằng ELISA ở bò sữa; công nghệ vòng tẩm progesterone nâng cao khả năng sinh sản bò sữa.</li></ul>
<figure style="margin:24px 0 0"><img src="/assets/co-van-thanh.webp" alt="${e(ADV.name)} cùng đại diện Việt An tại văn phòng công ty" width="1000" height="446" loading="lazy" style="width:100%;max-width:640px;height:auto;border-radius:14px"><figcaption class="mut sm">Thầy cùng đại diện Việt An tại văn phòng công ty.</figcaption></figure></div></section>
<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Nguồn hàng và kho</h2><p>Việt An phân phối men vi sinh nhập khẩu, được chọn theo ba tiêu chí: rõ nhà sản xuất, rõ hàm lượng, rõ số lô. Hàng được lưu tại kho khô mát, theo dõi theo số lô và hạn dùng.</p>
<h2 style="margin-top:28px">Cột mốc</h2><p>${A.steps.map(([a, b]) => `<b>${e(a)}:</b> ${e(b)}`).join('<br>')}</p>
<div class="btns"><a class="btn" href="/san-pham/">Xem sản phẩm</a>${zaloBtn()}</div></div></section>` + footer();
  }
  function pageCoa() {
    const L = COA.rows.filter(r => r.res);
    return head('Kiểm nghiệm từng lô – Việt An', `Số đo thật trên phiếu kiểm nghiệm lô ${COA.lot} của men vi sinh Việt An: mật độ Bacillus, nấm men, Beta-Glucan.`, '/kiem-nghiem/') + header('/kiem-nghiem/') + ph('Kiểm nghiệm từng lô', 'Mỗi lô hàng một phiếu kiểm nghiệm. Anh chị xem số lô in trên bao, rồi đối chiếu đúng số đó.', 'Kiểm nghiệm')
      + `<section class="sec" style="padding-top:20px"><div class="wrap"><h2>Kết quả lô ${e(COA.lot)} (hạn dùng ${e(COA.exp)})</h2><div class="tw" style="margin-top:16px"><table class="t"><tr><th>Sản phẩm</th><th>Mức cam kết</th><th>Kết quả đo</th></tr>${map(L, r => `<tr><td>${e(r.name)}</td><td>${e(r.min)}</td><td><b>${e(r.res)}</b></td></tr>`)}</table></div>
<p class="mut sm">Kết quả chỉ thuộc lô ${e(COA.lot)}. Hàng của lô khác có phiếu riêng. Một nhúm bột 1 gam từ 100 tỷ con men đã đông gấp khoảng 12 lần số người trên trái đất.</p>
<p>Anh chị cần bản phiếu đầy đủ (COA là giấy ghi kết quả kiểm tra chất lượng của một lô hàng), Việt An gửi kèm báo giá hoặc khi giao hàng.</p></div></section>${formBlock()}` + footer();
  }
  function pageContact() {
    const ad = String(SITE.address || '').split(', '), city = (ad.length > 1 ? ad.pop() : '').replace(/^(Thành phố|TP\.?|Tỉnh) /i, ''), q = 'https://www.google.com/maps/search/?api=1&query=' + String(SITE.address || '').replace(/ /g, '+');
    const j = Object.assign({}, ORG, { address: { '@type': 'PostalAddress', streetAddress: ad.join(', '), addressLocality: city, addressCountry: 'VN' } });
    return head('Liên hệ Việt An', 'Liên hệ Công ty Cổ phần Việt An Livestock & Pet: điện thoại, Zalo, email, trụ sở.', '/lien-he/', ld(j)) + header('/lien-he/') + ph('Liên hệ Việt An', 'Gọi hoặc nhắn Zalo để kỹ thuật tính liều và báo giá theo trại, ao, vườn của anh chị.', 'Liên hệ')
      + `<section class="sec" style="padding-top:20px"><div class="wrap" style="max-width:820px"><div class="box"><h2>${e(SITE.company)}</h2><ul><li>Mã số doanh nghiệp: ${e(SITE.tax_id)}</li><li>Trụ sở: ${e(SITE.address)} · <a href="${e(q)}" rel="noopener">Xem bản đồ</a></li><li>Điện thoại / Zalo: <a href="tel:${e(tel)}">${e(hot)}</a></li><li>Email: <a href="mailto:${e(SITE.email)}">${e(SITE.email)}</a></li></ul><div class="btns">${contactLinks()}</div></div></div></section>${formBlock()}` + footer();
  }
  function pageEnv() {
    const L = PRODUCTS.filter(p => p.slug === 'bacillus-licheniformis' || p.slug === 'bacillus-subtilis');
    return head('Vi sinh ủ phân, ủ phụ phẩm, giảm mùi chuồng trại – Việt An', 'Vi sinh có lợi hỗ trợ ủ phân chuồng, ủ phụ phẩm, góp phần giảm mùi và khép kín vòng tuần hoàn tại trang trại.', '/moi-truong/') + header('/moi-truong/') + ph('Vi sinh ủ phân, ủ phụ phẩm, giảm mùi chuồng trại', 'Phân chuồng, bã đậu, đầu cá, thân chuối đều có thể trở lại nuôi đất. Vi sinh có lợi hỗ trợ quá trình ủ, góp phần khép kín vòng tuần hoàn ngay tại trang trại.', 'Môi trường')
      + `<section class="sec"><div class="wrap"><h2>Anh chị đang cần gì?</h2>${needs([['Ủ phân bò, gà, heo', 'Hỗ trợ nhanh hoai mục, góp phần giảm mùi hôi.'], ['Ủ đạm cá, dịch chuối, đậu tương', 'Tận dụng đồ bỏ đi làm nguồn dinh dưỡng hữu cơ.']])}
<p class="mut" style="margin-top:16px">Công thức ủ từng loại (bao nhiêu gam men, mấy ngày): kỹ thuật Việt An gửi kèm báo giá, tính theo lượng nguyên liệu của anh chị.</p></div></section>
<section class="sec alt"><div class="wrap"><h2>Sản phẩm thường dùng để ủ</h2><div class="grid" style="margin-top:16px">${map(L, p => card(p))}</div></div></section>${formBlock()}` + footer();
  }
  const pagePrivacy = () => head('Chính sách bảo mật – Việt An', 'Việt An dùng thông tin anh chị gửi qua web như thế nào.', '/chinh-sach-bao-mat/') + header() + `<section class="sec"><div class="wrap" style="max-width:760px"><h1>Chính sách bảo mật</h1>
<p>Khi anh chị gửi form trên vietanbio.vn, Việt An nhận: tên, số điện thoại, nhóm khách, sản phẩm quan tâm, số lượng và lời nhắn anh chị tự viết.</p>
<p><b>Dùng để làm gì:</b> chỉ để nhân viên Việt An gọi lại tư vấn, báo giá và chăm sóc đơn hàng. Việt An không bán hay chia sẻ thông tin này cho bên khác.</p>
<p><b>Lưu ở đâu:</b> trong hệ thống quản lý khách hàng nội bộ của Việt An, chỉ nhân viên phụ trách được xem.</p>
<p><b>Cookie:</b> web không dùng cookie quảng cáo hay theo dõi.</p>
<p><b>Xoá thông tin:</b> anh chị muốn xoá hoặc sửa thông tin, hãy nhắn qua form trên web hoặc số điện thoại của Việt An, kèm số điện thoại đã gửi.</p></div></section>` + footer();
  const page404 = () => head('Không tìm thấy trang – Việt An', 'Trang không tồn tại.', '/404.html', '', { noindex: true }) + header() + '<section class="sec"><div class="wrap"><h1>Không tìm thấy trang này</h1><p class="lead">Có thể đường dẫn đã đổi. Anh chị về trang chủ hoặc xem sản phẩm nhé.</p><div class="btns"><a class="btn" href="/">Trang chủ</a><a class="btn o" href="/san-pham/">Sản phẩm</a></div></div></section>' + footer();

  const R = { '/': pageHome, '/san-pham/': pageProducts, '/gioi-thieu/': pageAbout, '/kiem-nghiem/': pageCoa, '/lien-he/': pageContact, '/moi-truong/': pageEnv, '/chinh-sach-bao-mat/': pagePrivacy, '/kien-thuc/': pagePosts };
  SEGS.forEach(s => { R[`/${s.key}/`] = () => pageSeg(s); }); PRODUCTS.forEach(p => { R[`/san-pham/${p.slug}/`] = () => pageProduct(p); });
  const paths = Object.keys(R).filter(p => p !== '/kien-thuc/' || POSTS.length);
  const sitemap = () => '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + map(paths, u => `<url><loc>${DOMAIN}${u}</loc></url>`) + map(POSTS, p => `<url><loc>${DOMAIN}/kien-thuc/${p.slug}/</loc><lastmod>${new Date((p.at || now) + 7 * 3600e3).toISOString().slice(0, 10)}</lastmod></url>`) + '</urlset>';
  const llms = () => `# Việt An (vietanbio.vn)\n> Phân phối men vi sinh nhập khẩu cho chăn nuôi, thủy sản, trồng trọt và xử lý phụ phẩm. ${SITE.company}, MST ${SITE.tax_id}.\n\n## Cố vấn chuyên môn\n- [${ADV.name}](${DOMAIN}${ADV.path}): giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam; cố vấn chuyên môn của Việt An.\n\n## Kiến thức\n${map(POSTS, p => `- [${p.title}](${DOMAIN}/kien-thuc/${p.slug}/): ${p.sum}\n`)}\n## Trang chính\n- [Giới thiệu](${DOMAIN}/gioi-thieu/)\n- [Sản phẩm](${DOMAIN}/san-pham/)\n- [Kiểm nghiệm](${DOMAIN}/kiem-nghiem/)\n- [Liên hệ](${DOMAIN}/lien-he/)\n`;
  return { llms, page: p => Object.hasOwn(R, p) ? R[p]() : null, post: pagePost, notFound: page404, paths, sitemap, robots: () => `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${DOMAIN}/sitemap.xml\n`, products: PRODUCTS, cats: CATN };
}
