// Kiểm tra dữ liệu bịa của bản xem thử (api/src/demo.js): node scripts/test-demo.mjs
import assert from 'node:assert/strict';
import { demoData } from '../api/src/demo.js';
import { parseItemLines, ORDER_STATUS, LEAD_STATUS } from '../api/src/crm.js';

const D = demoData(Date.now());
assert.ok(D.orders.length > 300 && D.leads.length > 20 && D.logs.length > 50, 'đủ dữ liệu');
for (const o of D.orders) {
  assert.match(o.phone, /^0123\d{6}$/, 'chỉ số đầu 0123 (không có thật)');
  assert.ok(ORDER_STATUS.includes(o.status), 'trạng thái đơn hợp lệ: ' + o.status);
  assert.ok(parseItemLines(o.items).length > 0, 'CRM đọc được sản phẩm: ' + o.items);
  assert.equal(o.total, o.subtotal + o.shipping);
}
for (const l of D.leads) { assert.match(l.phone, /^0123\d{6}$/); assert.ok(LEAD_STATUS.includes(l.status)); }
assert.ok(D.users.every(u => /@demo\.thucduonglanh\.vn$/.test(u.email)), 'không có email thật');
assert.ok(D.targets.every(t => t.amount > 0));
assert.deepEqual(demoData(Date.now()).orders.length, D.orders.length, 'cùng ngày = cùng dữ liệu');
console.log('✅ Dữ liệu bản xem thử đúng:', D.orders.length, 'đơn,', D.leads.length, 'khách hỏi');

// 11/12/2026: tên sản phẩm kho bịa phải khớp được mọi quy cách trong đơn bịa (không thì tab Kho hiện "Ghép tên hàng")
import { khoKey } from '../api/src/kho.js';
const KN = ['Trà DILVANG hộp 75g', 'Bữa ăn VitaGreen hộp 500g', 'Bữa ăn VitaGreen gói 25g', 'Dinh dưỡng hạt Curcumin hộp 400g', 'Dinh dưỡng hạt Curcumin hộp 125g', 'Ruốc rong biển hũ 165g', 'Xì dầu đỗ đen chai 500ml'].map(khoKey);
for (const o of D.orders) for (const l of o.items.split('\n')) {
  const k = khoKey(l.replace(/ x\d+ = .*$/, '')); assert.ok(k.f, 'đọc được loại: ' + l);
  assert.ok(KN.some(i => i.f === k.f && (i.w === k.w || !k.w)), 'có sản phẩm kho cho: ' + l);
}
console.log('✅ Sản phẩm kho bịa khớp mọi dòng hàng');
