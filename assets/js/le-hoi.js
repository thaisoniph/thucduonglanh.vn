/* 🎄 Hiệu ứng ngày lễ (25/12/2026, anh Sơn: "vào giáng sinh thì có bông tuyết rơi, năm mới thì có pháo hoa… để cho website thêm sinh động").
   1 file dùng chung cho thucduonglanh.vn, vietanbio.vn, dinhminhthaison.com (2 repo giữ bản giống hệt nhau, sửa thì sửa cả hai).
   Tự bật đúng dịp, tự tắt hết dịp, theo giờ Việt Nam, Tết + rằm tính theo âm lịch:
     noel 22–25/12 tuyết · nam-moi 31/12–2/1 pháo hoa · tet 23 tháng Chạp – mùng 5 hoa đào, hoa mai (giao thừa – mùng 3 thêm pháo hoa) · ram ngày 15 âm: trăng + cánh sen.
   Chỉ là phần phụ: vẽ trên 1 canvas không nhận chạm, nằm dưới menu / giỏ / hộp thoại (data-z), chạy vài giây sau khi trang tải xong rồi tự gỡ.
   Trang chủ: mỗi lần mở; trang khác: 1 lần mỗi lượt vào web. Không chạy: máy bật giảm chuyển động / tiết kiệm dữ liệu, trang khớp data-off, khách đang gõ form; máy yếu thì tự dừng.
   Xem thử trên trang thật: thêm ?le=noel | nam-moi | tet | ram (tắt: ?le=tat). */
(function () {
  'use strict';
  var F = Math.floor, PI = Math.PI, R = Math.random;
  var me = document.currentScript, Z = (me && me.getAttribute('data-z')) || '40', OFF = me && me.getAttribute('data-off');

  /* ---------- ngày âm (thuật toán Hồ Ngọc Đức, múi giờ +7) ---------- */
  function jd(d, m, y) { var a = F((14 - m) / 12), Y = y + 4800 - a, M = m + 12 * a - 3; return d + F((153 * M + 2) / 5) + 365 * Y + F(Y / 4) - F(Y / 100) + F(Y / 400) - 32045; }
  function nm(k) { // ngày sóc thứ k
    var T = k / 1236.85, T2 = T * T, T3 = T2 * T, r = PI / 180, s = Math.sin;
    var J = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 + 0.00033 * s((166.56 + 132.87 * T - 0.009173 * T2) * r);
    var M = (359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3) * r, P = (306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3) * r, G = (21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3) * r;
    var C = (0.1734 - 0.000393 * T) * s(M) + 0.0021 * s(2 * M) - 0.4068 * s(P) + 0.0161 * s(2 * P) - 0.0004 * s(3 * P) + 0.0104 * s(2 * G) - 0.0051 * s(M + P) - 0.0074 * s(M - P) + 0.0004 * s(2 * G + M) - 0.0004 * s(2 * G - M) - 0.0006 * s(2 * G + P) + 0.001 * s(2 * G - P) + 0.0005 * s(2 * P + M);
    return F(J + C - (-0.000278 + 0.000265 * T + 0.000262 * T2) + 0.5 + 7 / 24);
  }
  function sun(n) { // cung hoàng đạo của mặt trời lúc 0h giờ VN: 0–11
    var T = (n - 0.5 - 7 / 24 - 2451545) / 36525, T2 = T * T, r = PI / 180, M = (357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2) * r;
    var L = (280.46645 + 36000.76983 * T + 0.0003032 * T2 + (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.00029 * Math.sin(3 * M)) * r;
    L -= 2 * PI * F(L / (2 * PI)); return F(L / PI * 6);
  }
  function m11(y) { var k = F((jd(31, 12, y) - 2415021) / 29.530588853), n = nm(k); return sun(n) >= 9 ? nm(k - 1) : n; }
  /** 'YYYY-MM-DD' → [ngày âm, tháng âm, nhuận 0/1] */
  function am(iso) {
    var p = iso.split('-').map(Number), y = p[0], n = jd(p[2], p[1], y), k = F((n - 2415021.076998695) / 29.530588853), st = nm(k + 1);
    if (st > n) st = nm(k);
    var a = m11(y), b = a; if (a >= st) a = m11(y - 1); else b = m11(y + 1);
    var df = F((st - a) / 29), mo = df + 11, lp = 0;
    if (b - a > 365) {
      var kk = F((a - 2415021.076998695) / 29.530588853 + 0.5), last, i = 1, arc = sun(nm(kk + 1));
      do { last = arc; i++; arc = sun(nm(kk + i)); } while (arc !== last && i < 14);
      if (df >= i - 1) { mo = df + 10; if (df === i - 1) lp = 1; }
    }
    return [n - st + 1, mo > 12 ? mo - 12 : mo, lp];
  }
  function homNay() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }
  /** ngày dương (giờ VN) → '' hoặc 'noel' | 'nam-moi' | 'tet' | 'tet-hoa' (chưa / hết pháo hoa) | 'ram' */
  function dip(iso) {
    var a = am(iso), md = iso.slice(5);
    if (a[1] === 1 && !a[2] && a[0] <= 5) return a[0] <= 3 ? 'tet' : 'tet-hoa';
    if (a[1] === 12 && !a[2] && a[0] >= 23) return am(new Date(Date.parse(iso) + 864e5).toISOString().slice(0, 10))[0] === 1 ? 'tet' : 'tet-hoa';
    if (md >= '12-22' && md <= '12-25') return 'noel';
    if (md === '12-31' || md === '01-01' || md === '01-02') return 'nam-moi';
    return a[0] === 15 ? 'ram' : '';
  }

  /* ---------- hình vẽ sẵn 1 lần (sprite) để điện thoại chạy nhẹ ---------- */
  function spr(s, f) { var c = document.createElement('canvas'), g; c.width = c.height = s * 2; g = c.getContext('2d'); g.translate(s, s); f(g, s); return c; }
  function flake(g, s) { // bông tuyết 6 cánh: nét xanh nhạt + lõi trắng để thấy được trên cả nền sáng lẫn nền tối
    g.lineCap = 'round';
    [['rgba(96,150,190,.75)', s * 0.17], ['#fff', s * 0.07]].forEach(function (p) {
      g.strokeStyle = p[0]; g.lineWidth = p[1]; g.beginPath();
      for (var i = 0; i < 6; i++) { g.save(); g.rotate(i * PI / 3); g.moveTo(0, 0); g.lineTo(0, -s * 0.86); g.moveTo(0, -s * 0.5); g.lineTo(s * 0.24, -s * 0.72); g.moveTo(0, -s * 0.5); g.lineTo(-s * 0.24, -s * 0.72); g.restore(); }
      g.stroke();
    });
  }
  function dot(g, s) { var q = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.8); q.addColorStop(0, 'rgba(226,240,250,1)'); q.addColorStop(0.45, 'rgba(178,210,232,.95)'); q.addColorStop(1, 'rgba(150,192,220,0)'); g.fillStyle = q; g.fillRect(-s, -s, 2 * s, 2 * s); }
  function canh(g, s, a, b, notch) { // 1 cánh hoa hướng lên
    var q = g.createLinearGradient(0, s * 0.8, 0, -s * 0.8); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.moveTo(0, s * 0.8);
    g.bezierCurveTo(s * 0.75, s * 0.35, s * 0.6, -s * 0.6, notch ? s * 0.14 : 0, -s * 0.86); if (notch) g.lineTo(0, -s * 0.68), g.lineTo(-s * 0.14, -s * 0.86);
    g.bezierCurveTo(-s * 0.6, -s * 0.6, -s * 0.75, s * 0.35, 0, s * 0.8); g.fill();
  }
  function hoa(a, b, nhuy) { return function (g, s) { // hoa 5 cánh
    for (var i = 0; i < 5; i++) { g.save(); g.rotate(i * PI * 0.4); g.translate(0, -s * 0.46); canh(g, s * 0.52, a, b, false); g.restore(); }
    g.fillStyle = nhuy; for (i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.cos(i * PI / 3) * s * 0.16, Math.sin(i * PI / 3) * s * 0.16, s * 0.06, 0, 7); g.fill(); }
  }; }
  function trang(g, s) { // trăng rằm: quầng sáng + mặt trăng
    var q = g.createRadialGradient(0, 0, s * 0.3, 0, 0, s); q.addColorStop(0, 'rgba(250,214,120,.55)'); q.addColorStop(1, 'rgba(250,214,120,0)'); g.fillStyle = q; g.fillRect(-s, -s, 2 * s, 2 * s);
    q = g.createRadialGradient(-s * 0.12, -s * 0.12, 0, 0, 0, s * 0.42); q.addColorStop(0, '#fffbe6'); q.addColorStop(0.7, '#fdeab0'); q.addColorStop(1, '#f3cf74'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, s * 0.42, 0, 7); g.fill();
    g.fillStyle = 'rgba(214,170,80,.22)'; [[-0.14, -0.08, 0.09], [0.12, 0.1, 0.12], [0.08, -0.18, 0.05], [-0.1, 0.18, 0.06]].forEach(function (c) { g.beginPath(); g.arc(c[0] * s, c[1] * s, c[2] * s, 0, 7); g.fill(); });
  }

  /* ---------- chạy ---------- */
  var KIND = { // n = số hạt trên màn 390 px (màn rộng nhân thêm, tối đa ×2,2), t = số giây, v = tốc độ rơi px/giây
    'noel': { t: 14, n: 44, v: [58, 112], r: [4, 10], a: 0.95, im: [[dot, 1], [flake, 1]] },
    'nam-moi': { t: 12, boom: 11 },
    'tet': { t: 13, n: 20, v: [52, 92], r: [6, 11], a: 0.9, boom: 7, im: [[function (g, s) { canh(g, s, '#e8648c', '#fbc3d3', true); }, 3], [hoa('#e8648c', '#fbc3d3', '#c23a5e'), 1], [hoa('#f0a80c', '#ffd95a', '#c26a08'), 1]] },
    'ram': { t: 13, n: 11, v: [38, 62], r: [8, 12], a: 0.8, moon: 1, im: [[function (g, s) { canh(g, s, '#fbe3ea', '#e79ab4', false); }, 1]] }
  };
  KIND['tet-hoa'] = { t: 13, n: 26, v: KIND.tet.v, r: KIND.tet.r, a: 0.9, im: KIND.tet.im };
  var MAU = ['#f0ac1c', '#f0564a', '#35b584', '#4b9ee6', '#ea6bb0'], cur = null;

  function stop() { if (!cur) return; cancelAnimationFrame(cur.raf); cur.off(); if (cur.cv.parentNode) cur.cv.parentNode.removeChild(cur.cv); cur = null; }
  /** play('noel', { root: phần tử khung (bản xem thử), z }) */
  function play(kind, o) {
    var K = KIND[kind]; if (!K) return false;
    o = o || {}; stop();
    var root = o.root || document.body, cv = document.createElement('canvas'), g = cv.getContext('2d'); if (!g) return false;
    var W, H, D = Math.min(window.devicePixelRatio || 1, 1.75), hat = [], sao = [], phao = [], chop = [], moon = null, T = 0, last = 0, end = K.t, slow = 0, cnt = 0, next = 0.3, no = 0;
    cv.className = 'le-hoi'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:' + (o.root ? 'absolute' : 'fixed') + ';left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + (o.z || Z);
    function size() { W = o.root ? root.clientWidth : document.documentElement.clientWidth; H = o.root ? root.clientHeight : window.innerHeight; cv.width = W * D; cv.height = H * D; g.setTransform(D, 0, 0, D, 0, 0); }
    root.appendChild(cv); size();
    var to = Math.min(2.2, Math.max(0.8, W / 390)), ims = [];
    (K.im || []).forEach(function (x) { var c = spr(F(K.r[1] * D) + 2, x[0]); for (var i = 0; i < x[1]; i++) ims.push(c); });
    function moi(h, dau) { h.r = K.r[0] + R() * (K.r[1] - K.r[0]); h.x = R() * W; h.y = dau ? -h.r * 2 - R() * H * 0.75 : -h.r * 2; h.v = K.v[0] + (K.v[1] - K.v[0]) * (h.r - K.r[0]) / (K.r[1] - K.r[0]) * (0.7 + R() * 0.3); h.s = 8 + R() * 16; h.p = R() * 7; h.w = 0.5 + R() * 0.8; h.g = R() * 7; h.gv = (R() - 0.5) * 1.6; h.im = ims[F(R() * ims.length)]; return h; }
    for (var i = 0, n = Math.round((K.n || 0) * to); i < n; i++) hat.push(moi({}, true));
    var hd = !o.root && document.querySelector('header'), top = o.top || (hd ? Math.min(150, Math.max(0, hd.getBoundingClientRect().bottom)) : 58); // trăng nằm ngay dưới menu
    if (K.moon) moon = spr(F((W < 700 ? 74 : 110) * D), trang);
    function no1(x, y) { // 1 bông pháo hoa: 2 vòng tia + chớp sáng ở tâm
      var m = W < 700 ? 34 : 52, c = MAU[no++ % MAU.length], c2 = R() < 0.4 ? c : '#ffc93c', sp = (W < 700 ? 215 : 330) * (0.8 + R() * 0.4);
      for (var j = 0; j < m; j++) { var a = j / m * 2 * PI + R() * 0.12, q = sp * (j % 3 === 0 ? 0.5 : 0.9 + R() * 0.14); sao.push({ x: x, y: y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, l: 1, d: 0.55 + R() * 0.2, c: j % 3 === 0 ? c2 : c }); }
      chop.push({ x: x, y: y, l: 1, r: sp * 0.36 });
    }
    function ve(ts) {
      if (!cur) return;
      var dt = last ? (ts - last) / 1000 : 0.016; last = ts;
      if (dt > 0.3) dt = 0.016; // vừa quay lại tab
      if (++cnt > 8 && cnt < 70 && dt > 0.045) slow++;
      if (slow > 24) { stop(); return; } // máy yếu: thôi, trang mượt quan trọng hơn
      T += dt; g.clearRect(0, 0, W, H);
      var mo = Math.min(1, T / 0.8, Math.max(0, (end - T) / 1.8));
      if (moon) { var mr = moon.width / D / 2, up = 1 - Math.pow(1 - Math.min(1, T / 2.6), 3); g.globalAlpha = mo * 0.9; g.drawImage(moon, W - mr * (W < 700 ? 1.45 : 2.1), top - mr * 0.42 + (1 - up) * 60, mr * 2, mr * 2); }
      hat.forEach(function (h) {
        h.y += h.v * dt; h.p += h.w * dt; h.g += h.gv * dt;
        if (h.y > H + h.r * 2 && T < end - 3) moi(h);
        if (h.y < -h.r * 2) return;
        g.globalAlpha = mo * K.a; g.save(); g.translate(h.x + Math.sin(h.p) * h.s, h.y); g.rotate(h.g); g.drawImage(h.im, -h.r, -h.r, h.r * 2, h.r * 2); g.restore();
      });
      if (K.boom) {
        if (T > next && T < end - 2.8 && phao.length < 3) { next = T + (end - 3) / K.boom * (0.75 + R() * 0.4); var ty = H * (0.14 + R() * 0.26); phao.push({ x: W * (0.14 + R() * 0.72), y: H * 0.72, ty: ty, v: (H * 0.72 - ty) / 0.75, c: MAU[no % MAU.length] }); }
        phao = phao.filter(function (p) { p.y -= p.v * dt; g.globalAlpha = 0.7; g.strokeStyle = p.c; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + 20); g.stroke(); if (p.y <= p.ty) { no1(p.x, p.y); return false; } return true; });
        chop = chop.filter(function (b) { b.l -= dt * 2.6; if (b.l <= 0) return false; var q = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r); q.addColorStop(0, 'rgba(255,226,140,.8)'); q.addColorStop(1, 'rgba(255,226,140,0)'); g.globalAlpha = b.l; g.fillStyle = q; g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); return true; });
        var gm = Math.pow(0.075, dt);
        sao = sao.filter(function (s) { // đuôi ngắn dần khi tia chậm lại
          s.l -= s.d * dt; if (s.l <= 0) return false;
          s.vx *= gm; s.vy = s.vy * gm + 46 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
          g.globalAlpha = Math.min(1, s.l * 1.7) * (s.l < 0.4 && R() < 0.3 ? 0.3 : 0.95); g.strokeStyle = s.c; g.lineWidth = (W < 700 ? 2.1 : 2.8) * (0.5 + s.l * 0.5); g.lineCap = 'round';
          g.beginPath(); g.moveTo(s.x, s.y); var u = 0.13 + (1 - s.l) * 0.3; g.lineTo(s.x - s.vx * u, s.y - s.vy * u); g.stroke(); return true;
        });
      }
      g.globalAlpha = 1;
      if (T >= end) { stop(); return; }
      cur.raf = requestAnimationFrame(ve);
    }
    // khách bắt đầu gõ form → mờ dần trong khoảng 1 giây rồi thôi
    function go(e) { if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) { hat = hat.slice(0, 8); end = Math.min(end, T + 1.2); K = { a: K.a, r: K.r, v: K.v }; phao = []; } }
    window.addEventListener('resize', size); if (!o.root) document.addEventListener('focusin', go);
    cur = { cv: cv, off: function () { window.removeEventListener('resize', size); document.removeEventListener('focusin', go); } };
    cur.raf = requestAnimationFrame(ve);
    return true;
  }
  window.LeHoi = { play: play, stop: stop, dip: dip, am: am };

  /* ---------- tự bật ---------- */
  if (!me || me.hasAttribute('data-tay')) return; // bản xem thử / bài kiểm tra: chỉ gọi tay
  var q = (location.search.match(/[?&]le=([a-z-]+)/) || [])[1], k = q || dip(homNay());
  if (!KIND[k]) return;
  if (!q) {
    var ph = location.pathname, home = ph === '/' || ph === '/en/', nc = navigator.connection || {};
    if (OFF && new RegExp(OFF).test(ph)) return;
    if (nc.saveData || /2g/.test(nc.effectiveType || '') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    try { if (!home && sessionStorage.getItem('le_hoi') === k) return; sessionStorage.setItem('le_hoi', k); } catch (e) { }
  }
  function bat() { setTimeout(function () { if (document.hidden) document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); play(k); } }); else play(k); }, 900); }
  if (document.readyState === 'complete') bat(); else window.addEventListener('load', bat);
})();
