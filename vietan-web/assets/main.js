/* vietanbio.vn: menu điện thoại, lọc sản phẩm, máy tính giá theo bậc kg, form báo giá → CRM Việt An (api.vietanbio.vn, type 'contact'). */
(function () {
  var D = window.VA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var vnd = function (n) { return Math.round(n).toLocaleString('vi-VN') + 'đ'; };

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

  // máy tính giá: chiết khấu theo tổng số kg 1 đơn (brands/vietan.json web_qty_discount, khác bảng của CRM)
  function pctOf(kg) { var p = 0; (D.tiers || []).forEach(function (t) { if (kg >= t[0]) p = t[1]; }); return p; }
  $$('.calc').forEach(function (c) {
    var sel = $('select', c), inp = $('input', c), out = $('.out', c);
    function upd(ev) {
      var price = Number(sel ? sel.value : c.getAttribute('data-price')) || 0, kg = Math.max(0, Number(String(inp.value).replace(',', '.')) || 0);
      if (!price || !kg) { out.innerHTML = 'Nhập số kg để xem giá ước tính.'; return; }
      var p = pctOf(kg), per = price * (1 - p / 100), nx = null;
      (D.tiers || []).some(function (t) { if (kg < t[0]) { nx = t; return true; } return false; });
      out.innerHTML = 'Giá ước tính: <b>' + vnd(per * kg) + '</b> cho ' + kg.toLocaleString('vi-VN') + ' kg' + (p ? ' (đã giảm ' + p + '%, còn ' + vnd(per) + '/kg)' : '') +
        (nx ? '<br><span class="mut sm">Mua từ ' + nx[0] + ' kg được giảm ' + nx[1] + '%.</span>' : '') +
        '<br><span class="mut sm">Giá chưa gồm phí vận chuyển. Nhân viên Việt An báo giá chính xác khi xác nhận đơn.</span>';
      var f = ev && $('#bao-gia form'); if (f) { var q = $('[name=qty]', f); if (q) q.value = kg + ' kg'; var pr = $('[name=product]', f); if (pr && sel) pr.value = sel.options[sel.selectedIndex].text.split(' — ')[0]; }
    }
    if (sel) sel.addEventListener('change', upd); inp.addEventListener('input', upd); upd(null);
  });

  // nút "Nhận báo giá" trên thẻ sản phẩm: điền sẵn tên sản phẩm
  $$('[data-pick]').forEach(function (a) { a.addEventListener('click', function () { var pr = $('#bao-gia [name=product]'); if (pr) pr.value = a.getAttribute('data-pick'); }); });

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
