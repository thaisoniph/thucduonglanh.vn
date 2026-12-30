// 🔒 Duyệt giá dưới bảng chiết khấu (api/src/duyetgia.js, 29/12/2026). node scripts/test-duyetgia.mjs — D1 giả (node:sqlite), số liệu bịa, không gọi mạng.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const G = await import('file://' + ROOT + '/api/src/duyetgia.js');
const BANG = execFileSync('python3', ['-c', 'import sys; sys.path.insert(0, "scripts"); import brand; sys.stdout.reconfigure(encoding="utf-8"); print(brand.bang_gia(brand.load("vietan")), end="")'], { cwd: ROOT, encoding: 'utf8' });
const BAC = [[25, 8], [100, 15]]; // bậc BỊA để kiểm: bậc thật chỉ nằm trong CRM (kv bang_ck), không ghi vào repo công khai
globalThis.fetch = async () => new Response('{"ok":true,"result":{}}');
function mkDb() {
  const s = new DatabaseSync(':memory:'), fix = v => v === undefined ? null : typeof v === 'boolean' ? +v : v;
  const nm = (q, a) => { if (!/\?\d/.test(q)) return a; const o = {}; a.forEach((v, i) => { if (q.includes('?' + (i + 1))) o['?' + (i + 1)] = v; }); return [o]; };
  const st = (q, a = []) => ({ bind: (...b) => st(q, b.map(fix)), all: async () => ({ results: s.prepare(q).all(...nm(q, a)) }), first: async () => s.prepare(q).get(...nm(q, a)) || null,
    run: async () => { const r = s.prepare(q).run(...nm(q, a)); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }, _x: () => /^\s*(select|pragma|with)/i.test(q) ? { results: s.prepare(q).all(...nm(q, a)), meta: {} } : (s.prepare(q).run(...nm(q, a)), { results: [], meta: {} }) });
  return { s, prepare: q => st(q), batch: async L => L.map(x => x._x()), exec: async q => s.exec(q) };
}
let lan = 0;
async function mk(env) {
  const C = await import('file://' + ROOT + '/api/src/crm.js?' + (++lan)), db = mkDb(); db.s.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(db);
  [['a', 'Thu', 'Sale & CSKH'], ['b', 'Lương', 'Sale & CSKH'], ['c', 'Thủy', 'Quản lý'], ['d', 'Sơn', 'Quản trị'], ['e', 'Trang', 'Kế toán'], ['f', 'Hiếu', 'Quản trị']].forEach(([k, n, r], i) => {
    db.s.prepare('INSERT INTO users (email, name, role, active, recv, ord) VALUES (?, ?, ?, 1, ?, ?)').run(k + '@x.vn', n, r, 'Có', i + 1); db.s.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(k.repeat(64), k + '@x.vn', Date.now() + 9e9); });
  const x = () => ({ db, env, later: p => p && p.catch && p.catch(() => {}) });
  return { db, call: (t, a, d) => C.crmApi(x(), Object.assign({ action: a, token: t.repeat(64) }, d), {}, {}), n: () => db.s.prepare('SELECT count(*) n FROM orders').get().n, ord: id => db.s.prepare('SELECT * FROM orders WHERE id = ?').get(id), xin: id => db.s.prepare('SELECT * FROM xin_gia WHERE id = ?').get(id) };
}
const ENV = { BANG_GIA: JSON.stringify(Object.assign(JSON.parse(BANG), { t: BAC })), TU_DUYET: '0' }, bao = (q, p = 5750000) => ({ name: 'Bacillus amyloliquefaciens', variant: 'Bao (25 kg)', qty: q, price: p }), kg1 = q => ({ name: 'Bacillus subtilis', variant: '1 kg (chia lẻ)', qty: q, price: 230000 });
const don = (ph, items, total, o) => Object.assign({ customer: { phone: ph, name: 'Anh Hoà', address: 'Xóm 3', province: 'Hưng Yên' }, items: [].concat(items), total, payment: 'cod', status: 'Đã xác nhận', codeAuto: true }, o), XIN = { xin: { ly: 'Khách mua đều', note: 'lấy hằng tháng' } };

{ // 1. nhận ra giá theo bảng, kể cả gõ tay; ngoài bảng thì không có giá
  const g = (name, variant = '') => G.giaBang(ENV, { name, variant });
  assert.equal(g('Bacillus subtilis', 'Thùng (20 kg)'), 4600000); assert.equal(g('bacillus subtilis bao 25kg'), 5750000); assert.equal(g('Men Bacillus subtilis', 'gói 100 g'), 23000); assert.equal(g('Saccharomyces cerevisiae (nấm men sống)', 'Túi (10 kg)'), 2300000);
  assert.equal(g('Beta-glucan 20%', 'Bao (25 kg)'), 3500000); assert.equal(g('Lactobacillus plantarum', '1 kg (chia lẻ)'), 185000); assert.equal(g('Pate Pet Lành 400g'), 0);
  const c = (i, sub) => G.qdCheck(ENV, [].concat(i), sub, BAC);
  for (const [i, dung] of [[kg1(10), 2300000], [kg1(24), 5520000], [bao(1), 5290000], [kg1(99), 20948400], [bao(4), 19550000], [bao(20), 97750000]]) { assert.equal(c(i, dung), null, 'đúng bảng'); assert.equal(c(i, dung - 1000), null); assert.equal(c(i, dung - 1001).want, dung); }
  assert.equal(c([bao(4), { name: 'Hàng ngoài bảng', variant: '', qty: 1, price: 0 }], 19550000), null); assert.equal(c({ name: 'Hàng ngoài bảng', variant: '', qty: 5, price: 0 }, 1000), null);
  assert.equal(c([bao(4, 1)], 17000000).lack, 2550000, 'không tin giá trình duyệt gửi'); assert.equal(G.qdCheck({}, [bao(4)], 1), null);
}
{ // 2. Thực Dưỡng Lành (không có biến): lưu như cũ, không bảng, không trường mới
  const T = await mk({}); const r = await T.call('a', 'order_create', don('0912000001', bao(4), 1000000)); assert.ok(r.ok && r.id, r.error); assert.equal(T.n(), 1);
  assert.equal((await T.call('d', 'load', {})).xinGia, undefined); assert.equal((await T.call('d', 'xin_gia', { op: 'list' })).ok, false); assert.equal(T.db.s.prepare("SELECT count(*) n FROM sqlite_master WHERE name = 'xin_gia'").get().n, 0);
}
{ // 3. sale: đúng bảng lưu được; dưới bảng bị chặn ở máy chủ, xin duyệt thì chưa thành đơn
  const T = await mk(ENV); let r = await T.call('a', 'order_create', don('0912000001', bao(4), 19550000)); assert.ok(r.ok && r.id, r.error); assert.equal(T.n(), 1);
  r = await T.call('a', 'order_create', don('0912000002', bao(4), 17000000)); assert.equal(r.ok, false); assert.equal(r.qd.lack, 2550000); assert.equal(T.n(), 1);
  r = await T.call('a', 'order_create', don('0912000002', bao(4, 4250000), 17000000)); assert.equal(r.ok, false, 'khai giá niêm yết thấp cũng bị chặn');
  r = await T.call('a', 'order_create', don('0912000002', bao(4), 18500000, { shipping: 1500000 })); assert.equal(r.ok, false, 'giấu tiền giảm vào phí ship cũng bị chặn');
  r = await T.call('a', 'order_create', don('0912000002', bao(4), 0)); assert.equal(r.ok, false, 'đơn 0đ cũng phải duyệt');
  r = await T.call('a', 'order_create', don('0912000002', bao(4), 17000000, { done: { at: 1 } })); assert.equal(r.ok, false, 'không nhận phiếu giả từ trình duyệt');
  assert.match((await T.call('a', 'order_create', don('0912000002', bao(4), 17000000, { xin: { ly: 'abc' } }))).error, /lý do/); assert.match((await T.call('a', 'order_create', don('0912000002', kg1(5), 920000, { xin: { ly: 'Khách là doanh nghiệp' } }))).error, /mã số thuế/);
  r = await T.call('a', 'order_create', don('0912000002', bao(4), 17000000, XIN)); assert.ok(r.ok && r.wait && !r.id); assert.equal(T.n(), 1); assert.equal(r.xin.can, 0); const id1 = r.xin.id;
  r = await T.call('a', 'order_create', don('0912000002', bao(4), 17500000, XIN)); const id = r.xin.id; assert.equal(T.xin(id1).st, 'back', 'gửi lại thì phiếu cũ tự rút');
  assert.equal((await T.call('b', 'load', {})).xinGia.length, 0, 'sale khác không thấy'); assert.equal((await T.call('a', 'load', {})).xinGia.length, 1); assert.equal((await T.call('c', 'load', {})).xinGia[0].can, 1); assert.equal((await T.call('e', 'load', {})).xinGia, undefined);
  // 4. duyệt: sale không tự duyệt; quản lý duyệt thì đơn mới có, đứng tên sale, đúng tiền; bấm 2 lần không ra 2 đơn
  assert.equal((await T.call('a', 'xin_gia', { op: 'ok', id })).ok, false); assert.equal((await T.call('b', 'xin_gia', { op: 'back', id })).ok, false);
  const [p, q] = await Promise.all([T.call('c', 'xin_gia', { op: 'ok', id }), T.call('d', 'xin_gia', { op: 'ok', id })]); assert.equal([p, q].filter(z => z.ok).length, 1, JSON.stringify([p, q])); assert.equal([p, q].find(z => !z.ok).late, 1);
  assert.equal(T.n(), 2); const o = T.ord([p, q].find(z => z.ok).id); assert.equal(o.seller, 'Thu'); assert.equal(o.total, 17500000); assert.equal(o.phone, '0912000002'); assert.equal(o.status, 'Đã xác nhận'); assert.equal(T.xin(id).d, '');
  assert.ok(T.db.s.prepare("SELECT 1 FROM logs WHERE what = 'Duyệt giá' AND ref = ?").get(o.id));
  // 5. sửa đơn đã duyệt: đổi địa chỉ thì lưu được, giảm thêm / đổi hàng dưới bảng thì xin lại; tăng tiền thì được
  const sua = (total, items = bao(4), k = 'a', e = {}) => T.call(k, 'order_edit', Object.assign({ id: o.id, row: o.rid, customer: { phone: o.phone, name: 'Anh Hoà', address: 'Xóm 5' }, items: [].concat(items), total }, e));
  assert.ok((await sua(17500000)).ok); assert.equal(T.ord(o.id).address, 'Xóm 5'); assert.ok((await sua(17600000)).ok); assert.equal((await sua(17000000)).ok, false); assert.equal((await sua(17600000, bao(5))).ok, false); assert.equal(T.ord(o.id).total, 17600000);
  r = await sua(17000000, bao(4), 'a', XIN); assert.ok(r.wait); assert.equal(T.ord(o.id).total, 17600000, 'chờ duyệt thì đơn giữ tiền cũ'); r = await T.call('c', 'xin_gia', { op: 'ok', id: r.xin.id }); assert.ok(r.ok, r.error); assert.equal(T.ord(o.id).total, 17000000);
  // 6. hạ COD xuống dưới bảng cũng phải duyệt; ký 1 phần (khách trả bớt hàng) thì không
  const ha = (down, k = 'a', e = {}) => T.call(k, 'order_adj', Object.assign({ id: o.id, row: o.rid, kind: 'Hạ COD', down }, e)); assert.equal((await ha(500000)).ok, false); r = await ha(500000, 'a', XIN); assert.ok(r.wait); assert.equal(T.ord(o.id).total, 17000000);
  assert.equal((await T.call('c', 'xin_gia', { op: 'no', id: r.xin.id })).ok, false, 'không duyệt phải có lý do'); assert.ok((await T.call('c', 'xin_gia', { op: 'no', id: r.xin.id, why: 'Giữ giá bảng' })).ok); assert.equal(T.ord(o.id).total, 17000000); assert.equal((await T.call('a', 'load', {})).xinGia.find(z => z.id === r.xin.id).why, 'Giữ giá bảng');
  assert.ok((await T.call('a', 'order_adj', { id: o.id, row: o.rid, kind: 'Ký 1 phần', down: 4000000 })).ok);
  const o1 = T.db.s.prepare("SELECT * FROM orders WHERE phone = '0912000001'").get(); assert.ok((await T.call('a', 'order_adj', { id: o1.id, row: o1.rid, kind: 'Hạ COD', down: 1000 })).ok, 'lệch 1.000đ bỏ qua');
}
{ // 7. quản lý chưa được tích Tự duyệt giá: đơn của mình phải người khác duyệt, đơn của sale sửa thẳng; Quản trị lưu thẳng, có nhật ký; bật TU_DUYET thì quản lý tự lưu
  const T = await mk(ENV); T.db.s.prepare("UPDATE users SET name = 'Hà' WHERE email = 'c@x.vn'").run(); let r = await T.call('c', 'order_create', don('0912000003', bao(1), 4600000)); assert.equal(r.ok, false); r = await T.call('c', 'order_create', don('0912000003', bao(1), 4600000, XIN)); assert.ok(r.wait); assert.equal(r.xin.can, 0);
  assert.match((await T.call('c', 'xin_gia', { op: 'ok', id: r.xin.id })).error, /người khác duyệt/); r = await T.call('f', 'xin_gia', { op: 'ok', id: r.xin.id }); assert.ok(r.ok, r.error); assert.equal(T.ord(r.id).seller, 'Hà');
  r = await T.call('a', 'order_create', don('0912000004', bao(1), 5290000)); assert.ok(r.ok); const o = T.ord(r.id); assert.ok((await T.call('c', 'order_edit', { id: o.id, row: o.rid, customer: { phone: o.phone, name: 'A', address: 'x' }, items: [bao(1)], total: 4600000 })).ok);
  r = await T.call('d', 'order_create', don('0912000005', bao(1), 4000000)); assert.ok(r.ok && r.id); assert.ok(T.db.s.prepare("SELECT 1 FROM logs WHERE what = 'Duyệt giá' AND ref = ? AND by_name = 'Sơn'").get(r.id));
  const U = await mk(Object.assign({}, ENV, { TU_DUYET: '1' })); assert.ok((await U.call('c', 'order_create', don('0912000003', bao(1), 4600000))).id); assert.equal((await U.call('a', 'order_create', don('0912000004', bao(1), 4600000))).ok, false);
}
{ // 8. đơn cũ dưới bảng (lưu trước ngày bật): đứng yên, sửa địa chỉ được. Đơn đổi sau khi xin: không duyệt nhầm. Kế toán ghi đơn văn phòng dưới bảng: chặn. Rút lại.
  const T0 = await mk({}), T = await mk(ENV); await T0.call('a', 'load', {});
  T.db.s.prepare("INSERT INTO orders (id, time, name, phone, items, subtotal, shipping, total, status, seller, payment) VALUES ('CU1', ?, 'Chị Lan', '0912000009', 'Bacillus amyloliquefaciens (Bao (25 kg)) x4 = 13.800.000 ₫', 13800000, 0, 13800000, 'Đã xác nhận', 'Thu', 'COD')").run(Date.now());
  const o = T.ord('CU1'), sua = (total, e) => T.call('a', 'order_edit', Object.assign({ id: 'CU1', row: o.rid, customer: { phone: o.phone, name: 'Chị Lan', address: 'Nhà mới' }, items: [bao(4, 3450000)], total }, e));
  assert.ok((await sua(13800000)).ok); let r = await sua(13000000, XIN); assert.ok(r.wait); assert.ok((await T.call('c', 'order_edit', { id: 'CU1', row: o.rid, customer: { phone: o.phone, name: 'Chị Lan', address: 'y' }, items: [bao(4)], total: 13900000 })).ok);
  assert.match((await T.call('c', 'xin_gia', { op: 'ok', id: r.xin.id })).error, /đã đổi/); assert.equal(T.xin(r.xin.id).st, 'wait'); assert.ok((await T.call('a', 'xin_gia', { op: 'back', id: r.xin.id })).ok); assert.equal((await T.call('c', 'xin_gia', { op: 'ok', id: r.xin.id })).late, 1);
  assert.match((await T.call('e', 'kt_office', { customer: { phone: '0912000010', name: 'Cô B' }, items: [bao(4)], total: 10000000 })).error, /Nhờ quản lý/);
  // xin tối tháng trước, duyệt tháng này: đơn tính ngày duyệt; xin trong tháng: tính giờ xin
  r = await T.call('a', 'order_create', don('0912000011', bao(4), 17000000, XIN)); T.db.s.prepare('UPDATE xin_gia SET at = at - 40 * 864e5 WHERE id = ?').run(r.xin.id); const t0 = Date.now(); r = await T.call('d', 'xin_gia', { op: 'ok', id: r.xin.id }); assert.ok(r.ok, r.error); assert.ok(T.ord(r.id).time >= t0);
  // khách đã sang người khác trong lúc chờ: không tạo đơn, phiếu vẫn chờ
  r = await T.call('a', 'order_create', don('0912000012', bao(4), 17000000, XIN)); T.db.s.prepare("INSERT INTO customers (phone, name, owner, orders) VALUES ('0912000012', 'A', 'Lương', 1)").run(); const k = await T.call('d', 'xin_gia', { op: 'ok', id: r.xin.id }); assert.match(k.error, /Lương phụ trách/); assert.equal(T.xin(r.xin.id).st, 'wait');
}
{ // 9. bậc chiết khấu nằm trong CRM: chép bậc cũ sang 1 lần, chỉ gửi người đăng nhập, chỉ Quản trị đổi được, đổi xong áp dụng ngay
  const T = await mk(ENV), kv = () => T.db.s.prepare("SELECT v FROM kv WHERE k = 'bang_ck'").get(); assert.equal(kv(), undefined);
  assert.deepEqual((await T.call('a', 'load', {})).bacCk, BAC); assert.equal(kv().v, JSON.stringify(BAC)); assert.equal((await T.call('e', 'load', {})).bacCk, undefined, 'kế toán không nhận');
  assert.equal((await T.call('z', 'load', {})).ok, false, 'chưa đăng nhập thì không có gì');
  assert.equal((await T.call('a', 'xin_gia', { op: 'bac', bac: [[1, 50]] })).ok, false); assert.equal((await T.call('c', 'xin_gia', { op: 'bac', bac: [[1, 50]] })).ok, false); assert.equal(kv().v, JSON.stringify(BAC));
  for (const sai of [[], [[0, 5]], [[10, 70]], [[10, 'x']], [[50, 5], [20, 9]], [[20, 9], [50, 5]]]) assert.equal((await T.call('d', 'xin_gia', { op: 'bac', bac: sai })).ok, false, JSON.stringify(sai));
  assert.deepEqual((await T.call('d', 'xin_gia', { op: 'bac', bac: [[25, 30]] })).bacCk, [[25, 30]]); assert.ok(T.db.s.prepare("SELECT 1 FROM logs WHERE note LIKE '%từ 25 kg giảm 30%%'").get());
  assert.ok((await T.call('a', 'order_create', don('0912000021', bao(1), 4025000))).id, 'bậc mới áp dụng ngay'); assert.deepEqual((await T.call('a', 'load', {})).bacCk, [[25, 30]], 'bậc cũ trong mã nguồn không đè lên');
  // mã nguồn không còn bậc và CRM chưa có: so với giá lẻ, không tự cho giảm
  const N = await mk({ BANG_GIA: JSON.stringify(Object.assign(JSON.parse(BANG), { t: [] })), TU_DUYET: '0' }); assert.deepEqual((await N.call('a', 'load', {})).bacCk, []); assert.equal((await N.call('a', 'order_create', don('0912000022', bao(4), 19550000))).ok, false); assert.ok((await N.call('a', 'order_create', don('0912000022', bao(4), 23000000))).id);
  assert.equal((await (await mk({})).call('a', 'load', {})).bacCk, undefined, 'Thực Dưỡng Lành không có trường mới');
}
{ // 💰 giá lẻ đổi từ trang quản trị web (gia_web, 30/12/2026): form, bảng duyệt giá đi theo; Thực Dưỡng Lành không đổi gì
  const T = await mk(ENV), n = 'Bacillus amyloliquefaciens', slug = 'bacillus-amyloliquefaciens'; const bac = JSON.stringify(BAC); T.db.s.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('bang_ck', ?)").run(bac);
  assert.equal((await T.call('a', 'gia_web', { op: 'set', slug, name: n, price: 200000 })).ok, false, 'sale không đổi được giá'); assert.equal((await T.call('e', 'gia_web', { op: 'set', slug, name: n, price: 200000 })).ok, false); assert.equal((await T.call('z', 'gia_web', { op: 'get' })).auth, true);
  assert.deepEqual((await T.call('c', 'gia_web', { op: 'get', ds: [{ slug, name: n }, { slug: 'x', name: 'Không có' }] })).gia, { [slug]: 230000 }); assert.deepEqual((await T.call('a', 'load', {})).giaBan, {});
  for (const bad of [{ slug, name: 'Hàng lạ', price: 200000 }, { slug, name: n, price: 10 }, { slug, name: n, price: 'abc' }, { slug: '../x', name: n, price: 200000 }]) assert.equal((await T.call('c', 'gia_web', { op: 'set', ...bad })).ok, false);
  const r = await T.call('c', 'gia_web', { op: 'set', slug, name: n, price: 200000 }); assert.ok(r.ok, r.error); assert.equal(r.cu, 230000); assert.ok(T.db.s.prepare("SELECT 1 FROM logs WHERE result LIKE 'Đổi giá bán lẻ%'").get(), 'có nhật ký');
  assert.deepEqual((await T.call('a', 'load', {})).giaBan, { [slug]: 200000 }); assert.equal((await T.call('c', 'gia_web', { op: 'get', ds: [{ slug, name: n }] })).gia[slug], 200000);
  assert.ok((await T.call('a', 'order_create', don('0912000071', bao(1, 5000000), 4600000))).ok, '25 kg giá mới, đúng bậc: lưu được'); assert.equal((await T.call('a', 'order_create', don('0912000072', bao(1, 5000000), 4500000))).ok, false, 'thấp hơn bảng giá mới vẫn phải duyệt');
  assert.equal((await T.call('a', 'order_create', don('0912000073', kg1(1), 200000))).ok, false, 'món khác giữ giá cũ'); await T.call('c', 'gia_web', { op: 'set', slug, name: n, price: 230000 }); assert.equal((await T.call('a', 'order_create', don('0912000074', bao(1, 5000000), 4600000))).ok, false, 'đổi về giá cũ thì bảng về theo');
  const L = await mk({}); assert.equal((await L.call('d', 'gia_web', { op: 'get', ds: [] })).ok, false); assert.equal((await L.call('d', 'load', {})).giaBan, undefined);
  // giao diện: giaWeb trong crm/app.js đổi giá 1 kg và cả thùng, bao; gọi lại nhiều lần không cộng dồn
  const src = readFileSync(ROOT + '/crm/app.js', 'utf8'), at = src.indexOf('  function giaWeb('); let dd = 0, end = 0; for (let k = src.indexOf('{', at); ; k++) { if (src[k] === '{') dd++; else if (src[k] === '}' && !--dd) { end = k + 1; break; } }
  const CFG = { products: [{ slug, price: 230000, variants: [{ name: '1 kg', price: 230000 }, { name: 'Bao (25 kg)', price: 5750000 }] }, { slug: 'khac', price: 1000 }] }, f = new Function('CFG', src.slice(at, end) + '; return giaWeb;')(CFG);
  f({ [slug]: 200000 }); f({ [slug]: 200000 }); assert.deepEqual(CFG.products[0].variants.map(v => v.price), [200000, 5000000]); assert.equal(CFG.products[1].price, 1000); f({}); assert.equal(CFG.products[0].price, 230000); f(undefined); assert.equal(CFG.products[0].price, 230000);
}
{ // 10. 🔓 Tự duyệt giá theo từng người (30/12/2026): bật sẵn 1 lần cho quản lý Thủy, không bật cho Thùy / quản lý khác / sale; Quản trị bật tắt ở Nhân sự; mọi đơn vào nhật ký
  const T = await mk(ENV), tdg = k => T.db.s.prepare('SELECT tdg FROM users WHERE email = ?').get(k + '@x.vn').tdg, log = id => T.db.s.prepare("SELECT note FROM logs WHERE what = 'Duyệt giá' AND ref = ?").get(id).note;
  T.db.s.prepare("UPDATE users SET name = 'Thu Thuỷ' WHERE email = 'c@x.vn'").run(); T.db.s.prepare("UPDATE users SET name = 'Chị Thùy', role = 'Quản lý' WHERE email = 'b@x.vn'").run();
  const L = await T.call('c', 'load', {}); assert.equal(L.user.tdg, true, 'lệnh đầu tiên sau khi lên bản mới đã có quyền'); assert.equal(tdg('c'), 'Có'); assert.equal(tdg('b'), ''); assert.equal((await T.call('b', 'load', {})).user.tdg, undefined); assert.equal((await T.call('a', 'load', {})).user.tdg, undefined);
  assert.equal(T.db.s.prepare("SELECT count(*) n FROM logs WHERE result LIKE 'Bật 🔓%'").get().n, 1);
  let r = await T.call('c', 'order_create', don('0912000031', bao(1), 4600000)); assert.ok(r.ok && r.id && !r.wait, r.error); assert.match(log(r.id), /Tự lưu đơn dưới bảng giá/);
  r = await T.call('c', 'order_create', don('0912000032', bao(1), 4600000, XIN)); assert.ok(r.id && !r.wait); assert.match(log(r.id), /Khách mua đều · lấy hằng tháng/); // trang mở từ trước còn gửi phiếu: vẫn lưu luôn, giữ lý do
  const o = T.ord(r.id); assert.ok((await T.call('c', 'order_adj', { id: o.id, row: o.rid, kind: 'Hạ COD', down: 100000 })).ok);
  assert.equal((await T.call('b', 'order_create', don('0912000033', bao(1), 4600000))).ok, false, 'quản lý khác vẫn chờ duyệt'); r = await T.call('a', 'order_create', don('0912000034', bao(1), 4600000)); assert.equal(r.ok, false, 'sale vẫn chờ duyệt'); assert.match(r.error, /khung vàng/);
  assert.ok((await T.call('a', 'order_create', don('0912000034', bao(1), 4600000, XIN))).wait);
  // Quản trị tắt: hết quyền ngay; tắt rồi không tự bật lại; sale được tích cũng không có quyền; quản lý không tự tích được
  const us = f => (T.db.s.prepare('SELECT email, name, role, active FROM users ORDER BY ord').all()).map(z => Object.assign({ email: z.email, name: z.name, role: z.role, active: !!z.active }, f[z.email[0]]));
  assert.equal((await T.call('b', 'users', { users: us({ b: { tdg: true } }) })).ok, false); assert.ok((await T.call('d', 'users', { users: us({}) })).ok); assert.equal(tdg('c'), 'Có', 'trang cũ lưu Nhân sự không làm mất');
  assert.ok((await T.call('d', 'users', { users: us({ c: { tdg: false }, a: { tdg: true } }) })).ok); assert.equal(tdg('c'), ''); assert.equal(tdg('a'), ''); assert.equal((await T.call('c', 'order_create', don('0912000035', bao(1), 4600000))).ok, false);
  // phiếu của chính mình gửi lúc chưa có quyền: có quyền thì tự bấm duyệt được, 1 đơn
  r = await T.call('c', 'order_create', don('0912000035', bao(1), 4600000, XIN)); assert.equal(r.xin.can, 0); assert.ok((await T.call('d', 'users', { users: us({ c: { tdg: true } }) })).ok); assert.equal((await T.call('c', 'load', {})).xinGia.find(z => z.id === r.xin.id).can, 1);
  r = await T.call('c', 'xin_gia', { op: 'ok', id: r.xin.id }); assert.ok(r.ok, r.error); assert.equal(T.ord(r.id).total, 4600000);
  const T2 = await mk(ENV); T2.db.s.prepare("UPDATE users SET name = 'Thu Thủy', role = 'Quản lý' WHERE email = 'b@x.vn'").run(); assert.equal((await T2.call('c', 'load', {})).user.tdg, undefined, '2 người trùng tên: không bật cho ai'); // Quản trị tự tích
  const T3 = await mk({}); await T3.call('c', 'load', {}); assert.equal(T3.db.s.prepare("SELECT count(*) n FROM users WHERE tdg = 'Có'").get().n, 0, 'Thực Dưỡng Lành không bật');
}
console.log('✅ Duyệt giá: máy chủ chặn đơn dưới bảng ở cả tạo, sửa, hạ COD, văn phòng; duyệt xong mới thành đơn; Thực Dưỡng Lành không đổi. Đạt.');
process.exit(0);
