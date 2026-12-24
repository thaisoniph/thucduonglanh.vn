// Mã đơn theo tên đầy đủ cho CRM Việt An (CODE_NAME = "full"), 24/12/2026; Thực Dưỡng Lành giữ mã rút gọn 3 chữ.
// node scripts/test-madon.mjs — D1 giả (node:sqlite), không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const C = await import('file://' + ROOT + '/api/src/crm.js'), L = await import('file://' + ROOT + '/api/src/lib.js');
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
const S = 'Sale & CSKH', T = [['Thu Thủy', 'Quản lý'], ['Lê Thị Thùy', S], ['Trần Hồng Phương', S], ['Thu Phương', S], ['Nguyễn Thị Kiều Trang', S], ['Văn Hiếu', 'Quản trị'], ['Linh', S], ['Chi', S, 'ChiVA']];

// 1. Việt An: mỗi người 1 tên, không ai trùng ai
const va = await crm({ CODE_NAME: 'full' }, T), want = ['ThuThuy', 'LeThiThuy', 'TranHongPhuong', 'ThuPhuong', 'KieuTrang', 'VanHieu', 'Linh', 'ChiVA'];
for (let i = 0; i < T.length; i++) { const r = await va.order(i); assert.ok(r.ok, r.error); assert.equal(r.id, want[i] + day + '-01'); }
// 2. số thứ tự đếm riêng từng người; Viettel Post thêm V (kể cả tên bắt đầu bằng V)
let r = await va.order(0); assert.equal(r.id, 'ThuThuy' + day + '-02');
r = await va.order(0, { carrier: 'Viettel Post' }); assert.equal(r.id, 'VThuThuy' + day + '-03');
r = await va.order(5, { carrier: 'Viettel Post' }); assert.equal(r.id, 'VVanHieu' + day + '-02');
r = await va.order(5); assert.equal(r.id, 'VanHieu' + day + '-03');
r = await va.order(1); assert.equal(r.id, 'LeThiThuy' + day + '-02', 'đơn của Thủy không làm nhảy số của chị Thùy');
// 3. mã CRM điền sẵn mà đã có → lấy số kế tiếp; mã tự gõ mà đã có → báo lỗi; không có mã nào trùng
r = await va.order(0, { code: 'ThuThuy' + day + '-01', codeAuto: true }); assert.equal(r.id, 'ThuThuy' + day + '-04');
r = await va.order(0, { code: 'ThuThuy' + day + '-01' }); assert.equal(r.ok, false);
assert.equal(va.raw.prepare('SELECT count(*) n FROM (SELECT id FROM orders GROUP BY id HAVING count(*) > 1)').get().n, 0);
// 4. đơn cũ mã Thy giữ nguyên, không ảnh hưởng số thứ tự mới
va.raw.prepare('INSERT INTO orders (id, time, name, phone, status, seller) VALUES (?, ?, ?, ?, ?, ?)').run('Thy' + day + '-03', Date.now(), 'Cũ', '0900000001', 'Đã xác nhận', 'Thu Thủy');
r = await va.order(0); assert.equal(r.id, 'ThuThuy' + day + '-05'); assert.ok(va.raw.prepare('SELECT 1 FROM orders WHERE id = ?').get('Thy' + day + '-03'));
// 5. giao diện nhận đúng tiền tố để điền sẵn; Quản trị thấy mã tự đặt ở ô Tiền tố
r = await va.call(0, 'load', {}); assert.ok(r.ok, r.error); assert.equal(r.user.prefix, 'ThuThuy');
r = await va.call(5, 'load', {}); assert.equal(r.users.find(u => u.name === 'Lê Thị Thùy').pre0, 'LeThiThuy'); assert.equal(r.users.find(u => u.name === 'Lê Thị Thùy').prefix, '');
// 6. Thực Dưỡng Lành (không có CODE_NAME) y như cũ
const td = await crm({}, [['Lê Thị Thùy', S], ['Thu Phương', S], ['Hoàng Diệu Thu', S], ['Thu Thủy', 'Quản lý', 'TThuy'], ['Lê Thị Lương', S]]);
for (const [i, w] of ['Thy', 'Phg', 'Thu', 'TThuy', 'Lng'].entries()) { r = await td.order(i); assert.ok(r.ok, r.error); assert.equal(r.id, w + day + '-01'); }
// 7. mã dài nhất vẫn trong giới hạn: ô mã đơn 30 ký tự, khớp file hãng 24 ký tự (bỏ gạch)
for (const n of ['Nguyễn Thị Kiều Trang', 'Hoàng Diệu Thu', 'Trần Hồng Phương', 'Nguyễn Phương Khánh Huyền']) { const c = 'V' + L.codeFull(n) + day + '-01'; assert.ok(c.length <= 25 && c.replace('-', '').length <= 24, c); }
console.log('✅ Mã đơn: Việt An tên đầy đủ, Thực Dưỡng Lành giữ rút gọn. Đạt.');
