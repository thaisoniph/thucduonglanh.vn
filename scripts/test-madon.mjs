// Mã đơn CRM Việt An: mỗi người 1 mã cố định, 3 chữ, không ai trùng ai (CODE_NAME = "tat", api/src/manv.js), 24/12/2026; Thực Dưỡng Lành giữ mã rút gọn 3 chữ.
// node scripts/test-madon.mjs — D1 giả (node:sqlite), không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const C = await import('file://' + ROOT + '/api/src/crm.js'), L = await import('file://' + ROOT + '/api/src/lib.js'), M = await import('file://' + ROOT + '/api/src/manv.js');
globalThis.fetch = async () => new Response('{"ok":true,"result":{}}'); console.error = () => { };
const day = L.fmtDate(Date.now(), 'ddMMyy');
let ddl = null; // ensureSchema chỉ chạy 1 lần mỗi tiến trình → D1 giả thứ hai chép cấu trúc của cái đầu
async function crm(env, users) {
  const raw = new DatabaseSync(':memory:');
  const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v); return o; },
    async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; },
    async batch(l) { const out = []; for (const s of l) out.push(await s.all()); return out; }, async exec(q) { raw.exec(q); } };
  if (ddl) ddl.forEach(q => raw.exec(q)); else {
    raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(DB);
    ddl = raw.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all().map(r => r.sql);
  }
  users.forEach(([name, role, prefix], i) => {
    raw.prepare('INSERT INTO users (email, name, role, active, prefix, ord) VALUES (?, ?, ?, 1, ?, ?)').run('u' + i + '@x.vn', name, role, prefix || '', i);
    raw.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(String(i).padStart(64, 'a'), 'u' + i + '@x.vn', Date.now() + 3600e3);
  });
  let ph = 912000000;
  const call = (i, action, d) => C.crmApi({ env: Object.assign({ DB }, env), db: DB, later() { } }, Object.assign({ action, token: String(i).padStart(64, 'a') }, d), {}, {});
  const order = (i, d) => call(i, 'order_create', Object.assign({ customer: { phone: '0' + (++ph), name: 'Khách thử', province: 'Thanh Hoá', address: 'thôn 1' }, items: [{ name: 'Bacillus subtilis', variant: '1 kg', price: 230000, qty: 1 }], total: 230000 }, d));
  return { raw, call, order };
}
const S = 'Sale & CSKH', AD = 'Quản trị';
const T = [['Văn Hiếu', AD], ['Thu Thủy', 'Quản lý'], ['Thu Phương', S], ['Lê Thị Lương', S], ['Hoàng Diệu Thu', S], ['Thu Chang', S], ['Nguyễn Thị Kiều Trang', S], ['Linh', S], ['Chi', S], ['Lê Thị Thùy', S], ['Trần Hồng Phương', S]];
const want = ['Heu', 'TTy', 'Phg', 'Lng', 'Thu', 'Chg', 'Trg', 'Lnh', 'Chi', 'Thy', 'HPg'];
const ENV = { CODE_NAME: 'tat', CODE_PIN: 'Thu Thủy=TTy' };
// 0. bản chiều 24/12 đã ghi mã cả tên vào ô Tiền tố (Lương, Thủy, Phương) → lần chạy đầu thay bằng mã viết tắt; mã tự gõ (Chi: ChiVA) giữ nguyên
const T0 = T.map(t => t.slice()); T0[3][2] = 'Luong'; T0[1][2] = 'ThuThuy'; T0[2][2] = 'ThuPhuong'; T0[8][2] = 'ChiVA';
const va = await crm(ENV, T0), pre = c => c.raw.prepare('SELECT name, prefix FROM users ORDER BY ord').all().reduce((o, r) => (o[r.name] = r.prefix, o), {});

{ const r0 = await va.call(3, 'load', {}); assert.equal(r0.user.prefix, 'Lng'); assert.equal(pre(va)['Chi'], 'ChiVA'); va.raw.exec("UPDATE users SET prefix = 'Chi' WHERE name = 'Chi'"); }
// 1. mỗi người 1 mã 3 chữ, không ai trùng ai; tài khoản khoá (Thùy, Thu Phương) vẫn giữ chỗ
va.raw.exec("UPDATE users SET active = 0 WHERE name IN ('Lê Thị Thùy', 'Thu Phương')");
let r = await va.call(3, 'load', {}); assert.ok(r.ok, r.error); assert.equal(r.user.prefix, 'Lng');
r = await va.call(0, 'load', {}); assert.equal(r.users.find(u => u.name === 'Lê Thị Thùy').prefix, 'Thy');
r = await va.order(1, { code: 'TTy' + day + '-01', codeAuto: true }); assert.equal(r.id, 'TTy' + day + '-01'); // như màn hình thật: mã CRM điền sẵn
const p = pre(va); T.forEach(([n], i) => assert.equal(p[n], want[i], n)); // mã mọi người đã ghi cố định
va.raw.exec('UPDATE users SET active = 1');
for (let i = 0; i < T.length; i++) { r = await va.order(i); assert.ok(r.ok, r.error); assert.equal(r.id, want[i] + day + (i === 1 ? '-02' : '-01')); }
// 2. mỗi người đếm số riêng; Viettel Post thêm V
r = await va.order(4); assert.equal(r.id, 'Thu' + day + '-02');
r = await va.order(3, { carrier: 'Viettel Post' }); assert.equal(r.id, 'VLng' + day + '-02');
r = await va.order(3); assert.equal(r.id, 'Lng' + day + '-03');
// 3. mã CRM điền sẵn đã có → số kế tiếp; mã tự gõ đã có → báo lỗi; đơn cũ mã Thy giữ nguyên
r = await va.order(3, { code: 'Lng' + day + '-01', codeAuto: true }); assert.equal(r.id, 'Lng' + day + '-04');
r = await va.order(3, { code: 'Lng' + day + '-01' }); assert.equal(r.ok, false);
va.raw.prepare('INSERT INTO orders (id, time, name, phone, status, seller) VALUES (?, ?, ?, ?, ?, ?)').run('Thy' + day + '-03', Date.now(), 'Cũ', '0900000001', 'Đã xác nhận', 'Thu Thủy');
r = await va.order(1); assert.equal(r.id, 'TTy' + day + '-03'); assert.ok(va.raw.prepare('SELECT 1 FROM orders WHERE id = ?').get('Thy' + day + '-03'));
assert.equal(va.raw.prepare('SELECT count(*) n FROM (SELECT id FROM orders GROUP BY id HAVING count(*) > 1)').get().n, 0);
// 4. thêm người trùng tên: người cũ giữ mã, người mới thêm tên đệm / chữ B
const us = async () => (await va.call(0, 'load', {})).users, save = users => va.call(0, 'users', { users });
let U = await us(); r = await save(U.concat([{ email: 'm1@x.vn', name: 'Đỗ Hiền Lương', role: S }, { email: 'm2@x.vn', name: 'Linh', role: S }, { email: 'm3@x.vn', name: 'Mai Anh', role: S }]));
assert.ok(r.ok, r.error); let q = Object.fromEntries((await us()).map(u => [u.email, u.prefix]));
assert.equal(q['u3@x.vn'], 'Lng'); assert.equal(q['m1@x.vn'], 'HLg'); assert.equal(q['u7@x.vn'], 'Lnh'); assert.equal(q['m2@x.vn'], 'LnhB'); assert.equal(q['m3@x.vn'], 'Anh');
// 5. sửa dấu tên (Thủy → Thùy): mã không đổi. Xoá trống ô Tiền tố: vẫn mã cũ
U = await us(); U.find(u => u.email === 'u9@x.vn').name = 'Lê Thị Thuỳ'; U.find(u => u.email === 'u3@x.vn').prefix = ''; r = await save(U); assert.ok(r.ok, r.error);
q = Object.fromEntries((await us()).map(u => [u.email, u.prefix])); assert.equal(q['u9@x.vn'], 'Thy'); assert.equal(q['u3@x.vn'], 'Lng');
// 6. gõ mã trùng / chỉ khác chữ V → báo lỗi, không lưu gì
for (const bad of ['lng', 'VLng']) { U = await us(); U.find(u => u.email === 'u8@x.vn').prefix = bad; r = await save(U); assert.equal(r.ok, false); assert.match(r.error, /Lương/); assert.equal((await us()).find(u => u.email === 'u8@x.vn').prefix, 'Chi'); }
assert.deepEqual(M.giveCodes({}, [{ email: 'a', name: 'An' }, { email: 'b', name: 'Hoài Văn' }]), { a: 'An', b: 'HVn' });
// 7. Thực Dưỡng Lành (không có CODE_NAME) y như cũ: 3 chữ, không ghi mã, không chặn trùng
const td = await crm({}, [['Lê Thị Thùy', AD], ['Thu Phương', S], ['Hoàng Diệu Thu', S], ['Thu Thủy', 'Quản lý', 'TThuy'], ['Lê Thị Lương', S], ['Thanh Thúy', S]]);
for (const [i, w] of ['Thy', 'Phg', 'Thu', 'TThuy', 'Lng'].entries()) { r = await td.order(i); assert.ok(r.ok, r.error); assert.equal(r.id, w + day + '-01'); }
r = await td.order(5); assert.equal(r.id, 'Thy' + day + '-02'); assert.equal(pre(td)['Lê Thị Lương'], '');
r = await td.call(0, 'load', {}); r = await td.call(0, 'users', { users: r.users }); assert.ok(r.ok, r.error); assert.equal(pre(td)['Lê Thị Lương'], '');
// 8. mã dài nhất vẫn trong giới hạn: ô mã đơn 30 ký tự, khớp file hãng 24 ký tự (bỏ gạch)
for (const c of Object.values(M.giveCodes({}, [{ email: 'a', name: 'Nguyễn Phương Nghiêng' }, { email: 'b', name: 'Trần Khương Nghiêng' }, { email: 'c', name: 'Lê Phương Nghiêng' }]))) assert.ok(('V' + c + day + '01').length <= 24, c);
console.log('✅ Mã đơn: Việt An mỗi người 1 mã 3 chữ cố định, Thực Dưỡng Lành giữ rút gọn. Đạt.');
