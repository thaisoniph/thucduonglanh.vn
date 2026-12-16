// Thử 🧮 ngân sách tối đa + giá trần 1 data máy tự tính (api/src/mkcap.js): node scripts/test-mkcap.mjs
import assert from 'node:assert';
import { mkCapCalc, mkCapBudget, mkCapLv } from '../api/src/mkcap.js';
// số giống thật: mục tiêu sale 1 tỷ, khách cũ 400tr → khách mới 600tr; 80% từ quảng cáo; đơn đầu 650k; chốt 18%
const fs = { saleT: 1e9, old: { need: 4e8 }, needRev: 6e8, needAdRev: 4.8e8, aov: 650000, cr: 18, needData: Math.ceil(Math.ceil(4.8e8 / 650000) / 0.18) };
const A = mkCapCalc(fs, 30);
assert.equal(A.budget, 1.8e8);            // 600tr × 30%
assert.equal(A.sdtMax, 35000);            // 650k × 18% × 30% = 35.100 → 35.000
assert.equal(A.sdt, 28000);               // 80% trần
assert.ok(Math.abs(A.adRev * 0.3 / A.needData - A.sdtMax) < 1000, 'trần = phần ngân sách quảng cáo ÷ số data');
assert.deepEqual(A.miss, []);
// thiếu tỷ lệ chốt → vẫn có ngân sách, không có giá trần (dùng số Cài đặt)
const B = mkCapCalc({ ...fs, cr: null, needData: null }, 25);
assert.equal(B.budget, 1.5e8); assert.equal(B.sdtMax, null); assert.ok(B.miss[0].includes('tỷ lệ chốt'));
// sale chưa đặt mục tiêu → không tính, ngân sách gõ tay
const C = mkCapCalc({ saleT: 0 }, 30); assert.equal(C.budget, null);
assert.deepEqual(mkCapBudget(C, 5e7), { amt: 5e7, auto: 0, man: 5e7 });
assert.deepEqual(mkCapBudget(A, 5e7), { amt: 1.8e8, auto: 1, man: 5e7 });
assert.equal(mkCapCalc(fs, 0).budget, null);
// đèn
assert.equal(mkCapLv(25000, 28000, 35000), 'ok'); assert.equal(mkCapLv(30000, 28000, 35000), 'mid'); assert.equal(mkCapLv(40000, 28000, 35000), 'bad'); assert.equal(mkCapLv(0, 1, 2), '');
console.log('Ví dụ:', JSON.stringify(A), '\n✅ test-mkcap OK');
