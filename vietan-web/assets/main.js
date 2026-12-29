/* vietanbio.vn: menu điện thoại, lọc sản phẩm, form báo giá → CRM Việt An (api.vietanbio.vn, type 'contact'). */
(function () {
  var D = window.VA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // menu điện thoại
  var mb = $('.menu-btn'); if (mb) mb.addEventListener('click', function () { var n = $('.nav'); n.classList.toggle('open'); mb.setAttribute('aria-expanded', n.classList.contains('open')); });

  // lọc sản phẩm theo nhóm khách
  $$('.chips').forEach(function (box) {
    box.addEventListener('click', function (e) {
      var c = e.target.closest('.chip'); if (!c) return;
      $$('.chip', box).forEach(function (x) { x.classList.toggle('on', x === c); });
      var f = c.getAttribute('data-f');
      $$('.card[data-seg]').forEach(function (card) { card.hidden = !(f === 'all' || (' ' + card.getAttribute('data-seg') + ' ').indexOf(' ' + f + ' ') >= 0); });
    });
  });

  // nút báo giá: điền sẵn tên sản phẩm, ghi loại yêu cầu (vd "Báo giá theo số lượng") để sale thấy trong CRM
  $$('a[data-pick],a[data-kind]').forEach(function (a) {
    a.addEventListener('click', function () {
      var pr = $('#bao-gia [name=product]'), f = $('#bao-gia form'), k = a.getAttribute('data-kind');
      if (pr && a.getAttribute('data-pick')) pr.value = a.getAttribute('data-pick');
      if (f && k) f.setAttribute('data-kind', k);
    });
  });

  // form báo giá → CRM (tiềm năng mới)
  $$('form.va-form').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (n) { var el = f.elements[n]; return el ? String(el.value || '').trim() : ''; };
      var err = $('.err', f), btn = $('button[type=submit]', f); err.textContent = '';
      var phone = g('phone').replace(/[^\d+]/g, '');
      if (!g('name')) { err.textContent = 'Anh chị cho em xin tên để tiện xưng hô.'; return; }
      if (!/^(\+?84|0)\d{9,10}$/.test(phone)) { err.textContent = 'Số điện thoại chưa đúng, anh chị xem lại giúp em.'; return; }
      var parts = [];
      if (g('who')) parts.push('Nhóm khách: ' + g('who'));
      if (g('company')) parts.push('Đơn vị: ' + g('company'));
      if (g('product')) parts.push('Sản phẩm: ' + g('product'));
      if (g('qty')) parts.push('Số lượng: ' + g('qty'));
      if (g('area')) parts.push('Tỉnh: ' + g('area'));
      if (g('message')) parts.push('Lời nhắn: ' + g('message'));
      var body = { type: 'contact', name: g('name'), phone: phone, email: '', message: '[Web vietanbio.vn] ' + (f.getAttribute('data-kind') || 'Nhận báo giá') + '\n' + parts.join('\n'), page: location.pathname, source: 'vietanbio.vn' + location.pathname, website: g('website') };
      btn.disabled = true; btn.textContent = 'Đang gửi…';
      fetch(D.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error((j && j.error) || 'lỗi');
          $$('.f, button[type=submit], .note', f).forEach(function (x) { x.style.display = 'none'; });
          $('.ok', f).style.display = 'block';
        })
        .catch(function () {
          btn.disabled = false; btn.textContent = 'Gửi lại';
          err.innerHTML = 'Chưa gửi được, có thể do mạng. Anh chị bấm gửi lại' + (D.zalo ? ', hoặc nhắn <a href="https://zalo.me/' + D.zalo + '">Zalo ' + D.zalo + '</a>' : '') + '.';
        });
    });
  });
})();
