// 🚦 Đèn KPI sale (api/src/kpiden.js, 26/12/2026). node scripts/test-kpiden.mjs — số liệu bịa, mức tiền trong bài thử KHÔNG phải mức thật. D1 giả (node:sqlite), không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const C = await import('file://' + ROOT + '/api/src/crm.js'), K = await import('file://' + ROOT + '/api/src/kpiden.js');
const T = (s, h = '10:00') => new Date(s + 'T' + h + ':00+07:00').getTime(), H = 36e5, DAY = 864e5;
const cfg = K.denMerge(K.DEN_DEF, { kpi: { tele: 100e6, kd: 300e6 }, muc: { tele: [20e6, 30e6, 40e6], so: [40, 60, 80], kd_dau: [0, 40e6, 100e6], kd_quy: 150e6 } });
let ph = 0; const phone = () => '09' + String(++ph).padStart(8, '0');
const blank = () => ({ orders: [], first: {}, leads: [], logs: [], days: {}, hen: [], cus: [], tasks: [] });
const P = o => Object.assign({ name: 'An', email: 'an@x.vn', grp: 'tele', start: '', off: [] }, o);
const lead = (D, at, o) => { const l = Object.assign({ time: at, ownAt: at, phone: phone(), channel: 'Quảng cáo', status: 'Mới hỏi', owner: 'An', by: 'Sếp', lastAt: null, callback: null, note: '' }, o); D.leads.push(l); return l; };
const call = (D, l, t, o) => D.logs.push(Object.assign({ time: t, by: 'An', what: 'Tư vấn', ref: l.phone, result: 'Đã tư vấn, khách cân nhắc', note: 'ao 2 ha, hỏi giá' }, o));
const sell = (D, t, total, o) => { const x = Object.assign({ seller: 'An', time: t, total, phone: phone(), status: 'Đã giao' }, o); D.orders.push(x); if (!D.first[x.phone]) D.first[x.phone] = x.time; return x; };
const calc = (D, p, now) => K.denCalc(cfg, D, P(p), now), it = (r, k) => r.d1.items.find(x => x.k === k), kp = (r, k, m = 0) => r.kpi[m].items.find(x => x.k === k);

// 1. lịch làm việc: 12/12/2026 là thứ Bảy, 13/12 Chủ nhật
const L = K.lich(cfg);
assert.equal(L.last(T('2026-12-14', '09:00')), T('2026-12-12', '00:00')); // sáng thứ Hai xét thứ Bảy
assert.equal(L.last(T('2026-12-14', '18:00')), T('2026-12-14', '00:00')); // hết giờ làm thì xét hôm nay
assert.equal(L.dayOf(T('2026-12-12', '18:00')), T('2026-12-14', '00:00')); // giao tối thứ Bảy → việc của thứ Hai
assert.equal(L.plusH(T('2026-12-12', '10:00'), 24), T('2026-12-14', '10:00')); // 24 giờ bỏ qua Chủ nhật
assert.equal(L.last(T('2027-02-10', '09:00')), T('2027-02-04', '00:00')); // Tết
assert.equal(K.lich(cfg, ['2026-12-12']).last(T('2026-12-14', '09:00')), T('2026-12-11', '00:00')); // nghỉ phép riêng

// 2. lớp 1: gọi số mới, xanh / vàng / đỏ
const goi = (called, tot, now = '2026-12-09') => { const D = blank(); for (let i = 0; i < tot; i++) { const l = lead(D, T('2026-12-08', '09:00')); if (i < called) call(D, l, T('2026-12-08', '15:00')); } return calc(D, {}, T(now, '08:00')); };
assert.equal(it(goi(9, 10), 'goi').lv, 'ok'); assert.equal(it(goi(8, 10), 'goi').lv, 'mid'); assert.equal(it(goi(6, 10), 'goi').lv, 'bad'); assert.equal(it(goi(6, 10), 'goi').p, 60);
{ const r = goi(9, 10, '2026-12-10'); assert.equal(it(r, 'goi').lv, 'bad'); assert.equal(r.d1.t, '1 số quá 24 giờ'); assert.match(it(r, 'goi').txt, /chưa liên hệ/); assert.match(r.act[0], /ngưng chia số/); } // hôm sau vẫn còn 1 số chưa gọi
{ const D = blank(); const l = lead(D, T('2026-12-12', '18:30')); let r = calc(D, {}, T('2026-12-14', '09:00')); assert.equal(it(r, 'goi').lv, 'na'); call(D, l, T('2026-12-14', '10:00')); r = calc(D, {}, T('2026-12-14', '18:00')); assert.equal(it(r, 'goi').lv, 'ok'); } // số về tối thứ Bảy, gọi sáng thứ Hai = đúng hạn
{ const D = blank(); lead(D, T('2026-12-08'), { by: 'An', note: 'Nuôi tôm 3 ha' }); lead(D, T('2026-12-08'), { by: 'An' }); lead(D, T('2026-12-08'), { channel: 'File cũ – 2025' }); assert.equal(it(calc(D, {}, T('2026-12-09', '08:00')), 'goi').txt, '1/2 = 50%'); } // tự thêm kèm ghi chú = đã liên hệ; data file cũ không tính
{ const D = blank(); lead(D, T('2026-12-08'), { owner: 'Bình' }); assert.equal(calc(D, {}, T('2026-12-09', '08:00')).d1.lv, 'na'); } // số của người khác

// 3. gọi lại đúng hẹn
{ const D = blank(), mk = (due, at, o) => { const p = phone(); D.hen.push(Object.assign({ src: 'leads', phone: p, owner: 'An', due: T(due, '09:00'), at: T(at) }, o)); return { phone: p }; };
  const a = mk('2026-12-08', '2026-12-05'), b = mk('2026-12-08', '2026-12-05'), c = mk('2026-12-08', '2026-12-05'); mk('2026-12-08', '2026-12-05');
  call(D, a, T('2026-12-08')); call(D, b, T('2026-12-07')); call(D, c, T('2026-12-05') + 2000); // c: nhật ký của chính lần đặt hẹn, không tính là đã gọi lại
  let r = calc(D, {}, T('2026-12-09', '08:00')); assert.equal(it(r, 'hen').txt, '2/4 = 50%'); assert.equal(it(r, 'hen').lv, 'bad');
  D.hen.push({ src: 'leads', phone: c.phone, owner: 'An', due: T('2026-12-20'), at: T('2026-12-05') + 5 * 6e4 }); assert.equal(it(calc(D, {}, T('2026-12-09', '08:00')), 'hen').txt, '2/3 = 66%'); // sửa ngày hẹn trong 10 phút
  D.hen.push({ src: 'leads', phone: D.hen[3].phone, owner: 'Bình', due: T('2026-12-08'), at: T('2026-12-07') }); assert.equal(it(calc(D, {}, T('2026-12-09', '08:00')), 'hen').lv, 'ok'); // chuyển khách trước hạn
}
{ const D = blank(); D.cus.push({ phone: phone(), owner: 'An', callback: T('2026-12-11', '09:00') }); assert.equal(calc(D, {}, T('2026-12-14')).d1.lv, 'na'); assert.match(calc(D, {}, T('2026-12-15')).d1.t, /1 hẹn quá 2 ngày/); } // hẹn thứ Sáu: qua thứ Bảy, thứ Hai; thứ Ba mới đỏ (bỏ Chủ nhật)

// 4. ghi CRM đủ + cả ngày không ghi gì
assert.ok(!K.ghiDu({ what: 'Tư vấn', result: 'Hẹn liên hệ lại', note: 'hẹn 12/12/2026' })); assert.ok(K.ghiDu({ what: 'Tư vấn', result: 'Hẹn liên hệ lại', note: 'chờ thả cá – hẹn 12/12/2026' })); assert.ok(K.ghiDu({ what: 'Tư vấn', result: 'Không nghe máy', note: '' })); assert.ok(!K.ghiDu({ what: 'Tư vấn', result: 'Đã tư vấn, khách cân nhắc', note: '' }));
{ const D = blank(); let r = calc(D, { start: '2026-12' }, T('2026-12-09', '08:00')); assert.equal(it(r, 'ghi').lv, 'bad'); assert.match(r.d1.t, /Cả ngày không ghi gì/); assert.equal(calc(D, {}, T('2026-12-09', '08:00')).d1.lv, 'na'); // chưa có tháng bắt đầu: không báo
  D.days = { An: { '2026-12-08': 1 } }; assert.equal(calc(D, { start: '2026-12' }, T('2026-12-09', '08:00')).d1.lv, 'na');
  assert.equal(calc(blank(), { start: '2027-01' }, T('2027-01-04', '08:00')).d1.day, T('2027-01-02', '00:00')); }

// 5. lớp 2: doanh số
const ds = (tr, now, p, need = 80) => { const D = blank(); for (let i = 0; i < need; i++) call(D, lead(D, T('2026-12-01', '09:00')), T('2026-12-01', '10:00')); if (tr) sell(D, T('2026-12-05'), tr * 1e6); return calc(D, p, T(now)); };
assert.equal(ds(5, '2026-12-16', {}).d2.t, 'Chưa bắt đầu'); assert.equal(ds(5, '2026-12-16', {}).kpi[0].tot, null); assert.equal(ds(5, '2026-12-16', { start: '2027-01' }).d2.t, 'Bắt đầu tháng 1');
{ const p = { start: '2026-10' }; assert.equal(ds(20, '2026-12-16', p).d2.lv, 'ok'); assert.equal(ds(15, '2026-12-16', p).d2.lv, 'mid'); const r = ds(13, '2026-12-16', p); assert.equal(r.d2.lv, 'bad'); assert.match(r.d2.d, /13 triệu, mức cần đạt 20 triệu \(65%\)/); assert.ok(!r.d2.two); assert.match(r.act.join(), /kế hoạch kèm/); // mốc 1 (10tr) đạt, mốc 2 không
  assert.ok(ds(2, '2026-12-16', p).d2.two); assert.match(ds(2, '2026-12-16', p).act.join(), /Đỏ hai mốc liền/); }
{ const p = { start: '2026-12' }; assert.match(ds(0, '2026-12-05', p).d2.t, /Tuần 1 chỉ xem/); assert.equal(ds(0, '2026-12-05', p).d2.lv, 'na'); assert.equal(ds(1, '2026-12-10', p).d2.lv, 'mid'); assert.equal(ds(1, '2026-12-16', p).d2.lv, 'bad'); assert.ok(!ds(1, '2026-12-16', p).d2.two); assert.match(ds(1, '2026-12-23', p).act.join(), /Trước ngày 30/); }
{ const r = ds(10, '2026-12-16', { start: '2026-10' }, 20); assert.equal(r.d2.lv, 'ok'); assert.match(r.d2.d, /giảm từ 20 triệu vì mới có 20\/40 số/); } // chia nửa số thì mức còn nửa
{ const D = blank(); for (let i = 0; i < 80; i++) lead(D, T('2026-12-01', '09:00')); sell(D, T('2026-12-05'), 30e6, { status: 'Hoàn' }); sell(D, T('2026-12-06'), 30e6, { status: 'Huỷ' }); assert.equal(calc(D, { start: '2026-10' }, T('2026-12-16')).d2.lv, 'bad'); } // đơn huỷ, hoàn không tính
{ const D = blank(); for (let i = 0; i < 80; i++) call(D, lead(D, T('2026-12-02')), T('2026-12-02')); sell(D, T('2026-12-05'), 41e6); const r = calc(D, { start: '2026-10' }, T('2027-01-03')); assert.equal(r.d2.moc, 'Hết tháng 12'); assert.equal(r.d2.lv, 'ok'); assert.equal(r.kpi[1].m, '2026-12'); assert.equal(kp(r, 'ds', 1).sc, 24.6); } // tuần đầu tháng mới: xem mốc cuối tháng trước

// 6. kinh doanh: tháng đầu xem việc, quý đầu cộng dồn, từ quý hai theo quý
{ const D = blank(), p = { grp: 'kd', start: '2026-12' }; for (let i = 0; i < 25; i++) { const l = lead(D, T('2026-12-03'), { by: 'An', channel: 'Zalo', note: 'trại lợn' }); if (i < 13) call(D, l, T('2026-12-04'), { what: 'Gặp khách' }); if (i < 6) call(D, l, T('2026-12-05'), { what: 'Báo giá' }); }
  let r = calc(D, p, T('2026-12-16')); assert.equal(r.d2.lv, 'mid'); assert.equal(r.d2.t, 'thêm 25/25, gặp 13/13, báo giá 6/8'); assert.equal(kp(r, 'moi').sc, 2.5); assert.equal(kp(r, 'gap').txt, '13/25 khách'); assert.equal(r.kpi[0].items.length, 9); }
{ const D = blank(); sell(D, T('2026-11-10'), 60e6); assert.equal(calc(D, { grp: 'kd', start: '2026-10' }, T('2026-12-22')).d2.lv, 'mid'); /* 60 / (40 + 60 × 0,75 = 85) = 70% */ sell(D, T('2026-12-20'), 30e6); assert.equal(calc(D, { grp: 'kd', start: '2026-10' }, T('2026-12-22')).d2.lv, 'ok'); assert.match(kp(calc(D, { grp: 'kd', start: '2026-10' }, T('2026-12-22')), 'ds').txt, /90\/300 triệu/); }
{ const D = blank(); sell(D, T('2026-12-05'), 25e6); assert.equal(calc(D, { grp: 'kd', start: '2026-09' }, T('2026-12-16')).d2.p, 100); } // quý hai tháng đầu, mốc tuần 2 = 25tr

// 7. phiếu KPI: chốt, giao, mua lại, việc tuần; dòng thiếu dữ liệu không tính điểm
{ const D = blank(), p = { start: '2026-10' }; for (let i = 0; i < 10; i++) { const l = lead(D, T('2026-12-02')); call(D, l, T('2026-12-02', '11:00')); if (i < 2) sell(D, T('2026-12-10'), 5e6, { phone: l.phone, status: i ? 'Đang giao' : 'Đã giao' }); }
  let r = calc(D, p, T('2026-12-16')); assert.equal(kp(r, 'chot').txt, '2/10 = 20%'); assert.equal(kp(r, 'chot').sc, 6.7); assert.equal(kp(r, 'giao').txt, 'Chưa đủ dữ liệu (mới có 2 đơn đã gửi)'); assert.equal(kp(r, 'giao').sc, null); assert.equal(kp(r, 'mua').na, 1); assert.equal(kp(r, 'ds').sc, 6); assert.equal(r.kpi[0].items.length, 8); assert.equal(kp(r, 'hen').sc, 0); assert.deepEqual(r.kpi[0].viec, { got: 16.7, w: 25, of: 40, base: 25, sc: 26.7 }); assert.equal(r.kpi[0].tot, 32.7); // đo được: gọi 5/5, hẹn 0/5 (tư vấn mà không hẹn), chốt 6,7/10, ghi 5/5 → 16,7 ÷ 25 × 40
  for (let i = 0; i < 8; i++) sell(D, T('2026-12-11'), 1e6, { status: i ? 'Đã giao' : 'Hoàn' }); assert.equal(kp(calc(D, p, T('2026-12-16')), 'giao').sc, 2.5); // 9/10 = 90%: nửa điểm
  D.tasks = [{ email: 'an@x.vn', due: T('2026-12-10'), done: true }, { email: 'an@x.vn', due: T('2026-12-11'), done: false }, { email: 'an@x.vn', due: T('2026-12-30'), done: false }]; assert.equal(kp(calc(D, p, T('2026-12-16')), 'viec').txt, '1/2 = 50%');
  for (let i = 0; i < 5; i++) { const o = sell(D, T('2026-08-10'), 1e6); if (i < 2) sell(D, T('2026-09-10'), 1e6, { phone: o.phone }); } assert.equal(kp(calc(D, p, T('2026-12-16')), 'mua').txt, '2/5 = 40%'); }
{ const D = blank(); for (let i = 0; i < 20; i++) call(D, lead(D, T('2026-12-10')), T('2026-12-10', '11:00')); assert.match(calc(D, { start: '2026-10' }, T('2026-12-16')).act.join(), /chỉ chốt 0% \(20 số\): giảm một nửa/); }
// 7b. điểm việc: chỉ chấm dòng đo được
{ const p = { start: '2026-10' }, now = T('2026-12-16'); let r = calc(blank(), p, now); assert.deepEqual(r.kpi[0].viec, { got: 0, w: 0, of: 40, base: 20, sc: 0 }); assert.equal(r.kpi[0].tot, 0); assert.equal(r.kpi[0].na, 7); assert.ok(r.kpi[0].items.slice(1).every(x => x.sc === null)); // không dòng nào đo được: 0, không tự cho 40
  const D = blank(); D.tasks = [{ email: 'an@x.vn', due: T('2026-12-10'), done: true }]; sell(D, T('2026-12-05'), 75e6); r = calc(D, p, now); assert.equal(r.kpi[0].viec.sc, 10); assert.equal(r.kpi[0].tot, 55); // chỉ 5 điểm đo được: 5 ÷ 20 × 40 = 10; doanh số 45
  D.tasks[0].done = false; r = calc(D, p, now); assert.equal(kp(r, 'viec').na, 0); assert.equal(kp(r, 'viec').sc, 0); assert.equal(r.kpi[0].viec.sc, 0); } // có số liệu nhưng bằng 0 thì vẫn là 0
{ const p = { start: '2026-10' }, D = blank(); for (let i = 0; i < 10; i++) lead(D, T('2026-12-02')); let r = calc(D, p, T('2026-12-16')); assert.equal(kp(r, 'goi').sc, 0); assert.equal(kp(r, 'chot').sc, 0); assert.equal(kp(r, 'ghi').sc, 0); assert.equal(kp(r, 'ghi').na, 0); assert.equal(kp(r, 'hen').na, 1); assert.equal(r.kpi[0].tot, 0); // có khách mà không ghi gì: 0 điểm
  assert.equal(kp(calc(D, p, T('2026-12-03', '08:00')), 'ghi').na, 1); // mới giao hôm qua: chưa tính là không ghi
  assert.equal(kp(calc(D, Object.assign({ off: ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14', '2026-12-15', '2026-12-16'] }, p), T('2026-12-16', '18:00')), 'ghi').na, 1); } // nghỉ phép
{ const p = { start: '2026-10' }, mk = o => { const D = blank(), l = lead(D, T('2026-12-02'), { status: 'Đang tư vấn' }); call(D, l, T('2026-12-02', '11:00'), o); return [D, l]; }, hen = D => kp(calc(D, p, T('2026-12-16')), 'hen');
  let [D, l] = mk(); assert.equal(hen(D).sc, 0); D.hen.push({ src: 'leads', phone: l.phone, owner: 'An', due: T('2026-12-28'), at: T('2026-12-02', '11:00') }); assert.equal(hen(D).na, 1); // đã đặt hẹn, chưa tới ngày: chưa đo được
  [D, l] = mk({ result: 'Khách không mua' }); assert.equal(hen(D).na, 1); [D, l] = mk(); sell(D, T('2026-12-03'), 1e6, { phone: l.phone }); assert.equal(hen(D).na, 1); [D, l] = mk(); l.owner = 'Bình'; assert.equal(hen(D).na, 1); } // không mua, đã ra đơn, chuyển người khác: không cần hẹn
{ const D = blank(), p = { start: '2026-10' }, now = T('2026-12-16'); for (let i = 0; i < 4; i++) lead(D, T('2026-12-07'), { by: 'An', status: 'Đang tư vấn', note: 'ao 2 ha', callback: T(i ? '2026-12-09' : '2026-12-28', '09:00') }); // hẹn ghi lúc thêm khách, chưa có trong bảng lịch hẹn
  let r = calc(D, p, now); assert.equal(kp(r, 'goi').sc, 5); assert.equal(kp(r, 'hen').txt, '0/3 = 0%'); assert.equal(kp(r, 'hen').sc, 0); assert.equal(kp(r, 'ghi').na, 0); assert.equal(kp(r, 'ghi').sc, 0); assert.match(r.d1.t, /3 hẹn quá 2 ngày/);
  call(D, D.leads[1], T('2026-12-09')); assert.equal(kp(calc(D, p, now), 'hen').txt, '1/3 = 33%'); D.hen.push({ src: 'leads', phone: D.leads[2].phone, owner: 'An', due: T('2026-12-09', '09:00'), at: T('2026-12-07') }); assert.equal(kp(calc(D, p, now), 'hen').txt, '1/3 = 33%'); // đã có trong bảng thì không đếm 2 lần
  D.leads.forEach(l => { l.callback = T('2026-12-28', '09:00'); }); D.hen = []; D.logs = []; r = calc(D, p, now); assert.equal(kp(r, 'hen').na, 1); assert.equal(kp(r, 'ghi').na, 1); } // hẹn chưa tới ngày: chưa đo được
{ const D = blank(), p = { grp: 'kd', start: '2026-10' }; const r = calc(D, p, T('2026-12-16')); assert.equal(r.kpi[0].viec.w, 20); assert.equal(r.kpi[0].viec.sc, 0); } // kinh doanh: 4 dòng đếm số luôn đo được, bằng 0 là 0 điểm
{ const r0 = K.denCalc(K.DEN_DEF, blank(), P({ start: '2026-10' }), T('2026-12-16')); assert.equal(r0.d2.t, 'chưa đặt mức doanh số'); assert.equal(r0.kpi[0].tot, null); } // chưa đặt mức tiền
assert.deepEqual(K.denSort([{ name: 'a', d1: { lv: 'ok' }, d2: { lv: 'na' } }, { name: 'b', d1: { lv: 'ok' }, d2: { lv: 'bad' } }, { name: 'c', d1: { lv: 'mid' }, d2: { lv: 'ok' } }, { name: 'd', d1: { lv: 'bad' }, d2: { lv: 'bad' } }]).map(r => r.name), ['d', 'b', 'c', 'a']);

// 8. lệnh CRM thật trên D1 giả
globalThis.fetch = async () => new Response('{"ok":true,"result":{}}'); console.error = () => { };
async function crm(env) {
  const raw = new DatabaseSync(':memory:');
  const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v); return o; }, async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; },
    async batch(l) { const out = []; for (const s of l) out.push(await s.all()); return out; }, async exec(q) { raw.exec(q); } };
  if (crm.ddl) crm.ddl.forEach(q => raw.exec(q)); else { // ensureSchema chỉ chạy 1 lần mỗi tiến trình → D1 giả thứ hai chép cấu trúc
    raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(DB);
    crm.ddl = raw.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all().map(r => r.sql);
  }
  [['Sếp', 'Quản trị'], ['Quản', 'Quản lý'], ['An', 'Sale & CSKH'], ['Bình', 'Sale & CSKH']].forEach(([n, r], i) => { raw.prepare('INSERT INTO users (email, name, role, active, ord) VALUES (?, ?, ?, 1, ?)').run('u' + i + '@x.vn', n, r, i); raw.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(String(i).padStart(64, 'a'), 'u' + i + '@x.vn', Date.now() + H); });
  const wait = []; const call = async (i, action, d) => { const r = await C.crmApi({ env: Object.assign({ DB }, env), db: DB, later(p) { wait.push(p); } }, Object.assign({ action, token: String(i).padStart(64, 'a') }, d), {}, {}); await Promise.all(wait.splice(0)); return r; };
  return { raw, call };
}
{ const td = await crm({}); let r = await td.call(0, 'load', {}); assert.ok(r.ok); assert.equal(td.raw.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE '%kpi_hen%' OR name = 'kpi_nguoi'").get().n, 0); r = await td.call(0, 'sale_den', { op: 'list' }); assert.equal(r.ok, false); } // Thực Dưỡng Lành: không có bảng, không có lệnh
const va = await crm({ KPI_SALE: '1' }); let r = await va.call(0, 'load', {}); assert.ok(r.ok, r.error); assert.equal(va.raw.prepare("SELECT count(*) n FROM sqlite_master WHERE type = 'trigger' AND name LIKE '%kpi_hen%'").get().n, 4);
const day = n => new Date(Date.now() + n * DAY + 7 * H).toISOString().slice(0, 10);
r = await va.call(2, 'lead_save', { name: 'Trại A', phone: '0912000001', channel: 'Zalo', callback: day(1) }); assert.ok(r.ok, r.error); const id = r.id;
r = await va.call(2, 'lead_contact', { id, result: 'Hẹn liên hệ lại', callback: day(3), note: 'đang chờ vụ mới' }); assert.ok(r.ok, r.error);
let hen = va.raw.prepare('SELECT phone, owner, due FROM kpi_hen ORDER BY id').all(); assert.equal(hen.length, 2); assert.ok(hen[1].due > hen[0].due); assert.equal(hen[1].owner, 'An'); // lịch hẹn cũ còn giữ
for (const i of [2, 3]) { r = await va.call(i, 'sale_den', { op: 'list' }); assert.equal(r.ok, false); assert.match(r.error, /Quản lý/); } // sale không xem được
r = await va.call(2, 'sale_den', { op: 'tag', k: 'gap', phone: '0912000001' }); assert.equal(r.on, 1); r = await va.call(2, 'sale_den', { op: 'tag', k: 'gap', phone: '0912000001' }); assert.equal(r.on, 0); r = await va.call(2, 'sale_den', { op: 'tag', k: 'bao', phone: '0912000001' }); assert.equal(r.on, 1);
r = await va.call(3, 'sale_den', { op: 'tag', k: 'gap', phone: '0912000001' }); assert.equal(r.ok, false); // khách của người khác
r = await va.call(1, 'sale_den', { op: 'list' }); assert.ok(r.ok, r.error); assert.deepEqual(r.rows.map(x => x.name), ['An']); assert.equal(r.noCfg, 1); assert.equal(r.cfg, undefined); assert.equal(r.rows[0].d2.t, 'Chưa bắt đầu'); assert.deepEqual(r.idle.map(x => x.name).sort(), ['Bình', 'Quản']);
r = await va.call(1, 'sale_den', { op: 'cfg', cfg: {} }); assert.equal(r.ok, false); r = await va.call(1, 'sale_den', { op: 'set', email: 'u2@x.vn', start: '2026-12' }); assert.equal(r.ok, false);
r = await va.call(0, 'sale_den', { op: 'cfg', cfg }); assert.ok(r.ok, r.error); assert.equal(r.noCfg, 0); assert.equal(r.cfg.kpi.tele, 100e6);
r = await va.call(0, 'sale_den', { op: 'cfg', cfg: { den: { goi: [50, 70] } } }); assert.equal(r.ok, false);
r = await va.call(0, 'sale_den', { op: 'set', email: 'u2@x.vn', grp: 'tele', start: day(0).slice(0, 7), shown: 1 }); assert.ok(r.ok, r.error); assert.notEqual(r.rows.find(x => x.name === 'An').kpi[0].tot, null);
r = await va.call(0, 'sale_den', { op: 'set', email: 'u2@x.vn', start: '2026-13' }); assert.equal(r.ok, false);
r = await va.call(1, 'sale_den', { op: 'off', email: 'u2@x.vn', day: day(0) }); assert.deepEqual(r.rows[0].off, [day(0)]); r = await va.call(1, 'sale_den', { op: 'off', email: 'u2@x.vn', day: day(0) }); assert.deepEqual(r.rows[0].off, []); r = await va.call(1, 'sale_den', { op: 'off', email: 'u1@x.vn', day: day(0) }); assert.equal(r.ok, false);
r = await va.call(0, 'sale_den', { op: 'set', email: 'u2@x.vn', shown: 0 }); assert.equal(r.rows.length, 0);
assert.ok(!/giá vốn|lương \d|lãi/i.test(JSON.stringify(r)));
console.log('✅ Đèn KPI sale: xanh, vàng, đỏ, chưa bắt đầu, nghỉ cuối tuần, quyền xem. Đạt.');
