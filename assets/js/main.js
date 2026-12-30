/* Thực Dưỡng Lành – main.js */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var PRODUCTS = window.TDL_PRODUCTS || [];
  var CFG = window.TDL_CONFIG || {};
  var BY = {}; PRODUCTS.forEach(function (p) { BY[p.slug] = p; });
  var ICON = {
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.3"/><circle cx="17" cy="20.5" r="1.3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 2.8 1.4-1.7 2.9-2.8 4.9-2.8 3.5 0 5.6 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>'
  };

  /* ---------- ngôn ngữ: bản tiếng Việt không có TDL_I18N → T() trả nguyên câu. Bản dịch lấy từ data/i18n/<mã>.json (build.py chỉ gửi các câu main.js dùng) ---------- */
  var I18N = window.TDL_I18N || null, LANG = CFG.lang || 'vi';
  function T(s) { return (I18N && I18N[s]) || s.split('||')[0]; } // 'Thanh toán||payment': cùng chữ tiếng Việt, khoá dịch riêng theo ngữ cảnh
  function TF(s) { var a = arguments; return T(s).replace(/\{(\d)\}/g, function (m, i) { return a[+i + 1]; }); }
  function U(p) { var m = CFG.paths, k = String(p).split(/[?#]/)[0]; return m && m[k] ? m[k] + String(p).slice(k.length) : p; } // đường dẫn trang theo ngôn ngữ đang xem

  /* ---------- utils ---------- */
  function money(n) { return n == null ? T('Liên hệ') : Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, LANG === 'vi' ? '.' : ',') + ' ₫'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function toast(msg, type) {
    var t = $('#toast'); if (!t) return;
    t.className = 'toast show ' + (type || ''); t.textContent = msg;
    clearTimeout(t._h); t._h = setTimeout(function () { t.className = 'toast'; }, 2600);
  }
  function offPct(v) { return v && v.price && v.regular_price && v.regular_price > v.price ? (v.web_off || Math.round((1 - v.price / v.regular_price) * 100)) : 0; }
  function perServing(v, p) { var n = v && v.servings; if (!n || !v.price) return ''; return '≈ ' + money(Math.round(v.price / n / 500) * 500).replace(' ₫', 'đ') + '/' + (v.serving_unit || (p && p.serving_unit) || T('phần')); }
  function cardItem(p) { var vs = (p.variants || []).filter(function (v) { return v.price != null; }); return vs.length > 1 ? vs.reduce(function (a, b) { return b.price < a.price ? b : a; }) : null; }
  function lock(on) { document.documentElement.style.overflow = on ? 'hidden' : ''; }
  function qs(name) { return new URLSearchParams(location.search).get(name) || ''; }

  /* ---------- đo lường: GA4 + Clarity (+ pixel quảng cáo nếu có), chỉ bật sau khi khách đồng ý ---------- */
  var CONSENT_KEY = 'tdl_consent';
  function consent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  var loaded = false;
  function loadTrackers() {
    if (loaded) return; loaded = true;
    function js(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); return s; }
    if (CFG.ga4_id) { window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); }; gtag('js', new Date()); gtag('config', CFG.ga4_id); js('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CFG.ga4_id)); }
    if (CFG.clarity_id) { (function (c, l, a, r, i) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; var t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i; var y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, 'clarity', 'script', CFG.clarity_id); }
    if (CFG.meta_pixel) { !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js'); fbq('init', CFG.meta_pixel); fbq('track', 'PageView'); }
    if (CFG.tiktok_pixel) { !function (w, d, t) { w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie']; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; }; for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]); ttq.load = function (e) { var s = d.createElement('script'); s.async = !0; s.src = 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + e + '&lib=' + t; var x = d.getElementsByTagName('script')[0]; x.parentNode.insertBefore(s, x); }; ttq.load(CFG.tiktok_pixel); ttq.page(); }(window, document, 'ttq'); }
    flushQueue();
  }
  var trackQ = [];
  function flushQueue() { var q = trackQ; trackQ = []; q.forEach(function (x) { track(x[0], x[1]); }); }
  var META_MAP = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', search: 'Search', generate_lead: 'Lead', click_call: 'Contact', click_zalo: 'Contact' };
  var TT_MAP = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'CompletePayment', search: 'Search', generate_lead: 'SubmitForm', click_call: 'Contact', click_zalo: 'Contact' };
  function track(name, params) {
    params = params || {};
    if (consent() !== 'yes') return;
    if (!loaded) { trackQ.push([name, params]); return; }
    try { if (window.gtag) gtag('event', name, params); } catch (e) { }
    try { if (window.clarity) clarity('event', name); } catch (e) { }
    try { if (window.fbq && META_MAP[name]) fbq('track', META_MAP[name], { value: params.value, currency: 'VND', content_ids: (params.items || []).map(function (i) { return i.item_id; }), content_type: 'product' }); } catch (e) { }
    try { if (window.ttq && TT_MAP[name]) ttq.track(TT_MAP[name], { value: params.value, currency: 'VND', contents: (params.items || []).map(function (i) { return { content_id: i.item_id, quantity: i.quantity, price: i.price }; }) }); } catch (e) { }
  }
  function gaItem(slug, vi, qty) { var p = BY[slug]; if (!p) return null; var v = (vi >= 0 && p.variants && p.variants[vi]) ? p.variants[vi] : null; return { item_id: slug, item_name: p.name, item_variant: v ? v.name : (p.unit || ''), item_category: p.cat, price: v ? v.price : p.price, quantity: qty || 1 }; }
  function initConsent() {
    var bar = $('#cookieBar'); if (!bar) return;
    var c = consent();
    if (c === 'yes') loadTrackers();
    if (!c) bar.hidden = false;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-consent]'); if (!b) return;
      var v = b.getAttribute('data-consent'); try { localStorage.setItem(CONSENT_KEY, v); } catch (x) { }
      bar.hidden = true;
      if (v === 'yes' && !loaded) { loadTrackers(); trackPageEvents(); }
      else if (v !== 'yes' && loaded) { dropTrackCookies(); location.reload(); } // rút lại đồng ý: xoá cookie đo lường, tải lại trang để tắt công cụ
    });
    document.addEventListener('click', function (e) { // link "đổi lựa chọn cookie" ở chính sách bảo mật
      if (!e.target.closest('[data-cookie-reset]')) return; e.preventDefault(); bar.hidden = false;
    });
  }
  function dropTrackCookies() {
    var h = location.hostname, doms = ['', h, '.' + h, '.' + h.split('.').slice(-2).join('.')];
    document.cookie.split(';').forEach(function (x) {
      var n = x.split('=')[0].trim(); if (!/^(_ga|_gid|_gat|_gcl|_fbp|_fbc|_clck|_clsk|_ttp|_tt_)/.test(n)) return;
      doms.forEach(function (d) { document.cookie = n + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : ''); });
    });
  }
  /* nguồn khách: UTM / Facebook / TikTok / Google / trang giới thiệu – lưu 30 ngày để gắn vào đơn */
  function captureSource() {
    try {
      var q = new URLSearchParams(location.search), now = Date.now(), src = null;
      var ref = (q.get('ref') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
      if (ref) { var o0 = load('tdl_ref', null); save('tdl_ref', { r: ref, t: now, a: o0 && o0.r === ref && now - o0.t < 30 * 864e5 ? o0.a || o0.t : now }); } // link riêng của nhân viên sale: đơn đặt trong 30 ngày tính cho bạn ấy. a = lần đầu mở link này: mở lại sau khi để số thì CTV vẫn được tính
      var bv = (q.get('bv') || '').replace(/\D/g, '').slice(0, 9); // 📣 link trong bài sale đăng (CRM → Kho bài): đếm lượt bấm + đơn theo từng bài
      if (ref && bv) { var ob = load('tdl_bv', null); if (!ob || ob.b !== bv || ob.r !== ref || now - ob.t > 6 * 3600e3) { try { fetch(CFG.endpoint, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'spf_hit', bv: bv, ref: ref }) }).catch(function () { }); } catch (e) { } } save('tdl_bv', { b: bv, r: ref, t: now }); }
      if (q.get('utm_source')) src = { source: q.get('utm_source'), medium: q.get('utm_medium') || '', campaign: q.get('utm_campaign') || '', content: q.get('utm_content') || '' };
      else if (ref) src = { source: 'sale', medium: 'link', campaign: ref };
      else if (q.get('fbclid')) src = { source: 'facebook', medium: 'paid_or_social', campaign: '' };
      else if (q.get('ttclid')) src = { source: 'tiktok', medium: 'paid', campaign: '' };
      else if (q.get('gclid')) src = { source: 'google', medium: 'cpc', campaign: '' };
      else if (document.referrer && document.referrer.indexOf(location.host) < 0) { var h = new URL(document.referrer).hostname.replace(/^www\./, ''); src = { source: h, medium: /google|bing|coccoc/.test(h) ? 'organic' : 'referral', campaign: '' }; }
      if (src) { src.t = now; src.landing = location.pathname; var first = load('tdl_src_first', null); if (!first || now - first.t > 30 * 864e5) save('tdl_src_first', src); save('tdl_src_last', src); }
    } catch (e) { }
    try { var pm = location.pathname.match(/^\/goc-song-lanh\/([a-z0-9-]+)\/?$/); if (pm && pm[1] !== 'chuyen-muc') save('tdl_post', { s: pm[1], t: now }); } catch (e) { } // 📰 bài khách đọc gần nhất → đơn trong 7 ngày được tính cho bài (CRM → Bài web → Hiệu quả)
  }
  function refCode() { var r = load('tdl_ref', null); return r && r.r && Date.now() - r.t < 30 * 864e5 ? r.r : ''; }
  function sourceLabel() { var l = load('tdl_src_last', null), f = load('tdl_src_first', null); function fmt(x) { return x ? [x.source, x.medium, x.campaign].filter(Boolean).join(' / ') : ''; } return { last: fmt(l) || 'Truy cập trực tiếp', first: fmt(f) || '' }; } // ghi vào đơn cho nhân sự: luôn tiếng Việt
  function trackPageEvents() {
    var wrap = $('[data-product]'); if (wrap) { var sl = wrap.getAttribute('data-product'), it = gaItem(sl, (BY[sl] && BY[sl].variants && BY[sl].variants.length) ? 0 : -1, 1); if (it) track('view_item', { currency: 'VND', value: it.price || 0, items: [it] }); }
    if ($('#searchPage') && qs('q')) { var sr = smartSearch(qs('q')); trackSearch(qs('q'), sr.list.length, sr.fix); }
  }

  /* ---------- cart ---------- */
  var cart = load('tdl_cart', []);
  function unitPrice(it) {
    var p = BY[it.slug]; if (!p) return null;
    if (it.vi >= 0 && p.variants && p.variants[it.vi]) return p.variants[it.vi].price;
    return p.price;
  }
  /* 🎁 tự áp giá gói (24/12/2026, anh Sơn duyệt): mua lẻ (quy cách đầu) đủ số của gói p.auto (build.py AUTO_BUNDLE) → cứ đủ 1 gói tính giá gói, phần dư tính giá lẻ.
     Ruốc: đủ 5 hũ = giá gói 5, 6 hũ = giá gói 5 + 1 hũ lẻ. Giỏ vẫn giữ 1 dòng hũ lẻ (khách bấm +/− tự nhiên); lúc gửi đơn placeOrder tách thành dòng gói + dòng lẻ để máy chủ (webgia.js) và CRM khớp. */
  function lineCalc(p, vi, qty) {
    var u = vi >= 0 && p.variants && p.variants[vi] ? p.variants[vi].price : p.price, g = vi === 0 && p.auto > 0 ? p.variants[p.auto] : null;
    var k = g && g.units > 1 && g.price != null && g.price < g.units * u ? Math.floor(qty / g.units) : 0;
    return { sets: k, rest: qty - (k ? k * g.units : 0), g: g, total: u == null ? null : k ? k * g.price + (qty - k * g.units) * u : u * qty };
  }
  function lineTotal(it) { var p = BY[it.slug]; return p ? lineCalc(p, it.vi, it.qty).total || 0 : 0; }
  function autoNote(slug, vi, qty) { var c = lineCalc(BY[slug], vi, qty); return c.sets ? '<small class="ab-note">✓ ' + TF('Đã áp giá gói {0}', esc(c.g.name)) + (c.sets > 1 ? ' × ' + c.sets : '') + '</small>' : ''; }
  function cleanCart() { cart = cart.filter(function (it) { return BY[it.slug] && unitPrice(it) != null && it.qty > 0; }); }
  /* link "đặt lại" sale gửi từ CRM: /thanh-toan/?add=slug.vi.sl,slug2.vi.sl&ref=… → giỏ hàng thay bằng đúng các món đó (bấm lại link không bị cộng dồn) */
  (function () {
    try {
      var q = new URLSearchParams(location.search), a = q.get('add'), list = []; if (!a) return;
      a.split(',').forEach(function (s) {
        var x = s.split('.'), p = BY[x[0]]; if (!p) return;
        var vi = x[1] === '' || x[1] == null ? -1 : +x[1], has = p.variants && p.variants.length; if (!has) vi = -1; else if (!(vi >= 0 && p.variants[vi])) vi = 0;
        list.push({ key: x[0] + '|' + vi, slug: x[0], vi: vi, qty: Math.max(1, Math.min(99, Math.round(+x[2]) || 1)) });
      });
      if (list.length) { cart = list; save('tdl_cart', cart); }
      q.delete('add'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    } catch (e) { }
  })();
  cleanCart();
  function saveCart() { save('tdl_cart', cart); renderCounts(); renderMini(); }
  function cartQty() { return cart.reduce(function (s, it) { return s + it.qty; }, 0); }
  function cartTotal() { return cart.reduce(function (s, it) { return s + lineTotal(it); }, 0); }
  function addToCart(slug, qty, vi) {
    var p = BY[slug]; if (!p) return false;
    vi = (vi == null) ? -1 : vi;
    var price = (vi >= 0 && p.variants[vi]) ? p.variants[vi].price : p.price;
    if (price == null) { toast(T('Sản phẩm đang cập nhật giá, vui lòng liên hệ tư vấn.'), 'err'); return false; }
    var key = slug + '|' + vi;
    var it = cart.filter(function (x) { return x.key === key; })[0];
    if (it) it.qty += qty; else cart.push({ key: key, slug: slug, vi: vi, qty: qty });
    saveCart(); bump('[data-cart-count]');
    var gi = gaItem(slug, vi, qty); if (gi) track('add_to_cart', { currency: 'VND', value: (gi.price || 0) * qty, items: [gi] });
    return true;
  }
  function variantName(it) { var p = BY[it.slug]; return (it.vi >= 0 && p.variants[it.vi]) ? p.variants[it.vi].name : (p.unit || ''); }
  function bump(sel) { $$(sel).forEach(function (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }); }

  /* ---------- wishlist ---------- */
  var wish = load('tdl_wish', []).filter(function (s) { return BY[s]; });
  function toggleWish(slug) {
    var i = wish.indexOf(slug);
    if (i >= 0) { wish.splice(i, 1); toast(T('Đã bỏ khỏi danh sách yêu thích')); }
    else { wish.push(slug); toast(T('Đã thêm vào danh sách yêu thích'), 'ok'); bump('[data-wish-count]'); }
    save('tdl_wish', wish); renderCounts(); markWish();
    if ($('#wishPage')) renderWishPage();
  }
  function markWish() { $$('[data-wish]').forEach(function (b) { b.classList.toggle('on', wish.indexOf(b.getAttribute('data-wish')) >= 0); }); }

  function renderCounts() {
    $$('[data-cart-count]').forEach(function (e) { e.textContent = cartQty(); });
    $$('[data-wish-count]').forEach(function (e) { e.textContent = wish.length; });
  }

  /* ---------- mini cart ---------- */
  function renderMini() {
    var body = $('#mcBody'); if (!body) return;
    if (!cart.length) {
      body.innerHTML = '<div class="mc-empty">' + ICON.cart + '<p>' + T('Giỏ hàng đang trống') + '</p><a class="btn btn-sm" href="' + U('/san-pham/') + '">' + T('Mua sắm ngay') + '</a></div>';
    } else {
      body.innerHTML = cart.map(function (it) {
        var p = BY[it.slug];
        return '<div class="mc-item"><a href="' + p.url + '"><img src="' + p.img + '" alt=""></a><div class="mc-info"><b>' + esc(p.name) + '</b><small>' + esc(variantName(it)) + ' · ' + money(unitPrice(it)) + '</small>' + autoNote(it.slug, it.vi, it.qty) +
          '<div class="mc-row"><div class="qty sm mc-qty" role="group" aria-label="' + T('Số lượng') + ' ' + esc(p.short || p.name) + '"><button type="button" data-mq="-1" data-key="' + esc(it.key) + '" aria-label="' + T('Bớt 1') + '"' + (it.qty <= 1 ? ' disabled' : '') + '>−</button><span aria-live="polite">' + it.qty + '</span><button type="button" data-mq="1" data-key="' + esc(it.key) + '" aria-label="' + T('Thêm 1') + '"' + (it.qty >= 99 ? ' disabled' : '') + '>+</button></div>' +
          '<b class="mc-sub">' + money(lineTotal(it)) + '</b>' +
          '<button class="mc-rm" data-rm="' + esc(it.key) + '" aria-label="' + esc(TF('Xóa {0} khỏi giỏ', p.short || p.name)) + '">' + ICON.trash + '<span>' + T('Xóa') + '</span></button></div></div></div>';
      }).join('') + comboNudge() + cartUpHTML();
    }
    var t = $('#mcTotal'); if (t) t.textContent = money(cartTotal());
    // thanh tiến độ freeship: vẽ lại cùng lúc với giỏ (cùng hàm, cùng dữ liệu) nên không cần theo dõi DOM, không bao giờ bị nhân đôi
    var hb = $('#mcHint'); if (hb) hb.innerHTML = cart.length ? shipProgressHTML(cartTotal()) : '';
    var foot = $('.mc-foot'); if (foot) foot.style.display = cart.length ? '' : 'none';
    var lv = shipLevel(cartTotal()); if (lastLvl != null && lv.level > lastLvl && cart.length) track('shipping_milestone_reached', shipEv(lv)); lastLvl = lv.level;
    if (miniOpen()) seeUpsell(body);
  }
  var lastLvl = null, upSeen = {}, mcFocus = null;
  /* gợi ý nâng lên combo: khách đang mua hộp lẻ (quy cách đầu tiên) mà thêm tối đa 2 hộp / giá 1 hộp là thành combo rẻ hơn mua lẻ
     → "Đổi sang Combo 3 hộp: được 3 hộp, chỉ thêm 125.000đ, rẻ hơn 30.000đ so với mua lẻ". Số hộp mỗi quy cách: build.py variant_units. */
  function unitWordOf(p) { var w = (((p.variants || [])[0] || {}).name || '').split(' ')[0].toLowerCase(); return ['hộp', 'hũ', 'chai', 'lon', 'gói', 'túi', 'lọ'].indexOf(w) >= 0 ? w : 'hộp'; } // chữ đơn vị theo quy cách đầu (Hũ 165g → hũ)
  function comboNudge() {
    var out = '';
    cart.some(function (it) {
      var p = BY[it.slug] || {}, vs = p.variants || [], v0 = vs[0];
      if (it.vi !== 0 || vs.length < 2 || !v0 || v0.price == null) return false;
      var best = null;
      vs.forEach(function (v, k) {
        if (!k || v.price == null || !v.units || v.units <= it.qty || v.units - it.qty > 2) return;
        var extra = v.price - it.qty * v0.price, save = v.units * v0.price - v.price;
        if (save > 0 && extra <= v0.price && (!best || v.units < best.units)) best = { k: k, v: v, units: v.units, extra: extra, save: save };
      });
      if (!best) return false;
      var uw = LANG === 'vi' ? unitWordOf(p) : T('sản phẩm');
      out = '<div class="cn-box"><p>🎁 ' + TF('Đổi sang <b>{0}</b>: được <b>{1} {2}</b>, {3}, rẻ hơn <b>{4}</b> so với mua lẻ.', esc(best.v.name), best.units, uw, best.extra > 0 ? TF('chỉ thêm {0}', money(best.extra)) : T('không tốn thêm tiền'), money(best.save)) + '</p>' +
        '<button type="button" class="btn btn-sm" data-cn="' + esc(it.key) + '|' + best.k + '">' + T('Đổi ngay') + '</button></div>';
      return true;
    });
    return out;
  }
  function miniOpen() { var m = $('#minicart'); return !!(m && m.classList.contains('open')); }
  function seeUpsell(box) { $$('[data-cup]', box).forEach(function (b) { var v = b.getAttribute('data-cup').split('|'); if (upSeen[v[0]]) return; upSeen[v[0]] = 1; var gi = gaItem(v[0], +v[1], 1); track('upsell_impression', { currency: 'VND', value: gi ? gi.price : 0, location: 'minicart', reason: b.getAttribute('data-reason') || '', items: gi ? [gi] : [] }); }); }
  function openMini() {
    var m = $('#minicart'); if (!m) return; upSeen = {}; mcFocus = document.activeElement;
    m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); lock(true); renderMini();
    if (cart.length) track('shipping_progress_view', shipEv(shipLevel(cartTotal())));
    var c = $('[data-mc-close]', m); if (c) setTimeout(function () { c.focus(); }, 50);
  }
  function closeMini() { var m = $('#minicart'); if (!m || !m.classList.contains('open')) return; m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); lock(false); if (mcFocus && mcFocus.focus && document.contains(mcFocus)) mcFocus.focus(); mcFocus = null; }

  /* ---------- tiến độ miễn phí vận chuyển (+ mốc 2 tuỳ chọn, mặc định TẮT) ----------
     Mốc 2 lấy từ Cài đặt (aov_milestone). Chưa bật / chưa có quyền lợi thật thì không hiện; có bật mà chưa ghi quyền lợi thì chỉ ghi nhãn trung tính, không hứa quà. */
  function milestone2() { var m = CFG.aov_milestone, th = +CFG.free_ship_threshold || 0; return (m && m.enabled && +m.amount > th) ? { amount: +m.amount, label: m.label || (T('Mốc ') + Math.round(m.amount / 1000) + 'K'), reward: m.reward || '' } : null; }
  function shipLevel(sub, items) {
    var th = fsTh(), m2 = milestone2(), fs = (th && sub >= th) || hasFS(items);
    var lv = { sub: sub, th: th, fs: !!fs, m2: m2, level: (fs ? 1 : 0) + (m2 && sub >= m2.amount ? 1 : 0) };
    lv.next = !fs ? 'free_shipping' : (m2 && sub < m2.amount ? 'milestone_2' : 'done');
    lv.gap = !fs ? th - sub : (m2 && sub < m2.amount ? m2.amount - sub : 0);
    return lv;
  }
  function shipEv(lv) { return { currency: 'VND', value: lv.sub, milestone: lv.level >= 2 ? 'milestone_2' : (lv.level === 1 ? 'free_shipping' : 'none'), next_milestone: lv.next, gap: lv.gap, items: cart.map(function (it) { return gaItem(it.slug, it.vi, it.qty); }).filter(Boolean) }; }
  function shipProgressHTML(sub, items) {
    var fee = +CFG.shipping_fee || 0, lv = shipLevel(sub, items), th = lv.th, m2 = lv.m2; if (!th || !fee) return '';
    var dd = ddBoxHTML(sub, 'sp', items); if (dd) return dd; // 🎉 Ngày Đôi: miễn ship + tiến độ tới quà
    if (lv.fs && !m2) return '<div class="sp ok sp-done"><p class="sp-msg">' + T('🎉 Đơn hàng được <b>miễn phí vận chuyển</b>') + '</p></div>'; // đã đủ, không còn mốc nào: 1 dòng gọn
    var max = m2 ? m2.amount : th, pct = Math.min(100, Math.max(lv.fs && !m2 ? 100 : 3, Math.round(sub / max * 100)));
    var msg;
    if (!lv.fs) msg = TF('🚚 Thêm <b>{0}</b> để được <b>miễn phí vận chuyển</b>', money(th - sub));
    else if (m2 && sub < m2.amount) msg = T('✓ Đã được <b>miễn phí vận chuyển</b>') + (m2.reward ? TF(' · Thêm <b>{0}</b> để nhận {1}', money(m2.amount - sub), esc(m2.reward)) : TF(' · Còn {0} tới {1}', money(m2.amount - sub), esc(m2.label)));
    else if (m2) msg = TF('🎉 Đã được <b>miễn phí vận chuyển</b> · Đã đạt {0}', esc(m2.label)) + (m2.reward ? ': ' + esc(m2.reward) : '');
    else msg = T('🎉 Đơn hàng được <b>miễn phí vận chuyển</b>');
    var mk = function (amt, label, on) { return '<span class="sp-mk' + (on ? ' on' : '') + '" style="left:' + Math.round(amt / max * 100) + '%"><i></i><em>' + (on ? '✓ ' : '') + esc(label) + '</em></span>'; };
    return '<div class="sp' + (lv.fs ? ' ok' : '') + (m2 ? ' two' : '') + '"><p class="sp-msg">' + msg + '</p>' +
      '<div class="sp-track" role="progressbar" aria-label="' + T('Tiến độ miễn phí vận chuyển') + '" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + Math.min(sub, max) + '" aria-valuetext="' + esc(TF('{0} trên {1}', money(sub), money(max))) + '"><i style="width:' + pct + '%"></i></div>' +
      (m2 ? '<div class="sp-mks">' + mk(th, 'Freeship ' + Math.round(th / 1000) + 'K', lv.fs) + mk(m2.amount, m2.label, sub >= m2.amount) + '</div>' : '') + '</div>';
  }

  /* ---------- header, menu ---------- */
  function initHeader() {
    var h = $('#siteHeader'), top = $('#toTop');
    var onScroll = function () {
      var y = window.scrollY;
      if (h) h.classList.toggle('scrolled', y > 10);
      if (top) top.classList.toggle('show', y > 600);
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (top) top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

    var oc = $('#offcanvas');
    var bg = $('#burger'), so = $('#searchOpen');
    var openOc = function () { oc.classList.add('open'); oc.setAttribute('aria-hidden', 'false'); if (bg) bg.setAttribute('aria-expanded', 'true'); lock(true); };
    var closeOc = function () { if (!oc.classList.contains('open')) return; oc.classList.remove('open'); oc.setAttribute('aria-hidden', 'true'); lock(false); if (bg) { bg.setAttribute('aria-expanded', 'false'); bg.focus(); } };
    if ($('#burger')) $('#burger').addEventListener('click', openOc);
    if (oc) oc.addEventListener('click', function (e) { var a = e.target.closest('a[href*="#"]'), same = a && a.hash && a.pathname === location.pathname; if (e.target === oc || same || e.target.closest('[data-oc-close]')) closeOc(); });
    $$('.oc-menu .sub-toggle').forEach(function (b) { b.addEventListener('click', function () { b.parentNode.classList.toggle('open'); }); });

    // search
    var layer = $('#searchLayer'), input = $('#searchInput'), res = $('#searchResults');
    var openS = function () { layer.classList.add('open'); layer.setAttribute('aria-hidden', 'false'); if (so) so.setAttribute('aria-expanded', 'true'); lock(true); setTimeout(function () { input.focus(); }, 60); liveSearch(); };
    var closeS = function () { if (!layer.classList.contains('open')) return; layer.classList.remove('open'); layer.setAttribute('aria-hidden', 'true'); lock(false); if (so) { so.setAttribute('aria-expanded', 'false'); so.focus(); } };
    if ($('#searchOpen')) $('#searchOpen').addEventListener('click', openS);
    if (layer) layer.addEventListener('click', function (e) { if (e.target === layer || e.target.closest('[data-search-close]')) closeS(); });
    var sT;
    function liveSearch() {
      var q = input.value.trim();
      var r = q ? smartSearch(q) : { list: PRODUCTS.filter(function (p) { return p.featured && !p.hide; }), fix: '' }, list = r.list;
      clearTimeout(sT); if (q.length >= 2) sT = setTimeout(function () { trackSearch(q, list.length, r.fix); }, 1200);
      if (!list.length) { res.innerHTML = searchEmptyHTML(q, true); return; }
      res.innerHTML = (q ? '' : '<div class="sr-empty" style="padding:12px 18px 4px">' + T('Gợi ý cho bạn') + '</div>') + (r.fix ? '<div class="sr-fix">' + TF('Không có kết quả đúng cho “{0}” – đang hiện kết quả gần nhất', esc(q)) + '</div>' : '') + list.slice(0, 6).map(function (p) {
        return '<a class="sr-item" href="' + p.url + '"><img src="' + p.img + '" alt=""><div><b>' + esc(p.name) + '</b><small>' + money(p.price) + '</small></div></a>';
      }).join('') + (q ? '<a class="sr-all" href="' + U('/tim-kiem/') + '?q=' + encodeURIComponent(q) + '">' + T('Xem tất cả kết quả') + '</a>' : '');
    }
    if (input) input.addEventListener('input', liveSearch);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (layer) closeS(); if (oc) closeOc(); closeMini(); closeLb(); var q = $('.qo'); if (q) { q.remove(); lock(false); } }
      if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName) && layer) { e.preventDefault(); openS(); }
    });
  }
  /* tìm không dấu trên tên + từ khóa nhu cầu (kw, chỉ dùng nội bộ) + mô tả; khớp cả cụm ở tên/từ khóa thì chỉ lấy các sản phẩm đó */
  function sq(s) { return ' ' + norm(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' '; }
  function searchProducts(q) {
    var phrase = sq(q).trim(), words = phrase.split(' ').filter(Boolean); if (!words.length) return [];
    var has = function (hay, w) { return hay.indexOf(' ' + w) >= 0; }; // khớp đầu từ: "an" không khớp "lanh"
    var rows = PRODUCTS.filter(function (p) { return !p.hide; }).map(function (p) { // hide = sản phẩm chưa có bản dịch (vẫn giữ trong giỏ hàng)
      var name = sq(p.name + ' ' + (p.short || '')), kw = (p.kw || []).map(sq), text = sq(p.text + ' ' + p.cat);
      var ki = -1; kw.some(function (k, i) { if (has(k, phrase)) { ki = i; return true; } return false; });
      var ph = has(name, phrase) ? 30 : (ki >= 0 ? 20 - ki * 0.2 : 0), s = 0; // từ khóa đứng trước = liên quan hơn
      var ing = sq(p.ing || ''); // thành phần (vd gạo lứt): ưu tiên thấp nhất
      var ok = words.every(function (w) { if (has(name, w)) s += 3; else if (kw.some(function (k) { return has(k, w); })) s += 2; else if (has(text, w)) s += 1; else if (has(ing, w)) s += 0.5; else return false; return true; });
      return (ok || ph) ? { p: p, s: ph || s, ph: ph } : null;
    }).filter(Boolean);
    if (rows.some(function (r) { return r.ph; })) rows = rows.filter(function (r) { return r.ph; });
    return rows.sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.p; });
  }
  /* gõ sai / viết liền / tên gọi khác → từ đúng (đã bỏ dấu). Chỉ dùng khi tìm đúng không ra đủ; kết quả tìm đúng luôn đứng trước */
  var SYN = { curcmin: 'curcumin', curcumim: 'curcumin', cucumin: 'curcumin', curcumine: 'curcumin', kurkumin: 'curcumin', 'cur cumin': 'curcumin', chevang: 'che vang', dinhlang: 'dinh lang', dilvan: 'dilvang', 'dil vang': 'dilvang', suahat: 'sua hat', gaolut: 'gao lut', xidau: 'xi dau', 'nuoc tuong': 'xi dau', 'tau vi yeu': 'xi dau', ruocchay: 'ruoc chay', 'cha bong': 'ruoc', chabong: 'ruoc', 'ngu coc dinh duong': 'bua an dinh duong' };
  var VOCAB = null;
  function vocab() {
    if (VOCAB) return VOCAB; var seen = {};
    PRODUCTS.forEach(function (p) { sq(p.name + ' ' + (p.short || '') + ' ' + (p.kw || []).join(' ')).trim().split(' ').forEach(function (w) { if (w.length >= 4) seen[w] = 1; }); });
    return (VOCAB = Object.keys(seen));
  }
  function lev(a, b) { // khoảng cách sửa chữ (Levenshtein), dừng sớm khi > 2
    if (Math.abs(a.length - b.length) > 2) return 3;
    var prev = [], cur, i, j; for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) { cur = [i]; var mn = i; for (j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); mn = Math.min(mn, cur[j]); } if (mn > 2) return 3; prev = cur; }
    return prev[b.length];
  }
  function smartSearch(q) {
    var base = sq(q).trim(), exact = searchProducts(q); if (!base) return { list: [], fix: '' };
    var syn = base, fix = '';
    Object.keys(SYN).forEach(function (k) { syn = (' ' + syn.trim() + ' ').split(' ' + k + ' ').join(' ' + SYN[k] + ' '); });
    syn = syn.trim();
    var list = exact.slice();
    if (syn !== base) { searchProducts(syn).forEach(function (p) { if (list.indexOf(p) < 0) list.push(p); }); if (!exact.length && list.length) fix = syn; }
    if (!list.length) { // gõ sai 1–2 chữ: chỉ sửa từ ≥ 5 chữ cái, từ ≥ 8 chữ cái mới cho sai 2 chữ – tránh "sửa" nhầm sang ý khác
      var V = vocab(), changed = false;
      var fq = base.split(' ').map(function (w) {
        if (w.length < 5 || V.indexOf(w) >= 0) return w;
        var best = null, bd = w.length >= 8 ? 2 : 1;
        V.forEach(function (v) { var d = lev(w, v); if (d <= bd && (!best || d < best.d)) best = { v: v, d: d }; });
        if (best) { changed = true; return best.v; } return w;
      }).join(' ');
      if (changed) { list = searchProducts(fq); if (list.length) fix = fq; }
    }
    return { list: list, fix: fix };
  }
  var searched = {};
  function trackSearch(q, n, fix) { var k = norm(q).trim(); if (searched[k]) return; searched[k] = 1; track('search', fix ? { search_term: q, search_corrected: fix } : { search_term: q }); if (!n) track('search_no_result', { search_term: q }); }
  function searchEmptyHTML(q, compact) {
    var c = PRODUCTS.filter(function (p) { return p.combo && p.price != null && !p.hide; })[0];
    return '<div class="s-empty' + (compact ? ' compact' : '') + '"><p class="s-empty-t">' + TF('Chưa tìm thấy sản phẩm cho “{0}”', esc(q)) + '</p>' +
      ((CFG.needs || []).length ? '<div class="s-empty-chips">' + CFG.needs.map(function (n) { return '<a href="' + esc(n.url) + '">' + esc((n.icon ? n.icon + ' ' : '') + n.name) + '</a>'; }).join('') + '</div>' : '') +
      (c ? '<p class="s-empty-s">' + T('Người mới bắt đầu thường chọn:') + '</p><a class="sr-item s-empty-p" href="' + c.url + '"><img src="' + c.img + '" alt="" width="52" height="52"><div><b>' + esc(c.name) + '</b><small>' + money(c.price) + (c.fs ? ' · ' + T('Miễn phí vận chuyển') : '') + '</small></div></a>' : '') +
      (CFG.zalo ? '<a class="btn btn-zalo s-empty-z" href="https://zalo.me/' + CFG.zalo + '" target="_blank" rel="noopener">' + T('💬 Hỏi chuyên gia qua Zalo') + '</a>' : '') + '</div>';
  }

  /* ---------- global clicks ---------- */
  function initClicks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (a) { var h = a.getAttribute('href') || '';
        if (h.indexOf('tel:') === 0) track('click_call', { location: a.closest('.float-widget') ? 'nut_noi' : (a.closest('.qo,.checkout') ? 'dat_hang' : 'trang') });
        else if (h.indexOf('zalo.me') >= 0) track('click_zalo', { location: a.closest('.float-widget') ? 'nut_noi' : (a.closest('.qo,.checkout') ? 'dat_hang' : 'trang') });
        else if (/heyzine|\.pdf$/.test(h)) track('view_brochure', { method: /\.pdf$/.test(h) ? 'pdf' : 'fullscreen' }); }
      var t;
      if ((t = e.target.closest('[data-cn]'))) { // đổi hộp lẻ sang combo (comboNudge)
        var cv = t.getAttribute('data-cn'), cn = [cv.slice(0, cv.lastIndexOf('|')), cv.slice(cv.lastIndexOf('|') + 1)], old = cart.filter(function (x) { return x.key === cn[0]; })[0]; if (!old) return;
        cart = cart.filter(function (x) { return x.key !== cn[0]; }); addToCart(old.slug, 1, +cn[1]);
        track('combo_upgrade', { item_id: old.slug, from_qty: old.qty, item_variant: (BY[old.slug].variants[+cn[1]] || {}).name });
        toast(T('Đã đổi sang combo tiết kiệm hơn'), 'ok'); if ($('#cartPage')) renderCartPage(); return;
      }
      if ((t = e.target.closest('[data-pick]'))) { e.preventDefault(); openPick(t.getAttribute('data-pick')); return; }
      if ((t = e.target.closest('[data-add]'))) { e.preventDefault(); if (addToCart(t.getAttribute('data-add'), 1)) openMini(); return; }
      if ((t = e.target.closest('[data-wish]'))) { e.preventDefault(); toggleWish(t.getAttribute('data-wish')); return; }
      if ((t = e.target.closest('[data-mq]'))) { var mk = t.getAttribute('data-key'), mi = cart.filter(function (x) { return x.key === mk; })[0]; if (mi) { mi.qty = Math.max(1, Math.min(99, mi.qty + (+t.getAttribute('data-mq')))); saveCart(); var nb = $('#mcBody [data-mq="' + t.getAttribute('data-mq') + '"][data-key="' + mk + '"]'); if (nb && !nb.disabled) nb.focus(); if ($('#cartPage')) renderCartPage(); } return; }
      if ((t = e.target.closest('[data-rm]'))) { var k = t.getAttribute('data-rm'); cart = cart.filter(function (x) { return x.key !== k; }); saveCart(); if ($('#cartPage')) renderCartPage(); return; }
      if ((t = e.target.closest('#cartOpen'))) { if (!$('#cartPage') && !$('#checkoutForm')) { e.preventDefault(); openMini(); } return; }
      if ((t = e.target.closest('[data-mc-close]')) || e.target === $('#minicart')) { closeMini(); return; }
      if ((t = e.target.closest('[data-copy]'))) {
        var url = t.getAttribute('data-copy');
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast(T('Đã sao chép liên kết'), 'ok'); });
        return;
      }
      if ((t = e.target.closest('[data-cta]'))) track('cta_click', { cta: t.getAttribute('data-cta') });
      if ((t = e.target.closest('[data-buy-now]')) && !t.closest('[data-product]')) { // nút Mua ngay ngoài trang chi tiết (thẻ gói ở trang chủ…)
        var bp = BY[t.getAttribute('data-buy-now')]; if (!bp) return;
        e.preventDefault(); // nút dạng link (đầu trang chủ): mở Đặt hàng nhanh thay vì sang trang sản phẩm
        var bvi = (bp.variants && bp.variants.length) ? 0 : -1, bpr = bvi >= 0 ? bp.variants[0].price : bp.price;
        if (bpr == null) { toast(T('Sản phẩm đang cập nhật giá, vui lòng liên hệ tư vấn.'), 'err'); return; }
        openQuickOrder(bp.slug, bvi, 1); return;
      }
      if ((t = e.target.closest('.v-frame[data-yt]'))) {
        if (t.querySelector('iframe')) return;
        $$('.v-frame video').forEach(function (o) { o.pause(); });
        var f = document.createElement('iframe'), id = t.getAttribute('data-yt');
        f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
        f.title = t.getAttribute('data-title') || 'Video'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
        f.addEventListener('load', function () { ytListen(f); }); // nghe trạng thái video: xem xong → nhạc nền phát tiếp
        muVideo(true); t.innerHTML = ''; t.appendChild(f); track('video_play', { video: 'youtube:' + id });
        var vf = t.getAttribute('data-from'); if (vf) { track('bv_' + vf); bvSeen(); } // video câu chuyện: đếm lượt xem theo vị trí (hero, bubble, story, bottom, about)
        return;
      }
      if ((t = e.target.closest('.v-frame'))) {
        if (t.querySelector('video')) return;
        var v = document.createElement('video');
        v.src = t.getAttribute('data-video'); v.controls = true; v.autoplay = true; v.playsInline = true;
        $$('.v-frame video').forEach(function (o) { o.pause(); });
        t.innerHTML = ''; t.appendChild(v); v.play().catch(function () { }); track('video_play', { video: t.getAttribute('data-video') });
        return;
      }
    });
  }

  /* ---------- băng chuyền sản phẩm trang chủ (không tự chạy) ---------- */
  function initRail() {
    $$('[data-rail]').forEach(function (b) {
      b.addEventListener('click', function () { var box = $('[data-rail-box]'), c = box && box.firstElementChild; if (c) box.scrollBy({ left: (+b.getAttribute('data-rail')) * (c.offsetWidth + 16), behavior: 'smooth' }); });
    });
  }
  function swipe(el, onLeft, onRight) {
    var x0 = null, y0 = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) onLeft(); else onRight(); }
      x0 = null;
    }, { passive: true });
  }

  /* ---------- lightbox ---------- */
  var lb, lbList = [], lbI = 0;
  function openLb(list, i) {
    if (!lb) {
      lb = document.createElement('div'); lb.className = 'lightbox';
      lb.innerHTML = '<img alt=""><button class="lb-close" aria-label="' + T('Đóng') + '">' + ICON.close + '</button><button class="lb-prev" aria-label="' + T('Trước') + '">' + ICON.left + '</button><button class="lb-next" aria-label="' + T('Sau') + '">' + ICON.right + '</button>';
      document.body.appendChild(lb);
      lb.addEventListener('click', function (e) {
        if (e.target.closest('.lb-prev')) showLb(lbI - 1);
        else if (e.target.closest('.lb-next')) showLb(lbI + 1);
        else if (e.target.tagName !== 'IMG') closeLb();
      });
      swipe(lb, function () { showLb(lbI + 1); }, function () { showLb(lbI - 1); });
    }
    lbList = list; showLb(i); lb.classList.add('open'); lock(true);
  }
  function showLb(i) { lbI = (i + lbList.length) % lbList.length; $('img', lb).src = lbList[lbI]; $$('.lb-prev,.lb-next', lb).forEach(function (b) { b.style.display = lbList.length > 1 ? '' : 'none'; }); }
  function closeLb() { if (lb && lb.classList.contains('open')) { lb.classList.remove('open'); lock(false); } }
  function initLightbox() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-lightbox]'); if (!a) return;
      e.preventDefault();
      var g = a.getAttribute('data-lightbox'), items = $$('[data-lightbox="' + g + '"]');
      openLb(items.map(function (x) { return x.getAttribute('href'); }), items.indexOf(a));
    });
  }

  /* ---------- product page ---------- */
  function initProduct() {
    var wrap = $('[data-product]'); if (!wrap) return;
    var slug = wrap.getAttribute('data-product'), p = BY[slug];
    var slides = $$('.g-slide'), thumbs = $$('.g-thumb'), gi = 0;
    function g(n) {
      gi = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('is-active', k === gi); });
      thumbs.forEach(function (t, k) { t.classList.toggle('is-active', k === gi); });
      if (thumbs[gi]) thumbs[gi].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    thumbs.forEach(function (t) { t.addEventListener('click', function () { g(+t.getAttribute('data-thumb')); }); });
    if ($('[data-gnext]')) $('[data-gnext]').addEventListener('click', function (e) { e.preventDefault(); g(gi + 1); });
    if ($('[data-gprev]')) $('[data-gprev]').addEventListener('click', function (e) { e.preventDefault(); g(gi - 1); });
    if ($('.g-main')) swipe($('.g-main'), function () { g(gi + 1); }, function () { g(gi - 1); });

    var qin = $('#qtyInput');
    var vi = (p && p.variants && p.variants.length) ? (p.vdef || 0) : -1; // chọn sẵn combo nhỏ nhất (build.py variant_units → vdef)
    // số lượng 1–99; mọi thay đổi (ô gốc, nút −/+, thanh dính đáy) đi qua setQty để hai nơi luôn khớp
    var clampQ = function (n) { return Math.max(1, Math.min(99, parseInt(n, 10) || 1)); };
    function setQty(n, from) { if (!qin) return; qin.value = clampQ(n); document.dispatchEvent(new CustomEvent('tdl:qty', { detail: { qty: +qin.value, from: from || '' } })); }
    $$('[data-qminus]').forEach(function (b) { b.addEventListener('click', function () { setQty((+qin.value || 1) - 1); }); });
    $$('[data-qplus]').forEach(function (b) { b.addEventListener('click', function () { setQty((+qin.value || 1) + 1); }); });
    if (qin) { qin.addEventListener('change', function () { setQty(qin.value); }); qin.addEventListener('input', function () { if (qin.value !== '') document.dispatchEvent(new CustomEvent('tdl:qty', { detail: { qty: clampQ(qin.value) } })); }); }

    function renderShip() { var el = $('#pShip'); if (el && p) el.innerHTML = shipHint(p, vi >= 0 ? p.variants[vi] : p, qin ? clampQ(qin.value) : 1); }
    document.addEventListener('tdl:qty', renderShip);
    function renderPrice() {
      renderShip();
      if (!p || vi < 0) return;
      var v = p.variants[vi], box = $('#pPrice .price');
      if (!box) return;
      var d = offPct(v), sv = $('#pSave');
      if (sv) sv.innerHTML = d && v.regular_price ? TF('Tiết kiệm <b>{0}</b> so với giá gốc', money(v.regular_price - v.price)) : '';
      box.innerHTML = (d ? '<del>' + money(v.regular_price) + '</del>' : '') + '<ins' + (v.price == null ? ' class="contact"' : '') + '>' + money(v.price) + '</ins>' + (d ? '<span class="p-off">-' + d + '%</span>' : '');
      var per = $('#pPer'); if (per) per.textContent = perServing(v, p);
      var gm = $('.g-main'), gb = gm && $('.badge-sale', gm); // nhãn -X% trên ảnh theo quy cách đang chọn
      if (gm) { if (d) { if (!gb) { gb = document.createElement('span'); gb.className = 'badge-sale'; gm.insertBefore(gb, gm.firstChild); } gb.textContent = '-' + d + '%'; } else if (gb) gb.remove(); }
      document.dispatchEvent(new CustomEvent('tdl:variant', { detail: { vi: vi } }));
    }
    $$('[data-variant]').forEach(function (b) {
      b.addEventListener('click', function () {
        vi = +b.getAttribute('data-variant');
        $$('[data-variant]').forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        renderPrice();
      });
    });
    renderPrice();
    var getQty = function () { return Math.max(1, Math.min(99, parseInt(qin && qin.value, 10) || 1)); };
    $$('[data-add-detail]').forEach(function (b) { b.addEventListener('click', function () { if (addToCart(slug, getQty(), vi)) openMini(); }); });
    $$('[data-buy-now]').forEach(function (b) { b.addEventListener('click', function () { var pr = (vi >= 0 && p.variants[vi]) ? p.variants[vi].price : p.price; if (pr == null) { toast(T('Sản phẩm đang cập nhật giá, vui lòng liên hệ tư vấn.'), 'err'); return; } openQuickOrder(slug, vi, qin ? getQty() : 1); }); });
    initSatc(p, function () { return vi; }, getQty, setQty); initBuyBoxFloat();
  }
  /* dòng ship trong khung giá (khớp ship_hint ở build.py): theo giá quy cách đang chọn và số lượng khách chọn */
  var UNIT_WORDS = ['hộp', 'hũ', 'chai', 'gói', 'túi', 'lọ', 'bịch'];
  function shipHint(p, v, q) {
    var th = fsTh(), fee = +CFG.shipping_fee || 0, price = v && v.price, sum = price ? lineCalc(p, v === p ? -1 : p.variants.indexOf(v), q || 1).total : 0; // sum: đã áp giá gói (7 hũ ruốc = gói 5 + 2 hũ lẻ, chưa đủ 500k)
    if (ddOn() && CFG.dd.free_ship && LANG === 'vi') return '🎉 <b>' + esc(CFG.dd.name || 'Ngày Đôi') + ' ' + ddOn().label + '</b>: ' + (p.fs || !th || (sum && sum >= th) ? 'được <b>miễn phí vận chuyển</b>' : 'miễn phí vận chuyển đơn từ <b>' + ddK(th) + '</b>') + (CFG.dd.gift && CFG.dd.gift_min ? ', đơn từ ' + ddK(CFG.dd.gift_min) + ' tặng ' + esc(CFG.dd.gift) : '') + (CFG.dd.gift2 && CFG.dd.gift2_min ? ', từ ' + ddK(CFG.dd.gift2_min) + ' tặng ' + esc(CFG.dd.gift2) : '');
    if (p.fs || ddFree()) return T('🚚 Được <b>miễn phí vận chuyển</b>');
    if (!th || !fee || !price) return T('🚚 Giao hàng toàn quốc');
    if (sum >= th) return (q || 1) > 1 ? T('🚚 Số lượng này được <b>miễn phí vận chuyển</b>') : T('🚚 Được <b>miễn phí vận chuyển</b>');
    var w = String((v === p ? p.unit : v.name) || '').trim().split(' ')[0].toLowerCase(); if (LANG !== 'vi' || UNIT_WORDS.indexOf(w) < 0) w = T('sản phẩm');
    var n = Math.ceil(th / price);
    return n <= 5 ? TF('🚚 Mua từ <b>{0} {1}</b> được miễn phí vận chuyển', n, w) : TF('🚚 Đơn từ <b>{0}</b> được miễn phí vận chuyển', money(th).replace(' ₫', 'đ'));
  }
  /* điện thoại, trang sản phẩm: ẩn nút Gọi/Zalo nổi khi khu nút mua đang trên màn hình (trong khu đã có nút Zalo) để nút nổi không che chữ */
  function initBuyBoxFloat() {
    var box = $('.product .buy-box'); if (!box) return;
    var raf = 0, mq = matchMedia('(max-width:767.98px)');
    function m() { raf = 0; var r = box.getBoundingClientRect(); document.body.classList.toggle('buy-vis', mq.matches && r.bottom > 0 && r.top < innerHeight); }
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(m); }, { passive: true }); window.addEventListener('resize', m, { passive: true }); m();
  }
  /* thanh mua nhanh dính đáy (chỉ < 768px): KHÔNG hiện lúc mới vào trang; chỉ trượt lên khi khách đã cuộn qua hẳn nút Mua ngay
     (nút nằm phía trên màn hình), ẩn khi tới chân trang. Nút Thêm vào giỏ bấm hộ nút gốc [data-add-detail] → giỏ hàng / add_to_cart y hệt, không có giỏ thứ hai. */
  function initSatc(p, curVi, getQty, setQty) {
    var bar = $('#satc'), target = $('.product [data-buy-now]') || $('.p-info .cbl-main') || $('.p-info .buy-row'), foot = $('.site-footer');
    if (!bar || !p || !target) return;
    var passed = false, seeFoot = false, viewed = false, mq = matchMedia('(max-width:767.98px)'), sq = $('#satcQty', bar);
    function item() { var vi = curVi(), it = gaItem(p.slug, vi, getQty()); return it || {}; }
    function fill() {
      var vi = curVi(), v = vi >= 0 ? p.variants[vi] : p, q = getQty();
      sq.value = q;
      $('#satcVar').textContent = vi >= 0 ? v.name : (p.unit || '');
      $('#satcPrice').textContent = money(v.price == null ? null : lineCalc(p, vi, q).total);
      $('#satcEach').textContent = q > 1 && v.price != null ? (lineCalc(p, vi, q).sets ? T('Đã áp giá gói') : q + ' × ' + money(v.price)) : '';
      $$('[data-satc-q]', bar).forEach(function (b) { b.disabled = (+b.getAttribute('data-satc-q') < 0 ? q <= 1 : q >= 99); });
    }
    function upd() {
      var on = passed && !seeFoot && mq.matches;
      if (on === bar.classList.contains('show')) return;
      bar.classList.toggle('show', on); document.body.classList.toggle('satc-on', on);
      if (on) { bar.removeAttribute('inert'); bar.setAttribute('aria-hidden', 'false'); document.documentElement.style.setProperty('--satc-h', bar.offsetHeight + 'px'); }
      else { if (bar.contains(document.activeElement)) document.activeElement.blur(); bar.setAttribute('inert', ''); bar.setAttribute('aria-hidden', 'true'); }
      if (on && !viewed) { viewed = true; var it = item(); track('cro_sticky_view', { currency: 'VND', value: (it.price || 0) * getQty(), items: [it] }); }
    }
    // "đã cuộn qua" = đáy nút Mua ngay nằm phía trên mép trên màn hình (nút còn ở phía dưới / đang thấy → chưa tính).
    // Dùng sự kiện cuộn (gộp theo khung hình) thay IntersectionObserver: vuốt nhanh / bấm link neo nhảy qua nút thì IO không báo.
    var raf = 0;
    function measure() { raf = 0; passed = target.getBoundingClientRect().bottom <= 0; seeFoot = !!foot && foot.getBoundingClientRect().top < innerHeight; upd(); }
    function onScroll() { if (!raf) raf = requestAnimationFrame(measure); }
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll, { passive: true });
    if (mq.addEventListener) mq.addEventListener('change', onScroll); else if (mq.addListener) mq.addListener(onScroll);
    measure();
    function qtyChanged(q, src) { var it = item(); track('cro_sticky_qty_change', { currency: 'VND', value: (it.price || 0) * q, quantity: q, source: src, items: [it] }); }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-satc-q]');
      if (b) { if (b.disabled) return; setQty(getQty() + (+b.getAttribute('data-satc-q')), 'satc'); qtyChanged(getQty(), 'button'); return; }
      if (e.target.closest('#satcAdd')) {
        var o = $('.product [data-add-detail]'); if (!o) return;
        var it = item(), q = getQty(), before = cartQty();
        o.click(); // handler gốc: addToCart(slug, getQty(), vi) + mở giỏ mini + add_to_cart
        if (cartQty() > before) track('cro_sticky_add_to_cart', { currency: 'VND', value: (it.price || 0) * q, quantity: q, items: [it] });
      }
    });
    sq.addEventListener('change', function () { setQty(sq.value, 'satc'); qtyChanged(getQty(), 'input'); });
    sq.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sq.blur(); } });
    document.addEventListener('tdl:variant', fill); document.addEventListener('tdl:qty', fill); fill();
  }

  function initCerts() { // huy hiệu "Kiểm nghiệm …" → mở tab Mô tả, cuộn tới mục Tiêu chuẩn & kiểm nghiệm (+ ảnh phiếu nếu có)
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-cert]'), sec = $('#kiem-nghiem'); if (!a || !sec) return;
      e.preventDefault();
      var tab = $('[data-tab="desc"]'); if (tab && !tab.classList.contains('is-active')) tab.click();
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var img = a.getAttribute('data-cert-img'); if (img) setTimeout(function () { openLb([img], 0); }, 500);
    });
  }
  /* khung "Hồ sơ chất lượng" (trang sản phẩm): mở bằng nút dưới huy hiệu; giữ focus trong khung, Esc / nền / × để đóng, đóng xong trả focus về nút */
  function initProof() {
    var box = $('#proofBox'), opener = null; if (!box) return;
    var FOC = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';
    function close() { if (box.hidden) return; box.classList.remove('on'); lock(false); setTimeout(function () { box.hidden = true; }, 200); if (opener) opener.focus(); }
    function open(btn) { opener = btn; box.hidden = false; requestAnimationFrame(function () { box.classList.add('on'); }); lock(true); setTimeout(function () { $('[data-proof-close]', box).focus(); }, 60); track('view_quality_docs', { item_id: ($('[data-product]') || { getAttribute: function () { return ''; } }).getAttribute('data-product') }); }
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-proof]'); if (b) { e.preventDefault(); open(b); } });
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-proof-close]')) close(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = $$(FOC, box).filter(function (x) { return x.offsetParent !== null; }); if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  function initTabs() {
    $$('[data-tabs]').forEach(function (t) {
      $$('[data-tab]', t).forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-tab');
          $$('[data-tab]', t).forEach(function (x) { x.classList.toggle('is-active', x === b); });
          $$('[data-panel]', t).forEach(function (x) { x.classList.toggle('is-active', x.getAttribute('data-panel') === k); });
        });
      });
    });
  }
  function initReadmore() {
    var b = $('[data-readmore-btn]'), r = $('[data-readmore]'); if (!b || !r) return;
    b.addEventListener('click', function () { var o = r.classList.toggle('open'); b.textContent = o ? T('Thu gọn') : T('Xem thêm'); });
  }

  /* ---------- listing sort ---------- */
  function initSort() {
    var sel = $('[data-sort]'), grid = $('.shop-grid'); if (!sel || !grid) return;
    var cards = $$('.p-card', grid);
    cards.forEach(function (c, i) { c._i = i; var w = $('[data-wish]', c); c._p = w ? BY[w.getAttribute('data-wish')] : null; });
    sel.addEventListener('change', function () {
      var v = sel.value, list = cards.slice();
      var pr = function (c) { if (!c._p) return Infinity; var ps = (c._p.variants || []).map(function (v) { return v.price; }).concat([c._p.price]).filter(function (x) { return x != null; }); return ps.length ? Math.min.apply(null, ps) : Infinity; }; // giá thấp nhất (đúng như thẻ hiện "Từ …")
      if (v === 'price-asc') list.sort(function (a, b) { return pr(a) - pr(b); });
      else if (v === 'price-desc') list.sort(function (a, b) { return (pr(b) === Infinity ? -1 : pr(b)) - (pr(a) === Infinity ? -1 : pr(a)); });
      else if (v === 'name') list.sort(function (a, b) { return a._p.name.localeCompare(b._p.name, LANG); });
      else list.sort(function (a, b) { return a._i - b._i; });
      list.forEach(function (c) { grid.appendChild(c); });
    });
  }

  /* ---------- 🎉 Ngày Đôi Sống Lành (10/11/2026): ngày 1/1, 2/2 … 12/12 (giờ VN), đặt trên web được miễn ship + quà (site.json double_day → CFG.dd).
     Máy chủ (api/src/ngaydoi.js) tự trừ ship + thêm quà vào đơn + đếm suất "N đơn đầu"; web chỉ hiện cho khách thấy trước. */
  var VN_MS = 7 * 36e5, DDS = null; // DDS: { left, n } từ /api/ngay-doi
  function ddDate(add) { var d = new Date(Date.now() + VN_MS + (add || 0) * 864e5); return { d: d.getUTCDate(), m: d.getUTCMonth() + 1 }; }
  function ddOn() { if (!CFG.dd) return null; var t = ddDate(0); return t.d === t.m ? { label: t.d + '/' + t.m } : null; }
  function ddFree() { return !!(CFG.dd && CFG.dd.free_ship && !(+CFG.dd.free_ship_min > 0) && ddOn()); } // Ngày Đôi miễn ship MỌI đơn (free_ship_min = 0)
  /** mức freeship đang áp dụng: ngày thường 500k (24/12/2026), Ngày Đôi theo free_ship_min (24/12/2026: cũng 500k, trước 150k) */
  function fsTh() { var th = +CFG.free_ship_threshold || 0, d = CFG.dd, m = d && d.free_ship && ddOn() ? +d.free_ship_min || 0 : 0; return m > 0 ? (th ? Math.min(th, m) : m) : th; }
  function ddVcOff(items) { return items && VC ? coTotals(items).off > 0 : false; } // đơn đang dùng mã giảm tiền / %: không kèm quà Ngày Đôi
  function ddK(v) { return Math.round(v / 1000) + 'K'; }
  /** dòng quà theo tạm tính (giỏ mini, trang thanh toán): chỉ bản tiếng Việt */
  function ddLines(sub) {
    var c = CFG.dd, out = [], g1 = c.gift && c.gift_min, g2 = c.gift2 && c.gift2_min; // quà theo bậc: đủ bậc 2 thì nhận quà 2 THAY quà 1
    if (g2 && sub >= c.gift2_min) out.push('🎁 Được tặng <b>' + esc(c.gift2) + '</b>');
    else if (g1 && sub >= c.gift_min) out.push('🎁 Được tặng <b>' + esc(c.gift) + '</b>' + (g2 ? ' · thêm <b>' + money(c.gift2_min - sub) + '</b> để nhận <b>' + esc(c.gift2) + '</b> thay thế' : ''));
    else if (g1) out.push('🎁 Thêm <b>' + money(c.gift_min - sub) + '</b> để được tặng <b>' + esc(c.gift) + '</b>' + (g2 ? ' (từ ' + ddK(c.gift2_min) + ': ' + esc(c.gift2) + ')' : ''));
    else if (g2) out.push('🎁 Thêm <b>' + money(c.gift2_min - sub) + '</b> để được tặng <b>' + esc(c.gift2) + '</b>');
    if (c.first && c.first_n && !(DDS && DDS.left === 0)) {
      var left = DDS ? ' (' + 'còn' + ' <b>' + DDS.left + '/' + c.first_n + '</b> ' + 'suất' + ')' : '';
      out.push(sub >= c.first_min ? '⚡ ' + c.first_n + ' ' + 'đơn đầu tiên hôm nay được tặng thêm' + ' <b>' + esc(c.first) + '</b>' + left
        : '⚡ ' + 'Thêm' + ' <b>' + money(c.first_min - sub) + '</b> ' + 'để vào nhóm' + ' ' + c.first_n + ' ' + 'đơn đầu tiên được tặng thêm' + ' <b>' + esc(c.first) + '</b>' + left);
    }
    return out;
  }
  /** tạm tính để xét quà: trừ tiền SP lãi mỏng (gift_skip, 14/12/2026: Xì dầu), vẫn tính vào mức miễn ship */
  function ddGsub(sub, items) { var sk = CFG.dd.gift_skip || []; if (!sk.length) return sub; (items || cart).forEach(function (i) { if (i && !i.gift && sk.indexOf(i.slug) >= 0) sub -= (+i.subtotal || (i.price ? +i.price * (+i.qty || 1) : lineTotal(i))); }); return Math.max(0, sub); }
  function ddBoxHTML(sub, cls, items) {
    var on = ddOn(), c = CFG.dd; if (!on || LANG !== 'vi') return '';
    var gs = ddGsub(sub, items);
    var th = fsTh(), fs = !!c.free_ship && (!th || sub >= th || hasFS(items)), noGift = ddVcOff(items);
    var lines = noGift ? ['🎟 Đơn đang dùng mã giảm giá nên không kèm quà Ngày Đôi (vẫn được miễn ship). Muốn nhận quà thì bấm “Bỏ mã”.'] : ddLines(gs);
    if (!noGift && gs < sub) lines.push('<small>(' + esc((c.gift_skip_names || []).join(', ')) + ' không tính vào mức quà)</small>');
    var gn = [c.gift && c.gift_min, c.gift2 && c.gift2_min].filter(function (v) { return v && gs < v; })[0] || 0; // bậc quà kế tiếp
    var tgt = c.free_ship && !fs ? th : (!noGift ? gn : 0), cur = tgt === th && c.free_ship && !fs ? sub : gs, pct = tgt ? Math.min(100, Math.max(4, Math.round(cur / tgt * 100))) : 100;
    return '<div class="' + cls + (fs ? ' ok' : '') + ' dd-box"><p class="sp-msg">🎉 <b>' + esc(c.name || 'Ngày Đôi') + ' ' + on.label + '</b>: ' + (!c.free_ship ? 'đặt trên web có quà' : fs ? 'đơn được <b>miễn phí vận chuyển</b>' : 'thêm <b>' + money(th - sub) + '</b> để được <b>miễn phí vận chuyển</b> (từ ' + ddK(th) + ')') + '</p>' +
      lines.map(function (l) { return '<p class="dd-l">' + l + '</p>'; }).join('') + (tgt && cur < tgt ? '<div class="sp-track"><i style="width:' + pct + '%"></i></div>' : '') + '</div>';
  }
  function ddPad(n) { return (n < 10 ? '0' : '') + n; }
  function ddLoad(cb) {
    if (!CFG.dd || !CFG.dd.first_n || !CFG.endpoint || !/\/api$/.test(CFG.endpoint)) return;
    fetch(CFG.endpoint + '/ngay-doi').then(function (r) { return r.json(); }).then(function (j) { if (j && j.on) { DDS = { left: +j.left || 0, n: +j.n || 0 }; if (cb) cb(); } }).catch(function () { });
  }
  /** dải thông báo trên cùng: trong ngày đôi đếm ngược tới 24h, hôm trước báo trước (đếm ngược tới 0h) */
  function initDD() {
    var c = CFG.dd; if (!c || LANG !== 'vi') return;
    var on = ddOn(), tm = ddDate(1), pre = !on && c.teaser && tm.d === tm.m; if (!on && !pre) return;
    var end = (Math.floor((Date.now() + VN_MS) / 864e5) + 1) * 864e5 - VN_MS, label = on ? on.label : tm.d + '/' + tm.m;
    var bar = document.createElement('div'); bar.className = 'dd-bar' + (pre ? ' dd-pre' : ''); bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', (c.name || 'Ngày Đôi') + ' ' + label);
    var tb = $('.topbar'); if (tb && tb.parentNode) tb.parentNode.insertBefore(bar, tb); else document.body.insertBefore(bar, document.body.firstChild);
    var perks = function () {
      var p = [c.free_ship ? 'Miễn ship ' + (+c.free_ship_min > 0 ? 'đơn từ ' + ddK(c.free_ship_min) : 'mọi đơn') : '', c.gift && c.gift_min ? 'Đơn từ ' + ddK(c.gift_min) + ' tặng ' + esc(c.gift) : '', c.gift2 && c.gift2_min ? (c.gift && c.gift_min ? 'từ ' : 'Đơn từ ') + ddK(c.gift2_min) + ' tặng ' + esc(c.gift2) : ''].filter(Boolean).join(' · ');
      if (c.first && c.first_n) p += '<span class="dd-f"> · ' + (DDS && DDS.left === 0 ? c.first_n + ' suất ' + esc(c.first) + ' đã có chủ 🎉' : c.first_n + ' đơn đầu' + (c.first_min ? ' từ ' + ddK(c.first_min) : '') + ' tặng thêm ' + esc(c.first) + (DDS ? ' <em>(còn ' + DDS.left + ' suất)</em>' : '')) + '</span>';
      return p;
    };
    var short = function () { // điện thoại: 1 dòng ngắn
      var q = c.first && c.first_n && DDS && DDS.left > 0 ? ' · <em>còn ' + DDS.left + ' suất ' + esc(c.first) + '</em>' : '';
      return (c.free_ship ? 'Miễn ship ' + (+c.free_ship_min > 0 ? 'từ ' + ddK(c.free_ship_min) : 'mọi đơn') + ' + quà tặng' : 'Quà tặng') + (pre ? ' khi đặt trên web' : q);
    };
    var draw = function () {
      bar.innerHTML = '<a class="dd-in" href="' + U('/san-pham/') + '" data-cta="ngay_doi_bar"><b class="dd-t">' + (pre ? '⏰ Ngày mai ' + label + ': ' : '🎉 ') + esc(c.name || 'Ngày Đôi') + (pre ? '' : ' ' + label) + '</b>' +
        '<span class="dd-p"><span class="dd-long">' + perks() + (pre ? ' khi đặt trên web' : '') + '</span><span class="dd-short">' + short() + '</span></span><span class="dd-c">' + (pre ? 'Bắt đầu sau' : 'Kết thúc sau') + ' <time data-dd-t></time></span></a>';
      tick();
    };
    var tick = function () {
      var ms = end - Date.now(); if (ms <= 0) { clearInterval(iv); bar.remove(); return; }
      var t = bar.querySelector('[data-dd-t]'); if (t) t.textContent = ddPad(Math.floor(ms / 36e5)) + ':' + ddPad(Math.floor(ms % 36e5 / 6e4)) + ':' + ddPad(Math.floor(ms % 6e4 / 1e3));
    };
    var iv = setInterval(tick, 1000); draw();
    bar.addEventListener('click', function (e) { if (e.target.closest('a')) track('select_promotion', { promotion_id: 'ngay-doi', promotion_name: 'Ngày Đôi ' + label, creative_slot: pre ? 'topbar_truoc' : 'topbar' }); });
    track('view_promotion', { promotion_id: 'ngay-doi', promotion_name: 'Ngày Đôi ' + label, creative_slot: pre ? 'topbar_truoc' : 'topbar' });
    if (on) { ddLoad(function () { draw(); renderMini(); vcRedraw(); }); setInterval(function () { ddLoad(draw); }, 120e3); }
  }

  /* ---------- cart page ---------- */
  function hasFS(items) { return ddFree() || (items || cart).some(function (i) { return (BY[i.slug] || {}).fs; }); } // có gói "miễn phí ship" trong đơn, hoặc hôm nay là Ngày Đôi
  function shipInfo(sub, items) {
    var fee = +CFG.shipping_fee || 0, th = fsTh();
    if (hasFS(items)) return { fee: 0, label: T('Miễn phí') };
    if (th && sub >= th) return { fee: 0, label: T('Miễn phí') };
    if (fee) return { fee: fee, label: money(fee) };
    return { fee: 0, label: T('Báo khi xác nhận đơn') };
  }
  function renderCartPage() {
    var el = $('#cartPage'); if (!el) return;
    if (!cart.length) {
      el.innerHTML = '<div class="cart-empty card">' + ICON.cart + '<h2>' + T('Giỏ hàng của bạn đang trống') + '</h2><p class="muted">' + TF('Hãy khám phá các sản phẩm thuần tự nhiên của {0}.', esc(CFG.brand)) + '</p><a class="btn btn-lg" href="' + U('/san-pham/') + '">' + T('Tiếp tục mua sắm') + '</a></div>';
      return;
    }
    var sub = cartTotal(), sh = shipInfo(sub);
    el.innerHTML = '<div class="card"><table class="cart-table"><thead><tr><th>' + T('Sản phẩm') + '</th><th>' + T('Đơn giá') + '</th><th>' + T('Số lượng') + '</th><th>' + T('Tạm tính') + '</th><th></th></tr></thead><tbody>' +
      cart.map(function (it) {
        var p = BY[it.slug];
        return '<tr><td class="ct-p"><div class="ct-prod"><a href="' + p.url + '"><img src="' + p.img + '" alt=""></a><div><a href="' + p.url + '">' + esc(p.name) + '</a><small>' + esc(variantName(it)) + '</small>' + autoNote(it.slug, it.vi, it.qty) + '</div></div></td>' +
          '<td class="ct-price">' + money(unitPrice(it)) + '</td>' +
          '<td><div class="qty sm"><button type="button" data-cq="-1" data-key="' + esc(it.key) + '" aria-label="' + T('Giảm số lượng') + '">−</button><input type="number" min="1" max="99" value="' + it.qty + '" data-cqi="' + esc(it.key) + '" aria-label="' + T('Số lượng') + '"><button type="button" data-cq="1" data-key="' + esc(it.key) + '" aria-label="' + T('Tăng số lượng') + '">+</button></div></td>' +
          '<td class="ct-sub">' + money(lineTotal(it)) + '</td>' +
          '<td><button class="mc-rm" data-rm="' + esc(it.key) + '" aria-label="' + T('Xóa') + '">' + ICON.trash + '</button></td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="cart-actions"><a class="btn btn-outline" href="' + U('/san-pham/') + '">← ' + T('Tiếp tục mua sắm') + '</a><button class="btn btn-ghost" data-clear>' + T('Xóa giỏ hàng') + '</button></div></div>' +
      '<aside class="card totals"><h2>' + T('Cộng giỏ hàng') + '</h2><div class="row"><span>' + T('Tạm tính') + '</span><b>' + money(sub) + '</b></div><div class="row"><span>' + T('Phí vận chuyển') + '</span><span>' + sh.label + '</span></div>' + freeShipHint(sub) + comboNudge() + cartUpHTML(2) +
      '<div class="row total"><span>' + T('Tổng') + '</span><b>' + money(sub + sh.fee) + '</b></div><a class="btn btn-lg btn-block" href="' + U('/thanh-toan/') + '">' + T('Tiến hành thanh toán') + '</a></aside>';
  }
  function initCartPage() {
    var el = $('#cartPage'); if (!el) return;
    renderCartPage();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cq]');
      if (b) { var it = cart.filter(function (x) { return x.key === b.getAttribute('data-key'); })[0]; if (it) { it.qty = Math.max(1, Math.min(99, it.qty + (+b.getAttribute('data-cq')))); saveCart(); renderCartPage(); } }
      if (e.target.closest('[data-clear]') && confirm(T('Xóa toàn bộ sản phẩm trong giỏ hàng?'))) { cart = []; saveCart(); renderCartPage(); }
    });
    el.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-cqi'); if (!k) return;
      var it = cart.filter(function (x) { return x.key === k; })[0];
      if (it) { it.qty = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)); saveCart(); renderCartPage(); }
    });
  }

  /* ---------- checkout ---------- */
  function renderCheckoutSummary() {}
  function orderText(o) {
    var c = o.customer, lines = ['ĐƠN HÀNG ' + o.id + ' – ' + CFG.brand, 'Khách: ' + c.name + ' – ' + c.phone,
      'Địa chỉ: ' + c.address + ', ' + c.district + ', ' + c.province];
    o.items.forEach(function (it) { lines.push('• ' + it.name + (it.variant ? ' (' + it.variant + ')' : '') + ' x' + it.qty + ' = ' + money(it.subtotal)); });
    if (o.voucher) lines.push('Mã ưu đãi ' + o.voucher + (o.discount ? ': −' + money(o.discount) : ''));
    lines.push('Tổng: ' + money(o.total) + ' – Thanh toán: ' + (o.payment === 'bank' ? 'Chuyển khoản' : 'COD'));
    if (c.note) lines.push('Ghi chú: ' + c.note);
    return lines.join('\n');
  }
  function send(payload) {
    if (!CFG.endpoint) return Promise.resolve({ sent: false });
    var body = JSON.stringify(payload);
    return fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
      .then(function (r) { return r.json().catch(function () { return { ok: true }; }); })
      .then(function (j) { if (j && j.voucher_error) { var ev = new Error(j.voucher_error); ev.voucher = true; throw ev; } if (j && j.ok === false) throw new Error(j.error || 'failed'); return { sent: true, id: j && j.id, total: j && j.total, dd: j && j.dd, qt: j && j.qt }; })
      .catch(function (e) {
        if (e && e.voucher) throw e; // mã ưu đãi không hợp lệ: báo khách, không gửi lại
        return fetch(CFG.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
          .then(function () { return { sent: true }; });
      });
  }
  function validate(form) { // dùng cho form liên hệ
    var ok = true, first = null;
    $$('[required]', form).forEach(function (f) {
      var bad = !f.value.trim() || (f.type === 'tel' && !normPhone(f.value)) || (f.type === 'email' && f.value && !/^\S+@\S+\.\S+$/.test(f.value));
      f.classList.toggle('invalid', bad); if (bad) { ok = false; first = first || f; }
    });
    if (first) first.focus();
    return ok;
  }
  function normPhone(v) {
    var d = String(v || '').replace(/[^\d+]/g, '');
    if (d.indexOf('+84') === 0) d = '0' + d.slice(3); else if (/^84\d{9,10}$/.test(d)) d = '0' + d.slice(2);
    d = d.replace(/\D/g, '');
    return /^0\d{9,10}$/.test(d) ? d : '';
  }

  /* ---------- nhận diện địa chỉ (34 tỉnh / 3.321 phường xã, từ 1/7/2025) ---------- */
  var UNITS = null, unitsP = null;
  var PROV_ALIAS = { 'ha noi': ['hn', 'hanoi', 'tp hn', 'thu do ha noi'], 'ho chi minh': ['hcm', 'tp hcm', 'tphcm', 'sai gon', 'saigon', 'sg', 'thanh pho ho chi minh', 'tp ho chi minh', 'hcmc'], 'hai phong': ['hp', 'tp hp'], 'hue': ['thua thien hue', 'tt hue', 'thanh pho hue'], 'da nang': ['tp da nang'], 'can tho': ['tp can tho'], 'dak lak': ['daklak', 'dac lac'], 'ba ria vung tau': [] };
  var OLD_PROV = { 'ha giang': 'tuyen quang', 'yen bai': 'lao cai', 'bac kan': 'thai nguyen', 'bac can': 'thai nguyen', 'vinh phuc': 'phu tho', 'hoa binh': 'phu tho', 'bac giang': 'bac ninh', 'thai binh': 'hung yen', 'hai duong': 'hai phong', 'ha nam': 'ninh binh', 'nam dinh': 'ninh binh', 'quang binh': 'quang tri', 'quang nam': 'da nang', 'kon tum': 'quang ngai', 'kontum': 'quang ngai', 'binh dinh': 'gia lai', 'ninh thuan': 'khanh hoa', 'dak nong': 'lam dong', 'dac nong': 'lam dong', 'binh thuan': 'lam dong', 'phu yen': 'dak lak', 'binh duong': 'ho chi minh', 'ba ria vung tau': 'ho chi minh', 'ba ria': 'ho chi minh', 'vung tau': 'ho chi minh', 'brvt': 'ho chi minh', 'binh phuoc': 'dong nai', 'long an': 'tay ninh', 'soc trang': 'can tho', 'hau giang': 'can tho', 'ben tre': 'vinh long', 'tra vinh': 'vinh long', 'tien giang': 'dong thap', 'bac lieu': 'ca mau', 'kien giang': 'an giang' };
  function nz(s) { return ' ' + norm(s).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
  function wardCore(n) { return n.replace(/^(Phường|Xã|Đặc khu)\s+/i, ''); }
  function loadUnits() {
    if (unitsP) return unitsP;
    unitsP = fetch('/assets/data/vn-units.json').then(function (r) { return r.json(); }).then(function (d) {
      d.forEach(function (p) {
        p.k = nz(p.n).trim(); p.keys = [p.k].concat(PROV_ALIAS[p.k] || []);
        Object.keys(OLD_PROV).forEach(function (o) { if (OLD_PROV[o] === p.k) p.keys.push(o); });
        p.ws = p.w.map(function (w) { var t = /^Xã/i.test(w) ? 'xa' : (/^Đặc khu/i.test(w) ? 'dac khu' : 'phuong'); return { n: w, k: nz(wardCore(w)).trim(), t: t }; });
      });
      var top = ['ha noi', 'ho chi minh'];
      d.sort(function (a, b) { var ia = top.indexOf(a.k), ib = top.indexOf(b.k); if (ia >= 0 || ib >= 0) return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); return a.n.localeCompare(b.n, 'vi'); });
      UNITS = d; return d;
    });
    return unitsP;
  }
  var OLD_DISTRICT_WORDS = [' quan ', ' huyen ', ' q ', ' h ', ' thi xa ', ' tx ', ' tp ', ' thanh pho ', ' thi tran ', ' tt '];
  function findWard(txt, p) {
    var best = null;
    p.ws.forEach(function (w) {
      if (!w.k) return;
      var strongPrefixes = w.t === 'xa' ? [' xa ', ' x '] : (w.t === 'dac khu' ? [' dac khu ', ' dk '] : [' phuong ', ' p ']);
      var strong = strongPrefixes.some(function (pre) { return txt.indexOf(pre + w.k + ' ') >= 0; });
      var weak = false;
      if (!strong && w.k.length >= 4 && !/^\d+$/.test(w.k)) {
        var i = txt.indexOf(' ' + w.k + ' ');
        while (i >= 0) {
          var before = txt.slice(Math.max(0, i - 12), i + 1);
          if (!OLD_DISTRICT_WORDS.some(function (x) { return before.slice(-x.length) === x; }) && !/ (duong|pho|ngo|ngach|hem|kiet|to|thon|ap|khu|kdt|cho) $/.test(before)) { weak = true; break; }
          i = txt.indexOf(' ' + w.k + ' ', i + 1);
        }
      }
      if (strong || weak) {
        var score = (strong ? 100 : 0) + w.k.length;
        if (!best || score > best.score) best = { ward: w.n, score: score, strong: strong };
      }
    });
    return best;
  }
  function detectAddress(raw) {
    if (!UNITS || !raw || raw.trim().length < 4) return null;
    var txt = nz(raw), prov = null, provPos = -1, oldName = false;
    UNITS.forEach(function (p) {
      p.keys.forEach(function (k) {
        var i = txt.lastIndexOf(' ' + k + ' ');
        if (i > provPos || (i === provPos && i >= 0 && prov && k.length > prov.len)) { if (i >= 0) { provPos = i; prov = { p: p, len: k.length, key: k, old: !!OLD_PROV[k] }; } }
      });
    });
    if (prov) {
      // bỏ phần chữ đã dùng để nhận diện tỉnh, tránh hiểu nhầm tên tỉnh thành tên phường
      txt = txt.slice(0, provPos) + ' ' + txt.slice(provPos + prov.key.length + 1);
      prov.p.keys.forEach(function (k) { // gỡ cả tên tỉnh cũ (vd "bà rịa vũng tàu") nếu không đứng sau chữ Phường/Xã
        var i = txt.indexOf(' ' + k + ' ');
        while (i >= 0) {
          var pre = txt.slice(Math.max(0, i - 8), i + 1);
          if (/ (phuong|xa|p|x|dac khu) $/.test(pre)) { i = txt.indexOf(' ' + k + ' ', i + 1); continue; }
          txt = txt.slice(0, i) + ' ' + txt.slice(i + k.length + 1);
          i = txt.indexOf(' ' + k + ' ', i);
        }
      });
      var w = findWard(txt, prov.p);
      return { province: prov.p.n, ward: w ? w.ward : '', sure: !!(w && w.strong && !prov.old), oldProvince: prov.old };
    }
    var hits = [];
    UNITS.forEach(function (p) { var w = findWard(txt, p); if (w && w.strong) hits.push({ p: p, w: w }); });
    if (hits.length === 1) return { province: hits[0].p.n, ward: hits[0].w.ward, sure: true, inferred: true };
    return null;
  }

  /* ---------- form đặt hàng dùng chung (trang Thanh toán + khung Mua ngay) ---------- */
  /* ---------- miễn phí vận chuyển ---------- */
  function freeShipHint(sub, items) {
    var dd = ddBoxHTML(sub, 'fs-hint', items); if (dd) return dd; // 🎉 Ngày Đôi
    var th = fsTh(), fee = +CFG.shipping_fee || 0; if (!th || !fee) return '';
    if (sub >= th || hasFS(items)) return '<div class="fs-hint ok">' + T('🎉 Đơn hàng được <b>miễn phí vận chuyển</b>') + '</div>';
    var gap = th - sub, pct = Math.max(4, Math.round(sub / th * 100));
    return '<div class="fs-hint">' + TF('🚚 Mua thêm <b>{0}</b> để được <b>miễn phí vận chuyển</b>', money(gap)) + '<span class="fs-bar"><i style="width:' + pct + '%"></i></span></div>';
  }

  /* ---------- gợi ý mua kèm ----------
     Mỗi gợi ý kèm 1 lý do dựa trên dữ liệu thật: đủ / gần mức freeship, cùng nhu cầu, hoặc sản phẩm được chọn "mua kèm" trong /admin.
     Không gợi ý gói (combo) khi khách đã có sản phẩm nằm trong gói đó – tránh hiểu nhầm gói nhỏ hơn là bản rẻ hơn của món đang mua. */
  function needName(slug) { var n = (CFG.needs || []).filter(function (x) { return x.slug === slug; })[0]; return n ? n.name : ''; }
  function upWhy(p, items, gap, price) {
    if (gap && price >= gap) return TF('Thêm món này là đơn được miễn phí ship (tiết kiệm {0})', money(+CFG.shipping_fee || 0));
    if (gap) return TF('Thêm món này, đơn chỉ còn thiếu {0} là được miễn phí ship', money(gap - price));
    var why = '';
    items.some(function (i) { var b = BY[i.slug] || {}; if ((b.upsell || []).indexOf(p.slug) >= 0) { why = TF('Hợp dùng cùng {0} bạn đã chọn', b.short || b.name); return true; } return false; });
    if (!why) items.some(function (i) { var b = BY[i.slug] || {}, n = (p.needs || []).filter(function (x) { return (b.needs || []).indexOf(x) >= 0; })[0]; if (n && needName(n)) { why = TF('Cùng nhu cầu “{0}”', needName(n)); return true; } return false; });
    return why;
  }
  function comboClash(p, inSet) { return p.combo && (p.parts || []).some(function (x) { return inSet[x]; }); }
  function upsellList(items, max) {
    var inSet = {}; items.forEach(function (i) { inSet[i.slug] = 1; });
    var sub = items.reduce(function (s, i) { return s + i.subtotal; }, 0), th = fsTh(), gap = th && sub < th && !hasFS(items) ? th - sub : 0;
    var paired = []; items.forEach(function (i) { ((BY[i.slug] || {}).upsell || []).forEach(function (x) { if (paired.indexOf(x) < 0) paired.push(x); }); });
    var cands = [];
    PRODUCTS.forEach(function (p) {
      if (inSet[p.slug] || comboClash(p, inSet) || p.hide) return;
      var opts = (p.variants && p.variants.length) ? p.variants.map(function (v, k) { return { vi: k, price: v.price, name: v.name, reg: v.regular_price }; }) : [{ vi: -1, price: p.price, name: p.unit || '', reg: p.regular }];
      opts = opts.filter(function (o) { return o.price != null; }); if (!opts.length) return;
      var pick = opts[0];
      if (gap) { var enough = opts.filter(function (o) { return o.price >= gap; }).sort(function (x, y) { return x.price - y.price; }); pick = enough[0] || opts.sort(function (x, y) { return y.price - x.price; })[0]; }
      var score = (paired.indexOf(p.slug) >= 0 ? 1000 : 0) + (gap ? (pick.price >= gap ? 500 - pick.price / 10000 : pick.price / 10000) : (p.featured ? 10 : 0));
      cands.push({ slug: p.slug, vi: pick.vi, price: pick.price, reg: pick.reg, variant: pick.name, name: p.short || p.name, img: p.img, score: score, why: upWhy(p, items, gap, pick.price) });
    });
    return { gap: gap, list: cands.filter(function (c) { return c.why; }).sort(function (x, y) { return y.score - x.score; }).slice(0, max || 3) };
  }
  function upItemHTML(c, attr) {
    var p = BY[c.slug] || {}, save = c.reg && c.reg > c.price ? '<s class="up-old">' + money(c.reg) + '</s> ' : '';
    return '<div class="up-i"><img src="' + c.img + '" alt="" loading="lazy" width="64" height="64"><div class="up-txt"><b>' + esc(c.name) + '</b>' + (p.pitch ? '<span class="up-pitch">' + esc(p.pitch) + '</span>' : '') +
      '<span class="up-price"><em>' + money(c.price) + '</em> ' + save + '<small>· ' + esc(c.variant) + '</small></span>' + (c.why ? '<span class="up-why">✓ ' + esc(c.why) + '</span>' : '') + '</div>' +
      '<button type="button" class="up-add" ' + attr + '="' + c.slug + '|' + c.vi + '" data-reason="' + esc(c.why || '') + '" aria-label="' + esc(TF('Thêm {0} vào giỏ', c.name + ' (' + c.variant + ')')) + '">' + T('+ Thêm') + '</button></div>';
  }
  function upHead(gap, fs) { // tiêu đề khối gợi ý theo tình huống thật của giỏ
    if (gap) return T('🚚 Thêm 1 món – được <b>miễn phí ship</b>');
    if (fs) return T('🌿 Đã freeship – thêm món này <b>không mất phí ship</b>');
    return T('🌿 Gợi ý dùng kèm cho bữa lành trọn vẹn');
  }
  function upsellHTML(items) {
    var u = upsellList(items, 3); if (!u.list.length) return '';
    return '<div class="up"><div class="up-h"><b>' + upHead(u.gap, shipLevel(items.reduce(function (s, i) { return s + i.subtotal; }, 0), items).fs) + '</b>' + (u.gap ? '<span>' + TF('Còn {0} nữa là được miễn phí vận chuyển', money(u.gap)) + '</span>' : '') + '</div>' +
      u.list.map(function (c) { return upItemHTML(c, 'data-up'); }).join('') + '</div>';
  }

  /* gợi ý trong giỏ: chưa đủ freeship → món giá ≤ phần còn thiếu + 100k; đủ rồi → món được chọn "mua kèm". Giỏ mini: tối đa 1 món; trang Giỏ hàng: tối đa 2 */
  var UP_FIRST = ['ruoc-rong-bien-vi-suon-non', 'tra-hoa-tan-dilvang-dinh-lang-che-vang']; // món nhỏ, dễ thêm
  function cartUpsell(items, max) {
    var inSet = {}; items.forEach(function (i) { inSet[i.slug] = 1; });
    var sub = items.reduce(function (s, i) { return s + i.subtotal; }, 0), th = fsTh();
    var gap = th && sub < th && !hasFS(items) ? th - sub : 0, cap = gap + 100000;
    var paired = []; items.forEach(function (i) { ((BY[i.slug] || {}).upsell || []).forEach(function (x) { if (paired.indexOf(x) < 0) paired.push(x); }); });
    var out = [];
    PRODUCTS.forEach(function (p) {
      if (inSet[p.slug] || p.combo || p.hide) return;
      if (!gap && paired.indexOf(p.slug) < 0) return;
      var opts = (p.variants && p.variants.length ? p.variants.map(function (v, k) { return { vi: k, price: v.price, name: v.name, reg: v.regular_price }; }) : [{ vi: -1, price: p.price, name: p.unit || '', reg: p.regular }])
        .filter(function (o) { return o.price != null && (!gap || o.price <= cap); }).sort(function (a, b) { return a.price - b.price; });
      if (!opts.length) return;
      var pick = gap ? (opts.filter(function (o) { return o.price >= gap; })[0] || opts[opts.length - 1]) : opts[0];
      var f = UP_FIRST.indexOf(p.slug), score = (gap && pick.price >= gap ? 30 : 0) + (f >= 0 ? 50 - f * 10 : 0) + (paired.indexOf(p.slug) >= 0 ? 20 : 0);
      out.push({ slug: p.slug, vi: pick.vi, price: pick.price, reg: pick.reg, variant: pick.name, name: p.short || p.name, img: p.img, score: score, why: upWhy(p, items, gap, pick.price) });
    });
    return { gap: gap, list: out.filter(function (c) { return c.why; }).sort(function (a, b) { return b.score - a.score; }).slice(0, max || 1) };
  }
  function cartUpHTML(max) {
    if (!cart.length) return '';
    var u = cartUpsell(cart.map(function (it) { return itemLine(it.slug, it.vi, it.qty); }), max || 1); if (!u.list.length) return '';
    return '<div class="up up-cart"><div class="up-h"><b>' + upHead(u.gap, shipLevel(cartTotal()).fs) + '</b></div>' +
      u.list.map(function (c) { return upItemHTML(c, 'data-cup'); }).join('') + '</div>';
  }
  function initCartUpsell() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cup]'); if (!b) return;
      var v = b.getAttribute('data-cup').split('|'), where = b.closest('#minicart') ? 'minicart' : 'gio_hang', why = b.getAttribute('data-reason') || ''; // đọc trước khi giỏ vẽ lại (nút bị thay)
      if (addToCart(v[0], 1, +v[1])) { var gi = gaItem(v[0], +v[1], 1); track('upsell_add', { currency: 'VND', value: gi ? gi.price : 0, quantity: 1, location: where, reason: why, items: gi ? [gi] : [] }); toast(T('Đã thêm vào giỏ hàng'), 'ok'); if ($('#cartPage')) renderCartPage(); }
    });
  }

  /* ---------- tách thông tin khi khách dán (Dán và nhập nhanh) ---------- */
  var ADDR_WORDS = /(^|\s)(số|so|sn|ngõ|ngo|ngách|ngach|hẻm|hem|kiệt|kiet|đường|duong|phố|pho|phường|phuong|xã|xa|quận|quan|huyện|huyen|tỉnh|tinh|tp|thành phố|thanh pho|thôn|thon|ấp|ap|tổ|to|khu|kđt|kdt|tòa|toa|tầng|tang|chung cư|chung cu|lô|lo|căn|can|p\.|q\.|x\.|hn|hcm)(\s|$|\.|,)/i;
  function parsePasted(text) {
    var t = String(text || '').replace(/\r/g, '').trim(); if (!t) return null;
    t = t.replace(/(họ\s*(và)?\s*tên|người\s*nhận|tên|sđt|số\s*điện\s*thoại|điện\s*thoại|phone|đt|địa\s*chỉ|dc|đc)\s*[:：\-]\s*/gi, '\n');
    var phone = '', m = t.match(/(?:\+?84|0)[\s.\-]?\d(?:[\s.\-]?\d){8,9}/);
    if (m) { phone = normPhone(m[0]); t = t.replace(m[0], '\n'); }
    t = t.replace(/\s+[-–|;]\s+/g, '\n');
    var parts = t.split(/\n+/).map(function (x) { var c = x.lastIndexOf(':'); if (c >= 0 && !/\d/.test(x.slice(0, c))) x = x.slice(c + 1); return x.replace(/^[\s,;.\-–|]+|[\s,;.\-–|]+$/g, ''); }).filter(Boolean);
    var name = '';
    if (parts.length > 1) {
      var idx = -1; parts.forEach(function (x, i) { if (idx < 0 && !/\d/.test(x) && x.split(/\s+/).length <= 5 && !ADDR_WORDS.test(x)) idx = i; });
      if (idx >= 0) name = parts.splice(idx, 1)[0].replace(/[\s,;.\-–|]+$/, '');
    } else if (parts.length === 1) {
      var mm = parts[0].match(/^([^\d,]{2,40}?)[,\s]+(?=(số|so|sn|\d|ngõ|ngo|thôn|ấp|tổ|khu|đường|phố))/i);
      if (mm && mm[1].split(/\s+/).length <= 5 && !ADDR_WORDS.test(mm[1])) { name = mm[1].trim(); parts[0] = parts[0].slice(mm[0].length); }
    }
    return { name: name, phone: phone, address: parts.join(', ').replace(/\s*,\s*,+/g, ',').trim() };
  }

  /* ---------- bảng chọn Tỉnh / Phường kiểu danh sách toàn màn hình ---------- */
  function openAreaPicker(initProv, onDone) {
    loadUnits().then(function (U) {
      var sh = document.createElement('div'); sh.className = 'ap'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
      sh.innerHTML = '<div class="ap-box"><div class="ap-head"><button type="button" class="icon-btn ap-back" aria-label="' + T('Quay lại') + '">' + ICON.left + '</button><b class="ap-title"></b><button type="button" class="icon-btn ap-x" aria-label="' + T('Đóng') + '">' + ICON.close + '</button></div>' +
        '<div class="ap-search"><input type="search" placeholder="' + T('🔍 Tìm nhanh (gõ không dấu cũng được)') + '" autocomplete="off"></div><ul class="ap-list"></ul></div>';
      document.body.appendChild(sh);
      var list = sh.querySelector('.ap-list'), q = sh.querySelector('input'), title = sh.querySelector('.ap-title'), prov = null;
      function close() { sh.remove(); }
      function render() {
        var k = nz(q.value).trim(), rows = prov ? prov.w : U.map(function (p) { return p.n; });
        var shown = rows.filter(function (r) { return !k || nz(r).indexOf(' ' + k) >= 0 || nz(prov ? wardCore(r) : r).indexOf(' ' + k) >= 0; });
        title.textContent = prov ? prov.n + ' › ' + T('Chọn Phường/Xã') : T('Chọn Tỉnh/Thành phố');
        sh.querySelector('.ap-back').style.visibility = prov ? 'visible' : 'hidden';
        list.innerHTML = shown.length ? shown.map(function (r) { return '<li><button type="button" data-v="' + esc(r) + '">' + esc(r) + '<span>›</span></button></li>'; }).join('') : '<li class="ap-empty">' + T('Không tìm thấy. Bạn thử gõ ngắn hơn nhé.') + '</li>';
        list.scrollTop = 0;
      }
      if (initProv) prov = U.filter(function (p) { return p.n === initProv; })[0] || null;
      render(); setTimeout(function () { q.focus(); }, 200);
      q.addEventListener('input', render);
      sh.addEventListener('click', function (e) {
        var b = e.target.closest('[data-v]');
        if (b) { var v = b.getAttribute('data-v'); if (!prov) { prov = U.filter(function (p) { return p.n === v; })[0]; q.value = ''; render(); q.focus(); } else { onDone(prov.n, v); close(); } return; }
        if (e.target.closest('.ap-back')) { prov = null; q.value = ''; render(); return; }
        if (e.target.closest('.ap-x') || e.target === sh) close();
      });
    });
  }

  /* ---------- form đặt hàng dùng chung (trang Thanh toán + khung Mua ngay) ---------- */
  function orderFieldsHTML() {
    var bank = CFG.bank, pm = payPref();
    // COD đứng đầu và là mặc định cho khách chưa từng chủ động chọn; khách đã tự chọn chuyển khoản lần trước thì giữ lựa chọn đó
    var pay = '<label class="pay-opt"><input type="radio" name="payment" value="cod"' + (pm === 'cod' ? ' checked' : '') + '><span><b>' + T('Thanh toán khi nhận hàng (COD)') + ' <i class="pay-tag">' + T('Phổ biến cho đơn đầu') + '</i></b><small>' + T('Nhận hàng, kiểm tra rồi trả tiền cho người giao') + '</small></span></label>' +
      (bank ? '<label class="pay-opt"><input type="radio" name="payment" value="bank"' + (pm === 'bank' ? ' checked' : '') + '><span><b>' + T('Chuyển khoản ngân hàng') + '</b><small>' + esc(bank.bank_name) + '</small>' +
        '<ol class="pay-steps"><li>' + T('Đặt đơn') + '</li><li>' + T('Nhận mã QR đúng số tiền') + '</li><li>' + T('Quét bằng app ngân hàng, MoMo hoặc ZaloPay') + '</li></ol></span></label>' : '') +
      '<p class="pay-note">' + T('Chỉ thanh toán đúng tổng tiền hiển thị, không có phí ẩn.') + '</p>';
    var chips = LANG === 'vi' ? [['Giao giờ hành chính'], ['Gọi trước khi giao'], ['Địa chỉ cũ: ', 'Địa chỉ cũ', 1]] : [[T('Giao giờ hành chính')], [T('Gọi trước khi giao')]]; // địa chỉ cũ (trước sáp nhập tỉnh) chỉ cần cho khách Việt
    return '<div class="of">' +
      '<div class="of-saved" hidden></div>' +
      '<div class="of-fields">' +
      '<div class="of-paste"><button type="button" class="of-paste-t">' + T('✨ Dán và nhập nhanh <small>(dán tên, số điện thoại, địa chỉ có sẵn từ Zalo, tin nhắn…)</small>') + '</button>' +
        '<div class="of-paste-b" hidden><textarea rows="3" placeholder="' + T('Ví dụ:&#10;Nguyễn Thị Lan 0912345678&#10;Số 12 Hải Âu 8, Gia Lâm, Hà Nội') + '"></textarea><button type="button" class="btn of-paste-go">' + T('Tự động điền') + '</button></div></div>' +
      '<label class="of-f">' + T('Họ và tên') + ' <em>*</em><input name="name" autocomplete="name" placeholder="' + T('Ví dụ: Nguyễn Thị Lan') + '"><small class="of-err"></small></label>' +
      '<label class="of-f">' + T('Số điện thoại') + ' <em>*</em><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="' + T('Ví dụ: 0912 345 678') + '"><small class="of-err"></small></label>' +
      '<div class="of-f"><span class="of-lbl">' + T('Địa chỉ nhận hàng') + ' <em>*</em></span>' +
        '<div class="of-type" role="radiogroup" aria-label="' + T('Loại địa chỉ') + '"><label><input type="radio" name="addr_type" value="home" checked><span>🏠 ' + T('Nhà riêng') + '</span></label><label><input type="radio" name="addr_type" value="office"><span>🏢 ' + T('Văn phòng') + '</span></label></div>' +
        '<textarea name="address" rows="2" autocomplete="street-address" placeholder="' + T('Số nhà, tên đường, phường/xã, tỉnh/thành&#10;Ví dụ: Số 12 Hải Âu 8, Xã Gia Lâm, Hà Nội') + '"></textarea>' +
        '<button type="button" class="of-area"><span class="of-area-l">' + T('Tỉnh/Thành phố và Phường/Xã') + '</span><span class="of-area-v">' + T('Chọn hoặc để web tự nhận diện') + '</span><span class="of-area-c">›</span></button>' +
        '<div class="of-detect" aria-live="polite"></div>' +
        '<small class="of-err"></small></div>' +
      '</div>' +
      '<div class="of-f"><span class="of-lbl">' + T('Ghi chú') + ' <span class="muted">' + T('(không bắt buộc)') + '</span></span>' +
        '<div class="of-chips">' + chips.map(function (c) { return '<button type="button" data-chip="' + esc(c[0]) + '"' + (c[2] ? ' data-focus="1"' : '') + '>' + esc(c[1] || c[0]) + '</button>'; }).join('') + '</div>' +
        '<textarea name="note" rows="2" placeholder="' + T('Yêu cầu thêm khi giao hàng…') + '"></textarea></div>' +
      '<input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="of-f"><span class="of-lbl">' + T('Thanh toán||payment') + '</span><div class="pay-opts">' + pay + '</div></div>' +
      '<label class="of-save"><input type="checkbox" name="remember" checked> ' + T('Lưu thông tin cho lần mua sau') + '</label>' +
      '<label class="of-save of-mk"><input type="checkbox" name="marketing"><span>' + T('🎁 Nhắc tôi khi sắp hết sản phẩm và gửi ưu đãi riêng') + '<small>' + T('Qua Zalo, điện thoại, Facebook. Muốn dừng lúc nào chỉ cần nhắn 1 câu.') + '</small></span></label>' + // không tích sẵn: Luật 91/2025, ô tích sẵn không tính là đồng ý (28/11/2026)
      '</div>';
  }
  /* phương thức thanh toán: chỉ lưu khi khách TỰ bấm chọn (tdl_pay); chưa từng chọn → COD */
  function payPref() { var v = load('tdl_pay', null); return (v === 'bank' && CFG.bank) ? 'bank' : 'cod'; }
  /* 🧧 Giỏ có set quà Tết (slug set-qua-tet-*): ô "Quà Tết" ngay trong bước đặt hàng: lời trên thiệp (lấy sẵn từ /qua-tet/), số của người tặng để gọi xác nhận. Ghi vào đầu ô ghi chú của đơn (30/12/2026) */
  function giftBox(root, ctx) {
    var its = ctx.items ? ctx.items() : []; if (LANG !== 'vi' || !its.some(function (i) { return /^set-qua-tet-/.test(i.slug || ''); })) return null;
    var pay = root.querySelector('.pay-opts'), at = pay ? pay.closest('.of-f') : null; if (!at) return null;
    var w = load('tdl_qtet_thiep', {}) || {}, b = document.createElement('div'); b.className = 'of-f of-tet';
    b.innerHTML = '<span class="of-lbl">🧧 Quà Tết</span><p>Gửi thẳng tới nhà người thân: điền tên, số điện thoại, địa chỉ của người nhận ở trên, và chọn <b>chuyển khoản</b> để người nhận không phải trả tiền.</p>' +
      '<label>Lời viết trên thiệp<textarea name="tet_wish" rows="3" maxlength="240" placeholder="Ví dụ: Bố mẹ ơi, mỗi sáng bố mẹ pha một ly nhé."></textarea></label><label>Ký tên<input name="tet_ky" maxlength="60" placeholder="Ví dụ: Con gái của bố mẹ, Hà"></label>' +
      '<label data-tet-phone>Số điện thoại của anh chị <em>*</em><input name="tet_phone" type="tel" inputmode="tel" maxlength="16" placeholder="Ví dụ: 0912 345 678" aria-describedby="tetPhoneErr"><small class="of-tet-why">Bên em gọi xác nhận với anh chị, không gọi người nhận.</small><small class="of-err" id="tetPhoneErr" role="alert"></small></label>' +
      '<label class="of-tet-ck"><input name="tet_self" type="checkbox"> Tôi tự nhận hàng, cứ gọi số ở trên</label><label class="of-tet-ck"><input name="tet_hoi" type="checkbox"> Sau 7 ngày, gọi hỏi người nhận dùng có hợp không</label>';
    at.parentNode.insertBefore(b, at);
    var el = function (n) { return b.querySelector('[name=' + n + ']'); }; el('tet_wish').value = w.t || ''; el('tet_ky').value = w.k || '';
    b.addEventListener('input', function () { save('tdl_qtet_thiep', { w: w.w, t: el('tet_wish').value, k: el('tet_ky').value }); });
    /* 30/12/2026 (anh Sơn): bắt buộc số của người tặng để không gọi nhầm người nhận; khách tự nhận hàng thì đánh dấu 1 ô là xong */
    var self = el('tet_self'), pEl = el('tet_phone'), pErr = b.querySelector('.of-err'), has = function () { return ctx.items().some(function (i) { return /^set-qua-tet-/.test(i.slug || ''); }); };
    var say = function (m) { pErr.textContent = m; pEl.classList.toggle('invalid', !!m); if (m) pEl.setAttribute('aria-invalid', 'true'); else pEl.removeAttribute('aria-invalid'); };
    pEl.addEventListener('input', function () { if (pErr.textContent) say(''); });
    self.addEventListener('change', function () { b.querySelector('[data-tet-phone]').hidden = self.checked; say(''); });
    return { check: function () { // → ô cần sửa, null = đủ
      if (!has() || self.checked) { say(''); return null; }
      var v = pEl.value.trim(), m = !v ? 'Anh chị ghi số của mình giúp nhé, để bên em gọi anh chị, không gọi người nhận.' : normPhone(v) ? '' : 'Số này chưa đúng. Số điện thoại cần đủ 10 số, ví dụ 0912 345 678.';
      say(m); return m ? pEl : null;
    }, note: function () { // → đoạn ghi chú cho kho và người gọi xác nhận
      if (!has()) return '';
      var c = function (n) { return el(n).value.split(/\s+/).join(' ').trim(); }, t = c('tet_wish'), k = c('tet_ky'), ph = self.checked ? '' : normPhone(c('tet_phone')); if (ph === normPhone((root.querySelector('[name=phone]') || {}).value)) ph = '';
      return [t ? '💌 THIỆP: “' + t + '”' + (k ? ' (ký: ' + k + ')' : '') : (k ? '💌 THIỆP ký tên: ' + k : ''), ph ? '🧧 Người tặng: ' + ph + ', gọi xác nhận số này trước, đừng gọi người nhận' : '🧧 Khách tự nhận hàng, gọi số trên đơn', el('tet_hoi').checked ? '📞 Sau 7 ngày hỏi thăm người nhận' : ''].filter(Boolean).join(' · ');
    } };
  }
  function mountOrderForm(root, ctx) {
    root.querySelector('[data-order-fields]').innerHTML = orderFieldsHTML();
    ctx = ctx || {};
    var gift = giftBox(root, ctx);
    var payEv = function () { var its = ctx.items ? ctx.items() : []; return { currency: 'VND', value: orderTotal(its), checkout_type: ctx.type || '', items: its.map(function (i) { return gaItem(i.slug, i.vi, i.qty); }).filter(Boolean) }; };
    var pv = payEv(); pv.payment_type = payPref(); pv.default_source = load('tdl_pay', null) ? 'saved_choice' : 'default_cod'; track('payment_method_view', pv);
    $$('[name=payment]', root).forEach(function (r) {
      r.addEventListener('change', function () { if (!r.checked) return; save('tdl_pay', r.value); var e = payEv(); e.payment_type = r.value; track('payment_method_change', e); });
    });
    var f = root.querySelector('form') || root, el = function (n) { return f.querySelector('[name=' + n + ']'); };
    var det = root.querySelector('.of-detect'), areaBtn = root.querySelector('.of-area'), areaV = root.querySelector('.of-area-v');
    var fields = root.querySelector('.of-fields'), savedBox = root.querySelector('.of-saved');
    var state = { province: '', ward: '', manual: false, auto: null, picked: false };
    function renderArea() {
      areaBtn.classList.toggle('set', !!(state.province && state.ward));
      areaBtn.classList.toggle('need', !!(state.province && !state.ward) || (!state.province && el('address').value.trim().length >= 8));
      areaV.innerHTML = state.province ? esc(state.province) + '<br>' + (state.ward ? esc(state.ward) : '<i>' + T('Chọn Phường/Xã') + '</i>') : T('Chọn hoặc để web tự nhận diện');
      var r = state.auto;
      if (state.picked) { var chk = detectAddress(el('address').value); if (chk && chk.province && chk.province !== state.province) { det.innerHTML = '<span class="warn">' + TF('⚠ Khu vực đã chọn (<b>{0}</b>) khác với tỉnh trong địa chỉ (<b>{1}</b>). Bạn kiểm tra lại giúp nhé.', esc(state.province), esc(chk.province)) + '</span>'; return; } }
      if (!state.manual && r && r.province && r.ward && !r.sure) det.innerHTML = '<span class="warn">' + TF('Web đoán là <b>{0}</b>. Nếu chưa đúng, bấm vào ô trên để chọn lại.', esc(r.ward)) + '</span>';
      else if (!state.manual && r && r.oldProvince) det.innerHTML = '<span class="warn">' + TF('Tên tỉnh cũ đã được đổi sang tên mới sau sáp nhập: <b>{0}</b>', esc(r.province)) + (state.ward ? '' : T('. Bạn bấm ô trên để chọn Phường/Xã.')) + '</span>';
      else if (state.province && state.ward) det.innerHTML = '<span class="ok">' + T('✓ Đã nhận diện đúng khu vực giao hàng') + '</span>';
      else det.innerHTML = '';
    }
    function applyAuto() {
      if (state.manual) return;
      var r = detectAddress(el('address').value); state.auto = r;
      state.province = r && r.province || ''; state.ward = r && r.ward || '';
      renderArea();
    }
    function setArea(p, w) { state.manual = true; state.picked = true; state.province = p; state.ward = w; state.auto = null; renderArea(); err('address', ''); }
    function showFields(on) { fields.hidden = !on; savedBox.hidden = on; }
    loadUnits().then(function () {
      var sv = load('tdl_customer', null);
      if (sv && sv.name && sv.phone && sv.address) {
        ['name', 'phone', 'address'].forEach(function (k) { el(k).value = sv[k] || ''; });
        if (sv.addr_type) { var rr = f.querySelector('[name=addr_type][value=' + sv.addr_type + ']'); if (rr) rr.checked = true; }
        state.province = sv.province || ''; state.ward = sv.ward || ''; state.manual = !!sv.manual || !!(sv.province && sv.ward);
        if (!state.province || !state.ward) { state.manual = false; applyAuto(); }
        renderArea();
        if (state.province && state.ward) {
          savedBox.innerHTML = '<div class="of-card"><div class="of-card-h"><b>📍 ' + T('Giao đến') + '</b><button type="button" class="of-change">' + T('Thay đổi') + '</button></div>' +
            '<p><b>' + esc(sv.name) + '</b> · ' + esc(sv.phone.replace(/(\d{4})(\d{3})(\d+)/, '$1 $2 $3')) + '</p><p>' + (sv.addr_type === 'office' ? '🏢 ' : '🏠 ') + esc(sv.address) + '<br><span class="muted">' + esc(state.ward) + ', ' + esc(state.province) + '</span></p></div>';
          showFields(false);
        }
      }
    });
    var t; el('address').addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { state.manual = false; state.picked = false; applyAuto(); }, 350); });
    areaBtn.addEventListener('click', function () { openAreaPicker(state.province, setArea); });
    root.addEventListener('click', function (e) {
      if (e.target.closest('.of-change')) { showFields(true); el('name').focus(); return; }
      if (e.target.closest('.of-paste-t')) { var pb = root.querySelector('.of-paste-b'); pb.hidden = !pb.hidden; if (!pb.hidden) pb.querySelector('textarea').focus(); return; }
      if (e.target.closest('.of-paste-go')) {
        var r = parsePasted(root.querySelector('.of-paste-b textarea').value); if (!r) return;
        if (r.name) el('name').value = r.name; if (r.phone) el('phone').value = r.phone; if (r.address) el('address').value = r.address;
        state.manual = false; state.picked = false; applyAuto(); root.querySelector('.of-paste-b').hidden = true;
        track('paste_fill', {}); toast(T('Đã điền sẵn – bạn kiểm tra lại giúp nhé'), 'ok'); (r.name ? el('phone') : el('name')).scrollIntoView({ block: 'center', behavior: 'smooth' }); return;
      }
      var c = e.target.closest('[data-chip]'); if (!c) return;
      var n = el('note'), txt = c.getAttribute('data-chip');
      if (c.getAttribute('data-focus')) { if (n.value.indexOf(txt.trim()) < 0) n.value = (n.value.trim() ? n.value.trim() + '. ' : '') + txt; n.focus(); var at = n.value.indexOf(txt.trim()) + txt.length; n.setSelectionRange(at, at); return; }
      if (n.value.indexOf(txt) >= 0) { n.value = n.value.replace(new RegExp('(\\.\\s*)?' + txt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), '').replace(/^\.\s*/, '').trim(); c.classList.remove('on'); }
      else { n.value = (n.value.trim() ? n.value.trim() + '. ' : '') + txt; c.classList.add('on'); }
    });
    function err(name, msg) { var box = el(name).closest('.of-f').querySelector('.of-err'); box.textContent = msg || ''; el(name).classList.toggle('invalid', !!msg); }
    return {
      collect: function () {
        var ok = true, first = null;
        var name = el('name').value.trim(), phone = normPhone(el('phone').value), addr = el('address').value.trim();
        err('name', name.length < 2 ? T('Bạn nhập giúp họ tên người nhận nhé') : ''); if (name.length < 2) { ok = false; first = first || el('name'); }
        err('phone', !phone ? T('Số điện thoại cần đủ 10 số (ví dụ 0912 345 678), bạn kiểm tra lại giúp nhé') : ''); if (!phone) { ok = false; first = first || el('phone'); }
        var addrMsg = addr.length < 6 ? T('Bạn nhập giúp số nhà, tên đường và khu vực nhé') : (!state.province || !state.ward ? T('Bạn bấm ô "Tỉnh/Thành phố và Phường/Xã" để chọn khu vực giao hàng nhé') : '');
        err('address', addrMsg); if (addrMsg) { ok = false; first = first || (addr.length < 6 ? el('address') : areaBtn); renderArea(); }
        var gBad = gift ? gift.check() : null; if (gBad && ok) { gBad.focus(); gBad.scrollIntoView({ block: 'center', behavior: 'smooth' }); return null; }
        if (!ok) { showFields(true); if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return null; }
        if (el('website').value) return null;
        var type = (f.querySelector('[name=addr_type]:checked') || {}).value || 'home';
        var note = el('note').value.replace(/Địa chỉ cũ:\s*(?=\.|$)/g, '').replace(/(\.\s*){2,}/g, '. ').replace(/^[\s.]+|[\s.]+$/g, '').trim(); if (state.picked || (!state.manual && state.auto && !state.auto.sure)) note = '⚠ Kiểm tra địa chỉ (phường/xã khách tự chọn hoặc web đoán). ' + note;
        if (LANG !== 'vi') note = '🌐 Khách đặt từ web ' + (LANG === 'en' ? 'tiếng Anh' : LANG.toUpperCase()) + ' – tư vấn bằng ngôn ngữ này. ' + note; // ghi chú cho nhân sự: luôn tiếng Việt
        var gn = gift ? gift.note() : ''; if (gn) note = gn + (note.trim() ? ' · ' + note.trim() : '');
        var c = { name: name, phone: phone, email: '', province: state.province, district: state.ward, address: '[' + (type === 'office' ? 'Văn phòng' : 'Nhà riêng') + '] ' + addr, note: note.trim(), addr_type: type };
        if (el('remember').checked) save('tdl_customer', { name: name, phone: phone, address: addr, province: state.province, ward: state.ward, addr_type: type, manual: true });
        else { try { localStorage.removeItem('tdl_customer'); } catch (e) { } }
        return { customer: c, payment: (f.querySelector('[name=payment]:checked') || {}).value || 'cod', marketing: !!(el('marketing') && el('marketing').checked) };
      }
    };
  }
  /** dòng hũ lẻ đã áp giá gói → tách thành dòng gói + dòng lẻ còn dư: máy chủ tính theo tên quy cách, kho thấy đúng số hũ */
  function splitAuto(items) {
    return items.reduce(function (a, i) {
      var c = BY[i.slug] ? lineCalc(BY[i.slug], i.vi, i.qty) : null; if (!c || !c.sets) return a.concat(i);
      return a.concat(itemLine(i.slug, BY[i.slug].auto, c.sets), c.rest ? itemLine(i.slug, i.vi, c.rest) : []);
    }, []);
  }
  function placeOrder(items, data, btn, msg, onSent) {
    items = splitAuto(items);
    var t = coTotals(items), sub = t.sub, d = new Date();
    var id = 'TDL' + String(d.getFullYear()).slice(2) + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + Math.floor(1000 + Math.random() * 9000);
    // gửi tên tiếng Việt (name_vi) để CRM nhận đúng sản phẩm / chu kỳ dùng dù khách đặt ở bản ngôn ngữ khác
    var clean = items.map(function (i) { var b = BY[i.slug] || {}; return { slug: i.slug, name: i.name_vi || i.name, variant: i.variant_vi || i.variant, qty: i.qty, price: i.price, subtotal: i.subtotal, days: b.days || undefined }; });
    var src = sourceLabel();
    var order = { type: 'order', id: id, created: d.toISOString(), customer: data.customer, payment: data.payment, items: clean, subtotal: sub, shipping: t.fee, total: t.total, voucher: t.on ? VC.code : '', discount: t.off, page: location.href, marketing_consent: !!data.marketing, source: src.last, first_source: src.first, post: (function () { var p = load('tdl_post', null); return p && Date.now() - p.t < 7 * 864e5 ? p.s : ''; })(), ref: refCode(), bv: (function () { var b = load('tdl_bv', null); return b && b.r === refCode() && Date.now() - b.t < 30 * 864e5 ? b.b : ''; })(), ref_at: refCode() ? (function (r) { return Math.max(r.a || r.t || 0, Date.now() - 30 * 864e5); })(load('tdl_ref', null) || {}) : 0 }; // ref_at: lần đầu khách bấm link, tối đa 30 ngày trước (CTV không được tính khách đã là khách hỏi của sale trước lúc này)
    var label = btn.innerHTML; btn.disabled = true; btn.textContent = T('Đang gửi đơn hàng…');
    send(order).then(function (r) { order.sent = r.sent; if (r.id) order.id = r.id; if (r.total) order.total = r.total; if (r.dd) order.dd = r.dd; if (r.qt) order.qt = r.qt; if (LANG !== 'vi') order.view = items.map(function (i) { return { name: i.name, variant: i.variant }; }); save('tdl_last_order', order); if (order.voucher) vcClear(2); if (onSent) onSent(); location.href = U('/dat-hang-thanh-cong/') + '?id=' + id; })
      .catch(function (e) {
        btn.disabled = false; btn.innerHTML = label; msg.className = 'form-msg err';
        if (e && e.voucher) { track('voucher_fail', { coupon: order.voucher, reason: e.message, at: 'dat_hang' }); vcClear(2); vcUi.open = true; vcUi.draft = order.voucher; vcUi.msg = e.message; vcUi.err = true; vcRedraw(); msg.textContent = '🎟 ' + e.message + T(' Đã bỏ mã, bạn xem lại tổng tiền rồi bấm Đặt hàng lại nhé.'); return; }
        msg.textContent = TF('Chưa gửi được đơn do mạng chập chờn. Bạn bấm lại giúp, hoặc gọi {0} để đặt nhé.', CFG.hotline);
      });
  }
  function itemLine(slug, vi, qty) { var p = BY[slug], v = (vi >= 0 && p.variants[vi]) ? p.variants[vi] : null, u = v ? v.price : p.price; return { slug: slug, vi: vi, name: p.name, variant: v ? v.name : (p.unit || ''), name_vi: p.name_vi, variant_vi: v ? v.name_vi : p.unit_vi, qty: qty, price: u, subtotal: lineCalc(p, vi, qty).total, img: p.img }; }
  function summaryHTML(items, skipFirst, removable) {
    var t = coTotals(items), sub = t.sub, sh = t.sh;
    return items.map(function (i, k) { if (skipFirst && k === 0) return ''; return '<div class="co-item"><img src="' + i.img + '" alt=""><div><b>' + esc(i.name) + '</b><small>' + esc(i.variant) + ' × ' + i.qty + '</small>' + autoNote(i.slug, i.vi, i.qty) + '</div><span class="ct-sub">' + money(i.subtotal) + (removable && k > 0 ? ' <button type="button" class="co-rm" data-rmx="' + k + '" aria-label="' + T('Bỏ') + '">✕</button>' : '') + '</span></div>'; }).join('') +
      '<div class="co-sum"><div><span>' + T('Tạm tính') + '</span><b>' + money(sub) + '</b></div><div><span>' + T('Phí vận chuyển') + '</span><b' + (t.fee ? '' : ' class="free"') + '>' + (sh.fee && !t.fee ? '<del>' + money(sh.fee) + '</del> ' + T('Miễn phí') : sh.label) + '</b></div>' + freeShipHint(sub, items) + vcHTML(t) + '<div class="co-total"><span>' + T('Tổng thanh toán') + '</span><b>' + money(t.total) + '</b></div></div>';
  }
  function orderTotal(items) { return coTotals(items).total; }
  /* ---------- mã ưu đãi (gửi riêng khách cũ, đối tác): dòng chữ nhỏ "Có mã ưu đãi?" dưới phí ship, hoặc link ?uudai=MÃ → web nhớ mã, tự áp dụng lúc thanh toán.
     Freeship tính theo tạm tính TRƯỚC khi giảm; mỗi đơn 1 mã. Máy chủ kiểm tra lại + tự tính tiền giảm lúc chốt đơn (api/src/voucher.js) */
  var VC = load('tdl_vc', null), vcUi = { open: false, msg: '', err: false, draft: '', busy: false }, vcCtx = null;
  function vcCode(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'D').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 30); }
  function coTotals(items) {
    var sub = items.reduce(function (s, i) { return s + i.subtotal; }, 0), sh = shipInfo(sub, items), on = !!(VC && !(VC.min_sub && sub < VC.min_sub)), off = 0;
    var base = VC ? sub - items.reduce(function (s, i) { return s + (vcSkipped(i.slug) ? i.subtotal : 0); }, 0) : sub, none = !!(on && VC.kind !== 'ship' && base <= 0 && sub > 0); if (none) on = false; // 🚫 sản phẩm không áp dụng mã (CRM → Mã ưu đãi)
    if (on && VC.kind === 'percent') { off = Math.floor(base * VC.value / 100 / 1000) * 1000; if (VC.max_off) off = Math.min(off, VC.max_off); }
    else if (on && VC.kind === 'amount') off = Math.round(VC.value);
    off = Math.min(off, base);
    var fee = on && VC.kind === 'ship' ? 0 : sh.fee;
    return { sub: sub, sh: sh, on: on, none: none, part: on && VC.kind !== 'ship' && base < sub, off: off, fee: fee, total: sub - off + fee };
  }
  function vcSkipped(slug) { return !!(VC && VC.skip && VC.skip.indexOf(slug) >= 0); }
  function vcSkipNames() { return ((VC && VC.skip) || []).map(function (s) { return BY[s] ? BY[s].name : ''; }).filter(Boolean).join(', '); }
  function vcHTML(t) {
    var msg = vcUi.msg ? '<small class="vc-msg' + (vcUi.err ? ' err' : '') + '">' + esc(vcUi.msg) + '</small>' : '';
    if (VC) return '<div class="vc-row"><span>🎟 ' + T('Mã') + ' <b>' + esc(VC.code) + '</b> <button type="button" class="vc-rm" data-vc-rm>' + T('Bỏ mã') + '</button></span>' +
      (t.on ? '<b class="free">' + (VC.kind === 'ship' ? T('Miễn phí ship') : '−' + money(t.off)) + '</b>' : '<small class="vc-low">' + (t.none ? TF('Không áp dụng cho {0}', esc(vcSkipNames())) : TF('Áp dụng cho đơn từ {0}', money(VC.min_sub))) + '</small>') + '</div>' + (t.part ? '<div class="vc-row"><small class="vc-low">' + TF('Không áp dụng cho {0}', esc(vcSkipNames())) + '</small></div>' : '');
    if (!vcUi.open) return '<div class="vc-box"><button type="button" class="vc-open" data-vc-open>' + T('Có mã ưu đãi / người giới thiệu?') + '</button></div>';
    return '<div class="vc-box"><div class="vc-in"><input type="text" data-vc-in value="' + esc(vcUi.draft) + '" placeholder="' + T('Mã ưu đãi hoặc SĐT người giới thiệu') + '" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" aria-label="' + T('Mã ưu đãi') + '">' +
      '<button type="button" class="btn vc-go" data-vc-apply' + (vcUi.busy ? ' disabled' : '') + '>' + (vcUi.busy ? T('Đang kiểm tra…') : T('Áp dụng')) + '</button></div>' + msg + '</div>';
  }
  function vcClear(w) { var k = load('tdl_rvc', null); if (k && k.c && VC && VC.code === k.c) { k.off = w || 1; save('tdl_rvc', k); } VC = null; try { localStorage.removeItem('tdl_vc'); localStorage.removeItem('tdl_vc_code'); } catch (e) { } }
  function vcRedraw(focus) { if (!vcCtx || !document.body.contains(vcCtx.root)) return; vcCtx.refresh(); if (focus) { var i = vcCtx.root.querySelector('[data-vc-in]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }
  /** form đặt hàng gọi khi mở: nhớ chỗ vẽ lại; có mã từ link (?uudai=) thì tự kiểm tra */
  function vcMount(root, items, refresh) {
    vcCtx = { root: root, items: items, refresh: refresh }; vcUi.msg = ''; vcUi.busy = false;
    var p = load('tdl_vc_code', ''); if (p && (!VC || VC.code !== p)) vcApply(p, true);
    else if (!p && !VC) refVoucher(function (c) { if (c && !VC && vcCtx && vcCtx.root === root) vcApply(c, true); }); // khách vào từ link CTV: lần trước chưa lấy được mã (mạng chậm) hoặc đơn chưa đủ điều kiện thì thử lại
  }
  function vcApply(code, auto) {
    code = vcCode(code); vcUi.draft = code;
    if (!code) { vcUi.msg = T('Bạn nhập mã ưu đãi giúp nhé.'); vcUi.err = true; vcRedraw(true); return; }
    if (!CFG.endpoint || !vcCtx) return;
    var root = vcCtx.root, sub = vcCtx.items().reduce(function (s, i) { return s + i.subtotal; }, 0), ph = root.querySelector('[name=phone]');
    var phone = normPhone(ph && ph.value) || ((load('tdl_customer', null) || {}).phone) || '';
    vcUi.busy = true; vcUi.open = true; vcUi.msg = ''; vcRedraw();
    fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'voucher', code: code, subtotal: sub, phone: phone, items: vcCtx.items().map(function (i) { return { slug: i.slug, subtotal: i.subtotal }; }) }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        vcUi.busy = false; try { localStorage.removeItem('tdl_vc_code'); } catch (e) { }
        if (j && j.ref && !refCode()) save('tdl_ref', { r: j.ref, t: Date.now() }); // mã của CTV: khách thuộc CTV cả khi đơn chưa đủ điều kiện giảm
        var v = j && (j.ok ? j : j.low);
        if (v) { VC = { code: v.code, kind: v.kind, value: +v.value || 0, max_off: +v.max_off || 0, min_sub: +v.min_sub || 0, phone: !!v.phone, skip: Array.isArray(v.skip) ? v.skip : [] }; save('tdl_vc', VC); vcUi.open = false; vcUi.msg = ''; track('voucher_apply', { coupon: v.code, auto: auto ? 1 : 0 }); if (j.ok) toast(TF('🎟 Đã áp dụng mã {0}', v.code), 'ok'); }
        else { if (auto && j && !j.ref) rvOff(code, 2); vcUi.msg = (j && j.error) || T('Chưa kiểm tra được mã, bạn thử lại nhé.'); vcUi.err = true; track('voucher_fail', { coupon: code, reason: vcUi.msg, at: auto ? 'link' : 'nhap' }); }
        vcRedraw(!v && !auto);
      }, function () { vcUi.busy = false; vcUi.msg = T('Mạng chập chờn, bạn bấm Áp dụng lại nhé.'); vcUi.err = true; vcRedraw(); });
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-vc-open]')) { vcUi.open = true; vcRedraw(true); return; }
    if (e.target.closest('[data-vc-apply]')) { var i = vcCtx && vcCtx.root.querySelector('[data-vc-in]'); vcApply(i ? i.value : ''); return; }
    if (e.target.closest('[data-vc-rm]')) { vcClear(); vcUi.open = false; vcUi.msg = ''; vcUi.draft = ''; vcRedraw(); }
  });
  document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('[data-vc-in]')) vcUi.draft = e.target.value; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-vc-in]')) { e.preventDefault(); vcApply(e.target.value); } }); // Enter không gửi đơn
  /** 🔗 28/12/2026: link ?ref= của CTV tự mang mã giảm của CTV đó (api partner.js refVoucher) → CTV chỉ cần gửi 1 link. Link sale không có mã → ''.
      Nhớ ở tdl_rvc {r: ref, c: mã, t, off}: off 1 = khách bấm Bỏ mã, 2 = đã dùng / không đủ điều kiện (khách cũ) → không tự áp dụng nữa. Khách đang có mã khác thì giữ mã đó. */
  function rvOff(c, w) { var k = load('tdl_rvc', null); if (k && k.c === c) { k.off = w; save('tdl_rvc', k); } }
  function refVoucher(cb) {
    var r = refCode(), k = load('tdl_rvc', null); if (!r || !CFG.endpoint) return cb('');
    if (k && k.r === r && (k.c || Date.now() - k.t < 864e5)) return cb(k.off ? '' : k.c);
    fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'ref_vc', ref: r }) }).then(function (z) { return z.json(); }).then(function (j) { if (!j || !j.ok) return cb(''); save('tdl_rvc', { r: r, c: vcCode(j.code), t: Date.now(), off: 0 }); cb(vcCode(j.code)); }, function () { cb(''); });
  }
  /** link ?uudai=MÃ (nhân sự gửi qua Zalo): nhớ mã, xoá khỏi thanh địa chỉ để khách không vô tình chia sẻ */
  function initVoucherLink() {
    var c = vcCode(qs('uudai'));
    if (!c) { if (!qs('ref')) return; var k = load('tdl_rvc', null); if (k && k.off === 1) { k.off = 0; save('tdl_rvc', k); } // bấm lại link = muốn dùng lại ưu đãi đã bỏ
      refVoucher(function (c) { if (!c || VC || load('tdl_vc_code', '')) return; save('tdl_vc_code', c); toast(TF('🎟 Đã lưu mã ưu đãi {0} – tự áp dụng khi bạn đặt hàng', c), 'ok'); }); return; }
    save('tdl_vc_code', c);
    try { var u = new URL(location.href); u.searchParams.delete('uudai'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { }
    setTimeout(function () { toast(TF('🎟 Đã lưu mã ưu đãi {0} – tự áp dụng khi bạn đặt hàng', c), 'ok'); }, 600);
  }
  /** mã ưu đãi chào mừng (khung .wvc, build.py wvc_box) trong màn hình đã nhận quà / vào nhóm Zalo.
      Khách đã để số → lưu mã vào tdl_vc_code để tự áp dụng khi đặt hàng (1 lần/máy, không đè mã khác khách đang có) */
  function grantWvc() {
    var boxes = $$('[data-wvc]'); if (!boxes.length) return;
    var c = boxes[0].getAttribute('data-wvc');
    if (!load('tdl_wvc', null)) {
      save('tdl_wvc', { t: Date.now() });
      if (!load('tdl_vc_code', '') && !load('tdl_vc', null)) save('tdl_vc_code', c);
      track('welcome_voucher', { coupon: c });
    }
    boxes.forEach(function (b) { b.hidden = false; });
  }
  function initCheckout() {
    var form = $('#checkoutForm'); if (!form) return;
    if (!cart.length) { location.replace(U('/gio-hang/')); return; }
    var items = function () { return cart.map(function (it) { return itemLine(it.slug, it.vi, it.qty); }); };
    function refresh() { $('#coItems').innerHTML = summaryHTML(items()); $('#coUpsell').innerHTML = upsellHTML(items()); $('#placeOrder').innerHTML = '✅ ' + T('Đặt hàng') + ' – ' + money(orderTotal(items())); }
    refresh();
    track('begin_checkout', { currency: 'VND', value: cartTotal(), items: cart.map(function (it) { return gaItem(it.slug, it.vi, it.qty); }), checkout_type: 'gio_hang' });
    $('#coUpsell').addEventListener('click', function (e) { var b = e.target.closest('[data-up]'); if (!b) return; var v = b.getAttribute('data-up').split('|'); if (addToCart(v[0], 1, +v[1])) { var gi = gaItem(v[0], +v[1], 1); track('upsell_add', { currency: 'VND', value: gi ? gi.price : 0, quantity: 1, location: 'thanh_toan', reason: b.getAttribute('data-reason') || '', items: gi ? [gi] : [] }); } toast(T('Đã thêm vào đơn hàng'), 'ok'); refresh(); });
    var of = mountOrderForm(form, { items: items, type: 'gio_hang' }); vcMount(form, items, refresh);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var msg = $('.form-msg', form); msg.className = 'form-msg'; msg.textContent = '';
      var data = of.collect(); if (!data) return;
      placeOrder(items(), data, $('#placeOrder'), msg, function () { cart = []; saveCart(); });
    });
  }
  /* khung "Chọn loại" (thẻ sản phẩm có nhiều loại): chọn loại + số lượng rồi thêm vào giỏ ngay, không phải sang trang chi tiết */
  function openPick(slug) {
    var p = BY[slug]; if (!p) return;
    if (!(p.variants && p.variants.length)) { location.href = p.url; return; }
    var vi = p.vdef || 0, opener = document.activeElement;
    var pkBest = -1, pkD = 0; p.variants.forEach(function (v, i) { var d = v.units >= 2 && v.price ? offPct(v) : 0; if (d > pkD) { pkD = d; pkBest = i; } });
    var m = document.createElement('div'); m.className = 'qo pk'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', T('Chọn loại'));
    m.innerHTML = '<div class="qo-box"><div class="qo-head"><b>' + T('Chọn loại') + '</b><button type="button" class="icon-btn qo-x" aria-label="' + T('Đóng') + '">' + ICON.close + '</button></div>' +
      '<div class="qo-prod"><img src="' + p.img + '" alt=""><div><b>' + esc(p.name) + '</b><small class="qo-var"></small></div></div>' +
      '<div class="pk-opts" role="radiogroup" aria-label="' + T('Chọn loại') + '">' + p.variants.map(function (v, i) {
        var d = v.units >= 2 ? offPct(v) : 0, sv = (v.regular_price || 0) - v.price; // quy luật 100: từ 100.000đ ghi số tiền tiết kiệm
        return '<label class="pk-opt"><input type="radio" name="pk" value="' + i + '"' + (i === vi ? ' checked' : '') + '><span class="pk-n">' + esc(v.name) + (i === pkBest ? ' <em class="v-best">' + T('Lợi nhất') + '</em>' : '') + (v.units >= 2 && v.price ? '<small>≈ ' + money(Math.round(v.price / v.units / 1000) * 1000).replace(' ₫', 'đ') + '/' + (LANG === 'vi' ? unitWordOf(p) : 'unit') + (d ? ' · <b>' + (v.price >= 100000 && sv > 0 ? TF('tiết kiệm {0}', money(sv).replace(' ₫', 'đ')) : '-' + d + '%') + '</b>' : '') + '</small>' : '') + '</span><span class="pk-p">' + (v.price != null ? money(v.price) : '') + (v.regular_price && v.regular_price > v.price ? ' <s>' + money(v.regular_price) + '</s>' : '') + '</span></label>';
      }).join('') + '</div>' +
      '<div class="qo-qty"><span>' + T('Số lượng') + '</span><div class="qty"><button type="button" data-q="-1" aria-label="' + T('Giảm số lượng') + '">−</button><input type="number" min="1" max="99" value="1" aria-label="' + T('Số lượng') + '"><button type="button" data-q="1" aria-label="' + T('Tăng số lượng') + '">+</button></div></div>' +
      '<div class="pk-acts"><button type="button" class="btn btn-lg pk-add">' + ICON.cart + ' ' + T('Thêm vào giỏ') + '</button><button type="button" class="btn btn-lg btn-outline pk-buy">' + T('Mua ngay') + '</button></div>' +
      '<p class="pk-more"><a href="' + p.url + '">' + T('Xem chi tiết') + ' →</a></p></div>';
    document.body.appendChild(m); lock(true);
    var qIn = m.querySelector('.qo-qty input'), qty = function () { return Math.max(1, Math.min(99, parseInt(qIn.value, 10) || 1)); };
    function close() { m.remove(); lock(false); document.removeEventListener('keydown', onKey); if (opener && opener.focus && document.contains(opener)) opener.focus(); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    function refresh() { var v = p.variants[vi]; m.querySelector('.qo-var').textContent = v.name + (v.price != null ? ' · ' + money(lineCalc(p, vi, qty()).total) : ''); }
    m.addEventListener('change', function (e) { if (e.target.name === 'pk') { vi = +e.target.value; refresh(); } else if (e.target === qIn) { qIn.value = qty(); refresh(); } });
    m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-q]'); if (b) { qIn.value = Math.max(1, Math.min(99, qty() + (+b.getAttribute('data-q')))); refresh(); return; }
      if (e.target.closest('.pk-add')) { if (addToCart(slug, qty(), vi)) { close(); openMini(); } return; }
      if (e.target.closest('.pk-buy')) { var q = qty(); close(); openQuickOrder(slug, vi, q); return; }
      if (e.target === m || e.target.closest('.qo-x')) close();
    });
    document.addEventListener('keydown', onKey);
    var gi = gaItem(slug, 0, 1); track('view_item', { currency: 'VND', value: gi ? gi.price : 0, items: gi ? [gi] : [], view_type: 'chon_loai' });
    refresh(); setTimeout(function () { var r = m.querySelector('.pk-opt input'); if (r) r.focus(); }, 60);
  }
  function openQuickOrder(slug, vi, qty) {
    var p = BY[slug]; if (!p) return;
    var m = document.createElement('div'); m.className = 'qo'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', T('Đặt hàng nhanh'));
    m.innerHTML = '<form class="qo-box" novalidate><div class="qo-head"><b>' + T('Đặt hàng nhanh') + '</b><button type="button" class="icon-btn qo-x" aria-label="' + T('Đóng') + '">' + ICON.close + '</button></div>' +
      '<div class="qo-prod"><img src="' + p.img + '" alt=""><div><b>' + esc(p.name) + '</b><small class="qo-var"></small><div class="qo-ab"></div><div class="qo-qty"><span>' + T('Số lượng') + '</span><div class="qty"><button type="button" data-q="-1" aria-label="' + T('Giảm số lượng') + '">−</button><input type="number" min="1" max="99" value="' + qty + '" aria-label="' + T('Số lượng') + '"><button type="button" data-q="1" aria-label="' + T('Tăng số lượng') + '">+</button></div></div></div></div>' +
      '<div class="qo-sum"></div><div class="qo-up"></div>' +
      '<div data-order-fields></div>' +
      '<button class="btn btn-lg btn-block btn-order" type="submit"></button><p class="form-msg" role="status"></p>' +
      '<p class="qo-note">' + T('Nhân viên sẽ gọi xác nhận trước khi giao hàng.') + '</p>' +
      '<div class="qo-alt"><a class="btn btn-outline" href="tel:' + CFG.zalo + '">📞 ' + T('Gọi đặt hàng') + '</a><a class="btn btn-zalo" href="https://zalo.me/' + CFG.zalo + '" target="_blank" rel="noopener">💬 ' + T('Đặt qua Zalo') + '</a></div></form>';
    document.body.appendChild(m); lock(true);
    var bi = gaItem(slug, vi, qty); if (bi) track('begin_checkout', { currency: 'VND', value: (bi.price || 0) * qty, items: [bi], checkout_type: 'mua_ngay' });
    var form = m.querySelector('form'), qIn = m.querySelector('.qo-qty input'), extras = [];
    var items = function () { return [itemLine(slug, vi, Math.max(1, Math.min(99, parseInt(qIn.value, 10) || 1)))].concat(extras.map(function (x) { return itemLine(x.slug, x.vi, 1); })); };
    function refresh() { var it = items(); m.querySelector('.qo-var').textContent = it[0].variant + ' · ' + money(it[0].price); m.querySelector('.qo-ab').innerHTML = autoNote(slug, vi, it[0].qty); m.querySelector('.qo-sum').innerHTML = summaryHTML(it, true, true); m.querySelector('.qo-up').innerHTML = upsellHTML(it); m.querySelector('.btn-order').innerHTML = '✅ ' + T('Đặt hàng') + ' – ' + money(orderTotal(it)); }
    m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-q]'); if (b) { qIn.value = Math.max(1, Math.min(99, (parseInt(qIn.value, 10) || 1) + (+b.getAttribute('data-q')))); refresh(); }
      var u = e.target.closest('[data-up]'); if (u) { var v = u.getAttribute('data-up').split('|'); extras.push({ slug: v[0], vi: +v[1] }); var ui = gaItem(v[0], +v[1], 1); track('upsell_add', { currency: 'VND', value: ui ? ui.price : 0, quantity: 1, location: 'mua_ngay', reason: u.getAttribute('data-reason') || '', items: ui ? [ui] : [] }); if (ui) track('add_to_cart', { currency: 'VND', value: ui.price || 0, items: [ui] }); toast(T('Đã thêm vào đơn hàng'), 'ok'); refresh(); }
      var r = e.target.closest('[data-rmx]'); if (r) { extras.splice(+r.getAttribute('data-rmx') - 1, 1); refresh(); }
      if (e.target === m || e.target.closest('.qo-x')) { m.remove(); lock(false); }
    });
    qIn.addEventListener('change', refresh);
    var of = mountOrderForm(m, { items: items, type: 'mua_ngay' }); vcMount(m, items, refresh); refresh();
    form.addEventListener('submit', function (e) { e.preventDefault(); var msg = m.querySelector('.form-msg'); msg.textContent = ''; var data = of.collect(); if (!data) return; placeOrder(items(), data, m.querySelector('.btn-order'), msg); });
  }
  /* ---------- 🌱 Đại sứ Sống Lành (28/10/2026): khách đã mua lấy link giới thiệu, xem bạn bè đã mua + voucher cảm ơn + mốc quà.
     Trang /gioi-thieu-ban-be/ (build.py page_ref) và khung trên trang cảm ơn. Máy chủ: api partner.js refMe. */
  function refLoad(phone, out, msg, btn) {
    if (!CFG.endpoint) return;
    if (btn) btn.disabled = true; if (msg) { msg.textContent = 'Đang tìm…'; msg.className = 'form-msg'; }
    fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'ref_me', phone: phone }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (btn) btn.disabled = false;
        if (!j || !j.ok) { if (msg) { msg.textContent = (j && j.error) || 'Chưa tra được, bạn thử lại nhé.'; msg.className = 'form-msg err'; } track('ref_lookup', { found: 0 }); return; }
        if (msg) msg.textContent = '';
        save('tdl_rf_phone', phone); track('ref_lookup', { found: 1, friends: j.n });
        out.innerHTML = refHTML(j); out.hidden = false;
      }, function () { if (btn) btn.disabled = false; if (msg) { msg.textContent = 'Mạng chập chờn, bạn bấm lại nhé.'; msg.className = 'form-msg err'; } });
  }
  function refUrl(j) { return location.origin + '/?uudai=' + encodeURIComponent(j.code); }
  function refMsg(j) { return 'Mình đang dùng sản phẩm của ' + CFG.brand + ', thấy hợp nên gửi bạn tham khảo 🌿 Bạn đặt lần đầu trên web qua link này được giảm ' + j.pct + '% (mã ' + j.code + ' tự áp dụng): ' + refUrl(j); }
  function vnd(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
  function refHTML(j) {
    var lb = function (s) { return esc(String(s || '').replace(' ₫', 'đ')); }, dmy = function (s) { return String(s || '').split('-').reverse().join('/'); };
    var h = '<div class="rf-res"><p class="rf-eye">Link giới thiệu của bạn</p><div class="rf-link"><input type="text" readonly value="' + esc(refUrl(j)) + '" aria-label="Link giới thiệu"><button type="button" class="btn" data-rf-copy="link">Copy link</button></div>' +
      '<p class="rf-code">Bạn bè cũng có thể nhập mã <b>' + esc(j.code) + '</b> hoặc số điện thoại của bạn vào ô “Có mã ưu đãi” khi đặt hàng.</p>' +
      '<div class="rf-acts"><button type="button" class="btn btn-lg" data-rf-share>📤 Gửi cho bạn bè</button><button type="button" class="btn btn-ghost" data-rf-copy="msg">📋 Copy tin nhắn mẫu</button></div>';
    // 30/10/2026: thanh 🌱 tô theo số bạn đã mua + bậc quà (3 / 5 / 10 bạn). Máy chủ cũ chỉ có tierN / tierGift → 1 bậc.
    var L = j.ladder || (j.tierN ? [{ n: j.tierN, gift: j.tierGift }] : []);
    if (L.length) {
      var max = L[L.length - 1].n, n = Math.min(j.n, max), mk = {}, dots = '', nx = null;
      L.forEach(function (t) { mk[t.n] = 1; if (!nx && j.n < t.n) nx = t; });
      for (var i = 1; i <= max; i++) dots += '<i class="' + (i <= n ? 'on' : '') + (mk[i] ? ' mk' : '') + '">' + (mk[i] ? (i <= n ? '🎁' : i) : '') + '</i>';
      // sách Hiệu ứng chim mồi T3 (tiến triển ảo, 11/12/2026): ô đầu "✓ Bạn" đã tô sẵn – bước lấy link đã xong; mốc quà thật vẫn tính theo số bạn bè
      dots = '<i class="mk on" title="Bạn đã bắt đầu: đã có link giới thiệu">✓</i>' + dots;
      h += '<div class="rf-prog"><p class="rf-eye">🌱 Hành trình Đại sứ của bạn</p><div class="rf-dots">' + dots + '</div><p>✓ Bước đầu tiên đã xong: bạn đã có link giới thiệu.</p>' +
        '<p>Đã có <b>' + j.n + '</b> người bạn mua' + (j.rwSteps && j.rwSteps.length ? ' đủ ' + vnd(j.rwSteps[0][0]) + '. Mỗi người bạn mua đủ ' + vnd(j.rwSteps[0][0]) + ', bạn nhận voucher <b>' + vnd(j.rwSteps[0][1]) + '</b>' + (j.rwSteps[1] ? ', đủ ' + vnd(j.rwSteps[1][0]) + ' thêm <b>' + vnd(j.rwSteps[1][1] - j.rwSteps[0][1]) + '</b>' : '') + ' (cộng dồn ' + (j.winDays || 60) + ' ngày)' : j.rwAmt ? ' · mỗi người bạn mua, bạn nhận voucher <b>' + vnd(j.rwAmt) + '</b>' : '') + '.' + (nx ? ' Còn <b>' + (nx.n - j.n) + '</b> người nữa là nhận <b>' + esc(nx.gift) + '</b>.' : ' 🎉 Bạn đã đạt mọi mốc quà. Cảm ơn bạn!') + '</p><ul class="rf-ladder">' +
        L.map(function (t) { var got = (j.tiers || []).filter(function (x) { return x.tier === t.n; })[0];
          return '<li class="' + (j.n >= t.n ? 'ok' : '') + '"><b>' + t.n + ' bạn</b><span>' + esc(t.gift) + '</span><em>' + (got ? (got.done ? '✅ Đã nhận' : '🎉 Nhân viên sẽ liên hệ gửi quà') : j.n >= t.n ? '🎉 Đã đạt' : 'còn ' + (t.n - j.n) + ' bạn') + '</em></li>'; }).join('') + '</ul></div>';
    }
    if (j.vouchers && j.vouchers.length) h += '<div class="rf-vcs"><p class="rf-eye">🎟 Voucher của bạn</p>' + j.vouchers.map(function (v) { return '<div class="rf-vc"><span><b>' + esc(v.code) + '</b> · ' + lb(v.label) + (v.exp ? ' · hạn ' + dmy(v.exp) : '') + '</span><button type="button" class="btn btn-sm" data-rf-use="' + esc(v.code) + '">Dùng ngay</button></div>'; }).join('') + '<small>Voucher gắn với số điện thoại của bạn: khi đặt hàng nhập đúng số này.</small></div>';
    var s1 = j.rwSteps && j.rwSteps.length ? j.rwSteps[0][0] : 0, st = { done: '✅ Đã tặng voucher cảm ơn', wait: '⏳ Chờ giao hàng + 7 ngày', void: '✖ Đơn đã huỷ / hoàn', no: '⛔ Không tính (trùng số hoặc địa chỉ)', end: '⌛ Hết ' + (j.winDays || 60) + ' ngày, chưa đủ ' + vnd(s1) };
    var fst = function (f) { if (f.st === 'done') return '✅ Đã tặng voucher ' + (f.vc ? vnd(f.vc) : 'cảm ơn') + (j.rwSteps && j.rwSteps[1] && f.goods < j.rwSteps[1][0] && f.end && Date.now() < f.end ? ' · mua đủ ' + vnd(j.rwSteps[1][0]) + ' được thêm' : ''); if (f.st === 'wait' && s1) return f.goods >= s1 ? '📦 Đã mua đủ, chờ giao hàng + 7 ngày' : '🛒 Đã mua ' + vnd(f.goods) + ' / ' + vnd(s1); return st[f.st] || ''; };
    h += '<div class="rf-fr"><p class="rf-eye">👥 Bạn bè đã mua qua bạn</p>' + (j.friends && j.friends.length ? '<ul>' + j.friends.map(function (f) { return '<li><b>' + esc(f.who) + '</b><span>' + fst(f) + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">Chưa có ai. Gửi link cho người đầu tiên nhé!</p>') + '</div></div>';
    refData = j; return h;
  }
  var refData = null;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rf-copy],[data-rf-share],[data-rf-use]'); if (!b || !refData) return;
    var j = refData;
    if (b.hasAttribute('data-rf-use')) { vcClear(); save('tdl_vc_code', b.getAttribute('data-rf-use')); track('ref_voucher_use', {}); location.href = U(cart.length ? '/thanh-toan/' : '/san-pham/'); return; }
    var t = b.getAttribute('data-rf-copy') === 'link' ? refUrl(j) : refMsg(j);
    if (b.hasAttribute('data-rf-share')) { track('ref_share', {}); if (navigator.share) { navigator.share({ title: CFG.brand, text: refMsg(j).replace(refUrl(j), '').trim(), url: refUrl(j) }).catch(function () { }); return; } t = refMsg(j); }
    else track('ref_copy', { what: b.getAttribute('data-rf-copy') });
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Đã sao chép – dán vào Zalo/Facebook để gửi bạn bè', 'ok'); });
  });
  function initRef() {
    var box = $('#refPage'); if (!box) return;
    var f = $('[data-rf-form]', box), out = $('[data-rf-out]', box), msg = $('[data-rf-msg]', box), inp = f.querySelector('[name=phone]');
    inp.value = load('tdl_rf_phone', '') || ((load('tdl_customer', null) || {}).phone) || '';
    var cnt = $('[data-rf-count]'); // số người đã mua nhờ được giới thiệu (api journey.js referred, chỉ hiện khi đủ nhiều)
    if (cnt && jrApi()) jrData().then(function (j) { if (j && j.refs >= 10) { cnt.innerHTML = '🌱 Đã có <b>' + vn(j.refs) + '</b> người mua sản phẩm nhờ người thân, bạn bè giới thiệu'; cnt.hidden = false; } });
    f.addEventListener('submit', function (e) { e.preventDefault(); var p = normPhone(inp.value); if (!/^0\d{9,10}$/.test(p)) { msg.textContent = 'Số điện thoại chưa đúng, bạn kiểm tra lại giúp nhé.'; msg.className = 'form-msg err'; inp.focus(); return; } refLoad(p, out, msg, f.querySelector('button')); });
  }
  /* ---------- 🤝 Trang CTV tự xem hoa hồng /ctv/#<link bí mật> (build.py page_ctv, api partner.js ctvMe). Link nhớ trên máy để lần sau mở /ctv/ là xem được. */
  function initCtv() {
    var box = $('#ctvPage'); if (!box || !CFG.endpoint) return;
    var key = String(location.hash || '').replace(/^#k?=?/, '').replace(/[^a-f0-9]/g, '') || load('tdl_ctv_key', '');
    var msg = $('[data-ctv-msg]', box), out = $('[data-ctv-out]', box);
    if (location.hash) try { history.replaceState(null, '', location.pathname); } catch (e) { } // không để link bí mật trên thanh địa chỉ (chụp màn hình, chia sẻ nhầm)
    if (!key) { msg.innerHTML = 'Bạn mở trang này bằng <b>link riêng</b> mà ' + esc(CFG.brand) + ' gửi qua Zalo nhé. Chưa có link thì nhắn Zalo ' + esc(CFG.hotline) + '.'; return; }
    fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'ctv_me', key: key }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) { if (j && j.bad) try { localStorage.removeItem('tdl_ctv_key'); } catch (e) { } msg.textContent = (j && j.error) || 'Chưa tải được, bạn thử lại nhé.'; return; }
      save('tdl_ctv_key', key); msg.hidden = true; track('ctv_view', {});
      ctvRender(j, out);
      $('[data-ctv-h]').textContent = 'Chào ' + j.name + '!';
      out.hidden = false;
    }, function () { msg.textContent = 'Mạng chập chờn, bạn tải lại trang nhé.'; });
  }
  /* 28/12/2026 (anh Sơn: người không rành công nghệ cũng dùng được): việc chính ở trên cùng = chọn món → bấm "Gửi qua Zalo"; tiền + đơn ở dưới; cách tính, mã, link rời nằm trong phần bấm mới mở.
     1 link duy nhất ?ref=<mã>: khách mở là tự được giảm (refVoucher) và tính cho CTV. */
  function ctvLink(j, slug) { return location.origin + (slug && BY[slug] ? BY[slug].url : '/') + '?ref=' + encodeURIComponent(j.code); }
  function ctvText(j, slug) {
    var p = slug && BY[slug], t = (j.vterm || '').replace(' ₫', 'đ'); if (p) t = t.replace(/,? ?trừ xì dầu$/, ''); // món gửi đi không phải xì dầu → khỏi nhắc
    return (p ? 'Gửi link xem thử ' + (p.short && !/^(Set|Khởi)/.test(p.short) ? p.short : p.name) + ' của ' + CFG.brand + ' nhé.' : 'Gửi link xem thử sản phẩm của ' + CFG.brand + ' nhé.') + (j.vcode ? ' Đặt lần đầu qua link này được giảm ' + j.vpct + '%' + (t ? ' ' + t : '') + '.' : '') + '\n' + ctvLink(j, slug);
  }
  function ctvItems(o) {
    return (o.items || []).map(function (i) { var p = PRODUCTS.filter(function (q) { return i[0] === q.name || i[0] === q.name_vi; })[0], n = p ? p.short || p.name : i[0]; return n + (i[1] && !/^(hộp lẻ|hũ|chai|gồm)/i.test(i[1]) ? ' (' + i[1] + ')' : '') + (i[2] > 1 ? '\u00a0×\u00a0' + i[2] : ''); }).join(', ');
  }
  function ctvRender(j, out) {
    var d = function (t) { var x = new Date(t); return ('0' + x.getDate()).slice(-2) + '/' + ('0' + (x.getMonth() + 1)).slice(-2) + '/' + x.getFullYear(); };
    var tile = function (l, v) { return '<div class="ctv-t"><span>' + l + '</span><b>' + v + '</b></div>'; };
    var step = function (s) { s = String(s || ''); return /chuyển hoàn|^hoàn/i.test(s) ? ['↩️ Khách trả hàng', 'bad'] : /hu[ỷy]|hủy/i.test(s) ? ['✖ Đã huỷ', 'bad'] : /đổi/i.test(s) ? ['🔁 Đang đổi hàng', 'go'] : /đã giao/i.test(s) ? ['✅ Đã giao', 'ok'] : /đang giao/i.test(s) ? ['🚚 Đang giao', 'go'] : ['📦 Đang chuẩn bị', 'new']; };
    var when = function (o) { return o.st === 'void' ? 'không tính' : o.off && o.off >= o.goods ? 'không tính cho ' + esc(o.offName) : o.st === 'paid' ? 'đã chuyển cho bạn' : o.st === 'ready' ? 'chờ chuyển khoản' : /đã giao/i.test(o.status) && o.okAt ? 'được tính từ ' + d(o.okAt).slice(0, 5) : 'tính sau khi giao 7 ngày'; };
    var calc = function (o) { return o.st === 'void' || (o.off && o.off >= o.goods) ? '' : o.rate + '% của ' + money(o.goods - (o.off || 0)).replace(' ', '\u00a0') + (o.off ? ' (đã trừ ' + esc(o.offName) + ')' : ''); };
    var L = (j.orders || []).map(function (o) { return { t: o.time, h: function () { var s = step(o.status); return '<div class="cv-o"><div><b>' + esc(o.who) + '</b> <small>' + d(o.time) + '</small><p>' + esc(ctvItems(o)) + '</p><small>' + calc(o) + '</small></div><div><i class="cv-s ' + s[1] + '">' + s[0] + '</i><b>' + money(o.comm) + '</b><small>' + when(o) + '</small></div></div>'; } }; })
      .concat((j.skips || []).map(function (o) { return { t: o.time, h: function () { return '<div class="cv-o no"><div><b>' + esc(o.who) + '</b> <small>' + d(o.time) + '</small><p>' + ({ self: 'Đơn bạn tự mua.', end: 'Đã quá ' + j.months + ' tháng kể từ đơn đầu của khách này.' }[o.why] || 'Khách đã có tại ' + esc(CFG.brand) + ' trước khi mở link của bạn.') + '</p></div><div><i class="cv-s">Không tính</i></div></div>'; } }; })).sort(function (a, b) { return b.t - a.t; }).map(function (r) { return r.h(); });
    var pr = PRODUCTS.filter(function (p) { return !(j.noXd && p.slug.indexOf('xi-dau') === 0); }), cur = '', pay = '<b>' + esc(j.rate) + '%</b> tiền hàng' + (j.skip ? ' (trừ ' + esc(j.skip) + ')' : '');
    var pick = function (s) { var p = s && BY[s]; return (p ? '<img src="' + (p.pick_img || p.img) + '" alt="">' : '<em>🛍</em>') + '<span>' + esc(p ? p.short || p.name : 'Cả cửa hàng') + '</span>'; };
    out.innerHTML = (j.active ? '<div class="cv-send"><h2>Gửi cho khách</h2>' +
        '<button type="button" class="cv-pick" data-cv-pick aria-expanded="false">' + pick('') + '<i>Đổi món ▾</i></button>' +
        '<div class="cv-grid" data-cv-grid hidden>' + [''].concat(pr.map(function (p) { return p.slug; })).map(function (s) { return '<button type="button" data-cv-p="' + s + '"' + (s ? '' : ' class="on"') + '>' + pick(s) + '</button>'; }).join('') + '</div>' +
        '<label class="cv-msg"><small>Tin sẽ gửi, bấm vào để sửa</small><textarea rows="5" data-cv-txt></textarea></label>' +
        '<button type="button" class="btn btn-lg cv-go" data-cv-go>💬 Gửi qua Zalo</button><p class="cv-say" data-cv-say role="status" hidden></p>' +
        '<button type="button" class="cv-cp" data-cv-cp="msg">📋 Copy tin để dán chỗ khác</button></div>' : '<p class="notice">Tài khoản Cộng tác viên đang tạm dừng. Đơn cũ vẫn được tính như bình thường.</p>') +
      '<h2 class="cv-h">Hoa hồng của bạn</h2><div class="ctv-tiles cv-tiles">' + tile('Đang chờ', money(j.wait)) + tile('Chờ chuyển khoản', money(j.ready)) + tile('Đã nhận', money(j.paid)) + '</div>' +
      '<h2 class="cv-h">Đơn của khách' + (j.n ? ' <small>' + j.n + ' đơn · ' + j.cust + ' khách</small>' : '') + '</h2>' + (L.length ? '<div class="ctv-list">' + L.slice(0, 5).join('') + (L.length > 5 ? '<div data-cv-rest hidden>' + L.slice(5).join('') + '</div><button type="button" class="cv-cp" data-cv-more>Xem thêm ' + (L.length - 5) + ' đơn</button>' : '') + '</div>' : '<p class="muted">Chưa có đơn. Gửi link cho người đầu tiên nhé!</p>') +
      '<details class="cv-more"><summary>Xem thêm: cách tính, link, tài khoản nhận tiền</summary><p>Bạn nhận ' + pay + ', tính mọi đơn của khách trong <b>' + j.months + ' tháng</b>.</p>' +
        (j.vcode ? '<p>Khách mới mở link của bạn là tự được giảm <b>' + j.vpct + '%</b> đơn đầu' + (j.vterm ? ', ' + esc(j.vterm) : '') + '. Khách không mở link thì nhập mã <b>' + esc(j.vcode) + '</b> lúc thanh toán.</p>' : '<p>Khách mở link rồi đặt hàng trong 30 ngày là được tính cho bạn.</p>') +
        '<div class="rf-link"><input type="text" readonly value="' + esc(ctvLink(j, '')) + '" aria-label="Link của bạn" data-cv-link><button type="button" class="btn" data-cv-cp="link">Copy link</button></div>' +
        '<p>Tài khoản nhận tiền: ' + (j.bank ? '<b>' + esc(j.bank) + '</b>' : 'chưa có, bạn nhắn Zalo ' + esc(CFG.hotline) + ' để bổ sung') + '</p>' +
        (j.pays.length ? '<p><b>Các lần đã chuyển tiền</b></p><div class="ctv-list">' + j.pays.map(function (q) { return '<div class="ctv-o"><span><b>' + d(q.at) + '</b><small>' + q.n + ' đơn' + (q.tax ? ' · đã trừ thuế TNCN ' + money(q.tax) : '') + '</small></span><span><b>' + money(q.net) + '</b></span></div>'; }).join('') + '</div>' : '') + '</details>';
    var more = $('[data-cv-more]', out); if (more) more.onclick = function () { $('[data-cv-rest]', out).hidden = false; more.remove(); };
    var tx = $('[data-cv-txt]', out), say = $('[data-cv-say]', out), grid = $('[data-cv-grid]', out), pk = $('[data-cv-pick]', out);
    var tell = function (h, bad) { say.innerHTML = h; say.className = 'cv-say' + (bad ? ' err' : ''); say.hidden = false; };
    var noCopy = function (el) { try { el.focus(); el.select(); el.setSelectionRange(0, 9999); } catch (e) { } return 'Máy chưa cho copy tự động. Bạn giữ tay vào ô chữ rồi chọn <b>Sao chép</b>.'; };
    if (tx) {
      var set = function (s) { cur = s; tx.value = ctvText(j, s); say.hidden = true; };
      var full = function () { var t = tx.value.trim(), l = ctvLink(j, cur); if (t.indexOf(l) < 0) { t = (t ? t + '\n' : '') + l; tx.value = t; } return t; }; // lỡ xoá mất link thì tự thêm lại
      set('');
      pk.onclick = function () { grid.hidden = !grid.hidden; pk.setAttribute('aria-expanded', String(!grid.hidden)); };
      $$('[data-cv-p]', grid).forEach(function (b) { b.onclick = function () { $$('[data-cv-p]', grid).forEach(function (z) { z.className = z === b ? 'on' : ''; }); set(b.getAttribute('data-cv-p')); pk.innerHTML = pick(cur) + '<i>Đổi món ▾</i>'; grid.hidden = true; pk.setAttribute('aria-expanded', 'false'); }; });
      $('[data-cv-go]', out).onclick = function () {
        var t = full(), touch = window.matchMedia && matchMedia('(pointer:coarse)').matches, cp = cpText(t, tx); track('ctv_share', { item: cur || 'all' }); // copy trước: ứng dụng nào không nhận chữ thì khách dán được ngay
        if (touch && navigator.share) navigator.share({ text: t }).then(function () { cp.then(function (ok) { tell('✓ Đã chuyển tin sang ứng dụng bạn chọn.' + (ok ? ' Ô chat còn trống thì giữ tay vào ô chat, bấm <b>Dán</b>.' : '')); }); }, function (e) { if (e && e.name === 'AbortError') tell('Tin chưa gửi. Bạn bấm lại nút trên khi sẵn sàng nhé.'); else paste(); });
        else paste();
        function paste() { cp.then(function (ok) { if (!ok) return tell(noCopy(tx) + ' Sau đó mở Zalo, chọn người nhận và dán vào ô chat.', true); tell('✓ <b>Đã copy tin.</b> ' + (touch ? (/zalo/i.test(navigator.userAgent) ? 'Bạn đóng trang này để về lại Zalo' : 'Bạn mở Zalo') + ', chọn người nhận, giữ tay vào ô chat rồi bấm <b>Dán</b>.' : 'Bạn mở <a href="https://chat.zalo.me/" target="_blank" rel="noopener">Zalo trên máy tính</a>, chọn người nhận rồi dán vào ô chat (Ctrl + V).')); }); }
      };
    }
    $$('[data-cv-cp]', out).forEach(function (b) { b.onclick = function () {
      var link = b.getAttribute('data-cv-cp') === 'link', el = link ? $('[data-cv-link]', out) : tx, old = b.textContent; track('ctv_copy', { what: link ? 'link' : 'msg' });
      cpText(link ? ctvLink(j, '') : full(), el).then(function (ok) { if (ok) { b.textContent = '✓ Đã copy'; setTimeout(function () { b.textContent = old; }, 2500); toast('Đã copy, bạn dán vào chỗ cần gửi', 'ok'); } else if (link) { noCopy(el); toast('Bạn giữ tay vào ô link rồi chọn Sao chép', 'err'); } else tell(noCopy(tx), true); });
    }; });
  }
  /** Copy chữ → Promise(true / false). Trình duyệt trong ứng dụng (Zalo, Facebook) hay thiếu navigator.clipboard → thử cách cũ. */
  function cpText(t, el) {
    var old = function () { try { var a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); var ok = document.execCommand('copy'); a.remove(); return !!ok; } catch (e) { return false; } };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, old);
    return Promise.resolve(old());
  }
  /* ---------- 📝 Đăng ký làm Cộng tác viên /cong-tac-vien/ (build.py page_ctv_join, api partner.js ctvApply): gửi đăng ký → quản lý gọi làm quen rồi duyệt ở CRM. */
  function initCtvJoin() {
    var box = $('#ctvJoin'); if (!box || !CFG.endpoint) return;
    var f = $('[data-cj-form]', box), msg = $('[data-cj-msg]', box), done = $('[data-cj-done]', box), btn = f.querySelector('button[type=submit]');
    var cu = load('tdl_customer', null) || {}; if (cu.name && !f.name.value) f.name.value = cu.name; if (cu.phone && !f.phone.value) f.phone.value = cu.phone;
    var err = function (t, el) { msg.textContent = t; msg.className = 'form-msg err'; if (el) el.focus(); };
    f.addEventListener('submit', function (e) {
      e.preventDefault(); msg.textContent = '';
      var p = normPhone(f.phone.value), ag = f.querySelector('.cj-agree');
      if (f.name.value.trim().length < 2) return err('Bạn nhập họ tên giúp nhé.', f.name);
      if (!/^0\d{9,10}$/.test(p)) return err('Số điện thoại chưa đúng, bạn kiểm tra lại giúp nhé.', f.phone);
      ag.classList.toggle('invalid', !f.agree.checked); if (!f.agree.checked) return err('Bạn đọc thể lệ và đánh dấu ô đồng ý giúp nhé.', f.agree);
      var s = sourceLabel(), body = { type: 'ctv_apply', name: f.name.value.trim(), phone: p, area: f.area.value.trim(), email: f.email.value.trim(), bank: f.bank.value.trim(), note: f.note.value.trim(), agree: true, website: f.website.value,
        channel: $$('[name=channel]:checked', f).map(function (c) { return c.value; }), source: s.last + (s.first && s.first !== s.last ? ' (lần đầu: ' + s.first + ')' : '') };
      btn.disabled = true; msg.textContent = 'Đang gửi…'; msg.className = 'form-msg';
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
        btn.disabled = false;
        if (!j || !j.ok) return err((j && j.error) || 'Chưa gửi được, bạn thử lại nhé.');
        track('ctv_apply', { already: j.already || '' });
        done.innerHTML = '<p class="cj-ic">' + (j.already ? 'ℹ️' : '🎉') + '</p><h2>' + (j.already ? 'Chúng tôi đã có thông tin của bạn' : 'Cảm ơn ' + esc(body.name) + '!') + '</h2><p>' + esc(j.msg || 'Chúng tôi đã nhận đăng ký. Nhân viên ' + CFG.brand + ' sẽ gọi hoặc nhắn Zalo số ' + p + ' trong 1–2 ngày làm việc để gửi link giới thiệu riêng của bạn.') + '</p>' +
          '<p class="muted">Cần gấp, bạn nhắn Zalo <a href="https://zalo.me/' + CFG.zalo + '" target="_blank" rel="noopener">' + esc(CFG.hotline) + '</a>.</p>';
        f.hidden = true; done.hidden = false; done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, function () { btn.disabled = false; err('Mạng chập chờn, bạn bấm gửi lại nhé.'); });
    });
  }
  /* ---------- 📝 Khảo sát khách cũ /khao-sat/ (build.py page_survey, api khaosat.js ksSave, 04/12/2026): sale gửi link ?tu=<tên sale>, trả lời xong lưu mã cảm ơn để tự áp dụng khi đặt hàng. */
  function initSurvey() {
    var box = $('#ksForm'); if (!box || !CFG.endpoint) return;
    var f = $('[data-ks-form]', box), msg = $('[data-ks-msg]', box), done = $('[data-ks-done]', box), btn = f.querySelector('button[type=submit]');
    var cu = load('tdl_customer', null) || {}; if (cu.phone && !f.phone.value) f.phone.value = cu.phone;
    var err = function (t, el) { msg.textContent = t; msg.className = 'form-msg err'; if (el) el.focus(); };
    f.addEventListener('submit', function (e) {
      e.preventDefault(); msg.textContent = '';
      var ans = $$('[data-ks-q]', f).map(function (q) {
        var t = (q.querySelector('legend, span') || {}).textContent || '', own = q.getAttribute('data-ks-kind') === 'text';
        var a = own ? q.querySelector('textarea').value.trim() : $$('input:checked', q).map(function (c) { return c.value; }).join(' · ');
        return [t.replace(/^\d+\.\s*/, '').replace(/\s*\(chọn nhiều được\)$/, '').trim(), a, own ? 1 : 0];
      }).filter(function (p) { return p[1]; });
      if (ans.length < 2) return err('Bạn trả lời giúp ít nhất 2 câu nhé.');
      var p = normPhone(f.phone.value); if (f.phone.value.trim() && !/^0\d{9,10}$/.test(p)) return err('Số điện thoại chưa đúng, bạn kiểm tra lại hoặc để trống nhé.', f.phone);
      var ag = f.querySelector('.cj-agree'); ag.classList.toggle('invalid', !f.agree.checked); if (!f.agree.checked) return err('Bạn đánh dấu ô đồng ý giúp nhé.', f.agree);
      var s = sourceLabel(), body = { type: 'ks', ans: ans, phone: p, tu: qs('tu') || '', website: f.website.value, source: s.last + (s.first && s.first !== s.last ? ' (lần đầu: ' + s.first + ')' : '') };
      btn.disabled = true; msg.textContent = 'Đang gửi…'; msg.className = 'form-msg';
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
        btn.disabled = false;
        if (!j || !j.ok) return err((j && j.error) || 'Chưa gửi được, bạn thử lại nhé.');
        track('ks_send', { n: ans.length });
        var c = vcCode((done.querySelector('.ks-code') || {}).textContent || ''); if (c && !load('tdl_vc_code', '') && !load('tdl_vc', null)) save('tdl_vc_code', c);
        f.hidden = true; done.hidden = false; done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, function () { btn.disabled = false; err('Mạng chập chờn, bạn bấm gửi lại nhé.'); });
    });
  }
  /* ---------- 🏪 Đăng ký làm đại lý /dai-ly/ (build.py page_dl_join, api daily.js dlApply, 23/11/2026): gửi đăng ký → người phụ trách đại lý gọi làm quen rồi duyệt ở CRM. */
  function initDlJoin() {
    var box = $('#dlJoin'); if (!box || !CFG.endpoint) return;
    var f = $('[data-dj-form]', box), msg = $('[data-dj-msg]', box), done = $('[data-dj-done]', box), btn = f.querySelector('button[type=submit]');
    var cu = load('tdl_customer', null) || {}; if (cu.name && !f.name.value) f.name.value = cu.name; if (cu.phone && !f.phone.value) f.phone.value = cu.phone;
    var err = function (t, el) { msg.textContent = t; msg.className = 'form-msg err'; if (el) el.focus(); };
    f.addEventListener('submit', function (e) {
      e.preventDefault(); msg.textContent = '';
      var p = normPhone(f.phone.value), ag = f.querySelector('.cj-agree');
      if (f.name.value.trim().length < 2) return err('Bạn nhập họ tên giúp nhé.', f.name);
      if (!/^0\d{9,10}$/.test(p)) return err('Số điện thoại chưa đúng, bạn kiểm tra lại giúp nhé.', f.phone);
      if (!f.area.value.trim()) return err('Bạn cho biết tỉnh / thành bạn bán hàng giúp nhé.', f.area);
      ag.classList.toggle('invalid', !f.agree.checked); if (!f.agree.checked) return err('Bạn đọc chính sách và đánh dấu ô đồng ý giúp nhé.', f.agree);
      var s = sourceLabel(), body = { type: 'dl_apply', name: f.name.value.trim(), phone: p, area: f.area.value.trim(), shop: f.shop.value.trim(), plan: f.plan.value, note: f.note.value.trim(), agree: true, website: f.website.value,
        kind: $$('[name=kind]:checked', f).map(function (c) { return c.value; }), prods: $$('[name=prods]:checked', f).map(function (c) { return c.value; }), mix: f.mix ? f.mix.value : '', source: s.last + (s.first && s.first !== s.last ? ' (lần đầu: ' + s.first + ')' : '') };
      btn.disabled = true; msg.textContent = 'Đang gửi…'; msg.className = 'form-msg';
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
        btn.disabled = false;
        if (!j || !j.ok) return err((j && j.error) || 'Chưa gửi được, bạn thử lại nhé.');
        track('dl_apply', { already: j.already || '', plan: body.plan, prods: body.prods.length, mix: body.mix ? 1 : 0 });
        done.innerHTML = '<p class="cj-ic">' + (j.already ? 'ℹ️' : '🎉') + '</p><h2>' + (j.already ? 'Chúng tôi đã có thông tin của bạn' : 'Cảm ơn ' + esc(body.name) + '!') + '</h2><p>' + esc(j.msg || 'Chúng tôi đã nhận đăng ký. Người phụ trách đại lý ' + CFG.brand + ' sẽ gọi hoặc nhắn Zalo số ' + p + ' trong 1–2 ngày làm việc, gửi bảng giá và tài liệu sản phẩm.') + '</p>' +
          '<p class="muted">Cần gấp, bạn nhắn Zalo <a href="https://zalo.me/' + CFG.zalo + '" target="_blank" rel="noopener">' + esc(CFG.hotline) + '</a>.</p>';
        f.hidden = true; done.hidden = false; done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, function () { btn.disabled = false; err('Mạng chập chờn, bạn bấm gửi lại nhé.'); });
    });
  }
  /** 🧮 Giỏ nhập thử trên /dai-ly/ (04/12/2026, build.py page_dl_join data-dl-calc): đại lý tự chọn sản phẩm + số lượng → bậc theo tổng tiền hàng
   *  cả giỏ, giá nhập / lãi từng sản phẩm, tiền chuyển khoản, nhắc mốc kế tiếp. Cùng luật máy chủ api/src/daily.js: đại lý mới hưởng bậc trên trong
   *  `boost` tháng, 1 đơn lớn được bậc ngay (lấy bậc cao hơn, không cộng dồn), trần riêng theo giá vốn, giá làm tròn 100đ. Mức THẬT tải từ api dl_pub.
   *  Giỏ tự điền vào form đăng ký (ô mix + tích sản phẩm muốn bán). Đo: GA4 dl_calc {n, kinds, pct}; bấm Đăng ký = cta_click dlx_calc_join. */
  function initDlCalc() {
    var box = $('[data-dl-calc]'); if (!box) return;
    var c; try { c = JSON.parse(box.getAttribute('data-dl-calc')); } catch (e) { return; }
    var out = $('[data-dlx-out]', box), rows = $$('.dlx-it', box), ic = ['🏪', '🥈', '🥇'], caps = {}, byId = {}, sent = '', tm, touched = false;
    c.items.forEach(function (i) { byId[i.id] = i; });
    var unitOf = function (pr, pc) { return Math.round(pr * (100 - pc) / 100 / 100) * 100; };
    var nw = function (s) { return '<span class="nw">' + s + '</span>'; };
    var tr = function (v) { return Math.round(v / 1e5) / 10 + ' tr'; };
    var line = function (k, v) { return '<li><span>' + k + '</span><b>' + v + '</b></li>'; };
    var inp = function (r) { return $('input', r); };
    var qty = function (r) { return Math.max(0, Math.min(9999, Math.round(+inp(r).value) || 0)); };
    function syncForm(L, list, pc) {
      var f = $('#dlJoin [data-dj-form]'); if (!f || !touched) return;
      var on = L.filter(function (x) { return x.q; }), mx = $('[data-dj-mix]', f);
      var txt = on.length ? on.map(function (x) { return x.q + ' ' + x.i.unit + ' ' + x.i.name; }).join(', ') + ' · giá lẻ ' + money(list) + ' · −' + pc + '%' : '';
      if (f.mix) f.mix.value = txt;
      if (mx) { mx.hidden = !txt; mx.textContent = txt ? '🧮 Giỏ nhập thử gửi kèm: ' + txt : ''; }
      on.forEach(function (x) { $$('[name=prods]', f).forEach(function (cb) { if (cb.value === x.i.prod) cb.checked = true; }); });
    }
    function draw() {
      var L = rows.map(function (r) { return { r: r, i: byId[r.getAttribute('data-id')], q: qty(r) }; }), list = 0, n = 0, k = 0, pay = 0, own = 0, one = null;
      L.forEach(function (x) { if (x.q) { list += x.i.price * x.q; n += x.q; k++; one = x.i; } });
      var bt = 1; (c.big || []).forEach(function (b) { if (list >= b[0] && b[1] > bt) bt = b[1]; });
      var t = Math.min(3, Math.max(c.boost ? 2 : 1, bt)), pc = c.pct[t - 1], t2 = Math.max(1, bt);
      L.forEach(function (x) {
        var p = caps[x.i.id] != null ? Math.min(pc, caps[x.i.id]) : pc, u = unitOf(x.i.price, p);
        pay += u * x.q; if (x.q && p < pc) own = 1;
        $('[data-l]', x.r).innerHTML = 'Lãi ' + nw(money(x.i.price - u) + '/' + esc(x.i.unit)) + (p < pc ? ' · <em>mức riêng −' + p + '%</em>' : '');
        x.r.classList.toggle('on', x.q > 0);
      });
      if (!n) { out.innerHTML = '<p class="dlx-o-empty">🛒 Bấm + ở sản phẩm bạn muốn bán, tiền lãi hiện ở đây.</p>'; syncForm(L, 0, pc); return; }
      var marks = [c.first].concat((c.big || []).map(function (b) { return b[0]; })), top = Math.max(list, marks[marks.length - 1] * 1.12);
      var nx = (c.big || []).filter(function (b) { return b[1] > t && list < b[0]; })[0], s = L.reduce(function (m, x) { return x.q * x.i.price > (m ? m.q * m.i.price : 0) ? x : m; }, null), h = ''; s = s ? s.i : byId[c.star] || c.items[0]; // gợi ý thêm sản phẩm chiếm nhiều tiền nhất trong giỏ (không phải món rẻ vừa bấm)
      h += '<p class="dlx-o-tier">' + ic[t - 1] + ' ' + esc(c.names[t - 1]) + ' <b>−' + pc + '%</b>' + (own ? ' <small>(có sản phẩm mức riêng)</small>' : '') + '</p>';
      h += '<div class="dlx-o-big"><small>Lãi khi bán hết ' + n + ' ' + (k > 1 ? 'sản phẩm (' + k + ' loại)' : esc(one.unit)) + '</small><b>' + money(list - pay) + '</b></div>';
      h += '<div class="dlx-bar" aria-hidden="true"><span style="width:' + Math.min(100, list * 100 / top).toFixed(1) + '%"></span>' + marks.map(function (m) { return '<i class="' + (list >= m ? 'ok' : '') + '" style="left:' + (m * 100 / top).toFixed(1) + '%"><em>' + tr(m) + '</em></i>'; }).join('') + '</div>';
      h += '<ul class="dlx-o-rows">' + line('Tiền hàng giá lẻ', money(list)) + line('Bạn chuyển khoản', money(pay)) + line('Lãi trên giá bán', Math.round((list - pay) * 100 / list) + '%') + '</ul>';
      if (list < c.first) h += '<p class="dlx-o-up">⚠️ Lần đầu nhập tối thiểu ' + nw(money(c.first)) + ' giá lẻ, giỏ còn thiếu ' + nw(money(c.first - list)) + '.</p>';
      if (bt >= t && bt > 1) h += '<p class="dlx-o-note">🚚 Đơn lớn: cả đơn được −' + pc + '% ngay, không chờ tháng sau.</p>';
      else if (c.boost && t > t2) h += '<p class="dlx-o-note">🚀 Đại lý mới: ' + c.boost + ' tháng đầu được bậc trên. Sau đó −' + c.pct[t2 - 1] + '%, trừ khi tháng trước nhập từ ' + nw(money(c.min2)) + '.</p>';
      if (nx && list >= c.first) {
        var need = Math.max(1, Math.ceil((nx[0] - list) / s.price));
        h += '<div class="dlx-o-up">💡 Thêm ' + nw(money(nx[0] - list)) + ' (giá lẻ) nữa, cả giỏ được <b>−' + c.pct[nx[1] - 1] + '%</b>.<button type="button" class="dlx-o-add" data-dlx-add="' + esc(s.id) + '" data-n="' + need + '">➕ Thêm ' + need + ' ' + esc(s.unit) + ' ' + esc(s.name) + '</button></div>';
      } else if (t === 3 && c.bigNote) h += '<p class="dlx-o-up">' + esc(c.bigNote) + '</p>';
      out.innerHTML = h;
      syncForm(L, list, pc);
      var key = n + '|' + k + '|' + pc;
      clearTimeout(tm); if (touched) tm = setTimeout(function () { if (sent !== key) { sent = key; track('dl_calc', { n: n, kinds: k, pct: pc }); } }, 1500);
    }
    var bump = function (r, d) { touched = true; inp(r).value = Math.max(0, qty(r) + d); draw(); };
    rows.forEach(function (r) {
      $('[data-m]', r).addEventListener('click', function () { bump(r, -1); });
      $('[data-p]', r).addEventListener('click', function () { bump(r, 1); });
      inp(r).addEventListener('input', function () { touched = true; draw(); });
      inp(r).addEventListener('change', function () { var q = qty(r); if (String(q) !== inp(r).value) { inp(r).value = q; draw(); } }); // không vẽ lại khi số đã đúng: tránh mất cú bấm nút ➕ ngay sau khi gõ
    });
    out.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dlx-add]'); if (!b) return;
      var r = rows.filter(function (x) { return x.getAttribute('data-id') === b.getAttribute('data-dlx-add'); })[0]; if (r) bump(r, +b.getAttribute('data-n') || 1);
    });
    var go = $('[data-dlx-go]', box); if (go) go.addEventListener('click', function () { touched = true; draw(); });
    // 🌱 Tiềm năng từng sản phẩm (#dlPot, 04/12/2026): thẻ chọn từng món + lãi mỗi đơn vị (cùng mức, trần riêng như giỏ) + nút thêm vào giỏ nhập thử
    var pot = $('[data-dl-pot]'), potSeen = {};
    function drawPot() {
      if (!pot) return;
      $$('[data-pl]', pot).forEach(function (el) {
        var i = byId[el.getAttribute('data-pl')]; if (!i) return;
        var cp = caps[i.id], lo = cp != null ? Math.min(c.pct[0], cp) : c.pct[0], hi = cp != null ? Math.min(c.pct[2], cp) : c.pct[2];
        var a = i.price - unitOf(i.price, lo), b = i.price - unitOf(i.price, hi), pp = $('[data-pp="' + i.id + '"]', pot), pt = $('[data-pt="' + i.id + '"]', pot);
        el.innerHTML = a === b ? nw(money(a)) : nw(money(a)) + ' – ' + nw(money(b));
        if (pp) pp.textContent = hi < c.pct[2] ? 'mức riêng −' + hi + '% (giá vốn cao)' : lo + '–' + hi + '% giá bán, theo bậc';
        if (pt) pt.innerHTML = (i.id === c.star ? '⭐ ' : '') + 'lãi đến ' + nw(money(b) + '/' + esc(i.unit));
      });
    }
    if (pot) {
      var tabs = $$('[data-pot]', pot);
      var pick = function (t, focus) {
        tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1; var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on; });
        if (focus) t.focus();
        var k = t.getAttribute('data-pot'); if (!potSeen[k]) { potSeen[k] = 1; track('dl_pot', { p: k, a: 'view' }); }
      };
      tabs.forEach(function (t, n) {
        t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
        t.addEventListener('click', function () { pick(t); });
        t.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pick(tabs[(n + d + tabs.length) % tabs.length], true); } });
      });
      pot.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pot-add]'); if (!b) return;
        var id = b.getAttribute('data-pot-add'), r = rows.filter(function (x) { return x.getAttribute('data-id') === id; })[0]; if (!r) return;
        bump(r, +b.getAttribute('data-n') || 1);
        track('dl_pot', { p: id.split('~')[0], a: 'add' });
        ($('.dlx-calc-box', box) || box).scrollIntoView({ behavior: 'smooth', block: 'start' });
        r.classList.toggle('dlx-flash', false); void r.offsetWidth; r.classList.toggle('dlx-flash', true);
        var t0 = b.textContent; b.textContent = '✓ Đã thêm vào giỏ bên dưới'; setTimeout(function () { b.textContent = t0; }, 2200);
      });
    }
    draw(); drawPot();
    if (CFG.endpoint) fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'dl_pub' }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.pct) || j.pct.length !== 3) return; // lỗi mạng: giữ số site.json
      c.pct = j.pct; c.names = j.names || c.names; c.first = +j.first || c.first; c.min2 = +j.min2 || c.min2; c.boost = +j.boost || 0; c.big = j.big || []; caps = j.caps || {};
      draw(); drawPot();
    }).catch(function () { });
  }
  /** 🛒 Đại lý tự đặt hàng /dai-ly/dat-hang/#<link riêng> (đợt 3, 23/11/2026): api daily.js dlMe (bậc, giá) → dlOrderWeb (máy chủ tự tính tiền theo /dl-gia.json). */
  /** 🎯 Khối quý trên trang đặt hàng đại lý: tiến độ, thưởng quý, ô đăng ký mục tiêu (25/11/2026, api daily.js dlMe.quarter). */
  function dlQuarter(j) {
    var q = j.quarter; if (!q || !q.qb) return '';
    var pc = q.goal ? Math.min(100, Math.round(q.list * 100 / q.goal)) : Math.min(100, Math.round(q.list * 100 / q.qMin));
    var mine = q.goalQName === q.name ? q.goal : q.goalNext;
    return '<div class="dlo-q4"><p class="rf-eye">🎯 ' + esc(q.name) + ' · còn ' + q.left + ' ngày</p>' +
      '<p>Đã nhập <b>' + money(q.list) + '</b> (giá lẻ)' + (q.goal ? ' / mục tiêu <b>' + money(q.goal) + '</b>' : '') + '.</p>' +
      '<div class="dlo-bar"><span style="width:' + pc + '%"></span></div>' +
      '<p class="small">' + (q.projRate ? '✅ Đã đủ thưởng quý <b>' + q.projRate + '%</b>' + (q.goal && q.list < q.goal ? ', nhập thêm ' + money(q.goal - q.list) + ' để được ' + (q.qb + q.qGoal) + '%' : '') + '.' : 'Nhập đủ <b>' + money(q.qMin) + '</b> trong quý → thưởng <b>' + q.qb + '%</b> tiền hàng' + (q.qGoal ? ', đạt mục tiêu bạn đăng ký thêm ' + q.qGoal + '%' : '') + '.') +
        ' Thưởng tự trừ vào đơn quý sau.</p>' +
      (q.qGoal ? '<form class="plg-form" data-dlo-goal novalidate><label class="plg-f"><span>Mục tiêu ' + esc(q.goalQName) + ' của bạn (giá lẻ, từ ' + money(q.goalMin) + ')</span><input name="v" inputmode="numeric" placeholder="Ví dụ: 20000000" value="' + (mine || '') + '"></label>' +
        '<button class="btn" type="submit">🎯 Lưu mục tiêu</button><p class="form-msg" data-dlo-gmsg role="status"></p></form>' : '') + '</div>';
  }
  function initDlOrder() {
    var box = $('#dlOrder'); if (!box || !CFG.endpoint) return;
    var key = String(location.hash || '').replace(/^#k?=?/, '').replace(/[^a-f0-9]/g, '') || load('tdl_dl_key', '');
    var msg = $('[data-dlo-msg]', box), out = $('[data-dlo-out]', box);
    if (location.hash) try { history.replaceState(null, '', location.pathname); } catch (e) { }
    if (!key) { msg.innerHTML = 'Bạn mở trang này bằng <b>link đặt hàng riêng</b> mà ' + esc(CFG.brand) + ' gửi qua Zalo nhé. Chưa có link thì nhắn Zalo ' + esc(CFG.hotline) + '.'; return; }
    var post = function (b) { return fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); };
    var d2 = function (t) { var x = new Date(t); return ('0' + x.getDate()).slice(-2) + '/' + ('0' + (x.getMonth() + 1)).slice(-2) + '/' + x.getFullYear(); };
    var tic = ['🏪', '🥈', '🥇'];
    post({ type: 'dl_me', key: key }).then(function (j) {
      if (!j || !j.ok) { if (j && j.bad) try { localStorage.removeItem('tdl_dl_key'); } catch (e) { } msg.textContent = (j && j.error) || 'Chưa tải được, bạn thử lại nhé.'; return; }
      save('tdl_dl_key', key); msg.hidden = true; track('dl_view', { tier: j.tier });
      $('[data-dlo-h]').innerHTML = 'Chào ' + String(j.shop || j.name).split(' – ').map(function (x) { return '<span class="nw">' + esc(x) + '</span>'; }).join(' – ') + '!'; // không ngắt giữa tên cửa hàng / tên người
      var need = Math.max(j.firstMin || 0, j.selfMin || 0), lead = j.lead ? 'chị ' + j.lead : 'người phụ trách đại lý', ups = j.ups || []; // 🚚 đơn lớn được bậc ngay (04/12/2026)
      var prog = j.fixed ? 'Bậc này được giữ cố định cho bạn.' : j.nextTier > j.tier ? '🎉 Tháng sau bạn lên <b>' + esc(j.nextName) + ' −' + j.nextPct + '%</b>.' : j.nextTier < j.tier ? '⚠️ Nhập thêm <b>' + money(Math.max(0, j.tiers[j.tier - 1].min - j.thisList)) + '</b> (giá lẻ) trong tháng này để tháng sau giữ <b>' + esc(j.tierName) + ' −' + j.pct + '%</b>.' : j.tier < 2 && j.toT2 > 0 ? 'Nhập thêm <b>' + money(j.toT2) + '</b> (giá lẻ) trong tháng này để tháng sau lên <b>' + esc(j.tiers[1].name) + ' −' + j.tiers[1].pct + '%</b>.' : '';
      var rows = j.items.map(function (i) {
        return '<div class="dlo-it" data-id="' + esc(i.id) + '">' + (i.img ? '<img src="' + esc(i.img) + '" alt="" width="56" height="56" loading="lazy">' : '<span class="dlo-noimg"></span>') +
          '<div class="dlo-nm"><b>' + esc(i.name) + '</b><small>' + esc(i.variant) + '</small><span class="dlo-pr"><s>' + money(i.price) + '</s> <b>' + money(i.dl) + '</b>' + (i.pct < j.pct ? ' <small class="dlo-own">−' + i.pct + '% riêng</small>' : '') + '</span></div>' +
          '<div class="dlo-q"><button type="button" class="btn ghost" data-m aria-label="Bớt 1">−</button><input type="number" inputmode="numeric" min="0" max="2000" value="0" aria-label="Số lượng ' + esc(i.name + ' ' + i.variant) + '"><button type="button" class="btn ghost" data-p aria-label="Thêm 1">+</button></div></div>';
      }).join('');
      var a = j.addr || {}, st = { 'Mới': '🕐 Chờ xác nhận', 'Đã xác nhận': '✅ Đã xác nhận', 'Đang giao': '🚚 Đang giao', 'Đã giao': '📦 Đã giao', 'Huỷ': '✖ Huỷ' };
      out.innerHTML = '<div class="dlo-tier"><span class="dlo-tic">' + (tic[j.tier - 1] || '🏪') + '</span><div><small>Bậc của bạn tháng này</small><b>' + esc(j.tierName) + ' · −' + j.pct + '%</b>' +
          '<p>Tháng này đã nhập <b>' + money(j.thisList) + '</b> (giá lẻ)' + (j.prevList ? ' · tháng trước ' + money(j.prevList) : '') + '. ' + prog + '</p>' +
          (j.boost ? '<p>🚀 Ưu đãi ' + j.boost.months + ' tháng đầu (tới ' + d2(j.boost.until) + '): bạn được hưởng bậc trên, bậc thật là ' + esc(j.boost.baseName) + ' −' + j.boost.basePct + '%.</p>' : '') +
          (ups.length ? '<p>🚚 Đơn lớn được bậc ngay: ' + ups.map(function (u) { return 'đơn từ <b>' + money(u.min) + '</b> → <b>−' + u.pct + '%</b>'; }).join(', ') + ' (giá lẻ).</p>' : '') + '</div></div>' +
        (j.credit ? '<p class="dlo-min">🎁 Bạn có <b>' + money(j.credit.bal) + '</b> thưởng ' + esc(j.credit.from) + ', tự trừ vào đơn này. Dùng trước ' + d2(j.credit.until) + '.</p>' : '') +
        dlQuarter(j) +
        (j.items.some(function (i) { return i.pct < j.pct; }) ? '<p class="small muted">Sản phẩm ghi <b>“riêng”</b> có giá vốn cao nên chiết khấu thấp hơn bậc.</p>' : '') +
        '<p class="dlo-min">' + (j.firstMin ? '🚀 Lần nhập đầu tối thiểu <b>' + money(j.firstMin) + '</b> (giá lẻ).' : '📦 Mỗi đơn từ <b>' + money(j.selfMin) + '</b> (giá lẻ).') + ' Miễn phí ship, chuyển khoản trước.</p>' +
        '<p class="rf-eye">1. Chọn số lượng</p><div class="dlo-list">' + rows + '</div>' +
        '<form class="plg-form dlo-form" data-dlo-form novalidate><p class="rf-eye">2. Nhận hàng ở đâu?</p>' +
          '<label class="plg-f"><span>Người nhận</span><input name="name" maxlength="80" value="' + esc(a.name || j.name || '') + '"></label>' +
          '<label class="plg-f"><span>Số nhà, đường, thôn / xóm *</span><input name="address" maxlength="200" value="' + esc(a.address || '') + '"></label>' +
          '<div class="dlo-2"><label class="plg-f"><span>Phường / xã</span><input name="ward" maxlength="80" value="' + esc(a.ward || '') + '"></label><label class="plg-f"><span>Tỉnh / thành *</span><input name="province" maxlength="60" value="' + esc(a.province || '') + '"></label></div>' +
          '<label class="plg-f"><span>Ghi chú cho người phụ trách</span><input name="note" maxlength="300" placeholder="Ví dụ: giao giờ hành chính, cần xuất hoá đơn…"></label>' +
          '<input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">' +
          '<div class="dlo-sum" data-dlo-sum></div>' +
          '<button class="btn btn-lg plg-submit" type="submit" data-cta="dl_order">🛒 Gửi đơn nhập hàng</button><p class="form-msg" data-dlo-fmsg role="status"></p></form>' +
        '<div class="cj-done" data-dlo-done hidden></div>' +
        (j.orders.length ? '<p class="rf-eye" style="margin-top:18px">🧾 Đơn đã nhập gần đây</p><div class="ctv-list">' + j.orders.map(function (o) { return '<div class="ctv-o"><span><b>' + esc(o.id) + '</b><small>' + d2(o.time) + '</small></span><span><b>' + money(o.total) + '</b><small>' + esc(st[o.status] || o.status) + '</small></span></div>'; }).join('') + '</div>' : '') +
        '<p class="small muted" style="margin-top:14px">Cần đổi bậc, đặt số lượng lớn hay hỏi gì, bạn nhắn ' + esc(lead) + ' qua Zalo <a href="https://zalo.me/' + CFG.zalo + '" target="_blank" rel="noopener">' + esc(CFG.hotline) + '</a>.</p>';
      out.hidden = false;
      var f = $('[data-dlo-form]', out), sum = $('[data-dlo-sum]', out), fmsg = $('[data-dlo-fmsg]', out), btn = f.querySelector('button[type=submit]');
      var byId = {}; j.items.forEach(function (i) { byId[i.id] = i; });
      var pick = function () { return $$('.dlo-it', out).map(function (r) { return { id: r.getAttribute('data-id'), qty: Math.max(0, Math.min(2000, parseInt($('input', r).value, 10) || 0)) }; }).filter(function (i) { return i.qty > 0; }); };
      var calc = function () {
        var ls = pick(), list = 0, pay = 0, n = 0, cr = 0, ui = -1, pct = j.pct;
        ls.forEach(function (i) { list += byId[i.id].price * i.qty; });
        ups.forEach(function (u, k) { if (list >= u.min) ui = k; }); if (ui >= 0) pct = ups[ui].pct; // máy chủ dlOrderWeb tính giống
        var cur = function (p) { return ui >= 0 && p.up && p.up[ui] ? p.up[ui] : p; };
        ls.forEach(function (i) { pay += cur(byId[i.id]).dl * i.qty; n += i.qty; });
        $$('.dlo-it', out).forEach(function (r) { var c = cur(byId[r.getAttribute('data-id')]), b = $('.dlo-pr b', r); if (b) b.textContent = money(c.dl); });
        var nx = ups.filter(function (u, k) { return k > ui; })[0];
        var goods = pay; cr = j.credit ? Math.min(j.credit.bal, pay) : 0; pay -= cr; // 🎁 thưởng quý trước (máy chủ tính lại)
        $$('.dlo-it', out).forEach(function (r) { r.classList.toggle('on', (parseInt($('input', r).value, 10) || 0) > 0); });
        sum.innerHTML = n ? '<div><span>Giá lẻ (' + n + ' sản phẩm)</span><b>' + money(list) + '</b></div><div><span>Chiết khấu' + (list && Math.round((list - goods) * 100 / list) !== pct ? '' : ' −' + pct + '%') + '</span><b>−' + money(list - goods) + '</b></div>' + (ui >= 0 ? '<p class="dlo-ok">🚚 Đơn lớn: được <b>' + esc(ups[ui].name) + ' −' + pct + '%</b> ngay cho đơn này.</p>' : '') + (cr ? '<div><span>🎁 Thưởng ' + esc(j.credit.from) + '</span><b>−' + money(cr) + '</b></div>' : '') + '<div class="dlo-tot"><span>Bạn chuyển khoản</span><b>' + money(pay) + '</b></div>' +
          (list < need ? '<p class="dlo-warn">Còn thiếu <b>' + money(need - list) + '</b> (giá lẻ) để đủ mức ' + (j.firstMin ? 'nhập lần đầu' : 'tối thiểu mỗi đơn') + '.</p>' : '<p class="dlo-ok">Bán đúng giá web, bạn lãi khoảng <b>' + money(list - goods) + '</b>' + (cr ? ', cộng ' + money(cr) + ' thưởng quý' : '') + '.</p>' + (nx && list >= need ? '<p class="dlo-min">💡 Thêm <b>' + money(nx.min - list) + '</b> (giá lẻ) nữa, cả đơn được <b>−' + nx.pct + '%</b>.</p>' : '')) : '<p class="muted">Chọn số lượng ở trên, tiền tự tính ở đây.</p>';
        return { ls: ls, list: list, pay: pay };
      };
      $$('.dlo-it', out).forEach(function (r) {
        var inp = $('input', r), step = function (k) { inp.value = Math.max(0, (parseInt(inp.value, 10) || 0) + k); calc(); };
        $('[data-m]', r).onclick = function () { step(-1); }; $('[data-p]', r).onclick = function () { step(1); }; inp.oninput = calc;
        inp.onfocus = function () { if (inp.value === '0') inp.select(); };
      });
      calc();
      var gf = $('[data-dlo-goal]', out); // 🎯 đại lý tự đăng ký mục tiêu quý
      if (gf) gf.addEventListener('submit', function (e) {
        e.preventDefault(); var gm = $('[data-dlo-gmsg]', gf), v = parseInt(String(gf.v.value).replace(/\D/g, ''), 10) || 0;
        if (v && v < 1000) v *= 1000000; // gõ "20" = 20 triệu
        gm.textContent = 'Đang lưu…'; gm.className = 'form-msg';
        post({ type: 'dl_goal', key: key, v: v }).then(function (r) {
          if (!r || !r.ok) { gm.textContent = (r && r.error) || 'Chưa lưu được, bạn thử lại nhé.'; gm.className = 'form-msg err'; return; }
          track('dl_goal', { value: r.v }); gm.textContent = '✅ Đã ghi mục tiêu ' + money(r.v) + '. Đạt mục tiêu bạn được thêm ' + j.quarter.qGoal + '% thưởng quý.'; gm.className = 'form-msg';
        }, function () { gm.textContent = 'Mạng chập chờn, bạn bấm lại nhé.'; gm.className = 'form-msg err'; });
      });
      var err = function (t, el) { fmsg.textContent = t; fmsg.className = 'form-msg err'; if (el) el.focus(); };
      f.addEventListener('submit', function (e) {
        e.preventDefault(); fmsg.textContent = '';
        var c = calc();
        if (!c.ls.length) return err('Bạn chọn số lượng ít nhất 1 sản phẩm nhé.');
        if (c.list < need) return err('Đơn còn thiếu ' + money(need - c.list) + ' (giá lẻ) để đủ mức tối thiểu.');
        if (f.address.value.trim().length < 4) return err('Bạn ghi địa chỉ nhận hàng giúp nhé.', f.address);
        if (!f.province.value.trim()) return err('Bạn ghi tỉnh / thành giúp nhé.', f.province);
        if (!confirm('Gửi đơn nhập hàng ' + money(c.pay) + '?')) return;
        btn.disabled = true; fmsg.textContent = 'Đang gửi…'; fmsg.className = 'form-msg';
        post({ type: 'dl_order', key: key, items: c.ls, name: f.name.value.trim(), address: f.address.value.trim(), ward: f.ward.value.trim(), province: f.province.value.trim(), note: f.note.value.trim(), website: f.website.value }).then(function (r) {
          btn.disabled = false;
          if (!r || !r.ok) return err((r && r.error) || 'Chưa gửi được, bạn thử lại nhé.');
          track('dl_order', { value: r.total, currency: 'VND', transaction_id: r.id });
          var b = CFG.bank, qr = b ? '<div class="qr-box"><h3>Quét mã để chuyển khoản</h3><img src="https://img.vietqr.io/image/' + encodeURIComponent(b.bank_id) + '-' + encodeURIComponent(b.account_no) + '-compact2.png?amount=' + r.total + '&addInfo=' + encodeURIComponent(r.id) + '&accountName=' + encodeURIComponent(b.account_name) + '" alt="Mã QR chuyển khoản" width="260" height="300"><p><b>' + esc(b.bank_name) + '</b><br>STK: <b>' + esc(b.account_no) + '</b><br>Chủ TK: ' + esc(b.account_name) + '<br>Số tiền: <b>' + money(r.total) + '</b><br>Nội dung: <b>' + esc(r.id) + '</b></p></div>' : '';
          var dn = $('[data-dlo-done]', out);
          dn.innerHTML = '<p class="cj-ic">🎉</p><h2>Đã nhận đơn ' + esc(r.id) + '</h2><p>' + (r.dup ? 'Đơn này bạn đã gửi rồi, không tạo đơn trùng. ' : '') + 'Giá lẻ ' + money(r.list) + ', chiết khấu −' + r.pct + '%' + (r.cr ? ', trừ thưởng quý ' + money(r.cr) : '') + ' → bạn chuyển khoản <b>' + money(r.total) + '</b>. ' + esc(lead.charAt(0).toUpperCase() + lead.slice(1)) + ' sẽ gọi xác nhận, kho gửi hàng khi tiền vào.</p>' + qr +
            '<p><button type="button" class="btn" data-dlo-again>🛒 Đặt đơn khác</button></p>';
          f.hidden = true; $('.dlo-list', out).hidden = true; $$('.rf-eye', out)[0].hidden = true; dn.hidden = false; dn.scrollIntoView({ behavior: 'smooth', block: 'start' });
          $('[data-dlo-again]', dn).onclick = function () { location.reload(); };
        }, function () { btn.disabled = false; err('Mạng chập chờn, bạn bấm gửi lại nhé (không lo trùng đơn).'); });
      });
    }, function () { msg.textContent = 'Mạng chập chờn, bạn tải lại trang nhé.'; });
  }
  /* ➕ mua thêm trên trang cảm ơn (28/11/2026, ý "trạm dừng nghỉ" của anh Hiếu): trong 30 phút sau khi đặt, thêm món nhỏ vào đơn vừa đặt,
     giao chung 1 kiện, không thêm ship. Máy chủ (api order_add) tạo đơn nhỏ đi kèm + ghi chú chéo 2 đơn để kho đóng chung. Chỉ bản tiếng Việt. */
  var ADD_MIN = 30;
  function smallOpt(p) { return (p.variants && p.variants.length ? p.variants.map(function (v, k) { return { vi: k, price: v.price, name: v.name, reg: v.regular_price }; }) : [{ vi: -1, price: p.price, name: p.unit || '', reg: p.regular }]).filter(function (x) { return x.price != null; }).sort(function (a, b) { return a.price - b.price; })[0]; }
  function addonList(o) {
    var got = {}, paired = []; o.items.concat(o.addons || []).forEach(function (i) { got[i.slug] = 1; });
    o.items.forEach(function (i) { ((BY[i.slug] || {}).upsell || []).forEach(function (s) { if (paired.indexOf(s) < 0) paired.push(s); }); });
    return paired.concat(UP_FIRST).filter(function (s, k, a) { var p = BY[s]; return a.indexOf(s) === k && p && !got[s] && !p.combo && !p.hide && smallOpt(p); }).slice(0, 3).map(function (s) {
      var p = BY[s], v = smallOpt(p), by = o.items.filter(function (i) { return ((BY[i.slug] || {}).upsell || []).indexOf(s) >= 0; })[0], b = by && BY[by.slug];
      return { slug: s, vi: v.vi, price: v.price, reg: v.reg, variant: v.name, name: p.short || p.name, img: p.img, why: b ? 'Hợp dùng cùng ' + (b.short || b.name) + ' bạn vừa đặt' : 'Món nhỏ, giao chung 1 kiện với đơn vừa đặt' };
    });
  }
  function addonHTML(o) {
    var left = ADD_MIN - Math.floor((Date.now() - Date.parse(o.created)) / 6e4), done = o.addons || [], L = left > 0 ? addonList(o) : [];
    var h = done.map(function (a) { var b = CFG.bank;
      return '<p class="oad-ok">✓ Đã thêm <b>' + esc(a.name) + (a.variant ? ' – ' + esc(a.variant) : '') + '</b> · ' + money(a.total) + ' (đơn ' + esc(a.id) + ', giao chung 1 kiện)</p>' +
        (o.payment === 'bank' && b ? '<p class="oad-qr"><img src="https://img.vietqr.io/image/' + encodeURIComponent(b.bank_id) + '-' + encodeURIComponent(b.account_no) + '-compact2.png?amount=' + a.total + '&addInfo=' + encodeURIComponent(a.id) + '&accountName=' + encodeURIComponent(b.account_name) + '" alt="Mã QR chuyển khoản món thêm" width="180" height="207"><span>Chuyển thêm <b>' + money(a.total) + '</b>, nội dung <b>' + esc(a.id) + '</b></span></p>' : '');
    }).join('');
    if (!L.length && !h) return '';
    return '<div class="up oad">' + (L.length ? '<div class="up-h"><b>➕ Thêm vào đơn vừa đặt: giao chung, <span class="nw">không thêm phí ship</span></b><span>Còn ' + left + ' phút để thêm. Bấm Thêm, rồi bấm lần nữa để xác nhận.</span></div>' : '') + h + L.map(function (c) { return upItemHTML(c, 'data-oadd'); }).join('') + '</div>';
  }
  function initAddon(el, o) {
    if (LANG !== 'vi' || !o.sent || !CFG.endpoint || !o.created) return;
    var box = el.querySelector('.order-box'), html = addonHTML(o); if (!box || !html) return;
    box.insertAdjacentHTML('afterend', html);
    var ob = el.querySelector('.oad'); if (!ob.querySelector('[data-oadd]')) return;
    track('upsell_impression', { location: 'cam_on' });
    ob.addEventListener('click', function (e) {
      var b = e.target.closest('[data-oadd]'); if (!b || b.disabled) return;
      var v = b.getAttribute('data-oadd').split('|'), it = itemLine(v[0], +v[1], 1), why = b.getAttribute('data-reason') || '';
      if (!b.getAttribute('data-ok')) { b.setAttribute('data-ok', '1'); b.textContent = '✓ Thêm ' + money(it.price); return; } // bấm 2 lần: thêm tiền vào đơn thật nên hỏi lại
      b.disabled = true; b.textContent = 'Đang thêm…';
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'order_add', parent: o.id, phone: o.customer.phone, items: [{ slug: it.slug, name: it.name, variant: it.variant, qty: 1, price: it.price, subtotal: it.price }] }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (!j || !j.ok) throw new Error(j && j.error || '');
          o.addons = (o.addons || []).concat({ id: j.id, slug: it.slug, name: it.name, variant: it.variant, total: j.total || it.price }); save('tdl_last_order', o);
          var gi = gaItem(it.slug, it.vi, 1);
          track('upsell_add', { currency: 'VND', value: it.price, quantity: 1, location: 'cam_on', reason: why, items: gi ? [gi] : [] });
          track('purchase', { transaction_id: j.id, currency: 'VND', value: j.total || it.price, shipping: 0, payment_type: o.payment, items: gi ? [gi] : [] });
          toast('Đã thêm vào đơn, giao chung 1 kiện', 'ok'); initThanks();
        }).catch(function (er) { b.disabled = false; b.removeAttribute('data-ok'); b.textContent = T('+ Thêm'); toast(er.message || 'Chưa thêm được, anh/chị gọi / Zalo 0966 326 522 giúp em nhé.', 'err'); });
    });
  }

  function initThanks() {
    var el = $('#thanksPage'); if (!el) return;
    var o = load('tdl_last_order', null);
    if (o && !o.tracked) { track('purchase', { transaction_id: o.id, currency: 'VND', value: o.total, shipping: o.shipping, coupon: o.voucher || (o.dd ? 'NGAYDOI' + String(o.dd.label || '').replace('/', '') : undefined), payment_type: o.payment, items: o.items.map(function (i) { var g = gaItem(i.slug, -1, i.qty) || {}; g.item_variant = i.variant; g.price = i.price; g.quantity = i.qty; return g; }) }); o.tracked = true; save('tdl_last_order', o); }
    if (!o || (qs('id') && o.id !== qs('id'))) {
      el.innerHTML = '<h1>' + T('Không tìm thấy đơn hàng') + '</h1><p>' + TF('Nếu bạn vừa đặt hàng, vui lòng liên hệ hotline {0} để được hỗ trợ.', '<a href="tel:' + CFG.zalo + '">' + esc(CFG.hotline) + '</a>') + '</p><a class="btn" href="' + U('/') + '">' + T('Về trang chủ') + '</a>';
      return;
    }
    var rows = o.items.map(function (it, k) { var w = (o.view && o.view[k]) || it; return '<div class="row"><span>' + esc(w.name) + (w.variant ? ' – ' + esc(w.variant) : '') + ' × ' + it.qty + '</span><b>' + money(it.subtotal) + '</b></div>'; }).join(''); // o.view: tên theo ngôn ngữ khách xem (đơn gửi về CRM vẫn tên tiếng Việt)
    var qr = '';
    if (o.payment === 'bank' && CFG.bank) {
      var b = CFG.bank, src = 'https://img.vietqr.io/image/' + encodeURIComponent(b.bank_id) + '-' + encodeURIComponent(b.account_no) + '-compact2.png?amount=' + o.total + '&addInfo=' + encodeURIComponent(o.id) + '&accountName=' + encodeURIComponent(b.account_name);
      qr = '<div class="qr-box"><h3>' + T('Quét mã để chuyển khoản') + '</h3><img src="' + src + '" alt="' + T('Mã QR chuyển khoản') + '" width="260" height="300"><p><b>' + esc(b.bank_name) + '</b><br>' + T('STK:') + ' <b>' + esc(b.account_no) + '</b><br>' + T('Chủ TK:') + ' ' + esc(b.account_name) + '<br>' + T('Số tiền:') + ' <b>' + money(o.total) + '</b><br>' + T('Nội dung:') + ' <b>' + esc(o.id) + '</b></p></div>';
    }
    var zaloNote = o.sent ? '' : '<div class="notice">' + TF('<b>Bước cuối:</b> bấm nút bên dưới để gửi đơn hàng cho {0} qua Zalo (nội dung đơn đã được tự động sao chép, bạn chỉ cần dán và gửi). Hoặc gọi {1}.', esc(CFG.brand), '<a href="tel:' + CFG.zalo + '">' + esc(CFG.hotline) + '</a>') + '</div>' +
      '<p><button class="btn btn-lg btn-zalo" id="sendZalo">' + T('Gửi đơn qua Zalo') + '</button></p>';
    var dd = o.dd && LANG === 'vi' ? '<div class="dd-thanks"><b>🎉 Ngày Đôi ' + esc(o.dd.label) + '</b>' + (o.dd.ship ? '<p>Đơn của bạn được <b>miễn phí vận chuyển</b>.</p>' : '') +
      (o.dd.gifts && o.dd.gifts.length ? '<p>🎁 Quà tặng kèm trong đơn: <b>' + o.dd.gifts.map(esc).join(' + ') + '</b></p>' : '') + (o.dd.rank ? '<p>⚡ Bạn là đơn thứ <b>' + o.dd.rank + '/' + o.dd.n + '</b> hôm nay nên được tặng thêm quà. Chúc mừng bạn!</p>' : '') + (o.dd.noGift ? '<p>🎟 Đơn đã dùng mã giảm giá nên không kèm quà Ngày Đôi.</p>' : '') + '</div>' : '';
    if (o.qt && LANG === 'vi') dd += '<div class="dd-thanks"><b>🧧 Quà Tết đặt sớm</b><p>Cảm ơn bạn đặt sớm! Đơn được tặng kèm <b>' + esc(o.qt) + '</b>.</p></div>';
    /* 🧧 đơn set quà Tết: người đặt là con cái → báo gọi xác nhận số của người tặng (không gọi người nhận) và cho xem lại lời thiệp, đọc từ ghi chú giftBox đã ghi (30/12/2026) */
    var gn = LANG === 'vi' && o.items.some(function (i) { return /^set-qua-tet-/.test(i.slug || ''); }) ? String(o.customer.note || '') : '', gw = /💌 THIỆP: “([\s\S]*?)”(?: \(ký: (.*?)\)(?= · |$))?/.exec(gn), gk = /💌 THIỆP ký tên: (.*?)(?= · |$)/.exec(gn), gp = /🧧 Người tặng: ([^,]+),/.exec(gn);
    var gRows = (gw || gk ? '<div class="row"><span>Thiệp viết tay</span><span>' + (gw ? '“' + esc(gw[1]) + '”' : '') + (gw && gw[2] || gk ? (gw ? '<br>' : '') + 'Ký: ' + esc(gk ? gk[1] : gw[2]) : '') + '</span></div>' : '') +
      (gn.indexOf('📞 Sau 7 ngày') >= 0 ? '<div class="row"><span>Sau 7 ngày</span><span>Gọi hỏi người nhận dùng có hợp không</span></div>' : '');
    var addr = LANG === 'vi' ? o.customer.address : o.customer.address.replace(/^\[(Nhà riêng|Văn phòng)\] /, function (m, k) { return '[' + T(k) + '] '; });
    el.innerHTML = '<div class="ok-ic">' + ICON.check + '</div><h1>' + (gn ? 'Đã nhận đơn quà của anh chị!' : TF('Cảm ơn {0}!', esc(o.customer.name))) + '</h1><p>' + (gp ? 'Đơn hàng <b>' + esc(o.id) + '</b> đã được ghi nhận. ' + esc(CFG.brand) + ' sẽ gọi xác nhận tới số của anh chị <b>' + esc(gp[1]) + '</b>, không gọi trước cho người nhận.' : TF('Đơn hàng <b>{0}</b> đã được ghi nhận. {1} sẽ gọi điện xác nhận tới số <b>{2}</b> trong thời gian sớm nhất.', esc(o.id), esc(CFG.brand), esc(o.customer.phone))) + '</p>' +
      dd + zaloNote + qr + '<div class="order-box">' + rows + (o.voucher ? '<div class="row"><span>🎟 ' + T('Mã ưu đãi') + ' ' + esc(o.voucher) + '</span><b>' + (o.discount ? '−' + money(o.discount) : T('Áp dụng')) + '</b></div>' : '') + '<div class="row"><span>' + T('Giao hàng') + '</span><span>' + (o.shipping ? money(o.shipping) : ((+CFG.shipping_fee && +CFG.free_ship_threshold) ? T('Miễn phí') : T('Báo khi xác nhận'))) + '</span></div><div class="row"><span><b>' + T('Tổng cộng') + '</b></span><b style="color:var(--primary-2)">' + money(o.total) + '</b></div>' +
      '<div class="row"><span>' + T('Người nhận') + '</span><span>' + esc(o.customer.name) + ' – ' + esc(o.customer.phone) + '</span></div><div class="row"><span>' + T('Địa chỉ') + '</span><span>' + esc(addr + ', ' + o.customer.district + ', ' + o.customer.province) + '</span></div>' + gRows +
      '<div class="row"><span>' + T('Thanh toán||payment') + '</span><span>' + (o.payment === 'bank' ? T('Chuyển khoản') : T('Thanh toán khi nhận hàng (COD)')) + '</span></div></div>' +
      (LANG === 'vi' && o.sent && !o.marketing_consent && CFG.endpoint ? '<div class="rf-thanks mk-thanks"><b>💚 Để ' + esc(CFG.brand) + ' nhắc bạn khi sắp hết sản phẩm nhé?</b><p>Nhắc lịch dùng, cách dùng đúng và ưu đãi riêng cho khách đã mua, qua Zalo, điện thoại, Facebook. Muốn dừng lúc nào chỉ cần nhắn 1 câu.</p><button type="button" class="btn" data-mk-yes>💚 Có, nhắc tôi</button></div>' : '') +
      (LANG === 'vi' && CFG.ref_path && o.sent ? '<div class="rf-thanks"><b>🎁 Giới thiệu bạn bè, cùng nhận quà</b><p>Bạn bè của bạn được giảm giá đơn đầu, bạn nhận voucher cảm ơn cho lần mua sau.</p><button type="button" class="btn" data-rf-get>Lấy link giới thiệu của tôi</button><div data-rf-out hidden></div><a class="rf-more" href="' + esc(CFG.ref_path) + '">Xem thể lệ</a></div>' : '') + (CFG.zalo_group ? '<div class="oa-cta"><b>👥 Mời anh/chị vào nhóm Zalo Sống khỏe cùng ' + esc(CFG.brand) + '</b><p>' + (CFG.gift ? '🎁 Quà tặng thành viên: <strong>' + esc(CFG.gift) + '</strong>. ' : '') + 'Nhận hướng dẫn dùng sản phẩm, thực đơn lành mỗi ngày và ưu đãi riêng cho thành viên.</p><a class="btn btn-zalo" href="' + esc(CFG.zalo_group) + '" target="_blank" rel="noopener" data-cta="zalo_group_thanks">Vào nhóm Zalo</a>' + (CFG.zalo_oa ? '<a class="oa-link" href="' + esc(CFG.zalo_oa) + '" target="_blank" rel="noopener" data-cta="zalo_oa_thanks">hoặc Quan tâm Zalo OA</a>' : '') + '</div>' : CFG.zalo_oa ? '<div class="oa-cta"><b>📲 Quan tâm Zalo OA Thực Dưỡng Lành</b><p>Để nhận hướng dẫn dùng sản phẩm, lịch nhắc và ưu đãi dành riêng cho khách đã mua.</p><a class="btn btn-zalo" href="' + esc(CFG.zalo_oa) + '" target="_blank" rel="noopener">Quan tâm Zalo OA</a></div>' : '') + '<a class="btn btn-outline" href="' + U('/san-pham/') + '">' + T('Tiếp tục mua sắm') + '</a>';
    initAddon(el, o);
    var mk = el.querySelector('[data-mk-yes]'); // 💚 hỏi lại sự đồng ý sau khi đặt xong (28/11/2026): khách tự bấm mới tính
    if (mk) { track('consent_view', { location: 'cam_on' }); mk.addEventListener('click', function () {
      mk.disabled = true; mk.textContent = 'Đang ghi nhận…';
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'order_consent', id: o.id, phone: o.customer.phone }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (!j || !j.ok) throw new Error(j && j.error || '');
          o.marketing_consent = true; save('tdl_last_order', o); track('consent_yes', { location: 'cam_on' });
          mk.parentNode.innerHTML = '<b>💚 Đã ghi nhận, cảm ơn bạn!</b><p>Khi sản phẩm sắp hết, ' + esc(CFG.brand) + ' sẽ nhắn nhắc bạn.</p>';
        }).catch(function (er) { mk.disabled = false; mk.textContent = '💚 Có, nhắc tôi'; toast(er.message || 'Chưa ghi nhận được, bạn thử lại giúp em nhé.', 'err'); });
    }); }
    var rg = el.querySelector('[data-rf-get]');
    if (rg) rg.addEventListener('click', function () { track('ref_thanks', {}); rg.hidden = true; refLoad(normPhone(o.customer.phone), el.querySelector('.rf-thanks [data-rf-out]'), null, null); });
    var z = $('#sendZalo');
    if (z) z.addEventListener('click', function () {
      var txt = orderText(o);
      var go = function () { window.open('https://zalo.me/' + CFG.zalo, '_blank'); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast(T('Đã sao chép đơn hàng – dán vào Zalo để gửi'), 'ok'); go(); }, go); else go();
    });
  }

  /* ---------- wishlist & search pages ---------- */
  function cardHTML(p) {
    var cv = cardItem(p), it = cv || { price: p.price, regular_price: p.regular, web_off: p.off }, d = offPct(it); // giá gạch + nhãn theo đúng giá đang hiện
    return '<article class="p-card"><a class="pc-media" href="' + p.url + '">' + (d ? '<span class="badge-sale">-' + d + '%</span>' : '') + '<img class="pc-img" src="' + p.img + '" alt="' + esc(p.name) + '" width="480" height="480"></a>' +
      '<button class="pc-wish" data-wish="' + p.slug + '" aria-label="' + T('Yêu thích') + '">' + ICON.heart + '</button><div class="pc-body"><h3 class="pc-title"><a href="' + p.url + '">' + esc(p.name) + '</a></h3>' + ((p.chips || []).length ? '<p class="pc-chips">' + p.chips.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</p>' : '') +
      '<div class="price pc-price">' + (cv ? '<span class="from">' + T('Từ') + '</span>' : '') + (d ? '<del>' + money(it.regular_price) + '</del>' : '') + '<ins' + (it.price == null ? ' class="contact"' : '') + '>' + money(it.price) + '</ins></div></div>' +
      (p.price != null && !(p.variants && p.variants.length) ? '<button class="pc-add" data-add="' + p.slug + '">' + ICON.cart + '<span>' + T('Thêm vào giỏ') + '</span></button>' : '<a class="pc-add" href="' + p.url + '"' + (p.price != null ? ' data-pick="' + p.slug + '">' + ICON.right + '<span>' + T('Chọn loại') : '>' + ICON.right + '<span>' + T('Xem chi tiết')) + '</span></a>') + '</article>';
  }
  function renderWishPage() {
    var el = $('#wishPage'); if (!el) return;
    el.innerHTML = wish.length ? '<div class="p-grid shop-grid">' + wish.map(function (s) { return cardHTML(BY[s]); }).join('') + '</div>'
      : '<div class="cart-empty">' + ICON.heart + '<h2>' + T('Chưa có sản phẩm yêu thích') + '</h2><p class="muted">' + T('Bấm biểu tượng trái tim trên sản phẩm để lưu lại.') + '</p><a class="btn" href="' + U('/san-pham/') + '">' + T('Xem sản phẩm') + '</a></div>';
    markWish();
  }
  function initSearchPage() {
    var el = $('#searchPage'); if (!el) return;
    var q = qs('q'); $('#spq').value = q;
    var r = q ? smartSearch(q) : { list: PRODUCTS.filter(function (p) { return !p.hide; }), fix: '' }, list = r.list;
    $('#searchSummary').textContent = q ? (r.fix ? TF('Không có kết quả đúng cho “{0}” – {1} sản phẩm gần nhất', q, list.length) : TF('Tìm thấy {0} sản phẩm cho “{1}”', list.length, q)) : T('Tất cả sản phẩm');
    el.innerHTML = list.length ? list.map(cardHTML).join('') : '';
    if (!list.length) { $('#searchSummary').textContent = ''; el.outerHTML = searchEmptyHTML(q); }
    markWish();
  }

  /* ---------- contact form ---------- */
  function initContact() {
    var form = $('#contactForm'); if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.form-msg', form); msg.className = 'form-msg';
      if (form.elements.website.value) return;
      if (!validate(form)) { msg.className = 'form-msg err'; msg.textContent = T('Vui lòng điền đầy đủ thông tin bắt buộc (*).'); return; }
      var f = form.elements, data = { type: 'contact', created: new Date().toISOString(), name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), message: (LANG !== 'vi' ? '🌐 [Web ' + LANG.toUpperCase() + '] ' : '') + f.message.value.trim(), page: location.href };
      if (!CFG.endpoint) {
        location.href = 'mailto:' + CFG.email + '?subject=' + encodeURIComponent('Liên hệ từ website – ' + data.name) + '&body=' + encodeURIComponent(data.message + '\n\n' + data.name + ' – ' + data.phone + (data.email ? ' – ' + data.email : ''));
        return;
      }
      var btn = $('button[type=submit]', form); btn.disabled = true;
      track('generate_lead', { form: 'lien_he' }); send(data).then(function () { form.reset(); msg.className = 'form-msg ok'; msg.textContent = T('Cảm ơn anh/chị! Chúng tôi sẽ liên hệ lại sớm nhất.'); })
        .catch(function () { msg.className = 'form-msg err'; msg.textContent = TF('Gửi chưa thành công, vui lòng gọi {0}.', CFG.hotline); })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ---------- form nhận quà (/cam-nang-song-khoe/, /ebook/): tên + SĐT + vấn đề quan tâm + câu hỏi thêm ----------
     Khách đã nhận 1 quà (tdl_lead lưu tên, SĐT, quà đã nhận) → sang quà kia chỉ cần bấm 1 nút, vẫn báo về CRM để ghi thêm. */
  var GIFT_KEY = { camnang: 'tdl_camnang', ebook: 'tdl_ebook', khoahoc: 'tdl_khoahoc' };
  function giftUrl(key, url) { return key === 'camnang' && url ? url + (url.indexOf('?') < 0 ? '?' : '&') + 'ma=' + Date.now().toString(36) : url; } // trang sách cẩm nang cần ?ma= mới cho đọc
  function giftLead() { var l = load('tdl_lead', null); return l && l.phone ? l : null; }
  /* 🛍 sau khi nhận quà (28/11/2026, ý "trạm dừng nghỉ"): 1–2 sản phẩm theo vấn đề khách vừa chọn ở form.
     Câu dẫn nói về thói quen bữa ăn, không nói công dụng; vấn đề sức khoẻ (đường huyết, khớp…) chỉ nhận gợi ý chung. Dưới trò chơi không hiện (trò chơi đã có gợi ý riêng). */
  var GP_PICK = { 'Ăn chay – thực dưỡng': ['ruoc-rong-bien-vi-suon-non', 'xi-dau-2s-do-den-nguu-bang'], 'Ăn uống lành mạnh cho cả nhà': ['ruoc-rong-bien-vi-suon-non', 'bua-an-dinh-duong-vitagreen'],
    'Chăm sóc cha mẹ lớn tuổi': ['bua-an-dinh-duong-vitagreen', 'dinh-duong-tu-hat-va-curcumin'], 'Cân nặng – vóc dáng': ['bua-an-dinh-duong-vitagreen', 'tra-hoa-tan-dilvang-dinh-lang-che-vang'] };
  var GP_DEF = ['bua-an-dinh-duong-vitagreen', 'tra-hoa-tan-dilvang-dinh-lang-che-vang'];
  var GP_LEAD = { 'bua-an-dinh-duong-vitagreen': 'Sáng nào cũng vội? Pha 1 phút là có bữa sáng', 'tra-hoa-tan-dilvang-dinh-lang-che-vang': 'Muốn đổi vị cho ly nước mỗi ngày?', 'ruoc-rong-bien-vi-suon-non': 'Rắc cơm cho bữa chay thêm đậm đà', 'xi-dau-2s-do-den-nguu-bang': 'Chấm, kho, xào món chay', 'dinh-duong-tu-hat-va-curcumin': 'Bữa phụ từ hạt cho bố mẹ' };
  function giftProds(box) {
    var el = $('[data-gift-prods]', box); if (!el || el.getAttribute('data-done') || box.getAttribute('data-pos') === 'quiz') return;
    var L = []; ((giftLead() || {}).concern || []).concat(['']).forEach(function (c) { (c ? GP_PICK[c] || [] : GP_DEF).forEach(function (s) { if (L.indexOf(s) < 0 && BY[s] && !BY[s].hide && smallOpt(BY[s])) L.push(s); }); });
    L = L.slice(0, 2); if (!L.length) return;
    var wv = $('[data-wvc]', box);
    el.innerHTML = '<p class="gpx-h">🌿 Có thể anh/chị cần thêm cho bữa ăn hằng ngày</p>' + L.map(function (s) { var p = BY[s], v = smallOpt(p);
      return '<div class="gpx-i"><a href="' + p.url + '" data-cta="gift_prod"><img src="' + p.img + '" alt="" width="64" height="64" loading="lazy"></a><div class="gpx-t"><small>' + esc(GP_LEAD[s] || '') + '</small><a href="' + p.url + '" data-cta="gift_prod"><b>' + esc(p.short || p.name) + '</b></a><span>' + money(v.price) + ' · ' + esc(v.name) + '</span></div>' +
        '<button type="button" class="up-add" data-gpx="' + s + '|' + v.vi + '" aria-label="' + esc('Thêm ' + (p.short || p.name) + ' vào giỏ') + '">+ Thêm vào giỏ</button></div>'; }).join('') +
      '<p class="gpx-note">' + (wv && !wv.hidden ? 'Mã ưu đãi ở trên tự trừ khi đặt hàng. ' : '') + 'Sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</p>';
    el.hidden = false; el.setAttribute('data-done', '1'); track('upsell_impression', { location: 'sau_qua' });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-gpx]'); if (!b) return;
      var v = b.getAttribute('data-gpx').split('|');
      if (addToCart(v[0], 1, +v[1])) { var gi = gaItem(v[0], +v[1], 1); track('upsell_add', { currency: 'VND', value: gi ? gi.price : 0, quantity: 1, location: 'sau_qua', reason: 'quan_tam', items: gi ? [gi] : [] }); toast(T('Đã thêm vào giỏ hàng'), 'ok'); b.textContent = '✓ Đã thêm'; }
    });
  }
  function initGiftForm() {
    var box = $('#giftBox'); if (!box) return;
    var key = box.getAttribute('data-key'), form = $('#giftForm', box), done = $('.ebf-done', box), quick = $('.gq', box), open = $('[data-gift-open]', box);
    var openUrl = box.getAttribute('data-open') || '', title = box.getAttribute('data-title') || '', book = box.getAttribute('data-book') || title;
    function show(state) { form.hidden = state !== 'form'; done.hidden = state !== 'done'; quick.hidden = state !== 'quick'; if (state === 'done') { open.href = giftUrl(key, openUrl); grantWvc(); giftProds(box); } }
    function finish(lead, cs, ask, again) {
      var src = sourceLabel(), bp = box.getAttribute('data-pos') || '', pos = qs('tu') || bp, ctx = box.getAttribute('data-ctx') || ''; // ctx: kết quả trò chơi / lời cam kết → sale đọc trong CRM
      send({ type: 'contact', kind: 'ebook', book: key, book_title: book, again: again, concern: cs.join(', '), ask: ask, ctx: ctx, mk: !again && form.elements.mk && form.elements.mk.checked ? 1 : 0, created: new Date().toISOString(), name: lead.name, phone: lead.phone, email: '', pos: pos, source: src.last,
        message: '🎁 ' + (again ? 'Nhận thêm ' : 'Đăng ký nhận ') + title + (bp === 'quiz' ? ' (từ trò chơi Bạn còn mấy ngón tay)' : bp === 'pledge' ? ' (sau khi chọn sống lành)' : '') + (cs.length ? ' · Quan tâm: ' + cs.join(', ') : '') + (ctx ? ' · ' + ctx : '') + (ask ? ' · Hỏi thêm: ' + ask : '') + (pos ? ' · bấm từ web: ' + pos : '') + ' · Nguồn: ' + src.last, page: location.href }).catch(function () { });
      track('generate_lead', { form: key, location: pos || 'direct', returning: again ? 1 : 0 });
      if (bp === 'quiz') track('quiz_lead', {}); else if (bp === 'pledge') track('pledge_lead', {});
      save(GIFT_KEY[key], { t: Date.now() });
      var gifts = (giftLead() || {}).gifts || []; if (gifts.indexOf(key) < 0) gifts.push(key);
      save('tdl_lead', { name: lead.name, phone: lead.phone, concern: cs.length ? cs : (giftLead() || {}).concern || [], gifts: gifts, t: Date.now() });
      show('done'); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (openUrl.charAt(0) === '#') { document.dispatchEvent(new CustomEvent('gift:done', { detail: key })); return; } // khoá học: mở khoá ngay trên trang
      try { window.open(open.href, '_blank', 'noopener'); } catch (x) { } // mở quà ngay ở tab mới; trình duyệt chặn thì khách bấm nút Mở
    }
    var lead = giftLead();
    if (load(GIFT_KEY[key], null)) show('done');
    else if (lead) { $('[data-gq-name]', quick).textContent = lead.name; $('[data-gq-phone]', quick).textContent = lead.phone.replace(/^(\d{4})\d+(\d{3})$/, '$1***$2'); show('quick'); }
    $('[data-gq-go]', quick).addEventListener('click', function () { finish(lead, [], '', true); });
    $('[data-gq-other]', quick).addEventListener('click', function () { show('form'); form.elements.name.focus(); });
    var again = $('[data-gift-again]', done); if (again) again.addEventListener('click', function () { form.reset(); show('form'); form.elements.name.focus(); }); // trang khoá học không có nút này
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.form-msg', form); msg.className = 'form-msg';
      if (form.elements.website.value) return;
      var ok = validate(form), cs = $$('input[name=concern]:checked', form).map(function (c) { return c.value; }), fs = $('.cn-chips', form);
      var needCs = !box.getAttribute('data-pos'); // dưới trò chơi / lời cam kết: không bắt chọn vấn đề (đã có kết quả trò chơi)
      fs.classList.toggle('invalid', needCs && !cs.length);
      if (!ok || (needCs && !cs.length)) { msg.className = 'form-msg err'; msg.textContent = !ok ? 'Vui lòng điền họ tên và số điện thoại đúng (10 số).' : 'Anh/chị chọn giúp ít nhất 1 vấn đề đang quan tâm nhé.'; if (ok) fs.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      finish({ name: form.elements.name.value.trim(), phone: normPhone(form.elements.phone.value) }, cs, form.elements.ask.value.trim(), false);
    });
  }
  /* ---------- khoá học quà tặng (/khoa-hoc-dinh-duong/, 28/11/2026) ----------
     Bài 1 học tự do; đã để số (tdl_khoahoc) → mở bài 2–5. Tiến độ lưu máy khách (tdl_kh_done); xong hết → giấy chứng nhận + báo CRM 1 lần (tdl_kh_sent). */
  function initCourse() {
    var wrap = $('.kh-wrap'); if (!wrap) return;
    var arts = $$('.kh-lesson', wrap), n = arts.length, done = load('tdl_kh_done', []) || [];
    function unlock() { arts.forEach(function (a) { a.classList.remove('kh-locked'); }); }
    function isOpen() { return !!load(GIFT_KEY.khoahoc, null); }
    function nextN() { if (!isOpen()) return 1; for (var i = 1; i <= n; i++) if (done.indexOf(i) < 0) return i; return 0; } // 0 = học xong cả khoá
    /* mỗi lần chỉ mở 1 bài (thẻ gập/mở) cho người lớn tuổi dễ theo dõi; bài còn khoá chỉ hiện ô mở khoá */
    function openL(i, go) {
      arts.forEach(function (a) { var on = +a.getAttribute('data-n') === i; a.classList.toggle('kh-open', on); $('.kh-lh', a).setAttribute('aria-expanded', on ? 'true' : 'false'); });
      var to = arts[i - 1] || (i === 0 && !$('#chung-nhan').hidden ? $('#chung-nhan') : null);
      if (go && to) setTimeout(function () { to.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    }
    function paint() {
      $('[data-kh-count]').textContent = done.length; $('[data-kh-bar]').style.width = Math.round(done.length * 100 / n) + '%';
      arts.forEach(function (a) {
        var i = +a.getAttribute('data-n'), ok = done.indexOf(i) >= 0, b = $('[data-kh-done]', a);
        a.classList.toggle('kh-ok', ok); b.textContent = ok ? '✓ Đã học xong bài ' + i : '✓ Tôi đã học xong bài ' + i;
      });
      var k = nextN(), lbl = k ? '▶ ' + (k === 1 ? 'Bắt đầu học bài 1' : 'Học tiếp bài ' + k) : '🎓 Xem giấy chứng nhận', go = $('#giftBox [data-gift-open]'), hero = $('.kh-hero .cn-try');
      if (go) go.textContent = lbl;
      if (hero && isOpen()) { hero.textContent = lbl + ' →'; hero.setAttribute('href', '#bai-' + (k || n)); hero.setAttribute('data-gift-open', ''); } // khách cũ quay lại: nút đầu trang đưa thẳng tới bài đang học dở
      var cert = $('#chung-nhan'); if (!cert || done.length < n) return;
      var lead = giftLead() || {}; $('[data-kh-name]', cert).textContent = lead.name || 'Anh/chị';
      var t = load('tdl_kh_sent', null), d = new Date(t && t.t || Date.now());
      $('[data-kh-date]', cert).textContent = 'Ngày ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
      cert.hidden = false; grantWvc();
      if (!t && lead.phone) { // báo CRM 1 lần: sale biết khách đã học xong, gọi hỏi thăm đúng chủ đề
        save('tdl_kh_sent', { t: Date.now() }); track('course_complete', { lessons: n });
        var src = sourceLabel();
        send({ type: 'contact', kind: 'ebook', book: 'khoahoc', book_title: 'Đã học xong ' + n + ' bài khoá học dinh dưỡng', again: true, concern: '', ask: '', ctx: 'Học xong cả khoá', created: new Date().toISOString(), name: lead.name, phone: lead.phone, email: '', pos: 'hoc_xong', source: src.last,
          message: '🎓 Học xong ' + n + ' bài Khoá học Giải Mã Dinh Dưỡng trên web · Nguồn: ' + src.last, page: location.href }).catch(function () { });
      }
    }
    if (isOpen()) unlock();
    document.addEventListener('gift:done', function (e) { if (e.detail === 'khoahoc') { unlock(); paint(); openL(nextN(), false); } });
    document.addEventListener('click', function (e) { // nút "Học thử bài 1", "Học tiếp bài N": mở đúng bài rồi cuộn tới
      var a = e.target.closest('a[href^="#bai-"]'); if (!a) return;
      e.preventDefault(); openL(a.hasAttribute('data-gift-open') ? nextN() : +a.getAttribute('href').slice(5), true);
    });
    function toggle(h) { var a = h.closest('.kh-lesson'), on = a.classList.contains('kh-open'); if (a.classList.contains('kh-locked')) { $('#giftBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; } openL(on ? -1 : +a.getAttribute('data-n'), !on); }
    wrap.addEventListener('keydown', function (e) { var h = e.target.closest('.kh-lh'); if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(h); } });
    wrap.addEventListener('click', function (e) {
      var h = e.target.closest('.kh-lh'); if (h) { toggle(h); return; }
      var b = e.target.closest('[data-kh-done]'); if (!b) return;
      var i = +b.getAttribute('data-kh-done'), k = done.indexOf(i);
      if (k >= 0) done = done.filter(function (x) { return x !== i; }); else { done.push(i); track('course_lesson_done', { lesson: i }); }
      save('tdl_kh_done', done); paint();
      if (k >= 0) return;
      setTimeout(function () { if (!isOpen()) { $('#giftBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; } openL(nextN(), true); }, 250); // gập bài vừa xong, mở bài kế (hết bài → giấy chứng nhận; chưa mở khoá → về form)
    });
    wrap.addEventListener('change', function (e) {
      var r = e.target; if (r.type !== 'radio') return;
      var q = r.closest('.kh-quiz'), ok = +r.value === +q.getAttribute('data-ok'), a = $('.kh-ans', q);
      a.hidden = false; a.className = 'kh-ans ' + (ok ? 'ok' : 'no'); a.textContent = ok ? '🎉 Chính xác! ' + a.getAttribute('data-why') : 'Chưa đúng rồi, anh/chị thử lại nhé.';
    });
    paint();
    var hm = /^#bai-(\d)$/.exec(location.hash), hn = hm ? +hm[1] : 0;
    openL(hn && (hn === 1 || isOpen()) ? hn : nextN(), !!hn);
  }
  /* ---------- gói thành viên Gian Bếp Lành /thanh-vien/ (28/11/2026): chọn gói + tên + SĐT → khách hỏi kênh "Thành viên (Website)", sale gọi xác nhận ---------- */
  function initMember() {
    var box = $('#tvBox'); if (!box) return;
    var form = $('#tvForm', box), done = $('.ebf-done', box);
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-tv-pick]'); if (!b) return; var r = $('input[name=plan][value="' + b.getAttribute('data-tv-pick') + '"]', form); if (r) r.checked = true; });
    var lead = giftLead(); if (lead) { form.elements.name.value = lead.name || ''; form.elements.phone.value = lead.phone || ''; }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var msg = $('.form-msg', form); msg.className = 'form-msg';
      if (form.elements.website.value) return;
      if (!validate(form)) { msg.className = 'form-msg err'; msg.textContent = 'Vui lòng điền họ tên và số điện thoại đúng (10 số).'; return; }
      var pl = $('input[name=plan]:checked', form), plan = pl ? pl.closest('label').innerText.trim() : '', name = form.elements.name.value.trim(), phone = normPhone(form.elements.phone.value), ask = form.elements.ask.value.trim(), src = sourceLabel(), btn = $('button[type=submit]', form);
      btn.disabled = true;
      send({ type: 'contact', kind: 'member', plan: plan, name: name, phone: phone, email: '', ask: ask, pos: qs('tu') || '', source: src.last, created: new Date().toISOString(), page: location.href,
        message: '🌟 Đăng ký Thành viên Gian Bếp Lành – ' + plan + (ask ? ' · Ghi chú: ' + ask : '') + ' · Nguồn: ' + src.last })
        .then(function () { track('generate_lead', { form: 'thanh_vien', plan: pl ? pl.value : '' }); save('tdl_lead', { name: name, phone: phone, concern: (giftLead() || {}).concern || [], gifts: (giftLead() || {}).gifts || [], t: Date.now() }); form.hidden = true; done.hidden = false; box.scrollIntoView({ behavior: 'smooth', block: 'start' }); })
        .catch(function () { msg.className = 'form-msg err'; msg.textContent = 'Gửi chưa thành công, vui lòng gọi ' + CFG.hotline + '.'; })
        .then(function () { btn.disabled = false; });
    });
  }
  /* trang /qua-tang/ + khối quà trang chủ: quà đã nhận → "Đọc lại"; khách đã đăng ký → quà còn lại "Nhận ngay 1 chạm" */
  function initGiftStatus() {
    var lead = giftLead();
    if (lead) $$('a[data-cn-read]').forEach(function (a) { a.href = giftUrl('camnang', a.getAttribute('href')); }); // khách đã để số trên web → trang sách mở trọn bộ, không hỏi lại
    $$('.gf-card').forEach(function (c) {
      var key = c.className.indexOf('gf-camnang') >= 0 ? 'camnang' : c.className.indexOf('gf-ebook') >= 0 ? 'ebook' : c.className.indexOf('gf-khoahoc') >= 0 ? 'khoahoc' : ''; if (!key) return;
      var btn = $('.gf-btn', c); if (!btn) return;
      if (load(GIFT_KEY[key], null)) { c.classList.add('gf-got'); btn.textContent = key === 'khoahoc' ? '✓ Đã mở khoá · Học tiếp →' : '✓ Đã nhận · Đọc lại →'; }
      else if (lead) btn.textContent = key === 'camnang' ? 'Đọc trọn bộ →' : key === 'khoahoc' ? 'Mở khoá 1 chạm →' : 'Nhận ngay 1 chạm →';
    });
  }

  /* ---------- popup tặng cẩm nang khi khách sắp rời web mà chưa mua ----------
     Máy tính: chuột đi lên khỏi mép trên (định đóng tab / gõ link khác). Điện thoại: vuốt ngược nhanh lên sau khi đã đọc một lúc, hoặc rời sang app khác rồi quay lại.
     Không hiện khi: có giỏ hàng, đã đặt đơn, đã nhận cẩm nang/ebook, đang ở trang mua hàng/quà tặng, đã đóng trong 7 ngày, mới vào < 12 giây. */
  function initGiftPop() {
    var pop = $('#giftPop'); if (!pop) return;
    var path = location.pathname, href = pop.getAttribute('data-href') || '';
    if (/^\/(gio-hang|thanh-toan|dat-hang-thanh-cong|qua-tang|ebook|bo-o-cu|qua-tet-song-lanh)\//.test(path) || (href && path.indexOf(href) === 0)) return;
    function blocked() { return cart.length || load('tdl_last_order', null) || load('tdl_camnang', null) || load('tdl_ebook', null) || load('tdl_khoahoc', null) || (Date.now() - (load('tdl_gp_off', 0) || 0) < 7 * 864e5) || sessionStorage.getItem('tdl_gp') === '1'; }
    try { if (blocked()) return; } catch (e) { return; }
    var t0 = Date.now(), armed = false, lastY = scrollY, lastT = Date.now(), maxY = 0;
    setTimeout(function () { armed = true; }, 12000);
    function show(trigger) {
      try { if (!armed || blocked() || document.querySelector('.minicart.open,.offcanvas.open,.search-layer.open') ) return; sessionStorage.setItem('tdl_gp', '1'); } catch (e) { return; }
      pop.hidden = false; requestAnimationFrame(function () { pop.classList.add('on'); }); document.body.classList.add('gp-lock');
      track('gift_popup_view', { trigger: trigger, page: path });
      off();
    }
    function hide(save7) { pop.classList.remove('on'); document.body.classList.remove('gp-lock'); setTimeout(function () { pop.hidden = true; }, 250); if (save7) save('tdl_gp_off', Date.now()); }
    function onOut(e) { if (!e.relatedTarget && e.clientY <= 8) show('exit_intent'); }
    function onScroll() { // điện thoại: đã cuộn xuống ≥ 1 màn hình rồi vuốt ngược nhanh lên
      var y = scrollY, now = Date.now(), v = (lastY - y) / Math.max(now - lastT, 1); maxY = Math.max(maxY, y);
      if (maxY > innerHeight * 1.2 && v > 1.6 && y < maxY - innerHeight * 0.6) show('scroll_up');
      lastY = y; lastT = now;
    }
    var leftAt = 0; // điện thoại: khách chuyển sang app/tab khác rồi quay lại → mời ngay
    function onHide() { if (document.visibilityState === 'hidden') leftAt = Date.now(); else if (leftAt && Date.now() - t0 > 30000) setTimeout(function () { show('return'); }, 1500); }
    function off() { document.removeEventListener('mouseout', onOut); window.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onHide); }
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) document.addEventListener('mouseout', onOut);
    else window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    $$('[data-gp-close]', pop).forEach(function (b) { b.addEventListener('click', function () { hide(true); track('gift_popup_close', {}); }); });
    pop.addEventListener('click', function (e) { if (e.target === pop) hide(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) hide(true); });
    $('.gp-go', pop).addEventListener('click', function () { track('gift_popup_click', {}); });
  }

  /* ---------- floating widget ---------- */
  function initFloat() {
    var w = $('#floatWidget'); if (!w) return;
    // mặc định chỉ hiện nút tròn; tự bung lời chào 1 lần/phiên khi ở trang ≥ 25 giây hoặc cuộn ≥ 60%, trừ khi khách đã bấm ×
    function ss(k, v) { try { if (v == null) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
    var timer, onScroll;
    function stopAuto() { clearTimeout(timer); window.removeEventListener('scroll', onScroll); }
    var dial = $('#fwDial'); // điện thoại: 1 nút "💬 Tư vấn" bung Gọi + Zalo
    if (dial) {
      dial.addEventListener('click', function () { var on = w.classList.toggle('dial'); dial.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) track('chat_widget_open', { trigger: 'dial' }); });
      document.addEventListener('click', function (e) { if (w.classList.contains('dial') && !w.contains(e.target)) { w.classList.remove('dial'); dial.setAttribute('aria-expanded', 'false'); } });
    }
    if (matchMedia('(max-width:640px)').matches) return; // lời chào tự bung chỉ trên máy tính (điện thoại vốn ẩn hộp này)
    function autoOpen(trigger) {
      if (w.classList.contains('open') || ss('tdl_fw') === '1' || ss('tdl_fw_auto') === '1') return stopAuto();
      if (document.body.classList.contains('satc-on')) return; // đang hiện thanh mua nhanh (trang sản phẩm, điện thoại): chờ lần sau
      w.classList.add('open'); ss('tdl_fw_auto', '1'); stopAuto(); track('chat_widget_open', { trigger: trigger });
    }
    if (!$('#qtdn') /* trang quà Tết công ty: không tự bung che chữ, khách vẫn bấm mở được */ && ss('tdl_fw') !== '1' && ss('tdl_fw_auto') !== '1') {
      timer = setTimeout(function () { autoOpen('auto_time'); }, 25000);
      onScroll = function () { var max = document.documentElement.scrollHeight - innerHeight; if (max > 0 && scrollY / max >= 0.6) autoOpen('auto_scroll'); };
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    // câu chào tự đổi khi hộp đang mở (danh sách sửa ở /admin → Hộp tư vấn nổi)
    var say = w.querySelector('[data-fw-msgs]'), msgs = []; try { msgs = say ? JSON.parse(say.getAttribute('data-fw-msgs')) : []; } catch (e) { }
    if (msgs.length > 1) {
      var mi = 0, sec = Math.max(3, +say.getAttribute('data-fw-sec') || 7);
      setInterval(function () {
        if (!w.classList.contains('open') || document.hidden) return;
        mi = (mi + 1) % msgs.length; say.classList.add('fw-fade');
        setTimeout(function () { say.textContent = msgs[mi]; say.classList.remove('fw-fade'); }, 250);
      }, sec * 1000);
    }
    $('#fwToggle').addEventListener('click', function () { if (w.classList.toggle('open')) track('chat_widget_open', { trigger: 'click' }); });
    $('#fwClose').addEventListener('click', function () { w.classList.remove('open'); ss('tdl_fw', '1'); stopAuto(); });
  }

  /* ---------- 🌐 Lời chúc mỗi ngày cho khách (19/11/2026, anh Sơn): dòng chúc đầu trang chủ (#lcBar, build.py page_home) + lời mở chat An Lành.
     Câu lấy từ api /loi-chuc (api/src/loichuc.js, Quản trị sửa ở CRM → Cài đặt → Văn hoá). Không cookie, không ghi gì về khách:
     localStorage tdl_lc = ngày đã thấy (mỗi khách thấy dòng chúc 1 lần / ngày), tdl_lcw = câu hôm nay. Đếm số lượt thấy / bấm / đóng (lc_ev). ---------- */
  function lcDay() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }
  function lcGet(cb) {
    if (LANG !== 'vi' || !CFG.endpoint) return;
    var c = load('tdl_lcw', null); if (c && c.day === lcDay() && c.t) return cb(c);
    fetch(CFG.endpoint + '/loi-chuc').then(function (r) { return r.json(); }).then(function (j) { if (j && j.t && j.day === lcDay()) { save('tdl_lcw', { day: j.day, t: j.t }); cb(j); } }).catch(function () { });
  }
  function lcEv(ev) { try { fetch(CFG.endpoint, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'lc_ev', ev: ev }) }).catch(function () { }); } catch (e) { } }
  function lcHi() { var h = new Date(Date.now() + 7 * 36e5).getUTCHours(); return h < 11 ? 'Chào buổi sáng!' : h < 13 ? 'Chào buổi trưa!' : h < 18 ? 'Chào buổi chiều!' : 'Chào buổi tối!'; }
  function initLc() {
    var bar = $('#lcBar'); if (!bar) return;
    if ((load('tdl_lc', {}) || {}).day === lcDay()) return; // hôm nay khách đã thấy rồi
    lcGet(function (j) {
      bar.innerHTML = '<div class="container lc-in"><p class="lc-t"><b>' + lcHi() + '</b> ' + esc(j.t) + '</p>' +
        '<a class="lc-go" href="/goc-song-lanh/" data-cta="lc_go">Gợi ý sống lành hôm nay ›</a><button type="button" class="lc-x" aria-label="Đóng lời chúc">×</button></div>';
      bar.hidden = false; save('tdl_lc', { day: lcDay() }); lcEv('seen');
      $('.lc-go', bar).addEventListener('click', function () { lcEv('click'); });
      $('.lc-x', bar).addEventListener('click', function () { lcEv('shut'); bar.classList.add('lc-off'); setTimeout(function () { bar.hidden = true; }, 250); });
    });
  }

  /* ---------- 👍 Cuối bài viết "Bài này có ích không?" (29/11/2026): chỉ đếm số theo bài (bl_ev), không cookie, không ghi gì về khách. ---------- */
  function initPostHelp() {
    var box = $('[data-help]'); if (!box || !CFG.endpoint) return;
    var slug = box.getAttribute('data-help'), key = 'tdl_help_' + slug;
    // ⏱ 11/12/2026: thời gian đọc thật (chỉ lúc tab đang mở trước mắt), gửi 1 lần khi rời bài nếu ≥10 giây; không cookie, không ghi gì về khách → đếm được cả người không bấm Đồng ý
    var rdMs = 0, rdT = document.visibilityState === 'visible' ? Date.now() : 0, rdEnd = 0, rdSent = 0;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting) rdEnd = 1; }).observe(box);
    function rdSend() {
      if (rdT) { rdMs += Date.now() - rdT; rdT = 0; }
      if (rdSent || rdMs < 10000 || !navigator.sendBeacon) return;
      rdSent = 1; navigator.sendBeacon(CFG.endpoint, JSON.stringify({ type: 'bl_ev', slug: slug, v: 'read', s: Math.round(rdMs / 1000), e: rdEnd }));
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') rdT = Date.now(); else rdSend(); });
    window.addEventListener('pagehide', rdSend);
    function thanks() { box.innerHTML = '<b>' + esc(T('Cảm ơn anh/chị đã cho biết 🌿')) + '</b>'; }
    if (load(key, null)) return thanks();
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return;
      var v = b.getAttribute('data-v'); save(key, v); thanks();
      fetch(CFG.endpoint, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'bl_ev', slug: slug, v: v }) }).catch(function () { });
    });
  }

  /* ---------- 💬 Trợ lý chat An Lành (26/10/2026): khung chat góc phải, AI trả lời từ kiến thức web (api/src/chat.js, build.py chat_kb).
     Mở bằng mọi nút [data-chat] (giá trị = câu điền sẵn). Lịch sử lưu localStorage tdl_chat 3 ngày; hỏi đủ CFG.chat.after câu thì mời nhận quà (tên + số Zalo). ---------- */
  function initChat() {
    var C = CFG.chat; if (!C || !CFG.endpoint) return;
    function rid() { var a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 12; i++) a[i] = Math.random() * 256; } return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    var st = load('tdl_chat', null);
    if (!st || !st.sid || Date.now() - (st.t || 0) > 3 * 864e5) st = { sid: rid(), t: Date.now(), msgs: [], asked: 0, gift: 0 };
    function keep() { st.t = Date.now(); st.msgs = st.msgs.slice(-40); save('tdl_chat', st); }
    var zl = 'https://zalo.me/' + (CFG.zalo || ''), busy = false, built = false, box, body, form, inp, quick;
    function build() {
      if (built) return; built = true;
      box = document.createElement('div'); box.className = 'ch'; box.id = 'tdlChat'; box.hidden = true;
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Trợ lý ' + C.name);
      box.innerHTML = '<div class="ch-head"><img src="/assets/img/brand/emblem.png" alt="" width="36" height="36"><div class="ch-who"><b>' + esc(C.name) + '</b><small><i class="ch-dot"></i>Trợ lý ảo · trả lời ngay</small></div>'
        + '<a class="ch-zl" href="' + esc(zl) + '" target="_blank" rel="noopener" data-ch-zalo="head" title="Nhắn Zalo cho chuyên viên">Zalo</a><button type="button" class="ch-x" aria-label="Đóng khung chat">' + ICON.close + '</button></div>'
        + '<div class="ch-body" aria-live="polite"></div><div class="ch-quick"></div>'
        + '<form class="ch-form"><textarea rows="1" maxlength="600" placeholder="Nhập câu hỏi của anh/chị…" aria-label="Câu hỏi"></textarea><button type="submit" class="ch-send" aria-label="Gửi">'
        + '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12l-11.5 1.9z"/></svg></button></form>'
        + '<p class="ch-note">Trợ lý ảo có thể nhầm. Thông tin để tham khảo, không thay lời khuyên của bác sĩ. <a href="' + esc(C.privacy) + '">Bảo mật</a></p>';
      document.body.appendChild(box);
      body = $('.ch-body', box); form = $('.ch-form', box); inp = $('textarea', form); quick = $('.ch-quick', box);
      $('.ch-x', box).addEventListener('click', close);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) close(); });
      inp.addEventListener('input', grow);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(inp.value); } });
      form.addEventListener('submit', function (e) { e.preventDefault(); ask(inp.value); });
      quick.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { track('chat_quick', { q: b.textContent }); ask(b.textContent); } });
      body.addEventListener('click', onBodyClick);
      body.addEventListener('submit', onLeadSubmit);
      box.addEventListener('click', function (e) { var z = e.target.closest('[data-ch-zalo]'); if (z) track('click_zalo', { location: 'chat_' + z.getAttribute('data-ch-zalo') }); });
      render();
    }
    function grow() { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 120) + 'px'; }
    function md(s) { // chữ AI → HTML an toàn: **đậm**, gạch đầu dòng, link
      var out = [], ul = false;
      String(s).split(/\n/).forEach(function (ln) {
        var h = esc(ln.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, function (u) {
          return '<a href="' + u + '"' + (u.indexOf(location.origin) === 0 || u.indexOf('https://thucduonglanh.vn') === 0 ? '' : ' target="_blank" rel="noopener"') + '>' + u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48) + '</a>';
        });
        var li = /^[-•*]\s+/.test(ln.trim());
        if (li && !ul) { out.push('<ul>'); ul = true; } else if (!li && ul) { out.push('</ul>'); ul = false; }
        if (li) out.push('<li>' + h.replace(/^[-•*]\s+/, '') + '</li>'); else if (h) out.push('<p>' + h + '</p>');
      });
      if (ul) out.push('</ul>');
      return out.join('');
    }
    function card(slug) {
      var p = BY[slug]; if (!p) return '';
      var vs = (p.variants || []).filter(function (v) { return v.price != null; }), pr = vs.length ? Math.min.apply(null, vs.map(function (v) { return v.price; })) : p.price;
      return '<a class="ch-card" href="' + esc(p.url) + '" data-ch-sp="' + esc(slug) + '"><img src="' + esc(p.img) + '" alt="" width="56" height="56" loading="lazy"><span><b>' + esc(p.short || p.name) + '</b><em>' + (vs.length > 1 ? 'Từ ' : '') + money(pr) + '</em></span><i>Xem & đặt →</i></a>';
    }
    function botHTML(t) {
      var sp = [], zalo = false;
      var clean = String(t).replace(/\[\[sp:([a-z0-9-]+)\]\]/g, function (m, s) { if (sp.indexOf(s) < 0) sp.push(s); return ''; }).replace(/\[\[zalo\]\]/g, function () { zalo = true; return ''; }).trim();
      var h = md(clean) + sp.slice(0, 2).map(card).join('');
      if (zalo) h += '<div class="ch-acts"><a class="ch-act ch-act-z" href="' + esc(zl) + '" target="_blank" rel="noopener" data-ch-zalo="reply">💬 Nhắn Zalo chuyên viên</a>' + (giftLead() ? '' : '<button type="button" class="ch-act" data-ch-lead="call">📞 Để lại số, chuyên viên gọi lại</button>') + '</div>';
      return h;
    }
    function bubble(r, html) { var d = document.createElement('div'); d.className = 'ch-m ch-' + r; d.innerHTML = html; body.appendChild(d); return d; }
    function scroll() { body.scrollTop = body.scrollHeight; }
    function render() {
      body.innerHTML = '';
      var lw = LANG === 'vi' ? load('tdl_lcw', null) : null; if (lw && lw.day === lcDay() && lw.t) bubble('a lc-ch', '☀️ ' + esc(lw.t)); // 🌐 lời chúc hôm nay mở đầu khung chat
      bubble('a', md(C.greet || ('Dạ em là ' + C.name + ', anh/chị cần em hỗ trợ gì ạ?')));
      st.msgs.forEach(function (m) { bubble(m.r, m.r === 'u' ? md(m.t) : botHTML(m.t)); });
      if (st.gift === 1 && !st.done) giftCard(); else if (st.done) doneCard();
      quick.innerHTML = st.msgs.length ? '' : (C.quick || []).map(function (q) { return '<button type="button">' + esc(q) + '</button>'; }).join('');
      scroll();
    }
    function hours() { var d = new Date(Date.now() + 7 * 36e5), h = d.getUTCHours(), w = d.getUTCDay(); return w >= 1 && w <= 6 && h >= 8 && h < 17; }
    function giftKey() { return C.eb && /khớp|xương|gout|gút|thoái hóa|thoái hoá|loãng xương|đau gối|đau lưng/i.test(st.msgs.map(function (m) { return m.r === 'u' ? m.t : ''; }).join(' ')) ? 'ebook' : C.kh ? 'khoahoc' : 'camnang'; } // 28/11/2026: quà mặc định = khoá học Giải Mã Dinh Dưỡng
    var GIFT_WHAT = { ebook: 'Ebook “Dinh Dưỡng cho Cơ Xương Khớp” + video thực đơn 7 ngày', khoahoc: 'Khoá học online “Giải Mã Dinh Dưỡng” (5 bài video ngắn, học xong nhận giấy chứng nhận)', camnang: 'Cẩm nang “Sống khỏe chủ động” (32 trang, có sách nói)' };
    function giftCard(why) {
      var old = $('.ch-gift', body); if (old) old.remove();
      var l = giftLead(), key = giftKey(), what = GIFT_WHAT[key];
      var txt = why === 'call' ? 'Anh/chị để lại tên và số Zalo, chuyên viên sẽ ' + (hours() ? 'liên hệ ngay' : 'liên hệ từ 8h sáng') + ' ạ. Kèm quà: ' + what + (C.wvc && C.wvp ? ' + mã giảm thêm ' + C.wvp + '% tổng tiền hàng' : '') + '.'
        : (key !== 'ebook' && C.gtext ? C.gtext : what + (C.wvc && C.wvp ? ' + mã giảm thêm ' + C.wvp + '% tổng tiền hàng' : '') + ' + chuyên viên tư vấn riêng qua Zalo. Hoàn toàn miễn phí.');
      var d = bubble('a ch-gift', '<b class="ch-gt">' + esc(C.gtitle) + '</b><p>' + esc(txt) + '</p>' + (l
        ? '<p class="ch-gq">Em gửi quà vào số <b>' + esc(l.phone.replace(/^(\d{4})\d+(\d{3})$/, '$1***$2')) + '</b> của ' + esc(l.name || 'anh/chị') + ' nhé?</p><button type="button" class="btn btn-buy ch-gbtn" data-ch-quick="' + key + '">🎁 Nhận quà 1 chạm</button><button type="button" class="ch-link" data-ch-other>Dùng số khác</button>'
        : leadForm(key)));
      d.setAttribute('data-key', key); d.setAttribute('data-why', why || 'gift'); scroll();
    }
    function leadForm(key) {
      return '<form class="ch-lf" data-key="' + key + '" novalidate><input name="name" autocomplete="name" placeholder="Tên anh/chị" maxlength="60"><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Số Zalo, ví dụ 0912 345 678" maxlength="16">'
        + '<button type="submit" class="btn btn-buy ch-gbtn">🎁 Nhận quà miễn phí</button><small>Bấm nhận quà là anh/chị đồng ý để Thực Dưỡng Lành liên hệ tư vấn qua số này. <a href="' + esc(C.privacy) + '" target="_blank" rel="noopener">Chính sách bảo mật</a></small><p class="ch-err" hidden></p></form>';
    }
    function doneCard() {
      var key = st.done || 'camnang', url = key === 'ebook' ? C.eb : key === 'khoahoc' ? C.kh + '?tu=chat' : giftUrl('camnang', C.cn);
      bubble('a ch-gift ch-done', '<b class="ch-gt">✅ Em đã gửi quà cho anh/chị</b>' + (url ? '<a class="btn btn-buy ch-gbtn" href="' + esc(url) + '" target="_blank" rel="noopener" data-cta="chat_gift_open">' + (key === 'khoahoc' ? '▶ Vào học ngay (đã mở khoá cả 5 bài)' : '📖 Mở ' + (key === 'ebook' ? 'ebook' : 'cẩm nang') + ' ngay') + '</a>' : '')
        + (C.wvc ? '<div class="ch-wvc"><b>🎟 Mã ' + esc(C.wvc) + (C.wvp ? ': giảm thêm ' + C.wvp + '% tổng tiền hàng' : '') + '</b><ul>'
          + (C.wvp ? '<li>Ví dụ đơn ' + money(400000) + ' được giảm ' + money(4000 * C.wvp) + '.</li>' : '')
          + '<li>Mã đã tự lưu trên máy này, <b>tự trừ khi đặt hàng trên web</b>, không cần nhập.</li><li>Dùng 1 lần cho mỗi số điện thoại, không cần đơn tối thiểu.</li>'
          + (C.fs ? '<li>Đơn từ ' + money(C.fs) + ' vẫn được miễn phí ship.</li>' : '') + '</ul></div>' : '')
        + '<p>Chuyên viên sẽ nhắn Zalo cho anh/chị ' + (hours() ? 'trong ít phút tới' : 'từ 8h sáng') + '. Anh/chị cứ hỏi tiếp em nhé!</p>');
    }
    function onBodyClick(e) {
      var sp = e.target.closest('[data-ch-sp]'); if (sp) { track('chat_product_click', { item_id: sp.getAttribute('data-ch-sp') }); if (matchMedia('(min-width:641px)').matches) sessionStorage.setItem('tdl_ch_open', '1'); return; }
      var lb = e.target.closest('[data-ch-lead]'); if (lb) { st.gift = 1; keep(); giftCard('call'); var f = $('.ch-lf input', body); if (f) f.focus(); return; }
      var q = e.target.closest('[data-ch-quick]'); if (q) { var l = giftLead(); if (l) sendLead(l.name, l.phone, q.getAttribute('data-ch-quick'), true, q); return; }
      var o = e.target.closest('[data-ch-other]'); if (o) { var g = o.closest('.ch-gift'); g.querySelector('.ch-gq').remove(); g.querySelector('[data-ch-quick]').remove(); o.insertAdjacentHTML('beforebegin', leadForm(g.getAttribute('data-key'))); o.remove(); }
    }
    function onLeadSubmit(e) {
      var f = e.target.closest('.ch-lf'); if (!f) return; e.preventDefault();
      var name = f.elements.name.value.trim(), phone = normPhone(f.elements.phone.value), err = $('.ch-err', f);
      if (!name || !phone) { err.hidden = false; err.textContent = !name ? 'Anh/chị cho em xin tên nhé.' : 'Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).'; (!name ? f.elements.name : f.elements.phone).focus(); return; }
      sendLead(name, phone, f.getAttribute('data-key'), false, $('button', f));
    }
    function sendLead(name, phone, key, again, btn) {
      btn.disabled = true; btn.textContent = 'Đang gửi…';
      var title = key === 'ebook' ? 'Ebook Dinh Dưỡng cho Cơ Xương Khớp' : key === 'khoahoc' ? 'Khoá học Giải Mã Dinh Dưỡng' : 'Cẩm nang Sống khỏe chủ động', why = (btn.closest('.ch-gift') || box).getAttribute('data-why') || 'gift';
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'chat_lead', sid: st.sid, name: name, phone: phone, gift: title + (C.wvc ? ' + mã ' + C.wvc : ''), again: again, source: sourceLabel().last }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error(j && j.error || 'Lỗi');
          var gifts = (giftLead() || {}).gifts || []; if (gifts.indexOf(key) < 0) gifts.push(key);
          save('tdl_lead', { name: name, phone: phone, concern: (giftLead() || {}).concern || [], gifts: gifts, t: Date.now() }); save(GIFT_KEY[key], { t: Date.now() });
          if (C.wvc && !load('tdl_wvc', null)) { save('tdl_wvc', { t: Date.now() }); if (!load('tdl_vc_code', '') && !load('tdl_vc', null)) save('tdl_vc_code', C.wvc); }
          track('generate_lead', { form: 'chat', location: why, returning: again ? 1 : 0 });
          st.gift = 1; st.done = key; keep();
          var g = $('.ch-gift', body); if (g) g.remove(); doneCard(); scroll();
        })
        .catch(function (e) { btn.disabled = false; btn.textContent = '🎁 Thử gửi lại'; var er = $('.ch-err', body); if (er) { er.hidden = false; er.textContent = String(e.message || 'Mạng chập chờn, anh/chị bấm gửi lại giúp em.'); } });
    }
    function ask(q) {
      q = String(q || '').trim(); if (!q || busy) return;
      busy = true; inp.value = ''; grow(); quick.innerHTML = '';
      var g = $('.ch-gift:not(.ch-done)', body); // khách hỏi tiếp khi chưa điền quà → để thẻ quà xuống dưới cùng sau câu trả lời
      if (g) g.remove();
      bubble('u', md(q)); st.msgs.push({ r: 'u', t: q }); st.asked = (st.asked || 0) + 1; keep();
      var typing = bubble('a ch-typing', '<span></span><span></span><span></span>'); scroll();
      track('chat_message', { n: st.asked });
      var done = function (t) {
        typing.remove(); busy = false;
        bubble('a', botHTML(t)); st.msgs.push({ r: 'a', t: t }); keep();
        if (!st.done && (st.gift === 1 || (!st.gift && st.asked >= (C.after || 2)))) { if (!st.gift) track('chat_gift_offer', {}); st.gift = 1; keep(); giftCard(); }
        scroll(); if (matchMedia('(min-width:641px)').matches) inp.focus();
      };
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'chat', sid: st.sid, text: q, page: location.pathname + ' – ' + document.title, source: sourceLabel().last }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.lead) { st.gift = 1; st.done = st.done || giftKey(); } done(j && j.reply ? j.reply : 'Dạ em chưa trả lời được lúc này, anh/chị nhắn Zalo cho chuyên viên giúp em nhé. [[zalo]]'); })
        .catch(function () { done('Dạ mạng đang chập chờn, anh/chị gửi lại câu hỏi giúp em nhé. Cần gấp thì nhắn Zalo cho chuyên viên ạ. [[zalo]]'); });
    }
    function open(trigger, prefill) {
      build(); if (!box.hidden) { if (prefill) { inp.value = prefill; grow(); inp.focus(); } return; }
      lcGet(function () { if (!$('.lc-ch', body)) render(); }); // chưa có câu chúc hôm nay → lấy rồi vẽ lại
      box.hidden = false; document.body.classList.add('ch-on'); requestAnimationFrame(function () { box.classList.add('on'); });
      var fw = $('#floatWidget'); if (fw) { fw.classList.remove('open', 'dial'); }
      if (prefill) { inp.value = prefill; grow(); }
      scroll(); if (matchMedia('(min-width:641px)').matches || prefill) inp.focus();
      track('chat_open', { trigger: trigger || 'button' });
    }
    function close() { box.classList.remove('on'); document.body.classList.remove('ch-on'); sessionStorage.removeItem('tdl_ch_open'); setTimeout(function () { box.hidden = true; }, 200); }
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-chat]'); if (!b) return;
      e.preventDefault(); open(b.getAttribute('data-chat-from') || 'button', b.getAttribute('data-chat') || '');
    });
    try { if (sessionStorage.getItem('tdl_ch_open') === '1' && matchMedia('(min-width:641px)').matches) open('continue'); } catch (e) { }
  }

  function initFlipbook() {
    $$('[data-flipbook]').forEach(function (v) {
      v.addEventListener('click', function () {
        if (v.querySelector('iframe')) return;
        var f = document.createElement('iframe');
        f.src = v.getAttribute('data-flipbook'); f.allowFullscreen = true; f.setAttribute('allow', 'fullscreen'); f.title = 'Hồ sơ thương hiệu';
        v.appendChild(f); var b = v.querySelector('.br-play'); if (b) b.remove(); v.style.cursor = 'default'; track('view_brochure', { method: 'nhung' });
      });
    });
  }

  function init() {
    captureSource(); initConsent(); trackPageEvents();
    renderCounts(); renderMini(); markWish();
    initHeader(); initClicks(); initRail(); initLightbox(); initProduct(); initCerts(); initProof(); initTabs(); initReadmore(); initSort();
    initTetNoiBat(); initDD(); initVoucherLink(); initCartPage(); initCartUpsell(); initCheckout(); initThanks(); renderWishPage(); initSearchPage(); initContact(); initGiftForm(); initCourse(); initMember(); initGiftStatus(); initGiftPop(); initFloat(); initFlipbook(); initJourney(); initJourneyMap(); initPledge(); initRef(); initCtv(); initCtvJoin(); initSurvey(); initDlJoin(); initDlCalc(); initDlOrder(); initWall(); initWallStrip(); initQuiz(); initGiftDock(); initZaloGate(); initOcx(); initQtet(); initQtdn(); initMusic(); initBrandVideo(); initChat(); initLc(); initPostHelp();
    window.addEventListener('storage', function (e) { if (e.key === 'tdl_cart') { cart = load('tdl_cart', []); cleanCart(); renderCounts(); renderMini(); } });
  }
  // ===== Hành trình 10 triệu người Việt sống khỏe hơn: bộ đếm [data-jr] + trang "Tôi chọn sống lành" /toi-chon-song-lanh/ (api journey.js) =====
  function jrApi() { return CFG.endpoint && /\/api$/.test(CFG.endpoint) ? CFG.endpoint + '/journey' : ''; }
  function vn(n) { return Number(n || 0).toLocaleString('vi-VN'); }
  var jrP = null;
  function jrData() { // bộ đếm + bản đồ dùng chung 1 lần gọi api
    if (!jrP) jrP = fetch(jrApi()).then(function (r) { return r.json(); });
    return jrP;
  }
  function initJourney() {
    var boxes = document.querySelectorAll('[data-jr]'), u = jrApi();
    if (!boxes.length || !u) return;
    jrData().then(function (j) {
      if (!j || !j.ok || !j.total) return;
      boxes.forEach(function (b) {
        var tot = b.querySelector('[data-jr-total]');
        b.querySelector('[data-jr-buyers]').textContent = vn(j.buyers);
        if (j.pledges > 0) { b.querySelector('[data-jr-pledges]').textContent = vn(j.pledges); b.querySelector('[data-jr-pl]').hidden = false; }
        b.hidden = false;
        var run = function () { // đếm tăng dần cho sinh động
          var t0 = performance.now(), d = 1200, f0 = Math.min(+tot.getAttribute('data-from') || 0, j.total); // HTML đã ghi sẵn số lúc build → đếm tiếp từ đó
          (function step(now) { var k = Math.min(1, (now - t0) / d); tot.textContent = vn(Math.round(f0 + (j.total - f0) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); })(t0);
        };
        if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { tot.textContent = vn(j.total); return; }
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); run(); } }); io.observe(b);
      });
    }).catch(function () { });
  }
  // Bản đồ hành trình [data-jm] (build.py journey_map): 34 tỉnh tô xanh theo số người đồng hành + ghim; tải hình khi khách cuộn gần tới
  var JM_LV = [1, 10, 50, 200, 1000];
  function jmLevel(n) { var l = 0; JM_LV.forEach(function (v, i) { if (n >= v) l = i + 1; }); return l; }
  function jmName(p) { return p === 'Hồ Chí Minh' ? 'TP. Hồ Chí Minh' : p; }
  function jmMine() { // tỉnh khách vừa chọn khi ký cam kết (lưu trên máy khách)
    var p = load('tdl_pledge', null); return p && p.province ? p : null;
  }
  function initJourneyMap() {
    var box = document.querySelector('[data-jm]'); if (!box || !jrApi()) return;
    var go = function () {
      Promise.all([jrData(), fetch(box.getAttribute('data-src')).then(function (r) { if (!r.ok) throw 0; return r.text(); })]).then(function (rs) {
        var j = rs[0], prov = Object.assign({}, j && j.prov);
        if (!j || !j.ok || !Object.keys(prov).length) return;
        var mine = jmMine();
        // vừa ký trong 10 phút: số trên máy chủ còn lưu đệm nên cộng tạm 1 cho tỉnh của khách
        if (mine && Date.now() - (mine.at || 0) < 600e3) prov[mine.province] = (prov[mine.province] || 0) + 1;
        box.hidden = false;
        var holder = box.querySelector('[data-jm-svg]'); holder.innerHTML = rs[1];
        var svg = holder.querySelector('svg'), pins = svg.querySelector('.jm-pins'), NS = 'http://www.w3.org/2000/svg', tip = box.querySelector('[data-jm-tip]');
        var paths = [].slice.call(svg.querySelectorAll('[data-p]')), lit = [];
        paths.forEach(function (el) {
          var p = el.getAttribute('data-p'), n = prov[p] || 0;
          el.setAttribute('class', 'jm-p jm-l' + jmLevel(n));
          var tt = document.createElementNS(NS, 'title'); tt.textContent = jmName(p) + ': ' + (n ? vn(n) + ' người đồng hành' : 'chưa có người đồng hành'); el.appendChild(tt);
          if (n) lit.push({ el: el, p: p, n: n, x: +el.getAttribute('data-x'), y: +el.getAttribute('data-y') });
        });
        lit.sort(function (a, b) { return a.y - b.y; }); // ghim cắm dần từ Bắc vào Nam
        lit.forEach(function (o, i) {
          var g = document.createElementNS(NS, 'g'), me = mine && mine.province === o.p;
          g.setAttribute('transform', 'translate(' + o.x + ' ' + o.y + ')');
          g.setAttribute('class', 'jm-pin' + (me ? ' jm-pin-me' : ''));
          g.innerHTML = '<g class="jm-in" style="animation-delay:' + (0.25 + i * 0.07).toFixed(2) + 's"><ellipse class="jm-pulse" rx="9" ry="4" style="animation-delay:' + (i * 0.23 % 2.4).toFixed(2) + 's"/><path class="jm-drop" d="M0 0C-3-7-11-12-11-21a11 11 0 1 1 22 0c0 9-8 14-11 21z"/><circle cy="-21" r="4.2" fill="#fff"/></g>';
          g.setAttribute('data-p', o.p); pins.appendChild(g);
        });
        var ps = Object.keys(prov).filter(function (k) { return prov[k] > 0; });
        var count = paths.filter(function (el) { return prov[el.getAttribute('data-p')] > 0; }).length;
        var nEl = box.querySelector('[data-jm-n]'), bar = box.querySelector('[data-jm-bar]');
        var top = ps.sort(function (a, b) { return prov[b] - prov[a]; }).slice(0, 5), mx = prov[top[0]] || 1;
        box.querySelector('[data-jm-top]').innerHTML = top.map(function (p) { return '<li><span>' + esc(jmName(p)) + '</span><i style="width:' + Math.max(4, Math.round(prov[p] / mx * 100)) + '%"></i><b>' + vn(prov[p]) + '</b></li>'; }).join('');
        var wait = paths.map(function (el) { return el.getAttribute('data-p'); }).filter(function (p) { return !prov[p]; });
        if (wait.length) { var w = box.querySelector('[data-jm-wait]'); w.innerHTML = '🌱 Còn <b>' + wait.length + '</b> nơi đang chờ người mở đường: ' + esc(wait.map(jmName).join(', ')) + '. <a href="/toi-chon-song-lanh/" data-cta="map_pledge">Chọn sống lành để thắp sáng tỉnh của bạn</a>'; w.hidden = false; }
        if (mine) { var m = box.querySelector('[data-jm-me]'); m.innerHTML = '📍 Bạn đã thắp sáng một điểm ở <b>' + esc(jmName(mine.province)) + '</b>. Cảm ơn bạn!'; m.hidden = false; }
        // chạm / rê chuột vào tỉnh hoặc ghim → hiện số người
        var show = function (p, ev) {
          if (!p) { tip.hidden = true; return; }
          var n = prov[p] || 0, r = holder.getBoundingClientRect();
          tip.innerHTML = '<b>' + esc(jmName(p)) + '</b>' + (n ? vn(n) + ' người đồng hành' : 'Chưa có ai. Hãy là người đầu tiên!');
          tip.hidden = false;
          var x = ev.clientX - r.left, y = ev.clientY - r.top;
          tip.style.left = Math.max(70, Math.min(r.width - 70, x)) + 'px'; tip.style.top = Math.max(0, y - 14) + 'px';
          paths.forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-p') === p); });
        };
        var pick = function (e) { var t = e.target.closest && e.target.closest('[data-p]'); return t && t.getAttribute('data-p'); };
        svg.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') show(pick(e), e); });
        svg.addEventListener('pointerleave', function () { tip.hidden = true; paths.forEach(function (el) { el.classList.remove('on'); }); });
        svg.addEventListener('click', function (e) { show(pick(e), e); });
        var run = function () {
          box.classList.add('jm-go');
          var t0 = performance.now();
          (function step(now) { var k = Math.min(1, (now - t0) / 1400); nEl.textContent = Math.round(count * (1 - Math.pow(1 - k, 3))); bar.style.width = (count / 34 * 100 * k) + '%'; if (k < 1) requestAnimationFrame(step); })(t0);
        };
        if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { box.classList.add('jm-go', 'jm-still'); nEl.textContent = count; bar.style.width = (count / 34 * 100) + '%'; return; }
        var io2 = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io2.disconnect(); run(); } }, { threshold: 0.25 }); io2.observe(box);
      }).catch(function () { });
    };
    box._jmGo = go; // ký cam kết xong → vẽ lại để ghim tỉnh của khách hiện ngay
    if (!('IntersectionObserver' in window)) return go();
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '600px 0px' });
    io.observe(box.parentNode);
  }
  function pledgeCard(name, no, cb) { // ảnh chứng nhận 1080×1350 vẽ ngay trên máy khách
    var W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'), logo = new Image();
    c.width = W; c.height = H;
    var green = '#0C5233', gold = '#906540', ink = '#262a1f', SERIF = '"Playfair Display", Georgia, serif', SANS = '"Be Vietnam Pro", system-ui, sans-serif';
    function fit(txt, font, size, max) { do { x.font = font.replace('#', size); size -= 2; } while (x.measureText(txt).width > max && size > 20); }
    function wrap(txt, X, y, max, lh) { var w = txt.split(' '), line = ''; w.forEach(function (word) { var t = line ? line + ' ' + word : word; if (x.measureText(t).width > max && line) { x.fillText(line, X, y); y += lh; line = word; } else line = t; }); x.fillText(line, X, y); return y + lh; }
    function draw() {
      x.fillStyle = '#F8EEDC'; x.fillRect(0, 0, W, H);
      x.strokeStyle = green; x.lineWidth = 6; x.strokeRect(40, 40, W - 80, H - 80);
      x.strokeStyle = '#C79666'; x.lineWidth = 2; x.strokeRect(58, 58, W - 116, H - 116);
      if (logo.naturalWidth) x.drawImage(logo, (W - 254) / 2, 92, 254, 180);
      x.textAlign = 'center'; x.fillStyle = gold; x.font = '600 28px ' + SANS;
      if ('letterSpacing' in x) x.letterSpacing = '6px';
      x.fillText('LỰA CHỌN CỦA TÔI', W / 2, 330);
      if ('letterSpacing' in x) x.letterSpacing = '0px';
      x.fillStyle = green; x.font = '600 84px ' + SERIF; x.fillText('Tôi chọn sống lành', W / 2, 435);
      x.fillStyle = gold; fit('Tôi, ' + name, 'italic 500 #px ' + SERIF, 58, 900); x.fillText('Tôi, ' + name, W / 2, 530);
      x.fillStyle = ink; x.font = '400 32px ' + SANS; x.fillText('chọn sống lành, để sống đáng. Từ hôm nay, mỗi ngày một chút:', W / 2, 600);
      x.textAlign = 'left'; var y = 680;
      [].map.call(document.querySelectorAll('.plg-list li'), function (li) { return li.textContent; }).forEach(function (it) {
        x.fillStyle = green; x.font = '700 34px ' + SANS; x.fillText('✓', 130, y);
        x.fillStyle = ink; x.font = '400 32px ' + SANS; y = wrap(it, 180, y, 770, 46) + 22;
      });
      x.textAlign = 'center';
      var by = Math.max(y + 10, 960);
      x.fillStyle = '#fff'; x.beginPath(); if (x.roundRect) x.roundRect(110, by, W - 220, 200, 24); else x.rect(110, by, W - 220, 200); x.fill();
      x.fillStyle = ink; x.font = '400 30px ' + SANS; x.fillText('Người thứ', W / 2, by + 52);
      x.fillStyle = green; x.font = '700 72px ' + SANS; x.fillText(vn(no), W / 2, by + 128);
      x.fillStyle = ink; x.font = '400 28px ' + SANS; x.fillText('trên hành trình 10 triệu người Việt sống khỏe hơn', W / 2, by + 176);
      var d = new Date(); x.fillStyle = gold; x.font = '500 26px ' + SANS;
      x.fillText('Ngày ' + ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + '  ·  thucduonglanh.vn/toi-chon-song-lanh', W / 2, H - 100);
      c.toBlob(cb, 'image/png');
    }
    var fonts = document.fonts && document.fonts.load ? Promise.all(['600 84px "Playfair Display"', 'italic 500 58px "Playfair Display"', '400 32px "Be Vietnam Pro"', '700 72px "Be Vietnam Pro"'].map(function (f) { return document.fonts.load(f, 'Tôi chọn sống lành'); })).catch(function () { }) : Promise.resolve();
    var img = new Promise(function (ok) { logo.onload = logo.onerror = ok; logo.src = '/assets/img/brand/logo@2x.png'; });
    Promise.all([fonts, img]).then(draw);
  }
  // Ô gõ tìm tỉnh [data-pv] (build.py page_pledge): gõ không dấu, gõ tên tỉnh cũ trước sáp nhập vẫn ra tỉnh mới; lên/xuống + Enter để chọn
  function pvMatch(list, q) {
    q = norm(q).replace(/^(tp\.?|thanh pho|tinh)\s+/, '').trim(); if (!q) return [];
    var seen = {}, out = [];
    list.forEach(function (e) {
      var a = norm(e[1] || e[0]), i = a.indexOf(q), ab = a.split(/[\s-]+/).map(function (x) { return x.charAt(0); }).join(''); // ab: chữ viết tắt (hn, hcm, qn…)
      if (i < 0 && ab.length > 1 && ab === q.replace(/\s/g, '')) i = 0;
      if (i < 0 || seen[e[0]]) return;
      if (i > 0 && a.charAt(i - 1) !== ' ') return; // khớp từ đầu một chữ: "ninh" ra Ninh Bình, Bắc Ninh, Quảng Ninh
      seen[e[0]] = 1; out.push({ n: e[0], a: e[2] ? e[1] : '', s: (i === 0 ? 0 : 1) + (e[1] ? 2 : 0) });
    });
    return out.sort(function (x, y) { return x.s - y.s; }).slice(0, 7);
  }
  function provPick(inp) { // tên tỉnh mới từ chữ khách gõ; null = không nhận ra
    var box = inp.closest('[data-pv]'), list = JSON.parse(box.getAttribute('data-pv')), v = inp.value.trim(), q = norm(v).replace(/^(tp\.?|thanh pho|tinh)\s+/, '').trim();
    for (var i = 0; i < list.length; i++) if (norm(list[i][0]) === q || (list[i][1] && norm(list[i][1]) === q)) return list[i][0];
    var m = pvMatch(list, v); return m.length === 1 ? m[0].n : null;
  }
  function initProvPick() {
    var box = document.querySelector('[data-pv]'); if (!box) return;
    var list = JSON.parse(box.getAttribute('data-pv')), inp = box.querySelector('input'), ul = box.querySelector('.pv-list'), items = [], cur = -1;
    function close() { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); cur = -1; }
    function mark() { [].forEach.call(ul.children, function (li, i) { li.classList.toggle('on', i === cur); li.setAttribute('aria-selected', i === cur ? 'true' : 'false'); }); }
    function pick(i) { if (!items[i]) return; inp.value = items[i].n; close(); }
    function render() {
      items = pvMatch(list, inp.value); cur = items.length ? 0 : -1;
      ul.innerHTML = items.length ? items.map(function (o, i) { return '<li role="option" id="pv' + i + '" data-i="' + i + '"><b>' + esc(o.n === 'Hồ Chí Minh' ? 'TP. Hồ Chí Minh' : o.n) + '</b>' + (o.a ? '<small>gồm ' + esc(o.a) + ' cũ</small>' : '') + '</li>'; }).join('')
        : (inp.value.trim() ? '<li class="pv-none">Chưa thấy tỉnh này. Bạn thử gõ lại, ví dụ: ha noi, nghe an</li>' : '');
      ul.hidden = !ul.innerHTML; inp.setAttribute('aria-expanded', ul.hidden ? 'false' : 'true'); mark();
    }
    inp.addEventListener('input', render);
    inp.addEventListener('focus', function () { if (inp.value.trim()) render(); });
    inp.addEventListener('keydown', function (e) {
      if (ul.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); cur = (cur + 1) % items.length; mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cur = (cur - 1 + items.length) % items.length; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(cur); }
      else if (e.key === 'Escape') close();
    });
    ul.addEventListener('mousedown', function (e) { e.preventDefault(); }); // giữ con trỏ trong ô khi bấm chọn
    ul.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) pick(+li.getAttribute('data-i')); });
    inp.addEventListener('blur', function () { setTimeout(close, 150); });
  }
  function initPledge() {
    var form = document.querySelector('[data-pledge]'); if (!form) return;
    initProvPick();
    var done = document.querySelector('[data-plg-done]'), msg = form.querySelector('[data-plg-msg]'), btns = form.querySelectorAll('button[type=submit]'), busy = function (on) { [].forEach.call(btns, function (x) { x.disabled = on; }); }, pick = '1';
    [].forEach.call(btns, function (x) { x.addEventListener('click', function () { pick = x.value; }); }); // nút nào được bấm: 1 = hiện tên, 0 = không hiện (Enter trong ô = nút chính)
    var shareUrl = location.origin + location.pathname + '?utm_source=cam_ket&utm_medium=chia_se', blob = null, imgUrl = ''; // UTM: CRM Marketing đếm được người ký nhờ bạn bè mời
    function showDone(p) {
      var gb = document.getElementById('giftBox'), gn = gb && gb.querySelector('#giftForm input[name=name]');
      if (gb && gb.getAttribute('data-pos') === 'pledge') { gb.setAttribute('data-ctx', '🌱 Đã chọn “Tôi chọn sống lành”'); if (gn && !gn.value) gn.value = p.name; }
      done.querySelector('[data-plg-name]').textContent = p.name; done.querySelector('[data-plg-no]').textContent = vn(p.no);
      var lit = done.querySelector('[data-plg-lit]');
      if (lit && p.province && document.querySelector('[data-jm]')) { lit.innerHTML = '📍 Bạn vừa thắp sáng thêm một điểm ở <b>' + esc(jmName(p.province)) + '</b> 🌱 <a href="#ban-do">Xem trên bản đồ</a>'; lit.hidden = false; }
      var wl = done.querySelector('[data-plg-wall]');
      if (wl) { wl.innerHTML = p.pub ? '🧱 Tên <b>' + esc(p.pub) + '</b> đã có trên <a href="/buc-tuong-song-lanh/?q=' + p.no + '" data-cta="pledge_wall">Bức tường Sống Lành</a>' : '🧱 <a href="/buc-tuong-song-lanh/" data-cta="pledge_wall">Xem Bức tường Sống Lành</a>: những người đã cùng chọn'; wl.hidden = false; }
      form.hidden = true; done.hidden = false;
      pledgeCard(p.name, p.no, function (b) {
        blob = b; if (imgUrl) URL.revokeObjectURL(imgUrl); imgUrl = URL.createObjectURL(b);
        done.querySelector('[data-plg-img]').src = imgUrl; done.querySelector('[data-plg-dl]').href = imgUrl;
      });
    }
    var saved = load('tdl_pledge', null); if (saved && saved.name && saved.no) showDone(saved);
    var prev = form.querySelector('[data-plg-prev]'), prev0 = prev && prev.innerHTML;
    var upd = function () { // xem trước tên sẽ hiện trên Bức tường
      var m = maskName(form.elements.name.value);
      if (prev) prev.innerHTML = m.length > 1 ? 'Nếu hiện tên, Bức tường sẽ ghi: <b>' + esc(m) + '</b>' + (form.elements.province.value.trim() ? ' · ' + esc(form.elements.province.value.trim()) : '') + '. Chỉ bạn nhận ra mình.' : prev0;
    };
    if (prev) { form.elements.name.addEventListener('input', upd); form.elements.province.addEventListener('change', upd); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements.name.value.trim(), u = CFG.endpoint, pvIn = form.elements.province, pv = pvIn.value.trim() ? provPick(pvIn) : '', show = (e.submitter ? e.submitter.value : pick) === '1'; pick = '1';
      if (name.length < 2) { msg.className = 'form-msg err'; msg.textContent = 'Bạn ghi giúp tên của mình nhé.'; form.elements.name.focus(); return; }
      if (pv === null) { msg.className = 'form-msg err'; msg.textContent = 'Chưa nhận ra tỉnh “' + pvIn.value.trim() + '”. Bạn chọn trong danh sách gợi ý, hoặc để trống cũng được nhé.'; pvIn.focus(); return; }
      if (!u) return;
      busy(true); msg.className = 'form-msg'; msg.textContent = 'Đang ghi lại lựa chọn của bạn…';
      fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'pledge', province: pv, show: show, pub: show ? maskName(name) : '', website: form.elements.website.value, src: sourceLabel().last }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          busy(false);
          if (!j || !j.ok) { msg.className = 'form-msg err'; msg.textContent = (j && j.error) || 'Chưa gửi được, bạn thử lại giúp nhé.'; return; }
          var p = { name: name, no: j.no, at: Date.now(), province: pv === 'Ở nước ngoài' ? '' : pv, pub: j.pub || '' }; save('tdl_pledge', p); msg.textContent = '';
          track('pledge', { wall: show ? 1 : 0 }); showDone(p);
          var jm = document.querySelector('[data-jm]'); if (jm && jm._jmGo && p.province) { jm.classList.remove('jm-go'); jm._jmGo(); }
          done.scrollIntoView({ behavior: 'smooth', block: 'start' });
        })
        .catch(function () { busy(false); msg.className = 'form-msg err'; msg.textContent = 'Mạng đang chập chờn, bạn thử lại giúp nhé.'; });
    });
    var text = 'Mình vừa chọn sống lành cùng Thực Dưỡng Lành, trên hành trình lan tỏa và truyền cảm hứng đến 10 triệu người Việt sống khỏe hơn mỗi ngày. Cùng chọn sống lành với mình nhé:';
    function copyInvite() { var t = text + ' ' + shareUrl; if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Đã sao chép lời mời – dán vào Zalo/Facebook để gửi', 'ok'); }); }
    done.querySelector('[data-plg-share]').addEventListener('click', function () {
      track('pledge_share', {});
      var f = blob && window.File ? new File([blob], 'toi-chon-song-lanh.png', { type: 'image/png' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: text + ' ' + shareUrl }).catch(function () { });
      else if (navigator.share) navigator.share({ title: 'Tôi chọn sống lành', text: text, url: shareUrl }).catch(function () { });
      else copyInvite();
    });
    done.querySelector('[data-plg-invite]').addEventListener('click', function () {
      track('pledge_invite', {});
      if (navigator.share) navigator.share({ title: 'Tôi chọn sống lành', text: text, url: shareUrl }).catch(function () { }); else copyInvite();
    });
    done.querySelector('[data-plg-dl]').addEventListener('click', function () { track('pledge_download', {}); });
    done.querySelector('[data-plg-again]').addEventListener('click', function () { form.reset(); done.hidden = true; form.hidden = false; form.elements.name.focus(); });
  }
  // ===== Bức tường Sống Lành /buc-tuong-song-lanh/ (build.py page_wall, wall_strip; api journey.js wall) =====
  // Che tên giống máy chủ (journey.js maskName): tên gọi giữ nguyên, họ + tên đệm còn chữ cái đầu. "nguyễn thu hà" → "N.T. Hà"
  function maskName(s) {
    var w = String(s || '').replace(/[0-9<>"`!@#$%^&*()_+=\[\]{};:,\/?|~]/g, ' ').split(/[\s.]+/).filter(Boolean).map(function (v) { return v.charAt(0).toUpperCase() + v.slice(1).toLowerCase(); });
    if (!w.length) return '';
    var last = w.pop();
    return (w.length ? w.map(function (v) { return v.charAt(0) + '.'; }).join('') + ' ' : '') + last.slice(0, 20);
  }
  function wallApi(q) { return jrApi() ? jrApi().replace(/journey$/, 'wall') + (q ? '?' + q : '') : ''; }
  function wallDate(t) { var d = new Date(t); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function initWallStrip() {
    var boxes = document.querySelectorAll('[data-wst]'), u = wallApi(); if (!boxes.length || !u) return;
    fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      var L = ((j && j.rows) || []).filter(function (r) { return r.n; }).slice(0, 16); if (L.length < 3) return; // ít quá thì chưa hiện
      var h = L.map(function (r) { return '<span class="wst-it"><b>' + esc(r.n) + '</b>' + (r.p ? ' · ' + esc(jmName(r.p)) : '') + '</span>'; }).join('');
      boxes.forEach(function (b) { var tr = b.querySelector('[data-wst-track]'); tr.innerHTML = h + '<span aria-hidden="true" class="wst-dup">' + h + '</span>'; tr.style.animationDuration = Math.max(20, L.length * 4) + 's'; b.hidden = false; });
    }).catch(function () { });
  }
  function initWall() {
    var form = document.querySelector('[data-wl-form]'); if (!form || !wallApi()) return;
    var list = document.querySelector('[data-wl-list]'), sum = document.querySelector('[data-wl-sum]'), more = document.querySelector('[data-wl-more]'), next = 0, cur = '', mine = load('tdl_pledge', null);
    var qs0 = new URLSearchParams(location.search); form.elements.q.value = qs0.get('q') || ''; if (qs0.get('p')) form.elements.p.value = qs0.get('p');
    function card(r) {
      var me = mine && mine.no && r.no === mine.no;
      return '<li class="wl-it' + (r.n ? '' : ' wl-anon') + (me ? ' wl-me' : '') + '"><span class="wl-ic" aria-hidden="true">🌱</span><span class="wl-tx"><b>' + (r.n ? esc(r.n) : 'Một người bạn') + '</b>' + (me ? '<em>Đây là bạn</em>' : '') +
        '<small>' + [r.p ? '📍 ' + esc(jmName(r.p)) : '', r.no ? 'Người thứ ' + vn(r.no) : '', wallDate(r.t)].filter(Boolean).join(' · ') + '</small></span></li>';
    }
    function go(add) {
      var q = form.elements.q.value.trim(), p = form.elements.p.value, ps = new URLSearchParams();
      if (q) ps.set('q', q); if (p) ps.set('p', p);
      if (!add) { cur = ps.toString(); next = 0; history.replaceState(null, '', location.pathname + (cur ? '?' + cur : '')); sum.textContent = 'Đang tìm…'; }
      if (add && next) ps.set('b', next);
      more.hidden = true;
      fetch(wallApi(ps.toString())).then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) throw 0;
        var rows = j.rows || [];
        if (add) list.insertAdjacentHTML('beforeend', rows.map(card).join('')); else list.innerHTML = rows.map(card).join('');
        next = j.more || 0; more.hidden = !next;
        if (!add) sum.innerHTML = q || p ? (rows.length ? 'Tìm thấy <b>' + (next ? rows.length + '+' : rows.length) + '</b> người' + (q ? ' với “' + esc(q) + '”' : '') + (p ? ' ở ' + esc(jmName(p)) : '') + '.' : 'Chưa thấy ai' + (q ? ' tên “' + esc(q) + '”' : '') + (p ? ' ở ' + esc(jmName(p)) : '') + '. Bạn thử gõ tên gọi thôi (ví dụ “ha”), hoặc số thứ tự trên ảnh chứng nhận.')
          : (j.named ? '<b>' + vn(j.named) + '</b> người đã để tên trên Bức tường. Mới nhất ở trên cùng.' : 'Mới nhất ở trên cùng.');
        if (q || p) track('wall_search', { found: rows.length });
      }).catch(function () { sum.textContent = 'Mạng đang chập chờn, bạn thử lại giúp nhé.'; });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); go(false); });
    form.elements.p.addEventListener('change', function () { go(false); });
    more.addEventListener('click', function () { go(true); });
    go(false);
  }
  // ===== Trò chơi "Bạn còn mấy ngón tay?" /ngon-tay-song-lanh/ (build.py page_quiz, data/quiz.json) =====
  // Gửi về api chỉ điểm + tên thói quen bị hạ ngón + nguồn (journey.js quiz), không tên/SĐT. Kết quả, thử thách 7 ngày lưu tdl_quiz trên máy khách.
  function quizCard(score, n, tier, cb) { // ảnh kết quả 1080×1080 vẽ trên máy khách
    var W = 1080, c = document.createElement('canvas'), x = c.getContext('2d'), logo = new Image();
    c.width = W; c.height = W;
    var green = '#0C5233', gold = '#906540', ink = '#262a1f', SERIF = '"Playfair Display", Georgia, serif', SANS = '"Be Vietnam Pro", system-ui, sans-serif';
    function rr(X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); x.fill(); }
    function hand(cx, flip, down) { // giống .qz-hand (CSS): ngón 0 = ngón cái
      x.save(); x.translate(cx, 430); if (flip) x.scale(-1, 1); x.translate(-112, 0);
      var F = [[0, 0, 0, 0], [48, 116, 36, 116], [90, 132, 36, 132], [132, 120, 36, 120], [174, 96, 34, 96]];
      for (var i = 1; i < 5; i++) { var d = down[i]; x.fillStyle = d ? '#E2CBAE' : '#F3CFA8'; var h = d ? 64 : F[i][1]; rr(F[i][0], 124 - h + 28, F[i][2], h, 18); }
      x.save(); x.translate(62, 250); x.rotate(-0.7); x.fillStyle = down[0] ? '#E2CBAE' : '#F3CFA8'; var th = down[0] ? 70 : 118; rr(-18, -th, 36, th, 18); x.restore();
      x.fillStyle = '#F3CFA8'; rr(44, 124, 172, 160, 52);
      x.restore();
    }
    function draw() {
      x.fillStyle = '#F8EEDC'; x.fillRect(0, 0, W, W);
      x.strokeStyle = green; x.lineWidth = 6; x.strokeRect(36, 36, W - 72, W - 72);
      if (logo.naturalWidth) x.drawImage(logo, (W - 198) / 2, 70, 198, 140);
      x.textAlign = 'center'; x.fillStyle = gold; x.font = '600 28px ' + SANS;
      if ('letterSpacing' in x) x.letterSpacing = '5px';
      x.fillText('BẠN CÒN MẤY NGÓN TAY?', W / 2, 262);
      if ('letterSpacing' in x) x.letterSpacing = '0px';
      x.fillStyle = green; x.font = '600 66px ' + SERIF; x.fillText('Mình còn ' + score + '/' + n + ' ngón tay', W / 2, 350);
      var dn = []; for (var k = 0; k < 10; k++) dn.push(k >= score); // ngón hạ: từ ngón út tay phải vào trong
      hand(W / 2 - 150, true, dn.slice(0, 5)); hand(W / 2 + 150, false, dn.slice(5));
      x.fillStyle = '#fff'; rr(150, 790, W - 300, 110, 24);
      x.fillStyle = green; x.font = '700 44px ' + SANS; x.fillText((tier.icon || '') + ' ' + (tier.title || ''), W / 2, 862);
      x.fillStyle = ink; x.font = '400 30px ' + SANS; x.fillText('Bạn còn mấy ngón? Chơi thử 1 phút tại', W / 2, 960);
      x.fillStyle = gold; x.font = '600 30px ' + SANS; x.fillText('thucduonglanh.vn/ngon-tay-song-lanh', W / 2, 1002);
      c.toBlob(cb, 'image/png');
    }
    var fonts = document.fonts && document.fonts.load ? Promise.all(['600 66px "Playfair Display"', '400 30px "Be Vietnam Pro"', '700 44px "Be Vietnam Pro"'].map(function (f) { return document.fonts.load(f, 'Mình còn ngón tay'); })).catch(function () { }) : Promise.resolve();
    var img = new Promise(function (ok) { logo.onload = logo.onerror = ok; logo.src = '/assets/img/brand/logo@2x.png'; });
    Promise.all([fonts, img]).then(draw);
  }
  function initQuiz() {
    var box = document.querySelector('[data-quiz]'), dataEl = document.getElementById('qz-data'); if (!box || !dataEl) return;
    var D; try { D = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var Q = D.questions || [], n = Q.length, ans = [], i = 0, blob = null, imgUrl = '', cur = null;
    var $q = function (s) { return document.querySelector(s); };
    var start = $q('[data-qz-start]'), play = $q('[data-qz-play]'), done = $q('[data-qz-done]'), more = $q('[data-qz-more]');
    var fingers = [].slice.call(box.querySelectorAll('[data-qz-f]'));
    var st = load('tdl_quiz', {}) || {};
    var shareUrl = location.origin + location.pathname + '?utm_source=ngon_tay&utm_medium=chia_se';
    function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function addDay(s, k) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function setHands(left) { // left = số ngón còn giữ trên tổng 10 ngón (n câu ≠ 10 thì quy đổi)
      var keep = Math.round(left * 10 / (n || 10));
      fingers.forEach(function (f) { f.classList.toggle('down', Number(f.getAttribute('data-qz-f')) >= keep); });
    }
    function scoreOf(a) { return a.reduce(function (t, v) { return t + (v ? 1 : 0); }, 0); }
    function render() {
      var q = Q[i], left = n - (ans.length - scoreOf(ans));
      $q('[data-qz-step]').textContent = 'Câu ' + (i + 1) + '/' + n;
      $q('[data-qz-bar]').style.width = (i / n * 100) + '%';
      $q('[data-qz-left]').textContent = left;
      $q('[data-qz-ic]').textContent = q.icon || '';
      $q('[data-qz-q]').textContent = q.q; $q('[data-qz-fun]').textContent = q.fun || '';
      $q('[data-qz-back]').hidden = i === 0;
      setHands(left);
    }
    function go() {
      ans = []; i = 0; start.hidden = true; done.hidden = true; more.hidden = true; play.hidden = false; render();
      track('quiz_start', {}); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function tierOf(s) { var R = D.results || []; for (var k = 0; k < R.length; k++) if (s >= (Number(R[k].min) || 0)) return R[k]; return R[R.length - 1] || {}; }
    function finish() {
      var s = scoreOf(ans), miss = []; ans.forEach(function (v, k) { if (!v) miss.push(k); });
      var r = { score: s, miss: miss, at: Date.now() };
      st.prev = st.last || null; st.last = r; save('tdl_quiz', st);
      track('quiz_complete', { score: s });
      var u = CFG.endpoint;
      if (u) fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'quiz', score: s, total: n, miss: miss.map(function (k) { return Q[k].habit || Q[k].q; }), src: sourceLabel().last }) }).catch(function () { });
      show(r, st.prev);
    }
    function show(r, prev) {
      cur = r; var s = r.score, tier = tierOf(s);
      start.hidden = true; play.hidden = true; done.hidden = false; more.hidden = false;
      setHands(s);
      $q('[data-qz-score]').textContent = s; $q('[data-qz-tic]').textContent = tier.icon || ''; $q('[data-qz-title]').textContent = tier.title || ''; $q('[data-qz-msg]').textContent = tier.text || '';
      var cmp = $q('[data-qz-cmp]');
      if (prev && prev.at !== r.at) { var d = s - prev.score; cmp.hidden = false; cmp.textContent = d > 0 ? '🎉 Lần trước bạn còn ' + prev.score + ' ngón, lần này dựng lại được thêm ' + d + ' ngón. Tuyệt quá!' : d === 0 ? 'Lần trước bạn cũng còn ' + prev.score + ' ngón. Thử thách 7 ngày bên dưới sẽ giúp bạn dựng thêm một ngón đấy!' : 'Lần trước bạn còn ' + prev.score + ' ngón. Không sao, tuần này mình làm lại nhé!'; }
      else cmp.hidden = true;
      // việc nhỏ cho từng ngón bị hạ
      var tips = $q('[data-qz-tips]');
      tips.innerHTML = r.miss.map(function (k) { var q = Q[k]; return q ? '<li><span class="qz-tic">' + esc(q.icon || '') + '</span><div><b>' + esc(q.habit || q.q) + '</b><p>' + esc(q.tip || '') + '</p></div></li>' : ''; }).join('');
      $q('[data-qz-tips-box]').hidden = !r.miss.length;
      // gợi ý sản phẩm: tối đa 2, chỉ ở câu có gắn sản phẩm
      var seen = {}, P = r.miss.map(function (k) { return Q[k]; }).filter(function (q) { var p = q && q.product && D.products[q.product]; if (!p || seen[q.product]) return false; seen[q.product] = 1; return true; }).slice(0, 2);
      $q('[data-qz-prods]').hidden = !P.length;
      $q('[data-qz-prod-list]').innerHTML = P.map(function (q) { var p = D.products[q.product]; return '<a class="qz-prod" href="' + p.url + '" data-cta="quiz_product">' + (p.img ? '<img src="' + p.img + '" alt="" width="72" height="72" loading="lazy">' : '') + '<span><small>' + esc(q.product_lead || q.habit || '') + '</small><b>' + esc(p.name) + '</b>' + esc(p.pitch) + '</span><em>Xem →</em></a>'; }).join('');
      renderCh();
      var gb = document.getElementById('giftBox');
      if (gb && gb.getAttribute('data-pos') === 'quiz') gb.setAttribute('data-ctx', '🖐 Trò chơi: còn ' + s + '/' + n + ' ngón' + (r.miss.length ? ' · cần cải thiện: ' + r.miss.map(function (k) { return Q[k] ? Q[k].habit || Q[k].q : ''; }).filter(Boolean).join(', ') : ''));
      // ảnh kết quả
      blob = null;
      quizCard(s, n, tier, function (b) {
        blob = b; if (imgUrl) URL.revokeObjectURL(imgUrl); imgUrl = URL.createObjectURL(b);
        var im = $q('[data-qz-img]'); im.src = imgUrl; im.hidden = false; $q('[data-qz-dl]').href = imgUrl;
      });
    }
    // thử thách 7 ngày (chỉ trên máy khách)
    function renderCh() {
      var miss = (cur && cur.miss) || [], ch = st.ch, chBox = $q('[data-qz-ch]');
      var pick = $q('[data-qz-ch-pick]'), run = $q('[data-qz-ch-run]');
      if (!ch && !miss.length) { chBox.hidden = true; return; }
      chBox.hidden = false;
      if (!ch) {
        pick.hidden = false; run.hidden = true;
        $q('[data-qz-picks]').innerHTML = miss.map(function (k) { var q = Q[k]; return '<button type="button" class="qz-pick" data-qz-pick="' + k + '">' + esc(q.icon || '') + ' ' + esc(q.habit || q.q) + '</button>'; }).join('');
        return;
      }
      pick.hidden = true; run.hidden = false;
      $q('[data-qz-ch-name]').textContent = (ch.icon ? ch.icon + ' ' : '') + ch.habit;
      var t = today(), cnt = 0, h = '';
      for (var k = 0; k < 7; k++) {
        var dd = addDay(ch.start, k), on = ch.done.indexOf(dd) >= 0, fut = dd > t; if (on) cnt++;
        h += '<button type="button" class="qz-day' + (on ? ' on' : '') + (dd === t ? ' now' : '') + '" data-qz-day="' + dd + '"' + (fut ? ' disabled' : '') + ' aria-pressed="' + on + '"><small>Ngày ' + (k + 1) + '</small><b>' + (on ? '✓' : dd.slice(8) + '/' + dd.slice(5, 7)) + '</b></button>';
      }
      $q('[data-qz-days]').innerHTML = h;
      var end = addDay(ch.start, 6), msg = $q('[data-qz-ch-msg]');
      msg.innerHTML = t > end || cnt === 7 ? (cnt >= 5 ? '🎉 Bạn làm được ' + cnt + '/7 ngày. ' : 'Bạn làm được ' + cnt + '/7 ngày, vậy là đã bắt đầu rồi! ') + '<button type="button" class="link-btn" data-qz-again>Chơi lại để xem mình còn mấy ngón</button>'
        : cnt ? 'Đã làm được <b>' + cnt + '/7</b> ngày. Cố lên, ngón tay đang dựng dần lên đấy! 💪' : 'Hôm nay làm được thì bấm vào ô <b>Ngày 1</b> để tích ✓ nhé.';
    }
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-qz-go]')) return go();
      if (e.target.closest('[data-qz-show]')) return show(st.last, null);
      var a = e.target.closest('[data-qz-a]');
      if (a && !play.hidden) {
        ans[i] = a.getAttribute('data-qz-a') === '1'; i++;
        if (i >= n) { setHands(scoreOf(ans)); setTimeout(finish, 350); } else render();
        var qe = $q('[data-qz-q]'); if (qe && i < n) qe.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest('[data-qz-back]') && i > 0) { i--; ans.length = i; render(); }
    });
    document.addEventListener('click', function (e) {
      var p = e.target.closest('[data-qz-pick]');
      if (p) { var q = Q[Number(p.getAttribute('data-qz-pick'))]; st.ch = { habit: q.habit || q.q, icon: q.icon || '', start: today(), done: [] }; save('tdl_quiz', st); track('quiz_challenge', {}); renderCh(); return; }
      var d = e.target.closest('[data-qz-day]');
      if (d && st.ch) { var v = d.getAttribute('data-qz-day'), L = st.ch.done, j = L.indexOf(v); if (j >= 0) L.splice(j, 1); else L.push(v); save('tdl_quiz', st); renderCh(); return; }
      if (e.target.closest('[data-qz-ch-reset]')) { if (confirm('Bỏ thử thách đang làm và chọn thói quen khác?')) { delete st.ch; save('tdl_quiz', st); renderCh(); } return; }
      if (e.target.closest('[data-qz-again]')) { if (st.ch && addDay(st.ch.start, 6) < today()) { delete st.ch; save('tdl_quiz', st); } go(); }
    });
    var text = function () { return 'Mình còn ' + (cur ? cur.score : 0) + '/' + n + ' ngón tay trong trò chơi "Bạn còn mấy ngón tay?" của Thực Dưỡng Lành 😄 Bạn còn mấy ngón? Chơi thử 1 phút:'; };
    function copy(t) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Đã sao chép – dán vào Zalo/Facebook để gửi', 'ok'); }); }
    $q('[data-qz-share]').addEventListener('click', function () {
      track('quiz_share', {});
      var f = blob && window.File ? new File([blob], 'ngon-tay-song-lanh.png', { type: 'image/png' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: text() + ' ' + shareUrl }).catch(function () { });
      else if (navigator.share) navigator.share({ title: 'Bạn còn mấy ngón tay?', text: text(), url: shareUrl }).catch(function () { });
      else copy(text() + ' ' + shareUrl);
    });
    $q('[data-qz-invite]').addEventListener('click', function () {
      track('quiz_invite', {});
      var t = 'Thử chơi trò "Bạn còn mấy ngón tay?" xem lối sống của bạn được mấy điểm nhé, mình còn ' + (cur ? cur.score : 0) + ' ngón đó 😄';
      if (navigator.share) navigator.share({ title: 'Bạn còn mấy ngón tay?', text: t, url: shareUrl }).catch(function () { }); else copy(t + ' ' + shareUrl);
    });
    $q('[data-qz-dl]').addEventListener('click', function () { track('quiz_download', {}); });
    // đã chơi trước đó: hiện lời nhắc + nút xem lại kết quả, thử thách
    if (st.last) {
      var l = $q('[data-qz-last]'); l.hidden = false;
      l.innerHTML = 'Lần trước bạn còn <b>' + st.last.score + '/' + n + '</b> ngón' + (st.ch ? ' · đang thử thách: ' + esc(st.ch.habit) : '') + '. <button type="button" class="link-btn" data-qz-show>Xem lại kết quả</button>';
      if (st.ch) { cur = st.last; }
    }
  }
  // ===== Cổng vào nhóm Zalo /nhom-zalo/ (build.py page_zalo_gate): để lại tên + số Zalo → CRM khách hỏi "Nhóm Zalo (Website)" → mới hiện nút vào nhóm =====
  function initZaloGate() {
    var box = $('#zgBox'); if (!box) return;
    var form = $('#zgForm', box), done = $('.ebf-done', box), quick = $('.zg-quick', box), lead = giftLead();
    function show(st) { form.hidden = st !== 'form'; done.hidden = st !== 'done'; quick.hidden = st !== 'quick'; if (st === 'done') grantWvc(); }
    function ctx() { var q = (load('tdl_quiz', {}) || {}).last; return [q ? '🖐 Trò chơi: còn ' + q.score + ' ngón' : '', load('tdl_pledge', null) ? '🌱 Đã chọn sống lành' : ''].filter(Boolean).join(' · '); }
    function report(l, cs, again, hs) {
      var src = sourceLabel(), pos = qs('tu'); hs = hs || [];
      send({ type: 'contact', kind: 'zalo', again: again, name: l.name, phone: l.phone, email: '', concern: cs.join(', '), hard: hs.join(', '), ctx: ctx(), pos: pos, source: src.last, created: new Date().toISOString(), page: location.href,
        message: '👥 ' + (again ? 'Bấm vào nhóm Zalo (đã có số)' : 'Xin vào nhóm Zalo') + (cs.length ? ' · Quan tâm: ' + cs.join(', ') : '') + (hs.length ? ' · Khó khăn: ' + hs.join(', ') : '') + (pos ? ' · bấm từ web: ' + pos : '') + ' · Nguồn: ' + src.last }).catch(function () { });
      track('generate_lead', { form: 'zalo_group', location: pos || 'direct', returning: again ? 1 : 0 });
      save('tdl_zalo', { t: Date.now() });
    }
    var g = $('[data-zg-gift]', box); if (g) g.addEventListener('click', function () { g.href = giftUrl('camnang', g.getAttribute('href').split('?')[0]); save('tdl_camnang', { t: Date.now() }); });
    if (load('tdl_zalo', null) && lead) show('done');
    else if (lead) { $('[data-zg-name]', quick).textContent = lead.name; $('[data-zg-phone]', quick).textContent = lead.phone.replace(/^(\d{4})\d+(\d{3})$/, '$1***$2'); show('quick'); }
    $('[data-zg-quick]', quick).addEventListener('click', function () { report(lead, [], true); setTimeout(function () { show('done'); }, 300); }); // link mở nhóm luôn (1 chạm)
    $('[data-zg-other]', quick).addEventListener('click', function () { show('form'); form.elements.name.focus(); });
    $('[data-zg-join]', done).addEventListener('click', function () { track('zalo_group_join', { location: qs('tu') || 'direct' }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.form-msg', form); msg.className = 'form-msg';
      if (form.elements.website.value) return;
      if (!validate(form)) { msg.className = 'form-msg err'; msg.textContent = 'Vui lòng điền họ tên và số điện thoại đúng (10 số).'; return; }
      var l = { name: form.elements.name.value.trim(), phone: normPhone(form.elements.phone.value) }, cs = $$('input[name=concern]:checked', form).map(function (c) { return c.value; }), hs = $$('input[name=hard]:checked', form).map(function (c) { return c.value; });
      report(l, cs, false, hs);
      var old = giftLead() || {}; save('tdl_lead', { name: l.name, phone: l.phone, concern: cs.length ? cs : old.concern || [], gifts: old.gifts || [], t: Date.now() });
      show('done'); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  // ===== Landing quảng cáo Bộ Ở Cữ /bo-o-cu/ (build.py page_ocx): để số giữ bộ → khách hỏi trong CRM + Telegram =====
  function initOcx() {
    var box = $('#ocxBox'); if (!box) return;
    var form = $('#ocxForm', box), done = $('.ocx-done', box), bar = $('.ocx-bar'), dat = $('#dat');
    function show(l) { $('[data-ocx-name]', done).textContent = l.name; $('[data-ocx-phone]', done).textContent = l.phone; form.hidden = true; done.hidden = false; }
    var old = load('tdl_ocx', null); if (old && old.name) show(old);
    $$('[data-until]').forEach(function (u) { if (new Date(u.getAttribute('data-until') + 'T23:59:59+07:00') < new Date()) u.hidden = true; }); // hết hạn quà đợt này: tự ẩn dòng hạn
    if (bar && dat && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { bar.classList.toggle('off', es[0].isIntersecting); }).observe(dat);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.form-msg', form); msg.className = 'form-msg';
      if (form.elements.website.value) return;
      if (!validate(form)) { msg.className = 'form-msg err'; msg.textContent = 'Mẹ điền giúp shop họ tên và số điện thoại đúng (10 số) nhé.'; return; }
      var l = { name: form.elements.name.value.trim(), phone: normPhone(form.elements.phone.value) }, pk = (form.querySelector('input[name=pack]:checked') || {}).value || '', wh = form.elements.where.value.trim().slice(0, 200), src = sourceLabel();
      send({ type: 'contact', name: l.name, phone: l.phone, email: '', source: src.last, created: new Date().toISOString(), page: location.href,
        message: '🍵 GIỮ BỘ Ở CỮ THẢNH THƠI (landing quảng cáo)\n📦 ' + pk + (wh ? '\n📍 Giao tới: ' + wh : '') + '\n🔗 Nguồn: ' + src.last + '\n👉 Gọi xác nhận địa chỉ, giờ giao rồi lên đơn trong CRM' }).catch(function () { });
      track('generate_lead', { form: 'bo_o_cu', pack: /6 Tuần/.test(pk) ? '6_tuan' : '21_ngay' });
      save('tdl_ocx', { name: l.name, phone: l.phone, t: Date.now() });
      var g = giftLead() || {}; save('tdl_lead', { name: l.name, phone: l.phone, concern: g.concern || [], gifts: g.gifts || [], t: Date.now() });
      show(l); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  /* ---------- 🧧 Quà Tết 2027 /qua-tet/ (build.py page_qtet): form mua chung cho hội / công ty → khách hỏi "Form website" + Telegram ---------- */
  function initQtet() {
    var box = $('#qtetBox'); if (!box) return;
    var form = $('#qtetForm', box), done = $('.ocx-done', box), bar = $('.ocx-bar'), set = $('#set');
    // 🏢 ?tep=cong-ty|clb|chua: lời chào riêng cho tệp cửa ngõ (build.py QTET["tep"], khoá K133, 02/12/2026); nút chính dẫn thẳng xuống báo giá mua chung
    var tep = null, tk = (location.search.match(/[?&]tep=([a-z-]+)/) || [])[1];
    var dn = $('[data-cta="qtet_to_dn"]'); if (tk === 'cong-ty' && dn) { location.replace(dn.getAttribute('href') + location.search.replace(/([?&])tep=cong-ty&?/, '$1').replace(/[?&]$/, '')); return; } // công ty có trang riêng từ 30/12/2026
    try { tep = tk ? JSON.parse(($('#qtetTep') || {}).textContent || '{}')[tk] || null : null; } catch (e) { }
    if (tep) {
      var hero = $('.qtet-hero'), mc = $('#mua-chung'), t = function (el, h) { if (el && h) el.innerHTML = h; };
      t($('.ocx-eye', hero), tep.eye); t($('h1', hero), tep.h1); t($('.ocx-lead', hero), tep.lead); t($('h2', mc), tep.h2);
      var c1 = $('.ocx-cta .ocx-btn', hero); if (c1) { c1.href = '#mua-chung'; c1.textContent = 'Nhận báo giá mua chung'; c1.setAttribute('data-cta', 'qtet_tep_' + tk); }
      if (form.elements.org && tep.org) form.elements.org.placeholder = tep.org;
      track('view_item_list', { item_list_id: 'qua_tet_tep_' + tk });
    }
    if (bar && set && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { bar.classList.toggle('off', es[0].isIntersecting); }).observe(set);
    // thiệp viết tay: xem trước, nhớ lại để tự điền vào đơn (giftBox)
    (function () {
      var root = $('#qtetThiep'), L = JSON.parse(($('#qtetLoi') || {}).textContent || 'null'); if (!root || !L) return;
      var W = load('tdl_qtet_thiep', {}) || {}, who = W.w === 'nt' ? 'nt' : 'bm', wish = $('#qtetWish'), ky = $('#qtetKy'), mau = $('[data-tg-mau]', root);
      function paint() {
        var t = wish.value.trim(); $('[data-tg-text]', root).textContent = t || L[who][0]; $('[data-tg-ky]', root).textContent = ky.value.trim() || (who === 'bm' ? 'Con của bố mẹ' : 'Người gửi');
        $$('button', mau).forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === t ? 'true' : 'false'); });
      }
      function keep() { save('tdl_qtet_thiep', { w: who, t: wish.value, k: ky.value }); paint(); }
      function loi() {
        $$('[data-tg-for]', root).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tg-for') === who ? 'true' : 'false'); });
        mau.innerHTML = L[who].map(function (t) { return '<button type="button" aria-pressed="false">' + esc(t) + '</button>'; }).join('');
        $$('button', mau).forEach(function (b) { b.addEventListener('click', function () { wish.value = b.textContent; keep(); track('select_content', { content_type: 'thiep_qua_tet_gd' }); }); });
      }
      wish.value = W.t || ''; ky.value = W.k || '';
      $$('[data-tg-for]', root).forEach(function (b) { b.addEventListener('click', function () { who = b.getAttribute('data-tg-for'); loi(); paint(); }); });
      wish.addEventListener('input', keep); ky.addEventListener('input', keep); loi(); paint();
    })();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.form-msg', form); msg.className = 'form-msg';
      if (form.elements.website.value) return;
      if (!validate(form)) { msg.className = 'form-msg err'; msg.textContent = 'Anh chị điền giúp họ tên và số điện thoại đúng (10 số) nhé.'; return; }
      var f = form.elements, l = { name: f.name.value.trim(), phone: normPhone(f.phone.value) }, pk = (form.querySelector('input[name=pack]:checked') || {}).value || '', src = sourceLabel();
      var org = f.org.value.trim().slice(0, 150), qty = f.qty.value.trim().slice(0, 30), when = f.when.value.trim().slice(0, 60);
      send({ type: 'contact', name: l.name, phone: l.phone, email: '', source: src.last, created: new Date().toISOString(), page: location.href,
        message: '🧧 QUÀ TẾT MUA CHUNG (hội / CLB / đạo tràng)' + (tep ? '\n🏷 Tệp: ' + tep.n : '') + (org ? '\n🏢 ' + org : '') + (qty ? '\n📦 Số set: ' + qty : '') + '\n🎁 ' + pk + (when ? '\n📅 Cần nhận trước: ' + when : '') + '\n🔗 Nguồn: ' + src.last + '\n👉 Gửi báo giá theo bảng giá quà công ty (từ 10 set) trong ngày' }).catch(function () { });
      track('generate_lead', { form: 'qua_tet_b2b', tep: tk || '' });
      var g = giftLead() || {}; save('tdl_lead', { name: l.name, phone: l.phone, concern: g.concern || [], gifts: g.gifts || [], t: Date.now() });
      $('[data-qtet-name]', done).textContent = l.name; $('[data-qtet-phone]', done).textContent = l.phone; form.hidden = true; done.hidden = false;
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  /* ---------- 🎁 Quà Tết doanh nghiệp /qua-tet-song-lanh/ (build.py page_qtdn, data/qua-tet-dn.json, 30/12/2026): chọn số set → giá theo bậc → gửi đơn = khách hỏi "Form website" + Telegram ---------- */
  /* 🧧 Lối vào quà Tết toàn web: phần tử có data-tet-den="YYYY-MM-DD" tự ẩn sau ngày đó (giờ Việt Nam), không cần dựng lại web */
  function initTetNoiBat() {
    var d = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    $$('[data-tet-den]').forEach(function (el) { if (d > el.getAttribute('data-tet-den')) el.classList.add('tet-het'); });
  }
  function initQtdn() {
    var root = $('#qtdn'); if (!root) return;
    var C = JSON.parse($('#qtdData').textContent), Q = load('tdl_qtdn', {}) || {}, form = $('#qtdForm'), box = $('#qtdBox'), bar = $('#qtdBar'), vnd = function (n) { return money(n).replace(' ₫', 'đ'); };
    function calc(Z) { // bậc giá tính theo tổng số set của cả đơn; Z: thử với số khác (ô gợi ý)
      Z = Z || Q;
      var L = C.sets.filter(function (s) { return Z[s.id] > 0; }), n = L.reduce(function (a, s) { return a + Z[s.id]; }, 0), t = 0;
      C.tiers.forEach(function (m, i) { if (n >= m) t = i; });
      var small = n < C.min && L.length > 0 && L.every(function (s) { return s.small; }), need = small ? C.min_small : C.min, ok = n >= need, total = 0;
      var rows = L.map(function (s) { var p = small ? s.small : s.price[t], x = p * Z[s.id]; total += x; return { s: s, q: Z[s.id], p: p, x: x }; });
      var next = C.tiers[t + 1] && n >= C.min ? C.tiers[t + 1] : 0, save = next ? rows.reduce(function (a, r) { return a + (r.p - r.s.price[t + 1]) * r.q; }, 0) : 0;
      return { n: n, t: t, small: small, need: need, ok: ok, total: total, rows: rows, next: next, save: save };
    }
    function sumHtml(c) {
      if (!c.n) return '<p>Chưa chọn set nào. Anh chị <a href="#set">chọn set</a>, hoặc cứ để lại số, bên em tư vấn và gửi báo giá.</p>';
      return '<ul>' + c.rows.map(function (r) { return '<li><span>' + r.q + ' set ' + esc(r.s.name) + ' × ' + vnd(r.p) + '</span><b>' + vnd(r.x) + '</b></li>'; }).join('') + '</ul><p class="qtd-tot"><span>Tạm tính ' + c.n + ' set</span><b>' + vnd(c.total) + '</b></p>'
        + (!c.ok ? '<p class="qtd-nud">Giá này dành cho đơn từ ' + c.need + ' set. Anh chị thêm ' + (c.need - c.n) + ' set nữa, hoặc cứ gửi, bên em báo giá riêng.</p>'
          : c.save > 0 ? '<p class="qtd-nud">Thêm ' + (c.next - c.n) + ' set nữa, các set đã chọn giảm thêm ' + vnd(c.save) + '.</p>' : '');
    }
    function paint() {
      var c = calc();
      C.sets.forEach(function (s) {
        var el = $('[data-qtd-set="' + s.id + '"]', root), q = Q[s.id] || 0, i = $('[data-qtd-qty]', el);
        $('[data-qtd-add]', el).hidden = q > 0; $('.qtd-step', el).hidden = !q; el.classList.toggle('on', q > 0);
        if (document.activeElement !== i) i.value = q;
        $('[data-qtd-price]', el).textContent = vnd(c.small && s.small ? s.small : s.price[c.t]);
        $('[data-qtd-line]', el).textContent = q ? vnd((c.small && s.small ? s.small : s.price[c.t]) * q) : '';
      });
      $('[data-qtd-sum]', root).innerHTML = sumHtml(c);
      $('[data-qtd-send]', form).textContent = c.n ? 'Gửi đơn đặt quà' : 'Nhận báo giá';
      if (c.n) { $('[data-qtd-bar]', bar).innerHTML = '<b>' + vnd(c.total) + '</b> ' + c.n + ' set'; $('[data-qtd-go]', bar).textContent = 'Đặt quà'; $('[data-qtd-go]', bar).href = '#dat'; }
      else { $('[data-qtd-bar]', bar).innerHTML = '<b>Từ ' + vnd(Math.min.apply(null, C.sets.map(function (s) { return Math.min.apply(null, s.price); }))) + '</b> mỗi set'; $('[data-qtd-go]', bar).textContent = 'Chọn set'; $('[data-qtd-go]', bar).href = '#set'; }
      bar.classList.toggle('has', c.n > 0);
      return c;
    }
    // ô gợi ý: số nhân viên, số đối tác → set phù hợp và tiền
    var goi = $('[data-qtd-goi]', root), nv = $('#qtdNv'), dt = $('#qtdDt');
    function goiY() {
      var Z = {}, num = function (i) { return Math.min(9999, +i.value.replace(/\D/g, '') || 0); }, m = { nv: num(nv), dt: num(dt) };
      C.sets.forEach(function (s) { if (s.goi && m[s.goi]) Z[s.id] = m[s.goi]; });
      var c = calc(Z); goi.hidden = !c.n; if (!c.n) return;
      goi.innerHTML = sumHtml(c) + '<button type="button" class="ocx-btn">Lấy theo gợi ý này</button>';
      $('button', goi).addEventListener('click', function () {
        Q = Z; save('tdl_qtdn', Q); paint(); track('select_item', { item_list_id: 'qua_tet_dn_goi_y', items: c.rows.map(function (r) { return { item_id: r.s.id, quantity: r.q }; }) });
        this.textContent = 'Đã chọn ' + c.n + ' set'; $('#thiep').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    [nv, dt].forEach(function (i) { i.addEventListener('input', function () { var v = i.value.replace(/\D/g, ''); if (v !== i.value) i.value = v; goiY(); }); });
    // thiệp xem trước
    var W = load('tdl_qtdn_thiep', {}) || {}, wish = $('#qtdWish'), org2 = $('#qtdOrg2'), ky = $('#qtdKy'), org = form.elements.org, mau = $('[data-tp-mau]', root), who = W.w === 'dt' ? 'dt' : 'nv';
    function thiep() {
      var t = wish.value.trim(), o = org.value.trim(), k = ky.value.trim(), inn = $('[data-tp-in]', form);
      $('[data-tp-text]', root).textContent = t || C.thiep[who][0]; $('[data-tp-org]', root).textContent = o || 'Tên công ty anh chị'; $('[data-tp-ky]', root).textContent = k;
      $$('button', mau).forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === t ? 'true' : 'false'); });
      inn.hidden = !t; inn.innerHTML = t ? '<b>Lời trên thiệp:</b> ' + esc(t) + ' <a href="#thiep">Sửa</a>' : '';
      save('tdl_qtdn_thiep', { w: who, t: wish.value, o: org.value, k: ky.value });
    }
    function mauLoi() {
      $$('[data-tp-for]', root).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tp-for') === who ? 'true' : 'false'); });
      mau.innerHTML = C.thiep[who].map(function (t) { return '<button type="button" aria-pressed="false">' + esc(t) + '</button>'; }).join('');
      $$('button', mau).forEach(function (b) { b.addEventListener('click', function () { wish.value = b.textContent; thiep(); track('select_content', { content_type: 'thiep_qua_tet' }); }); });
    }
    wish.value = W.t || ''; ky.value = W.k || ''; org.value = org2.value = W.o || '';
    $$('[data-tp-for]', root).forEach(function (b) { b.addEventListener('click', function () { who = b.getAttribute('data-tp-for'); mauLoi(); thiep(); }); });
    wish.addEventListener('input', thiep); ky.addEventListener('input', thiep);
    org.addEventListener('input', function () { org2.value = org.value; thiep(); }); org2.addEventListener('input', function () { org.value = org2.value; thiep(); });
    mauLoi(); thiep();
    function setQty(id, n) { n = Math.max(0, Math.min(9999, n | 0)); if (n) Q[id] = n; else delete Q[id]; save('tdl_qtdn', Q); return paint(); }
    $$('[data-qtd-set]', root).forEach(function (el) {
      var id = el.getAttribute('data-qtd-set'), i = $('[data-qtd-qty]', el);
      $('[data-qtd-add]', el).addEventListener('click', function () { setQty(id, C.min); i.focus({ preventScroll: true }); i.blur(); track('select_item', { item_list_id: 'qua_tet_dn', items: [{ item_id: id }] }); });
      $('[data-qtd-minus]', el).addEventListener('click', function () { setQty(id, (Q[id] || 0) - 1); });
      $('[data-qtd-plus]', el).addEventListener('click', function () { setQty(id, (Q[id] || 0) + 1); });
      i.addEventListener('focus', function () { i.select(); });
      i.addEventListener('input', function () { var v = i.value.replace(/\D/g, ''); if (v !== i.value) i.value = v; if (v) setQty(id, +v); });
      i.addEventListener('blur', function () { setQty(id, +i.value.replace(/\D/g, '') || 0); });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { bar.classList.toggle('off', es[0].isIntersecting); }).observe(box);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements, msg = $('.form-msg', form), btn = $('[data-qtd-send]', form); msg.className = 'form-msg'; msg.textContent = '';
      if (f.website.value || btn.disabled) return;
      if (!validate(form)) { msg.className = 'form-msg err'; msg.textContent = 'Anh chị điền giúp họ tên và số điện thoại đúng 10 số nhé.'; return; }
      var c = calc(), val = function (k, n) { return f[k].value.trim().slice(0, n); }, name = val('name', 80), phone = normPhone(f.phone.value), src = sourceLabel(), ref = refCode();
      var txt = '🎁 QUÀ TẾT DOANH NGHIỆP' + (c.n ? ' – ' + c.n + ' SET' : ' – XIN BÁO GIÁ') + (val('org', 150) ? '\n🏢 ' + val('org', 150) : '')
        + c.rows.map(function (r) { return '\n📦 ' + r.q + ' ' + r.s.name + ' × ' + vnd(r.p) + ' = ' + vnd(r.x); }).join('') + (c.n ? '\n💰 Tạm tính: ' + vnd(c.total) + (c.ok ? '' : ' (dưới ' + c.need + ' set, cần báo giá riêng)') : '')
        + (val('when', 60) ? '\n📅 Cần nhận trước: ' + val('when', 60) : '') + (val('where', 200) ? '\n📍 Giao tới: ' + val('where', 200) : '') + (f.vat.checked ? '\n🧾 Cần hóa đơn VAT' : '') + (f.mau.checked ? '\n👀 Muốn xem mẫu trước' : '')
        + (val('wish', 260) ? '\n💌 Lời trên thiệp (' + (who === 'dt' ? 'gửi đối tác' : 'gửi nhân viên') + '): ' + val('wish', 260) + (val('ky', 60) ? '\n✍️ Ký tên: ' + val('ky', 60) : '') : '') + (ref ? '\n🔗 Link của: ' + ref : '') + '\n🔗 Nguồn: ' + src.last + '\n👉 Gọi xác nhận trong ngày, gửi báo giá, chốt thiệp và ngày giao';
      var old = btn.textContent, ctl = 'AbortController' in window ? new AbortController() : null, tm = ctl && setTimeout(function () { ctl.abort(); }, 20000);
      btn.disabled = true; btn.textContent = 'Đang gửi…';
      // chỉ báo "đã nhận" khi máy chủ trả lời ok; lỗi thì giữ nguyên đơn trên màn hình để gửi lại hoặc nhắn Zalo
      fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl ? ctl.signal : undefined, body: JSON.stringify({ type: 'contact', name: name, phone: phone, email: '', source: src.last, created: new Date().toISOString(), page: location.href, message: txt }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || 'failed'); })
        .then(function () {
          track('generate_lead', { form: 'qua_tet_dn', sets: c.n, value: c.total, currency: 'VND' });
          var done = $('.ocx-done', box); $('[data-qtd-name]', done).textContent = name; $('[data-qtd-phone]', done).textContent = phone; $('[data-qtd-done]', done).innerHTML = c.n ? sumHtml(c).replace(/<p class="qtd-nud">.*?<\/p>/, '') : '';
          form.hidden = true; done.hidden = false; Q = {}; save('tdl_qtdn', Q); paint(); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); done.focus({ preventScroll: true });
        })
        .catch(function () { msg.className = 'form-msg err'; msg.innerHTML = 'Đơn chưa gửi được, có thể do mạng. Anh chị bấm gửi lại, hoặc nhắn Zalo <a href="' + esc(C.zalo) + '" target="_blank" rel="noopener">' + esc(C.hot) + '</a> nhé.'; })
        .then(function () { clearTimeout(tm); btn.disabled = false; btn.textContent = old; });
    });
    paint();
  }
  // ===== Nút nổi "🎁 Quà & Trò chơi" (build.py gift_dock): luôn thấy ở góc trái dưới, bấm mở bảng chọn từ dưới lên =====
  function initGiftDock() {
    var btn = $('#gdBtn'), sh = $('#gdSheet'); if (!btn || !sh) return;
    if (/^\/(gio-hang|thanh-toan|dat-hang-thanh-cong)\//.test(location.pathname) || document.body.classList.contains('page-ebook')) return; // đang mua hàng / đang ở trang quà, khoá học, thành viên: nút nổi che nội dung
    function st() { // trạng thái từng món trên máy khách
      var q = load('tdl_quiz', {}) || {};
      return { camnang: !!load('tdl_camnang', null), ebook: !!load('tdl_ebook', null), quiz: q.last ? q.last.score : null, pledge: !!load('tdl_pledge', null), ch: q.ch || null };
    }
    function paint() {
      var s = st(), left = 0;
      $$('[data-gd]', sh).forEach(function (a) {
        var k = a.getAttribute('data-gd'), em = $('[data-gd-st]', a), sub = $('[data-gd-sub]', a), done = k === 'quiz' ? s.quiz != null : !!s[k === 'gift' ? 'camnang' : k];
        a.classList.toggle('done', done); a.classList.toggle('here', location.pathname.indexOf(a.getAttribute('href').split('?')[0]) === 0);
        if (k === 'quiz' && done) { em.textContent = 'Chơi lại →'; sub.textContent = 'Lần trước bạn còn ' + s.quiz + ' ngón' + (s.ch ? ' · đang thử thách: ' + s.ch.habit : '') + '.'; }
        else if (done) em.textContent = k === 'pledge' ? '✓ Đã ký' : '✓ Đọc lại';
        if (!done && k !== 'ebook') left++;
      });
      var n = $('[data-gd-n]', btn); n.textContent = left; n.hidden = !left;
    }
    function open() { paint(); sh.hidden = false; requestAnimationFrame(function () { sh.classList.add('on'); }); btn.setAttribute('aria-expanded', 'true'); document.body.classList.add('gd-lock'); track('gift_dock_open', { page: location.pathname }); }
    function close() { sh.classList.remove('on'); btn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('gd-lock'); setTimeout(function () { sh.hidden = true; }, 220); }
    btn.addEventListener('click', function () { if (sh.hidden) open(); else close(); });
    sh.addEventListener('click', function (e) { if (e.target === sh || e.target.closest('[data-gd-close]')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sh.hidden) close(); });
    // thông báo cookie đang hiện ở đáy màn hình → chờ khách chọn xong mới hiện nút
    var cb = $('#cookieBar');
    function show() { if (cb && !cb.hidden) return; btn.hidden = false; paint(); try { if (!sessionStorage.getItem('tdl_gd')) { sessionStorage.setItem('tdl_gd', '1'); setTimeout(function () { btn.classList.add('wiggle'); }, 6000); } } catch (e) { } }
    show();
    if (cb && window.MutationObserver) new MutationObserver(show).observe(cb, { attributes: true, attributeFilter: ['hidden'] });
  }
  // ===== Video câu chuyện đồng hành (data/site.json → brand_video; build.py bv_hero_btn, bv_float; 18/10/2026) =====
  // [data-bv-open] (nút đầu trang chủ, bong bóng) → khung #bvModal giữa màn hình, phát ngay bằng xử lý .v-frame[data-yt] ở initClicks
  // (data-from = vị trí mở → sự kiện GA4 bv_hero / bv_bubble…, CRM Tổng quan đếm). Bong bóng #bvBubble: hiện sau 2,5 giây; ẩn khi
  // thông báo cookie đang mở hoặc có khung video bất kỳ trên màn hình; bấm × → ẩn 3 ngày (tdl_bvb_x), đã xem → ẩn 30 ngày (tdl_bv_seen).
  var BVB = null;
  function bvSeen() { try { localStorage.setItem('tdl_bv_seen', String(Date.now())); } catch (e) { } if (BVB) BVB.off(); }
  function initBrandVideo() {
    var m = $('#bvModal'); if (!m) return;
    var fr = m.querySelector('.v-frame'), orig = fr.innerHTML, last = null;
    function close() {
      if (m.hidden) return;
      m.hidden = true; document.body.classList.remove('bvm-lock');
      if (fr.querySelector('iframe')) { fr.innerHTML = orig; muVideo(false); }
      if (BVB) BVB.check();
      if (last) try { last.focus(); } catch (e) { }
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-bv-open]');
      if (b) {
        e.preventDefault(); last = b;
        fr.setAttribute('data-from', b.getAttribute('data-bv-open') || 'modal'); fr.innerHTML = orig;
        m.hidden = false; document.body.classList.add('bvm-lock');
        if (BVB) BVB.hide();
        fr.click(); var x = m.querySelector('[data-bv-close]'); if (x) x.focus();
        return;
      }
      if (e.target.closest('[data-bv-close]') || e.target === m) { close(); return; }
      if (e.target.closest('[data-bv-hide]')) { try { localStorage.setItem('tdl_bvb_x', String(Date.now())); } catch (x) { } if (BVB) BVB.off(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var bub = $('#bvBubble'); if (!bub) return;
    var ago = function (k, days) { var v = 0; try { v = +localStorage.getItem(k) || 0; } catch (e) { } return Date.now() - v < days * 864e5; };
    if (ago('tdl_bvb_x', 3) || ago('tdl_bv_seen', 30)) return;
    var ready = false, dead = false, inView = 0, ck = $('#cookieBar');
    BVB = {
      check: function () { var on = ready && !dead && !inView && m.hidden && !(ck && !ck.hidden); bub.hidden = !on; document.body.classList.toggle('bvb-on', on); },
      hide: function () { bub.hidden = true; document.body.classList.remove('bvb-on'); },
      off: function () { dead = true; BVB.hide(); }
    };
    if (ck && window.MutationObserver) new MutationObserver(BVB.check).observe(ck, { attributes: true, attributeFilter: ['hidden'] });
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { inView += x.isIntersecting ? 1 : (x.target._bvIn ? -1 : 0); x.target._bvIn = x.isIntersecting; }); inView = Math.max(0, inView); BVB.check(); }, { threshold: 0.35 });
      $$('.v-frame, .hero-vid').forEach(function (f) { if (!m.contains(f)) io.observe(f); }); // đang thấy nút/khung video (kể cả video khách hàng) thì không cần bong bóng, tránh che tên khách
    }
    setTimeout(function () { ready = true; BVB.check(); }, 2500);
  }

  // ===== Nhạc nền (data/site.json → music, sửa ở /admin → Cài đặt; 18/10/2026) =====
  // Nút ♪ (#muBtn) trên đầu trang bật/tắt. Trình duyệt không cho phát tiếng trước khi khách chạm trang → nhạc bắt đầu ở lần chạm đầu tiên (nếu bật "tự phát").
  // Khách bấm tắt → nhớ trên máy (localStorage tdl_music = off), không tự phát lại; bấm bật → on. Sang trang khác phát tiếp đúng đoạn (sessionStorage tdl_music_pos).
  // Video YouTube / mp4 trên trang phát → nhạc tạm dừng; video hết → nhạc phát tiếp. Rời tab / chuyển app → dừng, quay lại → phát tiếp.
  var MU = null;
  function muVideo(on) { if (MU) MU.video(on); }
  function ytListen(f) { // giao thức postMessage của YouTube (không cần tải thư viện iframe API)
    try {
      f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
      f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'], id: 1, channel: 'widget' }), '*');
    } catch (e) { }
  }
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin) || typeof e.data !== 'string') return;
    var d; try { d = JSON.parse(e.data); } catch (x) { return; }
    var st = d.event === 'onStateChange' ? d.info : d.event === 'infoDelivery' && d.info ? d.info.playerState : null;
    if (st === 1 || st === 3) muVideo(true); else if (st === 0) muVideo(false); // 1 đang phát, 3 đang tải, 0 hết video
  });
  function initMusic() {
    var M = CFG.music, btn = $('#muBtn'); if (!M || !M.tracks || !M.tracks.length || !btn) return;
    var pref = null, pos = {};
    try { pref = localStorage.getItem('tdl_music'); } catch (e) { }
    try { pos = JSON.parse(sessionStorage.getItem('tdl_music_pos') || '{}') || {}; } catch (e) { }
    var i = 0; M.tracks.forEach(function (x, k) { if (x.src === pos.src) i = k; });
    var a = new Audio(), seek = M.tracks[i].src === pos.src ? +pos.t || 0 : 0, byVideo = false, vidOn = false, byHide = false, fadeT = 0, first = !seek;
    a.preload = 'none'; a.loop = M.tracks.length === 1;
    function setPref(v) { pref = v; try { localStorage.setItem('tdl_music', v); } catch (e) { } }
    function paint() {
      var on = !a.paused, lb = on ? T('Tắt nhạc nền') : T('Bật nhạc nền');
      btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); btn.setAttribute('aria-label', lb);
      btn.title = lb + (M.tracks[i].t ? ' · ' + M.tracks[i].t : '');
    }
    function play() {
      if (!a.src) a.src = M.tracks[i].src + (seek > 1 ? '#t=' + Math.floor(seek) : '');
      clearInterval(fadeT); try { a.volume = 0; } catch (e) { }
      var p = a.play(); p = p && p.then ? p : Promise.resolve();
      var ms = first ? 10000 : 2500; first = false; // lần đầu vào trang: lớn dần trong 10 giây như nhạc nền; phát tiếp (sau video, quay lại tab): 2,5 giây
      return p.then(function () { // đường cong bình phương: tai nghe thấy to lên đều, không bị "bật" tiếng lúc đầu
        var t0 = Date.now(); fadeT = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / ms); try { a.volume = M.vol * k * k; } catch (e) { } if (k >= 1) clearInterval(fadeT); }, 50);
      });
    }
    function next() { i = (i + 1) % M.tracks.length; seek = 0; a.src = M.tracks[i].src; play().catch(function () { }); }
    a.addEventListener('play', paint); a.addEventListener('pause', paint);
    a.addEventListener('ended', function () { if (M.tracks.length > 1) next(); });
    a.addEventListener('error', function () { if (M.tracks.length > 1 && !a.paused) next(); });
    btn.addEventListener('click', function () {
      unkick();
      if (a.paused) { setPref('on'); byVideo = false; play().catch(function () { }); track('music_on', { track: M.tracks[i].t }); }
      else { setPref('off'); a.pause(); track('music_off', { track: M.tracks[i].t }); }
    });
    MU = {
      video: function (on) {
        vidOn = on;
        if (on && !a.paused) { byVideo = true; a.pause(); }
        else if (!on && byVideo) { byVideo = false; play().catch(function () { }); }
      }
    };
    document.addEventListener('play', function (e) { if (e.target !== a && e.target.tagName === 'VIDEO') muVideo(true); }, true); // video mp4 trên trang
    document.addEventListener('ended', function (e) { if (e.target !== a && e.target.tagName === 'VIDEO') muVideo(false); }, true);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (!a.paused) { byHide = true; a.pause(); } }
      else if (byHide) { byHide = false; if (!vidOn) play().catch(function () { }); }
    });
    window.addEventListener('pagehide', function () { // sang trang khác: nhớ bài + đoạn đang nghe
      try {
        if (!a.paused || byVideo || byHide) sessionStorage.setItem('tdl_music_pos', JSON.stringify({ src: M.tracks[i].src, t: a.currentTime || 0 }));
        else sessionStorage.removeItem('tdl_music_pos');
      } catch (e) { }
    });
    // tự phát: chờ lần chạm / bấm phím đầu tiên (không tính chạm vào nút ♪ hay khung video)
    var EV = ['click', 'touchend', 'keydown'];
    function kick(e) {
      if (vidOn || (e && e.target && e.target.closest && e.target.closest('#muBtn, .v-frame, video, iframe, [data-cn-read], [data-bv-open]'))) return;
      unkick(); if (a.paused) play().catch(function () { });
    }
    function unkick() { EV.forEach(function (n) { document.removeEventListener(n, kick, true); }); }
    if (pref === 'on' || (M.auto && pref !== 'off')) {
      EV.forEach(function (n) { document.addEventListener(n, kick, true); });
      if (pos.src) play().catch(function () { }); // đang nghe ở trang trước: thử phát luôn (Chrome máy tính thường cho), không được thì chờ lần chạm
    }
    paint();
  }
  // Nút "Cùng đồng hành" (khối Điều chúng tôi tin) → #dong-hanh ở cuối trang: ảnh phía trên tải dần làm trang dài thêm, nên cuộn lại cho trúng
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#dong-hanh"]'), sec = document.getElementById('dong-hanh');
    if (!a || !sec) return;
    e.preventDefault();
    var go = function (smooth) { sec.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }); };
    go(true);
    [900, 1800].forEach(function (ms) { setTimeout(function () { if (Math.abs(sec.getBoundingClientRect().top - 80) > 40) go(false); }, ms); });
    if (history.replaceState) history.replaceState(null, '', '#dong-hanh');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
