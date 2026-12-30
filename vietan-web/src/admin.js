// Trang quản trị vietanbio.vn/admin (30/12/2026, anh Sơn): nhân sự tự viết bài, đổi thông tin, giá.
// - Đăng nhập bằng email như CRM Việt An: gọi thẳng máy chủ vietan-api (service binding API, lệnh login / verify / guide_me / logout có sẵn). Phiên giữ trong cookie HttpOnly, chỉ gửi tới /admin.
// - Vào được: Quản trị, hoặc người bật ô 🌐 Sửa website ở CRM Việt An → Cài đặt → Nhân sự. Đổi giá: phải là Quản lý trở lên.
// - Giá đi cùng CRM: lưu giá thì ghi vào CRM trước (lệnh gia_web), CRM nhận rồi web mới đổi. CRM không nhận thì không lưu gì.
// - Mỗi lần lưu có số bản (ver): 2 người sửa cùng lúc thì người sau được báo, không đè lên nhau. Bản cũ giữ ở bảng lich để lấy lại.
import { site } from './render.js';
import { clean, text, lead, IMG } from './blocks.js';
import { schema, load, data, docInfo, docKeys, valueOf, check, diff, postRow, bump, logSt, trimSt, revOf, segList } from './store.js';

const API = 'https://api.vietanbio.vn/api', CK = 'va_s';
const ok = (o, h) => new Response(JSON.stringify(Object.assign({ ok: true }, o)), { headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, h) });
const no = (error, o, status = 200) => new Response(JSON.stringify(Object.assign({ ok: false, error }, o)), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const cookie = (t, age) => ({ 'Set-Cookie': `${CK}=${t}; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}` });
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('');
const vnDay = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

/** Gọi CRM Việt An. Bản xem thử (DEMO_HASH) không nối CRM: giả lập để thử giao diện. */
async function crm(env, req, d) {
  if (env.DEMO_HASH) return demoCrm(env, d);
  const r = await env.API.fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', 'CF-Connecting-IP': req.headers.get('CF-Connecting-IP') || '', 'User-Agent': req.headers.get('User-Agent') || '' }, body: JSON.stringify(Object.assign({ type: 'crm' }, d)) });
  return r.json();
}
const DEMO = { 'ql@x.vn': { name: 'Quản lý thử', role: 'Quản lý', level: 2, web: true }, 'mkt@x.vn': { name: 'Marketing thử', role: 'Marketing', level: 0, web: true }, 'sale@x.vn': { name: 'Sale thử', role: 'Sale & CSKH', level: 1, web: false } };
async function demoCrm(env, d) { // email giả + mã = khoá chỉ người dựng biết (repo chỉ có dấu băm)
  if (d.action === 'login') return DEMO[d.email] ? { ok: true } : { ok: false, error: 'Email này chưa được cấp quyền.' };
  if (d.action === 'verify') return DEMO[d.email] && await sha(String(d.code)) === env.DEMO_HASH ? { ok: true, token: d.code + '.' + d.email, user: DEMO[d.email] } : { ok: false, error: 'Mã chưa đúng, bạn kiểm tra lại email nhé.' };
  const [c, m] = String(d.token || '').split(/\.(.*)/s), u = await sha(c || '') === env.DEMO_HASH && DEMO[m];
  if (!u) return { ok: false, auth: true, error: 'Phiên đăng nhập đã hết.' };
  if (d.action === 'guide_me') return { ok: true, me: u };
  return d.action === 'gia_web' ? { ok: true, gia: {} } : { ok: true };
}
const canWeb = u => !!u && (u.level >= 3 || !!u.web), canGia = u => canWeb(u) && u.level >= 2;
const seen = new Map(); // phiên → người dùng, nhớ 60 giây để không hỏi CRM mỗi lần bấm
async function userOf(req, env) {
  const m = /(?:^|;\s*)va_s=([\w.@-]{20,200})/.exec(req.headers.get('Cookie') || ''); if (!m) return null;
  const t = m[1], c = seen.get(t); if (c && Date.now() - c.at < 60e3) return c.u;
  const j = await crm(env, req, { action: 'guide_me', token: t }); if (!j.ok && !j.auth) throw new Error('CRM: ' + j.error);
  const u = j.ok && j.me && canWeb(j.me) ? { token: t, name: j.me.name, role: j.me.role, level: Number(j.me.level) || 0, web: !!j.me.web, va: j.me.va || '' } : null;
  if (u) { if (seen.size > 200) seen.clear(); seen.set(t, { u, at: Date.now() }); } return u;
}

/* ---------- 🔎 câu cần xem lại trước khi lên web */
const KM = /(chiết khấu|giá sỉ|giá đại lý|giảm giá)[^.\n]{0,60}\d+\s*%|\d+\s*%[^.\n]{0,20}chiết khấu|(từ|trên|mua)\s*\d+\s*(kg|ký|tấn|bao|thùng)[^.\n]{0,40}(giảm|chiết khấu|còn)[^.\n]{0,25}\d/i;
const THUOC = /(chữa|điều trị|đặc trị|khỏi|phòng|trị|ngừa|diệt)\s+(dứt điểm\s+|được\s+|các\s+)?(bệnh|dịch|tả|cúm|tiêu chảy|đốm trắng|gan tuỵ|gan tụy|phân trắng|ký sinh)|đặc trị|thay (thế )?(thuốc|kháng sinh)|cam kết (khỏi|hiệu quả|100)|100\s*% (khỏi|hiệu quả)/i;
const HANG = /men|vi sinh|bacillus|lactobacillus|saccharomyces|streptomyces|trichoderma|enzyme|glucan|rhodo|yeast|sản phẩm|việt an/i, PHU = /(không|chưa|chẳng|đừng)[^.\n]{0,40}$/i;
function soi(s, u) {
  const L = [], quanh = (c, m) => c.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40).replace(/\s+/g, ' ').trim(), k = KM.exec(s);
  if (k) L.push({ cam: u.level < 3, m: 'Có mức giảm giá theo số lượng. Anh Sơn đã chốt web không công khai mức chiết khấu, chỉ mời khách nhận báo giá.', q: quanh(s, k) });
  for (const c of s.split(/[.\n;?!]/)) { const t = HANG.test(c) && THUOC.exec(c); if (t && !PHU.test(c.slice(0, t.index))) { L.push({ m: 'Câu này nghe như men chữa được bệnh. Men vi sinh không phải thuốc thú y, nên viết "hỗ trợ".', q: quanh(c, t) }); break; } } // bài nói về bệnh thì được, chỉ nhắc khi gắn với sản phẩm
  return L;
}
const chu = v => typeof v === 'string' ? v : Array.isArray(v) ? (v[0] && v[0].t ? text(v) : v.map(chu).join('\n')) : v && typeof v === 'object' ? Object.values(v).map(chu).join('\n') : '';
function chan(s, u, force) { const L = soi(s, u); if (!L.length || (force && !L.some(x => x.cam))) return null; return no(L.some(x => x.cam) ? 'Chưa lưu: có câu không đăng được.' : 'Chưa lưu: có câu nên xem lại.', { soi: L, epDuoc: !L.some(x => x.cam) }); }

const slugify = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
const NOPREV = new Set(['boot', 'doc', 'post', 'lich', 'lich_xem', 'xem']);

async function api(a, d, req, env, u) {
  const db = env.DB, now = Date.now();
  if (a === 'boot') {
    const L = await load(db), P = (await db.prepare('SELECT id, slug, st, title, cover, cat, day, by_name, at FROM post ORDER BY at DESC LIMIT 500').all()).results, D = data(L.over);
    let gia = null; if (canGia(u)) try { const j = await crm(env, req, { action: 'gia_web', op: 'get', ds: D.products.map(p => ({ slug: p.slug, name: docInfo('p:' + p.slug).name })), token: u.token }); if (j.ok) gia = j.gia || {}; } catch (x) { console.error('gia_web', x.message); } // CRM chưa nhận giá từ web thì khoá ô giá
    return ok({ user: { name: u.name, role: u.role, ql: canGia(u), gia: !!gia, va: u.va }, segs: segList(), posts: P, demo: env.DEMO_HASH ? 1 : undefined,
      products: D.products.map(p => ({ k: 'p:' + p.slug, slug: p.slug, name: p.name, price: p.price, crm: gia && gia[p.slug], show: !!p.show_price, hidden: !!p.hidden, unit: p.unit, short: p.short })),
      docs: docKeys().filter(k => !k.startsWith('p:')).map(k => { const i = docInfo(k); return { k, name: i.name, path: i.path, at: (L.meta[k] || {}).at, by: (L.meta[k] || {}).by }; }) });
  }
  if (a === 'doc' || a === 'doc_luu' || (a === 'xem' && d.k)) {
    const info = docInfo(d.k); if (!info) return no('Không tìm thấy mục này.');
    const r = await db.prepare('SELECT v, ver, by_name, at FROM doc WHERE k = ?').bind(d.k).first(), over = r ? JSON.parse(r.v) : {}, cu = valueOf(info, over);
    if (a === 'doc') return ok({ k: d.k, name: info.name, path: info.path, head: info.head, fields: info.fields, v: cu, ver: r ? r.ver : 0, by: r ? r.by_name : '', at: r ? r.at : 0, unit: info.base.unit });
    const { v, err } = check(info, d.v);
    if (a === 'xem') { const L = await load(db); L.over[d.k] = Object.assign({}, over, v); return ok({ html: site(data(L.over), { ver: env.ASSET_V, posts: L.posts }).page(info.path) || site(data(L.over), { ver: env.ASSET_V, posts: L.posts }).notFound() }); }
    if (Object.keys(err).length) return no('Chưa lưu: ' + Object.values(err)[0] + '.', { err });
    if (r ? r.ver !== d.ver : d.ver) return no(`Chưa lưu: ${r ? r.by_name : 'người khác'} vừa sửa mục này. Chép lại phần của bạn, tải lại trang rồi sửa tiếp.`, { cu: 1 });
    const giaDoi = d.k.startsWith('p:') && ['price', 'list_price', 'show_price'].some(f => (cu[f] || 0) != (v[f] || 0));
    if (giaDoi && !canGia(u)) return no('Chưa lưu: chỉ Quản lý trở lên đổi được giá.', { err: { price: 'Chỉ Quản lý trở lên đổi được giá' } });
    const c = chan(chu(v), u, d.ep); if (c) return c;
    const moi = diff(info, v), slug = d.k.slice(2), doiGia = d.k.startsWith('p:') && (v.price !== cu.price || (!!d.dongbo && canGia(u))); let crmCu = null;
    if (d.k.startsWith('p:') && (doiGia || 'price' in over)) moi.price = v.price; // giá đã đặt ở đây thì luôn giữ, không theo tệp trong repo nữa
    if (!doiGia && JSON.stringify(v) === JSON.stringify(cu)) return ok({ ver: r ? r.ver : 0, rev: await revOf(db), khong: 1, v: cu });
    if (doiGia) { // CRM nhận trước, web đổi sau
      let j; try { j = await crm(env, req, { action: 'gia_web', op: 'set', slug, name: info.name, price: v.price, token: u.token }); } catch (x) { j = { error: 'không gọi được CRM' }; }
      if (!j.ok) return no('Chưa lưu: CRM Việt An chưa nhận giá mới' + (j.error ? ' (' + j.error + ')' : '') + '. Giá trên web và CRM vẫn như cũ.');
      crmCu = j.cu;
    }
    try {
      const st = r ? db.prepare('UPDATE doc SET v = ?, ver = ver + 1, by_name = ?, at = ? WHERE k = ? AND ver = ?').bind(JSON.stringify(moi), u.name, now, d.k, r.ver) : db.prepare('INSERT INTO doc (k, v, ver, by_name, at) VALUES (?, ?, 1, ?, ?) ON CONFLICT(k) DO NOTHING').bind(d.k, JSON.stringify(moi), u.name, now);
      const w = await st.run(); if (!w.meta.changes) throw new Error('có người vừa sửa cùng lúc');
    } catch (x) {
      if (doiGia) await crm(env, req, { action: 'gia_web', op: 'set', slug, name: info.name, price: crmCu || cu.price, token: u.token }).catch(() => { });
      return no('Chưa lưu: ' + x.message + '. Tải lại trang rồi thử lại.');
    }
    await db.batch([logSt(db, d.k, cu, info.fields.filter(([f]) => JSON.stringify(cu[f]) !== JSON.stringify(v[f])).map(f => f[1]).join(', '), u.name, now), trimSt(db, d.k), bump(db)]);
    return ok({ ver: (r ? r.ver : 0) + 1, rev: await revOf(db), v, by: u.name, at: now, crm: doiGia ? 1 : undefined });
  }
  if (a === 'post') { const r = postRow(await db.prepare('SELECT * FROM post WHERE id = ?').bind(Number(d.id) || 0).first()); return r ? ok({ p: r }) : no('Không tìm thấy bài này.'); }
  if (a === 'xem' && d.p) { const L = await load(db), p = bai(d.p); return ok({ html: site(data(L.over), { ver: env.ASSET_V, posts: L.posts }).post(Object.assign(p, { slug: p.slug || 'xem-truoc', title: p.title || 'Chưa có tiêu đề', at: now })) }); }
  if (a === 'post_luu') {
    const p = bai(d.p || {}), id = Number(d.p && d.p.id) || 0, dang = d.st === 'dang', err = {};
    if (!p.title) err.title = 'Chưa có tiêu đề';
    if (dang && !p.body.length) err.body = 'Bài chưa có nội dung'; if (Object.keys(err).length) return no('Chưa lưu: ' + Object.values(err)[0].toLowerCase() + '.', { err });
    if (JSON.stringify(p.body).length > 6e5) return no('Chưa lưu: bài dài quá, tách thành 2 bài nhé.');
    if (dang) { const c = chan([p.title, p.sum, p.lead, p.note, text(p.body)].join('\n'), u, d.ep); if (c) return c; }
    const cu = id ? await db.prepare('SELECT * FROM post WHERE id = ?').bind(id).first() : null; if (id && !cu) return no('Không tìm thấy bài này.');
    if (cu && cu.ver !== d.p.ver) return no(`Chưa lưu: ${cu.by_name} vừa sửa bài này. Chép lại phần của bạn, tải lại trang rồi sửa tiếp.`, { cu: 1 });
    let slug = cu && cu.pub_at ? cu.slug : slugify(p.slug || p.title) || 'bai-viet'; // bài đã từng đăng thì giữ nguyên đường dẫn, link khách đã lưu không hỏng
    for (let i = 2, g = slug; await db.prepare('SELECT 1 FROM post WHERE slug = ? AND id != ?').bind(slug, id).first(); i++) slug = g + '-' + i;
    const st = dang ? 'dang' : 'nhap', V = [slug, st, p.title, p.sum || p.lead.slice(0, 200) || lead(p.body), p.lead, p.note, p.credit, p.cover, p.cat, JSON.stringify(p.prods), JSON.stringify(p.body), p.day, u.name, now, dang ? (cu && cu.pub_at) || now : cu ? cu.pub_at : null];
    let nid = id;
    if (cu) { const w = await db.prepare('UPDATE post SET slug = ?, st = ?, title = ?, sum = ?, lead = ?, note = ?, credit = ?, cover = ?, cat = ?, prods = ?, body = ?, day = ?, by_name = ?, at = ?, pub_at = ?, ver = ver + 1 WHERE id = ? AND ver = ?').bind(...V, id, cu.ver).run(); if (!w.meta.changes) return no('Chưa lưu: có người vừa sửa cùng lúc. Tải lại trang rồi thử lại.'); }
    else nid = (await db.prepare('INSERT INTO post (slug, st, title, sum, lead, note, credit, cover, cat, prods, body, day, by_name, at, pub_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...V).run()).meta.last_row_id;
    const k = 'b:' + nid; await db.batch([...(cu ? [logSt(db, k, { title: cu.title, sum: cu.sum, lead: cu.lead, note: cu.note, credit: cu.credit, cover: cu.cover, cat: cu.cat, prods: JSON.parse(cu.prods), body: JSON.parse(cu.body), day: cu.day }, 'Sửa bài', u.name, now), trimSt(db, k)] : []), bump(db)]);
    return ok({ p: postRow(await db.prepare('SELECT * FROM post WHERE id = ?').bind(nid).first()), rev: await revOf(db) });
  }
  if (a === 'post_st') { // go = gỡ khỏi web (về nháp) · xoa = vào thùng rác · lai = lấy lại từ thùng rác
    const st = { go: 'nhap', xoa: 'xoa', lai: 'nhap' }[d.op]; if (!st) return no('Không rõ thao tác.');
    const w = await db.prepare('UPDATE post SET st = ?, by_name = ?, at = ?, ver = ver + 1 WHERE id = ?').bind(st, u.name, now, Number(d.id) || 0).run(); if (!w.meta.changes) return no('Không tìm thấy bài này.');
    await bump(db).run(); return ok({ p: postRow(await db.prepare('SELECT * FROM post WHERE id = ?').bind(Number(d.id)).first()), rev: await revOf(db) });
  }
  if (a === 'lich') return ok({ list: (await db.prepare('SELECT id, note, by_name, at FROM lich WHERE k = ? ORDER BY id DESC LIMIT 40').bind(String(d.k)).all()).results });
  if (a === 'lich_xem') { const r = await db.prepare('SELECT v, by_name, at FROM lich WHERE id = ?').bind(Number(d.id) || 0).first(); return r ? ok({ v: JSON.parse(r.v), by: r.by_name, at: r.at }) : no('Không tìm thấy bản cũ này.'); }
  return no('Không rõ thao tác.');
}
/** Dọn 1 bài trình duyệt gửi lên. */
function bai(p) {
  const l = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), segs = segList().map(s => s[0]);
  return { title: l(p.title, 160), sum: l(p.sum, 300), lead: l(p.lead, 600), note: l(p.note, 300), credit: ['bien-soan', 'gop-y'].includes(p.credit) ? p.credit : '', slug: l(p.slug, 90), cover: IMG.test(p.cover) ? p.cover : '', cat: segs.includes(p.cat) ? p.cat : 'chung', prods: (Array.isArray(p.prods) ? p.prods : []).map(String).filter(s => docInfo('p:' + s)).slice(0, 6), body: clean(p.body), day: /^20\d\d-\d\d-\d\d$/.test(p.day) ? p.day : vnDay(Date.now()) };
}
/** Ảnh: trình duyệt đã thu nhỏ trước khi gửi. Máy chủ đọc mấy byte đầu để chắc đúng là ảnh. */
async function anh(req, env, u) {
  const b = new Uint8Array(await req.arrayBuffer()), is = (o, ...x) => x.every((v, i) => b[o + i] === v);
  if (b.length > 1.8e6) return no('Ảnh còn nặng quá, chọn ảnh khác nhé.');
  const t = is(0, 0xff, 0xd8, 0xff) ? ['image/jpeg', 'jpg'] : is(0, 0x89, 0x50, 0x4e, 0x47) ? ['image/png', 'png'] : is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50) ? ['image/webp', 'webp'] : null; if (!t) return no('Tệp này không phải ảnh JPG, PNG hoặc WebP.');
  const id = hex(8), n = k => Math.min(6000, Math.max(1, Math.round(Number(req.headers.get(k)) || 0)));
  await env.DB.prepare('INSERT INTO anh (id, mime, w, h, n, by_name, at, b) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, t[0], n('X-W'), n('X-H'), b.length, u.name, Date.now(), b).run();
  return ok({ src: `/anh/${id}.${t[1]}`, w: n('X-W'), h: n('X-H') });
}

export async function adminRoute(req, env, ctx, url) {
  const m = /^\/admin\/api\/([a-z_]+)$/.exec(url.pathname);
  if (!m) return new Response(null, { status: 302, headers: { Location: '/admin/' } }); // /admin/ và các tệp của nó do Cloudflare trả thẳng
  if (req.method !== 'POST' || req.headers.get('Origin') !== url.origin) return no('Yêu cầu không hợp lệ.', {}, 403); // chỉ nhận từ chính trang quản trị
  const a = m[1];
  try {
    if (a === 'anh') { const u = await userOf(req, env); if (!u) return no('Phiên đăng nhập đã hết.', { auth: 1 }, 401); if (u.va) return no('Đang xem như người khác nên chỉ xem được.'); await schema(env.DB); return await anh(req, env, u); }
    const body = await req.text(); if (body.length > 2e6) return no('Dữ liệu lớn quá.'); const d = JSON.parse(body || '{}');
    if (a === 'login') { const j = await crm(env, req, { action: 'login', email: String(d.email || '').trim().toLowerCase() }); return j.ok ? ok() : no(j.error || 'Chưa gửi được mã, thử lại nhé.'); }
    if (a === 'verify') {
      const j = await crm(env, req, { action: 'verify', email: String(d.email || '').trim().toLowerCase(), code: String(d.code || '') }); if (!j.ok) return no(j.error || 'Mã chưa đúng.');
      if (!canWeb(j.user)) { await crm(env, req, { action: 'logout', token: j.token }).catch(() => { }); return no('Bạn vào được CRM nhưng chưa được sửa website. Nhờ anh Sơn bật ô Sửa website cho bạn ở CRM Việt An, mục Cài đặt, Nhân sự.'); }
      return ok({ name: j.user.name }, cookie(j.token, 30 * 86400));
    }
    const u = await userOf(req, env); if (!u) return no('Phiên đăng nhập đã hết. Đăng nhập lại nhé.', { auth: 1 }, 401);
    if (a === 'logout') { seen.delete(u.token); await crm(env, req, { action: 'logout', token: u.token }).catch(() => { }); return ok({}, cookie('', 0)); }
    if (u.va && !NOPREV.has(a)) return no('Đang xem như người khác nên chỉ xem được, không lưu được.');
    await schema(env.DB); return await api(a, d, req, env, u);
  } catch (x) { console.error('admin', a, x && x.stack || x); return no('Máy chủ gặp lỗi nên chưa làm được. Thử lại sau ít phút, nếu vẫn lỗi thì báo anh Sơn.', {}, 500); }
}
