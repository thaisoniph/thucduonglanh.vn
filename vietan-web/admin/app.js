/* vietanbio.vn/admin: viết bài, sửa sản phẩm và giá, sửa thông tin. Không thư viện. Máy chủ: src/admin.js. */
(function () {
  'use strict';
  var app = document.getElementById('app'), B = null, dirty = false, F = null; // B = dữ liệu mở đầu, F = màn đang sửa
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var vnd = function (n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  var when = function (t) { if (!t) return ''; var d = new Date(t), n = new Date(), h = two(d.getHours()) + ':' + two(d.getMinutes()); return d.toDateString() === n.toDateString() ? h + ' hôm nay' : h + ' ngày ' + d.getDate() + '/' + (d.getMonth() + 1) + (d.getFullYear() === n.getFullYear() ? '' : '/' + d.getFullYear()); };
  var ngay = function (s) { return String(s || '').split('-').reverse().join('/'); };
  var ST = { dang: ['Đang trên web', 'on'], nhap: ['Bản nháp', 'w'], xoa: ['Đã xoá', ''] };

  function api(a, d) {
    return fetch('/admin/api/' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d || {}) }).then(function (r) { return r.json(); }, function () { return { ok: false, error: 'Mất kết nối mạng nên chưa làm được. Kiểm tra mạng rồi thử lại.' }; })
      .then(function (j) { if (j && j.auth && a !== 'boot') { return login('Phiên đăng nhập đã hết. Đăng nhập lại để làm tiếp.', true).then(function () { return api(a, d); }); } return j; }, function () { return { ok: false, error: 'Máy chủ trả lời lạ. Thử lại sau ít phút.' }; });
  }

  /* ================= đăng nhập. giữa chừng hết phiên thì hiện đè lên, bài đang viết còn nguyên */
  function login(why, over) {
    return new Promise(function (done) {
      var box = document.createElement('div'); if (over) { box.className = 'pv'; document.body.appendChild(box); } else { app.innerHTML = ''; app.appendChild(box); }
      var mail = ''; try { mail = localStorage.getItem('va_mail') || ''; } catch (x) { }
      box.innerHTML = '<form class="login" novalidate><div class="card"><img src="/assets/logo.webp" alt="Việt An"><h1>Quản trị web</h1><p class="mut">' + esc(why || 'Dùng email đăng nhập CRM Việt An.') + '</p><div class="s1"><label class="sm" for="lm">Email</label><input id="lm" type="email" autocomplete="email" value="' + esc(mail) + '"></div><div class="s2" hidden><p class="sent"></p><label class="sm" for="lc">Mã 6 số trong email</label><input id="lc" class="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="64"></div><div class="er" role="alert"></div><button class="btn p">Gửi mã về email</button><button type="button" class="lk" hidden>Đổi email hoặc gửi lại mã</button></div><button type="button" class="lk hdl">Xem hướng dẫn</button></form>';
      var f = $('form', box), er = $('.er', box), b = $('.btn', box), lk = $('.lk', box), step = 1;
      var go = function (n) { step = n; $('.s1', box).hidden = n === 2; $('.s2', box).hidden = lk.hidden = n === 1; b.textContent = n === 1 ? 'Gửi mã về email' : 'Đăng nhập'; er.textContent = ''; $(n === 1 ? '#lm' : '#lc', box).focus(); };
      lk.onclick = function () { go(1); }; $('.hdl', box).onclick = function () { help('vao'); };
      f.onsubmit = function (e) {
        e.preventDefault(); er.textContent = ''; b.disabled = true; mail = $('#lm', box).value.trim().toLowerCase();
        (step === 1 ? api0('login', { email: mail }) : api0('verify', { email: mail, code: $('#lc', box).value.trim() })).then(function (j) {
          b.disabled = false; if (!j.ok) { er.textContent = j.error; return; }
          if (step === 1) { try { localStorage.setItem('va_mail', mail); } catch (x) { } $('.sent', box).textContent = 'Đã gửi mã tới ' + mail + '. Chưa thấy thì xem mục Thư rác.'; go(2); }
          else { if (over) box.remove(); done(); }
        });
      };
      if (!over) $('#lm', box).focus();
    });
  }
  function api0(a, d) { return fetch('/admin/api/' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'Mất kết nối mạng. Thử lại nhé.' }; }); }

  /* ================= khung */
  function boot() { return api('boot').then(function (j) { if (!j.ok) { if (j.auth) return login().then(boot); app.innerHTML = '<p class="load">' + esc(j.error) + '<br><button class="btn" id="rl">Thử lại</button></p>'; $('#rl').onclick = boot; return; } B = j; route(); }); }
  function shell(tab, html, bar) {
    app.innerHTML = '<header class="top"><div class="in"><a href="#/bai"><img src="/assets/logo.webp" alt="Quản trị web Việt An"></a><a class="sm" href="/" target="_blank" rel="noopener">Xem web</a><span class="who">' + esc(B.user.name) + '</span><button class="lk sm" id="out">Thoát</button></div><nav class="tabs">' + [['bai', 'Bài viết'], ['sp', 'Sản phẩm, giá'], ['tt', 'Thông tin'], ['hd', 'Hướng dẫn']].map(function (t) { return '<a href="#/' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '>' + t[1] + '</a>'; }).join('') + '</nav></header><main>' + (B.demo ? '<p class="note">Bản chạy thử, không phải web thật.</p>' : '') + (B.user.va ? '<p class="note">Đang xem như ' + esc(B.user.name) + ', chỉ xem được.</p>' : '') + html + '</main>' + (bar ? '<div class="bar"><div class="in"><div id="msg" role="status" aria-live="polite"></div><div class="bs">' + bar + '</div></div></div>' : '');
    $('#out').onclick = function () { leave(function () { api0('logout', {}).then(function () { location.hash = ''; location.reload(); }); }); }; window.scrollTo(0, 0);
  }
  function msg(kind, html) { var m = $('#msg'); if (m) m.innerHTML = html ? '<div class="msg ' + kind + '">' + html + '</div>' : ''; }
  function ask(t, d, yes, cls) {
    return new Promise(function (ok) {
      var g = document.createElement('dialog'); g.innerHTML = '<h2>' + esc(t) + '</h2><p class="mut">' + esc(d) + '</p><div class="bs"><button class="btn" value="">Thôi</button><button class="btn ' + (cls || 'p') + '" value="1">' + esc(yes) + '</button></div>';
      document.body.appendChild(g); g.onclose = function () { ok(g.returnValue === '1'); g.remove(); }; $$('button', g).forEach(function (b) { b.onclick = function () { g.close(b.value); }; }); g.showModal();
    });
  }
  function leave(fn) { if (!dirty) return fn(); ask('Bỏ phần đang sửa?', 'Phần vừa sửa chưa lưu.', 'Bỏ, đi tiếp', 'd').then(function (y) { if (y) { dirty = false; if (F && F.drop) F.drop(); fn(); } }); }
  function touch() { dirty = true; var m = $('#msg .ok'); if (m) msg(''); if (F && F.keep) F.keep(); }
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  var cur = '';
  function route() {
    var h = location.hash || '#/bai'; if (h === cur && F) return;
    if (dirty && cur) { history.replaceState(null, '', cur); return leave(function () { location.hash = h; }); }
    cur = h; F = null; var p = h.slice(2).split('/');
    if (p[0] === 'bai' && p[1]) return editPost(p[1]); if (p[0] === 'sua') return editDoc(decodeURIComponent(p[1] || ''));
    if (p[0] === 'sp') return prods(); if (p[0] === 'tt') return docs(); if (p[0] === 'hd') return shell('hd', '<div class="hd"><h1>Hướng dẫn</h1></div>' + guide('bai', true)); return posts();
  }
  window.addEventListener('hashchange', route);
  function busy(tab) { shell(tab, '<p class="load">Đang mở…</p>'); }
  function fail(tab, j) { shell(tab, '<div class="empty"><p>' + esc(j.error) + '</p></div>'); }

  /* ================= danh sách */
  var pf = 'all';
  function posts() {
    var L = B.posts.filter(function (p) { return pf === 'all' ? p.st !== 'xoa' : p.st === pf; }), n = function (s) { return B.posts.filter(function (p) { return p.st === s; }).length; };
    var chips = [['all', 'Tất cả'], ['dang', 'Đang trên web (' + n('dang') + ')'], ['nhap', 'Bản nháp (' + n('nhap') + ')']]; if (n('xoa')) chips.push(['xoa', 'Đã xoá (' + n('xoa') + ')']);
    shell('bai', '<div class="hd"><h1>Bài viết</h1><a class="btn p" href="#/bai/moi">Viết bài mới</a></div>' + (B.posts.length ? '<div class="chips">' + chips.map(function (c) { return '<button class="chip' + (pf === c[0] ? ' on' : '') + '" data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' : '')
      + (L.length ? '<div class="list">' + L.map(function (p) { return '<a class="row" href="#/bai/' + p.id + '">' + (p.cover ? '<img class="im" src="' + esc(p.cover) + '" alt="" loading="lazy">' : '<span class="im"></span>') + '<span class="t"><b>' + esc(p.title) + '</b><span class="pill ' + ST[p.st][1] + '">' + ST[p.st][0] + '</span> <span class="mut sm">' + esc(p.by_name) + ', ' + when(p.at) + '</span></span></a>'; }).join('') + '</div>'
        : '<div class="empty"><p><b>' + (B.posts.length ? 'Không có bài nào ở mục này.' : 'Chưa có bài viết nào.') + '</b></p>' + (B.posts.length ? '' : '<p class="mut">Đăng bài đầu tiên thì web tự có thêm mục Kiến thức.</p>') + '</div>'));
    $$('[data-c]').forEach(function (b) { b.onclick = function () { pf = b.getAttribute('data-c'); posts(); }; });
  }
  function prods() {
    shell('sp', '<div class="hd"><h1>Sản phẩm, giá</h1></div><div class="list">' + B.products.map(function (p) {
      var lech = p.crm && p.crm !== p.price;
      return '<a class="row" href="#/sua/' + encodeURIComponent(p.k) + '"><span class="t"><b>' + esc(p.name) + '</b>' + (p.hidden ? '<span class="pill">Đang ẩn khỏi web</span>' : lech ? '<span class="pill w">CRM đang ghi ' + vnd(p.crm) + '</span>' : '<span class="mut sm">' + esc(p.short) + '</span>') + '</span><span class="r">' + (p.show ? '<b>' + vnd(p.price) + '</b>' : '<span class="mut sm">Liên hệ<br>báo giá</span>') + '</span></a>';
    }).join('') + '</div>');
  }
  function docs() {
    var L = function (a) { return '<div class="list" style="margin-bottom:18px">' + a.map(function (d) { return '<a class="row" href="#/sua/' + encodeURIComponent(d.k) + '"><span class="t"><b>' + esc(d.name) + '</b><span class="mut sm">' + esc({ site: 'Điện thoại, Zalo, địa chỉ, câu lớn ở đầu trang', faq: 'Phần hỏi đáp ở trang chủ', coa: 'Số lô, hạn dùng, kết quả đo', about: 'Câu chuyện, cột mốc' }[d.k] || 'Lời giới thiệu, nhu cầu, liều tham khảo') + (d.at ? '. ' + d.by + ' sửa ' + when(d.at) : '') + '</span></span></a>'; }).join('') + '</div>'; };
    shell('tt', '<div class="hd"><h1>Thông tin trên web</h1></div>' + L(B.docs.filter(function (d) { return !/^seg:/.test(d.k); })) + '<h2 style="margin-bottom:10px">Các trang nhóm khách</h2>' + L(B.docs.filter(function (d) { return /^seg:/.test(d.k); })));
  }

  /* ================= hướng dẫn: nằm ngay trong trang (mục Hướng dẫn), ở màn đăng nhập, và nút Cách làm khi đang sửa (hiện đè lên, phần đang viết còn nguyên).
     Chữ trong <b> là tên nút, tên ô có thật trên màn hình; đổi tên nút thì sửa ở đây, test.mjs kiểm hộ. */
  var GUIDE = [
    ['bai', 'Viết và đăng bài', ['Vào <b>Bài viết</b>, bấm <b>Viết bài mới</b>.', 'Gõ tiêu đề, chọn ảnh đại diện, rồi viết hoặc dán nội dung.', 'Bấm <b>Xem trước</b> để xem bài như khách nhìn thấy.', 'Bấm <b>Đăng lên web</b>.'],
      ['Chưa xong thì bấm <b>Lưu nháp</b>. Khách chưa thấy bài nháp.', 'Muốn chèn ảnh vào giữa bài: bấm vào chỗ cần ảnh, rồi bấm <b>Thêm ảnh</b>.'], '#/bai/moi', 'Viết bài mới'],
    ['sp', 'Sửa sản phẩm và giá', ['Vào <b>Sản phẩm, giá</b>, bấm tên sản phẩm.', 'Sửa ô cần sửa: mô tả, công dụng, liều tham khảo, giá.', 'Bấm <b>Lưu, đưa lên web</b>.'],
      ['Chỉ Quản lý trở lên đổi được giá.', 'Giá bán mới tự sang form lên đơn của CRM Việt An. CRM chưa nhận thì web giữ giá cũ và báo nền đỏ.'], '#/sp', 'Mở danh sách sản phẩm'],
    ['tt', 'Sửa số điện thoại, hỏi đáp, trang giới thiệu', ['Vào <b>Thông tin</b>, bấm mục cần sửa.', 'Sửa xong bấm <b>Lưu, đưa lên web</b>.'],
      ['<b>Liên hệ và trang chủ</b> có số điện thoại, Zalo, địa chỉ và câu lớn ở đầu trang.', 'Có đủ cả <b>Câu hỏi thường gặp</b>, <b>Phiếu kiểm nghiệm</b>, <b>Trang Giới thiệu</b> và các trang nhóm khách.'], '#/tt', 'Mở mục Thông tin'],
    ['bao', 'Lưu xong, web đã đổi chưa?', null, ['Nền đỏ nói rõ ô nào sai. Sửa ô đó rồi lưu lại.', 'Báo có người vừa sửa cùng mục: chép lại phần của bạn, tải lại trang rồi sửa tiếp.']],
    ['lo', 'Lỡ sửa nhầm, xoá nhầm', null, ['Sửa nhầm: mở mục đó, bấm <b>Xem thêm</b>, bấm <b>Xem các bản trước</b>, chọn <b>Lấy lại</b> rồi lưu.', 'Muốn cất bài đi: mở bài, bấm <b>Xem thêm</b>, bấm <b>Gỡ bài khỏi web</b>. Bài về bản nháp, đăng lại lúc nào cũng được.', 'Xoá nhầm bài: vào <b>Bài viết</b>, chọn <b>Đã xoá</b>, mở bài rồi bấm <b>Lấy lại thành bản nháp</b>.']],
    ['vao', 'Đăng nhập', ['Mở vietanbio.vn/admin trên điện thoại hoặc máy tính.', 'Gõ email bạn dùng cho CRM Việt An, bấm <b>Gửi mã về email</b>.', 'Lấy mã 6 số trong email, gõ vào rồi bấm <b>Đăng nhập</b>.'],
      ['Không thấy thư thì tìm trong mục Thư rác (Spam).', 'Máy báo chưa được sửa website thì nhờ anh Sơn bật ô <b>Sửa website</b> cho bạn ở CRM Việt An.']]];
  function guide(open, go) {
    var ul = function (L) { return '<ul>' + L.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; };
    return '<div class="gd"><p>Bấm lưu là web đổi ngay. Màn hình luôn báo đã lưu được hay chưa.</p>' + GUIDE.map(function (g) {
      return '<details class="more"' + (g[0] === open ? ' open' : '') + '><summary>' + g[1] + '</summary><div class="in">' + (g[2] ? '<ol>' + g[2].map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' : '')
        + (g[0] === 'bao' ? '<div class="msg ok">Nền xanh: web đã đổi</div><div class="msg er">Nền đỏ: chưa lưu</div>' : '') + ul(g[3]) + (go && g[4] ? '<a class="btn p" href="' + g[4] + '">' + g[5] + '</a>' : '') + '</div></details>';
    }).join('') + '<div class="note"><strong>Ba điều cần nhớ khi viết</strong>' + ul(['Không ghi mức chiết khấu hay giá sỉ. Khách mua nhiều thì mời bấm <b>Nhận báo giá</b>.', 'Không viết men vi sinh phòng bệnh, chữa bệnh hay thay thuốc.', 'Chỉ dùng ảnh thật của mình và số liệu có trong phiếu kiểm nghiệm.']) + '</div></div>';
  }
  function help(open) {
    var v = document.createElement('div'); v.className = 'pv'; v.innerHTML = '<div class="b"><b>Hướng dẫn</b><button type="button" class="btn s">Đóng</button></div><div class="sc"><main>' + guide(open) + '</main></div>';
    $('button', v).onclick = function () { v.remove(); }; document.body.appendChild(v); $('button', v).focus(); var d = $('details[open]', v); if (d) d.scrollIntoView({ block: 'nearest' });
  }
  function back(tab, hd) { return '<div class="hd bk"><a class="back" href="#/' + tab + '">Quay lại</a><button type="button" class="lk" data-hd="' + hd + '">Cách làm</button></div>'; }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-hd]'); if (b) help(b.getAttribute('data-hd')); });

  /* ================= ô nhập theo kiểu */
  var INP = { text: 'text', tel: 'tel', zalo: 'tel', email: 'email', url: 'url' };
  function field(f, v, D) {
    var k = f[0], lb = f[1], t = f[2], o = f[3] || {}, id = 'f-' + k, off = o.gia && !B.user.gia ? ' disabled' : '', help = o.help ? '<span class="help">' + esc(o.help) + '</span>' : '', L = '<label for="' + id + '">' + esc(lb) + '</label>', h;
    if (t === 'bool') h = '<label class="sw"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + off + '>' + esc(lb) + '</label>';
    else if (t === 'money') h = L + '<div class="unit"><input type="text" inputmode="numeric" class="mo" id="' + id + '" value="' + (v ? vnd(v).slice(0, -1) : '') + '"' + off + '><span>đ/' + esc(D.unit || 'kg') + '</span></div>';
    else if (t === 'area') h = L + '<textarea id="' + id + '" rows="3" maxlength="' + (o.max || 2000) + '">' + esc(v) + '</textarea>';
    else if (t === 'lines') h = L + '<textarea id="' + id + '" rows="' + Math.min(12, Math.max(3, (v || []).length + 1)) + '">' + esc((v || []).join('\n')) + '</textarea>';
    else if (t === 'segs') h = '<div class="lb">' + esc(lb) + '</div><div class="checks" id="' + id + '">' + B.segs.map(function (s) { return '<label><input type="checkbox" value="' + s[0] + '"' + ((v || []).indexOf(s[0]) >= 0 ? ' checked' : '') + '>' + esc(s[1]) + '</label>'; }).join('') + '</div>';
    else if (t === 'blocks') h = '<div class="lb">' + esc(lb) + '</div><div id="' + id + '" class="edw"></div>';
    else if (t === 'pairs' || t === 'table' || t === 'rows') h = '<div class="lb">' + esc(lb) + '</div>' + help + '<div class="items" id="' + id + '"></div><button type="button" class="btn s" data-add="' + k + '">' + esc(o.add) + '</button>';
    else h = L + '<input type="' + INP[t] + '" id="' + id + '" value="' + esc(v) + '" maxlength="' + (o.max || 300) + '"' + off + '>';
    return '<div class="f" data-f="' + k + '">' + h + (t === 'pairs' || t === 'table' || t === 'rows' ? '' : help) + '<span class="er" hidden></span></div>';
  }
  function colsOf(f, D) { var t = f[2], o = f[3] || {}; return t === 'pairs' ? [[0, o.a, 1], [1, o.b, 2]] : t === 'table' ? D.head.map(function (n, i) { return [i, n, 1]; }) : o.cols.map(function (c) { return [c[0], c[1], 1]; }); }
  function itemHtml(f, r, D, n) {
    var o = f[3] || {}; r = r || {};
    return '<div class="item">' + colsOf(f, D).map(function (c, i) { var id = 'i-' + f[0] + '-' + n + '-' + i; return '<div class="g"><label for="' + id + '">' + esc(c[1]) + '</label>' + (c[2] === 2 ? '<textarea id="' + id + '" data-c="' + c[0] + '" rows="3">' + esc(r[c[0]]) + '</textarea>' : '<input type="text" id="' + id + '" data-c="' + c[0] + '" value="' + esc(r[c[0]]) + '">') + '</div>'; }).join('')
      + (o.prod ? '<div class="g"><label for="i-' + f[0] + '-' + n + '-p">Gắn vào trang sản phẩm</label><select id="i-' + f[0] + '-' + n + '-p" data-c="slug"><option value="">Không gắn</option>' + B.products.map(function (p) { return '<option value="' + p.slug + '"' + (p.slug === r.slug ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' : '')
      + '<div class="ac"><button type="button" data-up>Đưa lên</button><button type="button" class="d" data-rm>Bỏ mục này</button></div></div>';
  }
  function bindItems(f, v, D) {
    var box = $('#f-' + f[0]), n = 0, add = function (r) { box.insertAdjacentHTML('beforeend', itemHtml(f, r, D, n++)); };
    (v || []).forEach(add); $('[data-add="' + f[0] + '"]').onclick = function () { add(null); touch(); var i = $('input,textarea', box.lastElementChild); if (i) i.focus(); };
    box.addEventListener('click', function (e) { var it = e.target.closest('.item'); if (!it) return; if (e.target.hasAttribute('data-rm')) { it.remove(); touch(); } if (e.target.hasAttribute('data-up') && it.previousElementSibling) { box.insertBefore(it, it.previousElementSibling); touch(); } });
  }
  function readField(f) {
    var t = f[2], el = $('#f-' + f[0]);
    if (t === 'bool') return el.checked; if (t === 'money') return Number(el.value.replace(/\D/g, '')) || 0;
    if (t === 'lines') return el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (t === 'segs') return $$('input', el).filter(function (i) { return i.checked; }).map(function (i) { return i.value; });
    if (t === 'blocks') return el._ed.get();
    if (t === 'pairs' || t === 'table' || t === 'rows') return $$('.item', el).map(function (it) { var r = t === 'rows' ? {} : []; $$('[data-c]', it).forEach(function (i) { r[i.getAttribute('data-c')] = i.value.trim(); }); return r; });
    return el.value.trim();
  }
  function errs(err) { $$('[data-f]').forEach(function (d) { var m = err && err[d.getAttribute('data-f')], s = $('.er', d); d.classList.toggle('bad', !!m); if (s) { s.hidden = !m; s.textContent = m || ''; } }); var b = $('.bad'); if (b) { var dt = b.closest('details'); if (dt) dt.open = true; b.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
  document.addEventListener('input', function (e) {
    if (e.target.classList.contains('mo')) { var n = e.target.value.replace(/\D/g, '').slice(0, 9); e.target.value = n ? vnd(Number(n)).slice(0, -1) : ''; }
    if (F && e.target.closest('main') && !e.target.closest('.lkbox')) touch();
  });

  /* ================= lưu xong thì mở đúng trang công khai xem đã đổi chưa */
  function seeWeb(path, rev, text) {
    var n = 0; msg('', 'Đã lưu. Đang xem web đã đổi chưa…');
    return (function go() {
      return fetch(path + '?r=' + rev + '-' + n, { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.text(); }, function () { return ''; }).then(function (t) {
        var m = /<!--r:(\d+)-->/.exec(t);
        if (m && Number(m[1]) >= rev) return msg('ok', esc(text) + ' lúc ' + when(Date.now()).split(' ')[0] + '. <a href="' + esc(path) + '" target="_blank" rel="noopener">Mở trang trên web</a>');
        if (++n < 5) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(go);
        msg('er', 'Đã lưu, nhưng mở web chưa thấy đổi. Chờ 1 phút rồi <a href="' + esc(path) + '" target="_blank" rel="noopener">mở trang xem lại</a>. Vẫn chưa đổi thì báo anh Sơn.');
      });
    })();
  }
  function failSave(j, again) {
    errs(j.err); var h = esc(j.error);
    if (j.soi) h += '<ul>' + j.soi.map(function (s) { return '<li>' + esc(s.m) + '<q>…' + esc(s.q) + '…</q></li>'; }).join('') + '</ul>' + (j.epDuoc ? '<button class="btn s" id="ep">Tôi đã xem lại, vẫn lưu</button>' : '');
    msg('er', h); var b = $('#ep'); if (b) b.onclick = function () { again(true); };
  }
  function lock(on) { $$('.bar .btn').forEach(function (b) { b.disabled = on; }); }
  function preview(d) {
    lock(true); msg('', 'Đang dựng bản xem trước…');
    api('xem', d).then(function (j) {
      lock(false); if (!j.ok) return msg('er', esc(j.error)); msg('');
      var v = document.createElement('div'); v.className = 'pv'; v.innerHTML = '<div class="b"><b>Xem trước, chưa lên web</b><button class="btn s">Đóng</button></div><iframe title="Xem trước" sandbox=""></iframe>';
      $('iframe', v).srcdoc = j.html; $('button', v).onclick = function () { v.remove(); }; document.body.appendChild(v); $('button', v).focus();
    });
  }
  function histBtn(k, use) {
    var box = $('#hist'), b = $('button', box);
    b.onclick = function () {
      b.disabled = true; api('lich', { k: k }).then(function (j) {
        if (!j.ok) { b.disabled = false; return msg('er', esc(j.error)); }
        box.innerHTML = '<div class="lb"><b>Các bản trước</b></div>' + (j.list.length ? '<div class="hist">' + j.list.map(function (r) { return '<div class="row"><span class="t"><b>Trước lúc ' + when(r.at) + '</b><span class="mut sm">' + esc(r.by_name) + ' đã sửa: ' + esc(r.note || '') + '</span></span><button type="button" class="btn s" data-h="' + r.id + '">Lấy lại</button></div>'; }).join('') + '</div>' : '<p class="mut">Chưa sửa lần nào.</p>');
        $$('[data-h]', box).forEach(function (x) { x.onclick = function () { api('lich_xem', { id: Number(x.getAttribute('data-h')) }).then(function (r) { if (!r.ok) return msg('er', esc(r.error)); use(r.v); dirty = true; msg('', 'Đã đưa bản cũ vào các ô bên trên. Xem lại rồi bấm lưu để dùng.'); }); }; });
      });
    };
  }

  /* ================= sửa thông tin / sản phẩm */
  function editDoc(k) {
    var tab = /^p:/.test(k) ? 'sp' : 'tt'; busy(tab);
    api('doc', { k: k }).then(function (D) { if (!D.ok) return fail(tab, D); draw(D, D.v); });
    function draw(D, v) {
      var isP = tab === 'sp', gia = D.fields.filter(function (f) { return (f[3] || {}).gia; }), main = D.fields.filter(function (f) { return !(f[3] || {}).gia && !(f[3] || {}).more; }), more = D.fields.filter(function (f) { return (f[3] || {}).more; }), P = isP && B.products.filter(function (p) { return p.k === k; })[0];
      var R = function (L) { return L.map(function (f) { return field(f, v[f[0]], D); }).join(''); };
      var lech = P && P.crm && P.crm !== P.price;
      var giaNote = !isP ? '' : !B.user.ql ? '<p class="mut">Chỉ Quản lý trở lên đổi được giá.</p>' : !B.user.gia ? '<p class="note">Giá tạm khoá vì CRM Việt An chưa nhận giá từ đây.</p>' : '<p class="mut">Đổi giá bán ở đây thì form lên đơn trong CRM Việt An đổi theo.</p>' + (lech ? '<div class="note">Web đang ghi ' + vnd(P.price) + ', CRM đang ghi ' + vnd(P.crm) + '.<br><button type="button" class="btn s" id="db">Đổi CRM thành ' + vnd(P.price) + '</button></div>' : '');
      shell(tab, back(tab, tab) + '<div class="hd"><h1>' + esc(D.name) + '</h1></div>' + (D.at ? '<p class="mut sm">' + esc(D.by) + ' sửa ' + when(D.at) + '</p>' : '') + (gia.length ? '<section class="card">' + giaNote + '<div class="two">' + R(gia) + '</div></section>' : '') + '<section class="card">' + R(main) + '</section><details class="more"><summary>Xem thêm</summary><div class="in">' + R(more) + '<div id="hist"><button type="button" class="btn s">Xem các bản trước</button></div></div></details>', '<button class="btn" id="pv">Xem trước</button><button class="btn p" id="sv">Lưu, đưa lên web</button>');
      F = {}; D.fields.forEach(function (f) { if (/^(pairs|table|rows)$/.test(f[2])) bindItems(f, v[f[0]], D); if (f[2] === 'blocks') { var w = $('#f-' + f[0]); w._ed = editor(w, v[f[0]], touch); } });
      var read = function () { var o = {}; D.fields.forEach(function (f) { o[f[0]] = readField(f); }); return o; };
      histBtn(k, function (old) { draw(D, old); });
      $('#pv').onclick = function () { preview({ k: k, v: read() }); };
      var save = function (ep, db) {
        var o = read(), go = function () {
          lock(true); errs(); msg('', 'Đang lưu…');
          api('doc_luu', { k: k, v: o, ver: D.ver, ep: ep, dongbo: db }).then(function (j) {
            lock(false); if (!j.ok) return failSave(j, save); dirty = false; if (j.khong) return msg('', 'Không có gì thay đổi nên không cần lưu.');
            D.ver = j.ver; D.v = j.v; D.by = j.by; D.at = j.at; if (P) { if (j.crm && P.crm !== undefined) P.crm = j.v.price; P.price = j.v.price; P.show = j.v.show_price; P.hidden = j.v.hidden; P.short = j.v.short; } B.docs.forEach(function (d) { if (d.k === k) { d.at = j.at; d.by = j.by; } });
            seeWeb(P && P.hidden ? '/san-pham/' : D.path, j.rev, j.crm ? 'Web và CRM đã cùng một giá' : 'Web đã đổi'); if (j.crm && $('#db')) $('#db').parentNode.remove();
          });
        };
        var a = D.v.price, b = o.price; if (isP && !ep && a && b && Math.abs(b - a) / a > .3) return ask('Đổi giá từ ' + vnd(a) + ' sang ' + vnd(b) + '?', 'Mức đổi khá lớn. Xem lại đã đủ số 0 chưa.', 'Đúng giá này').then(function (y) { if (y) go(); });
        go();
      };
      $('#sv').onclick = function () { save(false); }; if ($('#db')) $('#db').onclick = function () { save(false, true); };
    }
  }

  /* ================= viết bài */
  function editPost(id) {
    if (id === 'moi') return draw({ id: 0, ver: 0, st: 'nhap', title: '', sum: '', lead: '', note: '', credit: '', cover: '', cat: 'chung', prods: [], body: [], day: '' });
    busy('bai'); api('post', { id: Number(id) }).then(function (j) { if (!j.ok) return fail('bai', j); draw(j.p); });
    function draw(p, opt) {
      opt = opt || {}; var key = 'va_bai_' + (p.id || 'moi'), giu = null, dang = p.st === 'dang'; try { giu = JSON.parse(localStorage.getItem(key)); } catch (x) { } if (giu && (opt.no || giu.ver !== p.ver)) giu = null;
      if (p.st === 'xoa') { shell('bai', '<a class="back" href="#/bai">Quay lại</a><div class="hd"><h1>' + esc(p.title) + '</h1></div><p class="note">Bài này đã xoá, khách không xem được.</p>', '<button class="btn p" id="lai">Lấy lại thành bản nháp</button>'); $('#lai').onclick = function () { st('lai'); }; return; }
      shell('bai', back('bai', 'bai') + '<div class="hd"><h1>' + (p.id ? 'Sửa bài' : 'Viết bài mới') + '</h1>' + (p.id ? '<span class="pill ' + ST[p.st][1] + '">' + ST[p.st][0] + '</span>' : '') + '</div>' + (giu ? '<div class="note" id="giu">Máy này còn giữ phần viết dở lúc ' + when(giu.at) + ', chưa lưu.<br><button class="btn s" data-y>Viết tiếp phần đó</button><button class="btn s" data-n>Bỏ</button></div>' : '')
        + '<section class="card"><div class="f" data-f="title"><label for="p-title">Tiêu đề</label><textarea id="p-title" class="title" rows="2" maxlength="160" placeholder="Ví dụ: Ủ phân gà bớt mùi bằng men vi sinh">' + esc(p.title) + '</textarea><span class="er" hidden></span></div><div class="f"><div class="lb">Ảnh đại diện</div><div id="cv"></div></div><div class="f" data-f="body"><div class="lb">Nội dung</div><div class="edw" id="p-body"></div><span class="er" hidden></span></div></section>'
        + '<details class="more"><summary>Xem thêm</summary><div class="in"><div class="f"><label for="p-cat">Bài viết cho nhóm khách</label><select id="p-cat">' + [['chung', 'Kiến thức chung']].concat(B.segs).map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === p.cat ? ' selected' : '') + '>' + esc(s[1]) + '</option>'; }).join('') + '</select></div><div class="f"><label for="p-lead">Câu mở đầu</label><textarea id="p-lead" rows="3" maxlength="600">' + esc(p.lead) + '</textarea><span class="help">Hiện ngay dưới tiêu đề.</span></div><div class="f"><label for="p-sum">Mô tả ngắn</label><textarea id="p-sum" rows="3" maxlength="300">' + esc(p.sum) + '</textarea><span class="help">Hiện ở danh sách bài và trên Google. Để trống thì web tự lấy câu mở đầu hoặc đoạn đầu.</span></div><div class="f"><label for="p-note">Ghi chú cuối bài</label><input type="text" id="p-note" maxlength="300" value="' + esc(p.note) + '"><span class="help">Bài nói về bệnh nên ghi: Nội dung mang tính tham khảo, không thay thế chẩn đoán và chỉ định của bác sĩ thú y.</span></div><div class="f"><label for="p-credit">Ghi tên thầy Thanh cạnh bài</label><select id="p-credit">' + [['', 'Không ghi'], ['bien-soan', 'Thầy là cố vấn chuyên môn'], ['gop-y', 'Thầy có góp ý bài này']].map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === (p.credit || '') ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select><span class="help">Chỉ chọn "Thầy có góp ý" khi thầy đã đọc bài.</span></div><div class="f"><div class="lb">Sản phẩm nói tới trong bài</div><div class="checks" id="p-prods">' + B.products.filter(function (x) { return !x.hidden; }).map(function (x) { return '<label><input type="checkbox" value="' + x.slug + '"' + (p.prods.indexOf(x.slug) >= 0 ? ' checked' : '') + '>' + esc(x.name) + '</label>'; }).join('') + '</div><span class="help">Cuối bài hiện sản phẩm này, trang sản phẩm hiện lại bài này.</span></div><div class="f"><label for="p-day">Ngày ghi trên bài</label><input type="date" id="p-day" value="' + esc(p.day) + '"></div>'
        + (p.id ? '<div class="f" id="hist"><button type="button" class="btn s">Xem các bản trước</button></div><div class="f">' + (dang ? '<button type="button" class="btn s" id="go">Gỡ bài khỏi web</button> ' : '') + '<button type="button" class="btn s d" id="xoa">Xoá bài</button></div>' : '') + '</div></details>',
        '<button class="btn" id="pv">Xem trước</button>' + (dang ? '' : '<button class="btn" id="nh">Lưu nháp</button>') + '<button class="btn p" id="sv">' + (dang ? 'Lưu, đưa lên web' : 'Đăng lên web') + '</button>');
      var ed = editor($('#p-body'), p.body, touch), cover = p.cover, tm = 0;
      var read = function () { return { id: p.id, ver: p.ver, slug: p.slug, title: $('#p-title').value.trim(), sum: $('#p-sum').value.trim(), lead: $('#p-lead').value.trim(), note: $('#p-note').value.trim(), credit: $('#p-credit').value, cover: cover, cat: $('#p-cat').value, prods: $$('#p-prods input').filter(function (i) { return i.checked; }).map(function (i) { return i.value; }), body: ed.get(), day: $('#p-day').value }; };
      var drop = function () { clearTimeout(tm); try { localStorage.removeItem(key); } catch (x) { } };
      F = { drop: drop, keep: function () { clearTimeout(tm); tm = setTimeout(function () { try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), ver: p.ver, p: read() })); } catch (x) { } }, 1200); } };
      if (giu) { $('#giu [data-y]').onclick = function () { draw(Object.assign({}, p, giu.p), { no: 1 }); dirty = true; }; $('#giu [data-n]').onclick = function () { drop(); $('#giu').remove(); }; }
      var cv = function () {
        $('#cv').innerHTML = (cover ? '<img class="cover" src="' + esc(cover) + '" alt="">' : '') + '<label class="btn s">' + (cover ? 'Đổi ảnh' : 'Chọn ảnh') + '<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>' + (cover ? ' <button type="button" class="btn s d">Bỏ ảnh</button>' : '');
        $('#cv input').onchange = function () { var f = this.files[0]; if (!f) return; msg('', 'Đang tải ảnh lên…'); upload(f).then(function (r) { if (!r.ok) return msg('er', esc(r.error)); msg(''); cover = r.src; cv(); touch(); }); }; var b = $('#cv button'); if (b) b.onclick = function () { cover = ''; cv(); touch(); };
      }; cv();
      if (p.id) histBtn('b:' + p.id, function (o) { drop(); draw(Object.assign({}, p, o), { no: 1 }); });
      $('#pv').onclick = function () { preview({ p: read() }); };
      var save = function (s) {
        return function run(ep) {
          if (ed.busy()) return msg('er', 'Ảnh đang tải lên. Chờ ảnh xong rồi bấm lại nhé.');
          lock(true); errs(); msg('', 'Đang lưu…');
          api('post_luu', { p: read(), st: s, ep: ep === true }).then(function (j) {
            lock(false); if (!j.ok) return failSave(j, run); drop(); dirty = false; var moi = !p.id; put(j.p); p = j.p; cur = '#/bai/' + p.id; history.replaceState(null, '', cur);
            if (moi || (p.st === 'dang') !== dang) { var y = window.scrollY, dt = $('details.more'), op = dt && dt.open; draw(p, { no: 1 }); $('details.more').open = op; window.scrollTo(0, y); } else { $('#p-sum').value = p.sum; $('#p-day').value = p.day; }
            if (s === 'dang') seeWeb('/kien-thuc/' + p.slug + '/', j.rev, 'Bài đã lên web'); else msg('ok', 'Đã lưu nháp lúc ' + when(Date.now()).split(' ')[0] + '. Khách chưa thấy bài này.');
          });
        };
      };
      $('#sv').onclick = save('dang'); if ($('#nh')) $('#nh').onclick = save('nhap');
      if ($('#go')) $('#go').onclick = function () { ask('Gỡ bài khỏi web?', 'Khách không xem được nữa. Bài về bản nháp, đăng lại lúc nào cũng được.', 'Gỡ bài').then(function (y) { if (y) st('go'); }); };
      if ($('#xoa')) $('#xoa').onclick = function () { ask('Xoá bài này?', 'Bài vào mục Đã xoá, vẫn lấy lại được.', 'Xoá bài', 'd').then(function (y) { if (y) st('xoa'); }); };
      function st(op) { lock(true); api('post_st', { id: p.id, op: op }).then(function (j) { lock(false); if (!j.ok) return msg('er', esc(j.error)); if (F) drop(); dirty = false; put(j.p); draw(j.p, { no: 1 }); if (op === 'go') msg('ok', 'Đã gỡ bài khỏi web.'); if (op === 'lai') msg('ok', 'Đã lấy lại bài thành bản nháp.'); }); }
    }
  }
  function put(p) { B.posts = [p].concat(B.posts.filter(function (x) { return x.id !== p.id; })); }

  /* ================= ảnh: thu nhỏ ngay trên máy rồi mới gửi */
  function upload(file) {
    return new Promise(function (ok) {
      var im = new Image(), u = URL.createObjectURL(file);
      im.onerror = function () { URL.revokeObjectURL(u); ok({ ok: false, error: 'Không mở được ảnh này. Chọn ảnh JPG hoặc PNG nhé.' }); };
      im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        (function go(q, type) {
          c.toBlob(function (b) {
            if (!b) return ok({ ok: false, error: 'Máy không xử lý được ảnh này.' }); if (type === 'image/webp' && b.type !== type) return go(q, 'image/jpeg'); if (b.size > 9e5 && q > .45) return go(q - .15, type);
            fetch('/admin/api/anh', { method: 'POST', headers: { 'Content-Type': b.type, 'X-W': c.width, 'X-H': c.height }, body: b }).then(function (r) { return r.json(); }).then(function (j) { if (j.auth) return login('Phiên đăng nhập đã hết. Đăng nhập lại để tải ảnh.', true).then(function () { go(q, type); }); ok(j); }, function () { ok({ ok: false, error: 'Mất kết nối nên ảnh chưa lên. Thử lại nhé.' }); });
          }, type, q);
        })(.82, 'image/webp');
      };
      im.src = u;
    });
  }

  /* ================= khung soạn: màn hình là HTML, lưu là khối (src/blocks.js) */
  var okSrc = function (s) { var m = /^(?:https?:\/\/[^/]+)?(\/(?:anh\/[a-f0-9]{16}|assets\/[\w-]+)\.(?:webp|jpg|png))$/.exec(s || ''); return m ? m[1] : ''; };
  function runHtml(s) { return (s || []).map(function (r) { var h = esc(r.x).replace(/\n/g, '<br>'); if (r.b) h = '<b>' + h + '</b>'; if (r.i) h = '<i>' + h + '</i>'; return r.a ? '<a href="' + esc(r.a) + '">' + h + '</a>' : h; }).join(''); }
  function figHtml(b) { return '<figure contenteditable="false"><img src="' + esc(b.src) + '" data-w="' + (b.w || '') + '" data-h="' + (b.h || '') + '" alt=""><figcaption contenteditable="true">' + esc(b.cap || '') + '</figcaption><button type="button" class="x">Bỏ ảnh</button></figure>'; }
  function toHtml(L) {
    return (L || []).map(function (b) {
      if (b.t === 'img') return figHtml(b); if (b.i) return '<' + b.t + '>' + b.i.map(function (s) { return '<li>' + runHtml(s) + '</li>'; }).join('') + '</' + b.t + '>';
      if (b.t === 'tb') return '<table>' + b.r.map(function (r, k) { return '<tr>' + r.map(function (c) { return k ? '<td>' + runHtml(c) + '</td>' : '<th>' + runHtml(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table>';
      var t = b.t === 'q' ? 'blockquote' : b.t; return '<' + t + '>' + (runHtml(b.s) || '<br>') + '</' + t + '>';
    }).join('');
  }
  var BLK = /^(P|DIV|H[1-6]|BLOCKQUOTE|UL|OL|LI|FIGURE|TABLE|TBODY|THEAD|TR|TD|TH|SECTION|ARTICLE|HEADER|FOOTER|MAIN|ASIDE|PRE|HR|FORM|DL|DT|DD)$/, SKIP = /^(SCRIPT|STYLE|META|LINK|TITLE|BUTTON|INPUT|SELECT|TEXTAREA|SVG|IFRAME|OBJECT|NOSCRIPT)$/i;
  function fromDom(root) {
    var out = [], run = [];
    function push(x, m) { if (!x) return; var l = run[run.length - 1]; if (l && !l.b === !m.b && !l.i === !m.i && (l.a || '') === (m.a || '')) l.x += x; else { var o = { x: x }; if (m.b) o.b = 1; if (m.i) o.i = 1; if (m.a) o.a = m.a; run.push(o); } }
    function take() { var r = run; run = []; if (r.length) { r[0].x = r[0].x.replace(/^\s+/, ''); r[r.length - 1].x = r[r.length - 1].x.replace(/\s+$/, ''); } r = r.filter(function (z) { return z.x; }); return r.some(function (z) { return z.x.trim(); }) ? r : null; }
    function flush(t) { // xuống dòng 2 lần trong cùng khối = 2 đoạn
      var all = run, parts = [[]]; run = []; all.forEach(function (r) { r.x.split(/\n[ \t]*\n+/).forEach(function (s, i) { if (i) parts.push([]); if (s) parts[parts.length - 1].push(Object.assign({}, r, { x: s })); }); });
      parts.forEach(function (q) { run = q; var s = take(); if (!s) return; if (t[0] === 'h') s.forEach(function (z) { delete z.b; delete z.i; }); out.push({ t: t, s: s }); });
    }
    function mark(n, m) {
      var T = n.nodeName, s = n.style || {}, o = { b: m.b, i: m.i, a: m.a }, w = s.fontWeight;
      if (T === 'B' || T === 'STRONG') o.b = 1; if (T === 'I' || T === 'EM') o.i = 1; if (w) o.b = w === 'bold' || Number(w) >= 600 ? 1 : 0; if (s.fontStyle) o.i = s.fontStyle === 'italic' ? 1 : 0;
      if (T === 'A') { var h = (n.getAttribute('href') || '').trim(); if (/^(https?:\/\/|\/|#|tel:|mailto:)/i.test(h)) o.a = h; } return o;
    }
    function inl(n, m) { Array.prototype.forEach.call(n.childNodes, function (c) { if (c.nodeType === 3) push(c.nodeValue.replace(/[\s\u00a0]+/g, ' '), m); else if (c.nodeType === 1 && !SKIP.test(c.nodeName)) { if (c.nodeName === 'BR') push('\n', m); else { inl(c, mark(c, m)); if (BLK.test(c.nodeName)) push('\n', m); } } }); }
    function cell(n) { var keep = run; run = []; inl(n, {}); var s = take() || []; run = keep; return s; }
    function walk(n, t, m) {
      Array.prototype.forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) { push(c.nodeValue.replace(/[\s\u00a0]+/g, ' '), m); return; } if (c.nodeType !== 1 || SKIP.test(c.nodeName)) return; var T = c.nodeName;
        if (T === 'BR') push('\n', m);
        else if (T === 'FIGURE' || T === 'IMG') { flush(t); var im = T === 'IMG' ? c : c.querySelector('img'), src = im && okSrc(im.getAttribute('src')), cap = c.querySelector && c.querySelector('figcaption'); if (src) out.push({ t: 'img', src: src, cap: cap ? cap.textContent.trim() : '', w: Number(im.getAttribute('data-w')) || im.naturalWidth || 0, h: Number(im.getAttribute('data-h')) || im.naturalHeight || 0 }); }
        else if (T === 'UL' || T === 'OL') { flush(t); var L = []; (function li(u) { Array.prototype.forEach.call(u.children, function (x) { if (x.nodeName === 'LI') { var sub = [], cl = x.cloneNode(true); $$('ul,ol', cl).forEach(function (z) { if (z.parentNode) { sub.push(z); z.parentNode.removeChild(z); } }); var s = cell(cl); if (s.length) L.push(s); sub.forEach(li); } else if (/^(UL|OL)$/.test(x.nodeName)) li(x); }); })(c); if (L.length) out.push({ t: T.toLowerCase(), i: L }); }
        else if (T === 'TABLE') { flush(t); var R = $$('tr', c).map(function (r) { return Array.prototype.map.call(r.children, cell); }); if (R.length) out.push({ t: 'tb', r: R }); }
        else if (T === 'HR') flush(t);
        else if (BLK.test(T)) { flush(t); var nt = T === 'H1' || T === 'H2' ? 'h2' : /^H\d$/.test(T) ? 'h3' : T === 'BLOCKQUOTE' ? 'q' : T === 'P' && t === 'q' ? 'q' : 'p'; walk(c, nt, mark(c, {})); flush(nt); }
        else walk(c, t, mark(c, m));
      });
    }
    walk(root, 'p', {}); flush('p'); return out;
  }
  function fromText(t) { var out = [], L = null; t.replace(/\r/g, '').split('\n').forEach(function (s) { s = s.trim(); var m = /^([-•*–]|\d+[.)])\s+(.+)$/.exec(s); if (m) { var k = /\d/.test(m[1]) ? 'ol' : 'ul'; if (!L || L.t !== k) out.push(L = { t: k, i: [] }); L.i.push([{ x: m[2] }]); } else { L = null; if (s) out.push({ t: 'p', s: [{ x: s }] }); } }); return out; }
  var TOOLS = [['h2', 'Tiêu đề'], ['h3', 'Tiêu đề nhỏ'], ['b', 'Đậm'], ['i', 'Nghiêng'], ['ul', 'Danh sách'], ['ol', 'Danh sách số'], ['q', 'Câu nổi bật'], ['a', 'Link']];
  function editor(w, blocks, chg) {
    w.innerHTML = '<div class="tools" role="toolbar" aria-label="Định dạng"><label class="im btn s">Thêm ảnh<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label>' + TOOLS.map(function (t) { return '<button type="button" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div class="lkbox" hidden><input type="url" placeholder="Dán link vào đây, ví dụ https://…" aria-label="Link"><button type="button" class="btn s p">Gắn</button><button type="button" class="btn s">Bỏ link</button></div><div class="ed" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true" aria-label="Nội dung"></div>';
    var ed = $('.ed', w), lk = $('.lkbox', w), rg = null, up = 0; ed.innerHTML = toHtml(blocks); try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (x) { }
    var ex = function (c, v) { ed.focus(); document.execCommand(c, false, v); }, at = function (sel) { var s = getSelection(), n = s.rangeCount && s.anchorNode; n = n && (n.nodeType === 1 ? n : n.parentElement); n = n && n.closest(sel); return n && ed.contains(n) && n !== ed ? n : null; };
    var save = function () { var s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) rg = s.getRangeAt(0).cloneRange(); }, back = function () { ed.focus(); if (rg) { var s = getSelection(); s.removeAllRanges(); s.addRange(rg); } };
    var light = function () { $$('[data-t]', w).forEach(function (b) { var t = b.getAttribute('data-t'), on = false; try { on = t === 'b' ? document.queryCommandState('bold') && !at('h2,h3') : t === 'i' ? document.queryCommandState('italic') : !!at(t === 'q' ? 'blockquote' : t); } catch (x) { } b.classList.toggle('on', !!on); }); };
    var onSel = function () { if (!document.contains(ed)) return document.removeEventListener('selectionchange', onSel); var s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) { save(); light(); } }; document.addEventListener('selectionchange', onSel);
    $('.tools', w).addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    $('.tools', w).addEventListener('click', function (e) {
      var b = e.target.closest('[data-t]'); if (!b) return; var t = b.getAttribute('data-t'); back();
      if (t === 'b') ex('bold'); else if (t === 'i') ex('italic'); else if (t === 'ul') ex('insertUnorderedList'); else if (t === 'ol') ex('insertOrderedList');
      else if (t === 'a') { var l = at('a'); lk.hidden = !lk.hidden; $('input', lk).value = l ? l.getAttribute('href') : ''; if (!lk.hidden) $('input', lk).focus(); return; }
      else { var tag = t === 'q' ? 'blockquote' : t, on = at(tag); if (on && t === 'q') { var p = document.createElement('p'); while (on.firstChild) p.appendChild(on.firstChild); on.replaceWith(p); var r = document.createRange(); r.selectNodeContents(p); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); } else ex('formatBlock', '<' + (on ? 'p' : tag) + '>'); }
      light(); chg();
    });
    var setLink = function (del) {
      var v = $('input', lk).value.trim(); if (!del) { if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(v)) v = 'https://' + v; if (/^0\d{8,10}$/.test(v.replace(/[\s.]/g, ''))) v = 'tel:' + v.replace(/[\s.]/g, ''); if (!/^(https?:\/\/\S+|\/\S*|tel:\d+|mailto:\S+)$/i.test(v)) return msg('er', 'Link chưa đúng. Link thường bắt đầu bằng https://'); }
      back(); var l = at('a'); if (l) { var r = document.createRange(); r.selectNodeContents(l); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      if (del) ex('unlink'); else if (getSelection().isCollapsed) ex('insertHTML', '<a href="' + esc(v) + '">' + esc(v.replace(/^(https?:\/\/|tel:|mailto:)/, '')) + '</a>'); else ex('createLink', v); lk.hidden = true; msg(''); chg();
    };
    $$('button', lk)[0].onclick = function () { setLink(false); }; $$('button', lk)[1].onclick = function () { setLink(true); }; $('input', lk).onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); setLink(false); } };
    var put = function (node) { // chèn khối sau đoạn đang đứng
      var n = rg && ed.contains(rg.startContainer) ? rg.startContainer : null; while (n && n !== ed && n.parentNode !== ed) n = n.parentNode; if (n && n !== ed) n.after(node); else ed.appendChild(node); if (!node.nextElementSibling) { var p = document.createElement('p'); p.innerHTML = '<br>'; node.after(p); }
    };
    var addImg = function (files) {
      Array.prototype.filter.call(files, function (f) { return /^image\//.test(f.type); }).slice(0, 12).reduce(function (q, f) {
        return q.then(function () {
          up++; var d = document.createElement('div'); d.innerHTML = figHtml({ src: '' }); var fg = d.firstChild, u = URL.createObjectURL(f); fg.classList.add('up'); $('img', fg).src = u; put(fg); msg('', 'Đang tải ảnh lên…'); var r0 = document.createRange(); r0.selectNode(fg); rg = r0;
          return upload(f).then(function (r) { up--; URL.revokeObjectURL(u); if (!r.ok) { fg.remove(); return msg('er', esc(r.error)); } var im = $('img', fg); im.src = r.src; im.setAttribute('data-w', r.w); im.setAttribute('data-h', r.h); fg.classList.remove('up'); msg(''); rg = document.createRange(); rg.selectNodeContents(fg.nextElementSibling || fg); rg.collapse(true); chg(); });
        });
      }, Promise.resolve());
    };
    $('.tools input', w).onchange = function () { addImg(this.files); this.value = ''; };
    ed.addEventListener('click', function (e) { if (e.target.classList.contains('x')) { e.target.closest('figure').remove(); chg(); } else if (e.target.closest('a')) e.preventDefault(); });
    ed.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.closest('figcaption')) { e.preventDefault(); return; } if (e.key === 'Enter' && !e.shiftKey && at('h2,h3,blockquote')) setTimeout(function () { var h = at('h2,h3,blockquote'); if (h && !h.textContent.trim()) document.execCommand('formatBlock', false, '<p>'); }, 0); });
    ed.addEventListener('paste', function (e) {
      var c = e.clipboardData; if (!c) return; e.preventDefault(); if (e.target.closest('figcaption')) { document.execCommand('insertText', false, c.getData('text/plain').replace(/\s+/g, ' ')); return; }
      var h = c.getData('text/html'), t = c.getData('text/plain'), L; if (!h && !t && c.files.length) return addImg(c.files);
      if (h) { var doc = new DOMParser().parseFromString(h, 'text/html'); L = fromDom(doc.body); if (doc.querySelector('img') && !L.some(function (b) { return b.t === 'img'; })) msg('', 'Ảnh trong phần vừa dán không lấy được. Bấm Thêm ảnh để tải ảnh lên.'); } else L = fromText(t);
      if (!L.length) return; if (L.length === 1 && L[0].t === 'p') document.execCommand('insertHTML', false, runHtml(L[0].s));
      else { save(); var d = document.createElement('div'); d.innerHTML = toHtml(L); var cu = at('p,h2,h3,blockquote'), last = null; if (!cu && ed.children.length === 0) ed.textContent = ''; Array.prototype.slice.call(d.children).forEach(function (n) { if (last) last.after(n); else if (cu) cu.after(n); else put(n); last = n; }); if (cu && !cu.textContent.trim() && !cu.querySelector('img')) cu.remove(); var r = document.createRange(); r.selectNodeContents(last); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      chg();
    });
    ed.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); addImg(e.dataTransfer.files); } });
    return { get: function () { return fromDom(ed); }, busy: function () { return up > 0; }, el: ed };
  }
  window.VAedit = { fromDom: fromDom, toHtml: toHtml, fromText: fromText }; // dùng cho bài kiểm tra

  boot();
})();
