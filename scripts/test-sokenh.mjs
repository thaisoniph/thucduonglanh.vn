// 📊 So các kênh (Tổng quan → Kinh doanh, crm/app.js ksoCalc): mỗi đơn 1 dòng, mỗi khoản chi phí 1 lần, không có bằng chứng thì không tính cho quảng cáo.
// Chạy: node scripts/test-sokenh.mjs (số liệu bịa)
import assert from 'node:assert'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const src = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'crm/app.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const line = a => cut(a, '\n') + '\n';
const code = [line('  function isVoid('), cut('  function leadsOf(phone)', '  /** 1 dòng gọn ở tab Khách hàng'), line('  function normPhone('), line('  function cust(phone)'), line('  var ADS_CH ='), line('  function selfLead('), cut('  function leadByOrder()', '  var SRC_ORDER'), cut('  function orderSrc(o)', '  /** Tổng quan: 🧭'),
  cut('  var KSO = {', '  function ksoPct('), line('  function isWebOrder('), cut('  function chanOf(o)', '  function srcLabel('), cut('  function sanSum(', '  function sanStats('), cut('  var MKT_CH = [', '  var MK = {'), line('  function chInfo('), cut('  function adFirstMap()', '  function chanEff(')].join('\n');
const H = 36e5, D = 864e5, T0 = Date.UTC(2026, 11, 1) - 7 * H, S = { loadedAt: 1, _rbAt: 1, _rb: { pays: [{ amount: 50000, at: T0 + 2 * D }] }, d: {} };
const F = vm.runInNewContext('(function () { var SRC_ORDER = ["ctv", "ref", "pool", "old", "self", "web", "ads"];' + code + '; return { ksoCalc: ksoCalc, srcRev: srcRev }; })()', { S, rbData() {}, norm: s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'), srcLabel: () => '', dayStart: t => Math.floor((t + 7 * H) / D) * D - 7 * H, Number, Math, String, Object });
const O = [], L = [], C = {}; let n = 0;
const buy = (o = {}) => { const ph = o.phone || '09' + (10000000 + ++n), t = T0 + (o.d ?? 3) * D + 9 * H; O.push(Object.assign({ id: 'T' + O.length, phone: ph, time: t, total: 1000000, status: 'Đã giao', source: 'Nhập tay – Zalo', seller: 'Lan', shipping: 0 }, o)); if (!C[ph] && !/Huỷ|Hoàn/.test(o.status || '')) C[ph] = { first: o.first || t }; return ph; };
const lead = (ph, channel, o = {}) => L.push(Object.assign({ phone: ph, time: T0 + 2 * D, channel, by: 'File QC' }, o));
const setup = f => { O.length = L.length = 0; for (const k in C) delete C[k]; f(); S._lbo = null; S.d = { orders: O.slice(), leads: L.slice(), byPhone: C }; };
const R = [T0, T0 + 31 * D], calc = (sp = {}, san = []) => F.ksoCalc(R, sp, san, 2);

// 1. mỗi kênh đúng dòng, tổng khớp khung 🧭 + sàn
setup(() => {
  lead(buy(), 'Quảng cáo – A'); buy(); buy({ first: T0 - 40 * D }); buy({ refPhone: '0911111111', total: 900000, discount: 100000 }); buy({ partner: 'ctv1', pRate: 15, total: 900000, discount: 100000 });
  buy({ seller: 'Kênh đại lý', total: 6500000, note: 'giá lẻ 10.000.000' }); buy({ id: 'TDL1', source: 'Truy cập trực tiếp' }); buy({ id: 'TDL2', source: 'Truy cập trực tiếp', seller: '' }); buy({ id: 'TDL3', source: 'facebook / cpc', seller: '' });
  buy({ first: T0 - 40 * D, voucher: 'CAMON1', discount: 50000 }); buy({ status: 'Huỷ' }); buy({ status: 'Đang chuyển hoàn' });
});
const san = [['2026-12-02', 'Shopee', 1000000, 2, 0, 0, 2, 750000, 2, 2, 0, 0, 0, 1000000]];
let K = calc({ Facebook: 800000, Shopee: 100000, 'Cộng đồng Zalo': 99999 }, san), n1 = k => [K.by[k].n, K.by[k].nw, K.by[k].cost];
assert.deepEqual(n1('ads'), [2, 2, 800000], 'quảng cáo: có dấu quảng cáo; quảng cáo sàn, quà cộng đồng không tính vào đây');
assert.deepEqual(n1('unk'), [1, 1, null], 'không có dấu gì → chưa rõ nguồn, chi phí chưa ghi (không phải 0)');
assert.deepEqual(n1('web'), [2, 2, null], 'đơn web đã giao sale vẫn là web'); assert.deepEqual(n1('old'), [2, 0, null]);
assert.deepEqual(n1('ref'), [1, 1, 100000 + 50000 + 50000], 'giảm cho bạn + CAMON đã dùng + thưởng sale'); assert.deepEqual(n1('ctv'), [1, 1, 135000 + 100000], '15% của 900k + 100k giảm');
assert.deepEqual(n1('dly'), [1, 1, 3500000]); assert.equal(K.by.dly.pct, 35, '% trên giá lẻ, không phải trên tiền đại lý trả'); assert.deepEqual(n1('san'), [2, 0, 250000 + 100000]);
assert.equal(K.T.rev - K.by.san.rev, F.srcRev(R).tot, 'tổng văn phòng = khung 🧭'); assert.equal(K.T.n, 12); assert.equal(K.wait, false);

// 2. khách được giới thiệu tách nhiều đơn cùng lúc: chỉ 1 đơn mang mã, cả 2 về dòng giới thiệu, tính 1 khách mới
setup(() => { const p = buy({ refPhone: '0911111111' }); lead(p, 'Khách giới thiệu', { refPhone: '0911111111' }); buy({ phone: p }); }); K = calc(); assert.deepEqual([K.by.ref.n, K.by.ref.nw, K.by.unk.n], [2, 1, 0]);
// 3. chi quảng cáo mà chưa ra đơn: vô cực, không thành 0; đang tải: không báo số
setup(() => { buy(); }); assert.equal(calc({ Facebook: 1 }).by.ads.pct, Infinity); K = F.ksoCalc(R, null, null, 2); assert.ok(K.wait && K.by.ads.wait && K.by.san.wait && K.by.ads.pct === null);
// 4. đơn đại lý thiếu giá lẻ: chưa ghi, không phải 0
setup(() => { buy({ seller: 'Kênh đại lý' }); }); K = calc(); assert.deepEqual([K.by.dly.cost, K.by.dly.miss], [null, 1]);
// 5. sàn mới có tiền về một phần đơn: ước tính theo tỷ lệ
setup(() => {}); K = calc({}, [['2026-12-02', 'Shopee', 2000000, 4, 0, 0, 4, 750000, 2, 2, 0, 0, 0, 1000000]]); assert.equal(K.by.san.cost, 500000); assert.ok(K.by.san.est);
console.log('✅ sokenh: mỗi đơn 1 dòng, tổng khớp khung nguồn khách, chi phí không trùng, thiếu số thì ghi chưa ghi');
