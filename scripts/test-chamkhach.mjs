// 🌱 Chăm khách chưa mua (api/src/chamkhach.js, 27/12/2026). node scripts/test-chamkhach.mjs — D1 giả (node:sqlite), số liệu bịa, không gọi mạng.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const K = await import('file://' + ROOT + '/api/src/kpiden.js'), Z = await import('file://' + ROOT + '/api/src/chamkhach.js');
const DAY = 864e5, TZ = 7 * 36e5;
function mkDb() {
  const s = new DatabaseSync(':memory:'), fix = v => v === undefined ? null : typeof v === 'boolean' ? +v : v;
  const st = (q, a = []) => ({ bind: (...b) => st(q, b.map(fix)), all: async () => ({ results: s.prepare(q).all(...nm(q, a)) }), first: async () => s.prepare(q).get(...nm(q, a)) || null,
    run: async () => { const r = s.prepare(q).run(...nm(q, a)); return { meta: { changes: Number(r.changes) } }; }, _x: () => /^\s*(select|pragma|with)/i.test(q) ? { results: s.prepare(q).all(...nm(q, a)), meta: {} } : { results: [], meta: { changes: Number(s.prepare(q).run(...nm(q, a)).changes) } } });
  const nm = (q, a) => { if (!/\?\d/.test(q)) return a; const o = {}; a.forEach((v, i) => { if (q.includes('?' + (i + 1))) o['?' + (i + 1)] = v; }); return [o]; };
  return { s, prepare: q => st(q), batch: async L => L.map(x => x._x()), exec: async q => s.exec(q) };
}
let lan = 0;
async function mk(on) {
  const C = await import('file://' + ROOT + '/api/src/crm.js?' + (++lan)); // máy chủ chỉ dựng bảng 1 lần cho mỗi lượt chạy → mỗi D1 giả cần 1 bản mới
  const db = mkDb(); db.s.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(db);
  db.s.exec("INSERT INTO users (email, name, role, active, recv, ord) VALUES ('a@x.vn', 'An', 'Sale & CSKH', 1, 'Có', 1), ('b@x.vn', 'Bình', 'Sale & CSKH', 1, 'Có', 2)");
  ['a', 'b'].forEach((k, i) => db.s.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(k.repeat(64), k + '@x.vn', Date.now() + 9e9));
  const env = on ? { CHAM_KHACH: '1' } : {}, x = () => ({ db, env, later: p => p && p.catch && p.catch(() => {}) });
  return { db, call: (a, d, t = 'a') => C.crmApi(x(), Object.assign({ action: a, token: t.repeat(64) }, d), {}, {}), get: id => db.s.prepare('SELECT * FROM leads WHERE id = ?').get(id),
    add: (id, o = {}) => db.s.prepare("INSERT INTO leads (id, time, name, phone, channel, status, owner, by_name) VALUES (?, ?, ?, ?, 'Facebook', 'Mới hỏi', ?, 'File QC')").run(id, Date.now() - DAY, 'Anh Tùng', o.phone || '0912000001', o.owner || 'An') };
}
const day = t => Math.floor((t + TZ) / DAY);

{ // 1. công ty không bật: không thêm cột, không mẫu tin, lệnh bị từ chối, trả về như cũ
  const T = await mk(false); T.add('L1'); const j = await T.call('load', {}); assert.ok(j.ok, j.error); assert.equal(j.leads[0].careN, undefined);
  assert.equal((await T.call('lead_zalo', { id: 'L1', op: 'sent' })).ok, false); assert.ok(!('care_n' in T.get('L1'))); assert.equal(T.db.s.prepare("SELECT count(*) n FROM templates WHERE when_txt = 'Chưa mua'").get().n, 0);
  const r = await T.call('lead_contact', { id: 'L1', result: 'Đã tư vấn, khách cân nhắc', status: 'Đang tư vấn' }); assert.ok(r.ok); assert.equal(r.callback, undefined); assert.equal(T.get('L1').callback, null);
}
{ // 2. bật: cột + mẫu tin 1 lần, gọi xong luôn có ngày chăm tiếp
  const T = await mk(true); T.add('L1'); T.add('L2', { phone: '0912000002' }); T.add('L3', { phone: '0912000003', owner: 'Bình' });
  let j = await T.call('load', {}); assert.ok(j.ok, j.error); assert.equal(j.leads.length, 2); assert.equal(j.leads[0].careN, 0); assert.equal(j.templates.filter(t => t[0] === 'Chưa mua').length, Z.CK_TPL.length);
  let r = await T.call('lead_contact', { id: 'L1', result: 'Đã tư vấn, khách cân nhắc', status: 'Đang tư vấn', note: 'ao 2 ha' }); assert.equal(r.careN, 1); assert.ok(r.callback > Date.now(), 'quên gửi ngày thì máy chủ tự đặt'); assert.notEqual(new Date(r.callback + TZ).getUTCDay(), 0);
  r = await T.call('lead_contact', { id: 'L1', result: 'Không nghe máy', status: 'Đang tư vấn', callback: '2027-01-05' }); assert.equal(r.careN, 1, 'không nghe máy không tính là 1 lần chăm'); assert.equal(day(r.callback), day(Date.parse('2027-01-05T09:00+07:00')));
  // nhắn kèm cuộc gọi: chỉ ghi nhật ký; lần chăm bằng Zalo: đếm lần + ngày mới
  r = await T.call('lead_zalo', { id: 'L1', op: 'sent', tin: 'Dạ em chào anh' }); assert.equal(r.careN, 1); assert.equal(r.zl, 1);
  r = await T.call('lead_zalo', { id: 'L1', op: 'sent', step: 1, callback: '2027-01-08' }); assert.equal(r.careN, 2); assert.equal(day(r.callback), day(Date.parse('2027-01-08T09:00+07:00')));
  assert.equal(T.db.s.prepare("SELECT count(*) n FROM logs WHERE what = 'Nhắn Zalo' AND result = 'Đã gửi'").get().n, 2);
  // chưa gọi lần nào mà chỉ nhắn Zalo: vẫn là số chưa liên hệ
  r = await T.call('lead_zalo', { id: 'L2', op: 'sent', step: 1 }); assert.equal(r.lastAt, null); assert.equal(r.careN, 0); assert.equal(T.get('L2').status, 'Mới hỏi');
  // khách của người khác, lệnh sai, đổi ngày, nhóm khách, không có Zalo
  assert.match((await T.call('lead_zalo', { id: 'L3', op: 'sent' })).error, /Bình phụ trách/); assert.equal((await T.call('lead_zalo', { id: 'L1', op: 'la' })).ok, false); assert.equal((await T.call('lead_zalo', { id: 'L1', op: 'hen' })).ok, false);
  r = await T.call('lead_zalo', { id: 'L1', op: 'nhom', nhom: 'Thủy sản' }); assert.equal(r.nhom, 'Thủy sản'); assert.equal((await T.call('lead_zalo', { id: 'L1', op: 'none' })).zl, -1);
  // sửa hồ sơ xoá mất ngày hẹn → giữ ngày cũ
  const cb = T.get('L1').callback; await T.call('lead_save', { id: 'L1', phone: '0912000001', name: 'Anh Tùng', status: 'Đang tư vấn', callback: '' }); assert.equal(T.get('L1').callback, cb);
  r = await T.call('lead_contact', { id: 'L1', result: 'Khách không mua', status: 'Không mua', reason: 'Giá cao' }); assert.equal(T.get('L1').callback, null); assert.equal((await T.call('lead_zalo', { id: 'L1', op: 'hen', callback: '2027-02-01' })).ok, false);
}
{ // 3. mẫu tin: không hứa chữa bệnh, không hứa ngày giao, đủ 6 lần
  for (const [p, t] of Z.CK_TPL) { assert.ok(!/phòng bệnh|trị bệnh|chữa|điều trị|khỏi bệnh|đặc trị|cam kết/i.test(t), p); assert.ok(!/giao (ngay|trong|hôm)|mai (có|nhận)/i.test(t), p); assert.ok(!/—|–(?=\s)/.test(t), p); }
  for (let i = 1; i <= 6; i++) assert.ok(Z.CK_TPL.some(t => t[0] === 'lần ' + i));
  const b = JSON.parse(readFileSync(ROOT + '/brands/vietan.json', 'utf8')).cfg.cham_khach; assert.equal(b.buoc.length, 6); assert.ok(b.moi_thang <= 30); b.nhom.forEach(g => assert.ok(Z.CK_TPL.some(t => t[0] === 'lần 1 · ' + g[0]), g[0]));
}
{ // 4. đèn KPI: nhắn Zalo đúng ngày hẹn = giữ đúng hẹn, nhưng không thay cho việc gọi số mới
  const cfg = K.denMerge(K.DEN_DEF, {}), T = s => Date.parse(s + 'T10:00+07:00'), P = { name: 'An', email: 'a@x.vn', grp: 'tele', start: '', off: [] }, zl = (ph, t) => ({ time: t, by: 'An', what: 'Nhắn Zalo', ref: ph, result: 'Đã gửi', note: '' });
  const D = { orders: [], first: {}, days: {}, cus: [], tasks: [], leads: [], logs: [zl('0912000009', T('2026-12-08'))], hen: [{ src: 'leads', phone: '0912000009', owner: 'An', due: T('2026-12-08'), at: T('2026-12-05') }] };
  let r = K.denCalc(cfg, D, P, T('2026-12-09')); assert.equal(r.d1.items.find(i => i.k === 'hen').lv, 'ok');
  D.leads = [{ time: T('2026-12-08'), ownAt: T('2026-12-08'), phone: '0912000008', channel: 'Facebook', status: 'Mới hỏi', owner: 'An', by: 'File QC', lastAt: null, callback: null, note: '' }]; D.logs.push(zl('0912000008', T('2026-12-08') + 36e5));
  r = K.denCalc(cfg, D, P, T('2026-12-09')); assert.equal(r.d1.items.find(i => i.k === 'goi').lv, 'bad');
}
console.log('✅ Chăm khách chưa mua: luôn có ngày chăm tiếp, đếm đúng lần, không đụng công ty không bật, mẫu tin sạch, đèn KPI khớp. Đạt.');
process.exit(0);
