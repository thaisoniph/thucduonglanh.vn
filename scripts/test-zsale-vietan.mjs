// 📲 Quét QR nối Zalo cho CRM Việt An (api/src/zsale.js, 27/12/2026). node scripts/test-zsale-vietan.mjs — D1 giả (node:sqlite), số liệu bịa, không gọi mạng.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
globalThis.fetch = async () => { throw new Error('không gọi mạng'); };
const s = new DatabaseSync(':memory:'), fix = v => v === undefined ? null : typeof v === 'boolean' ? +v : v;
const st = (q, a = []) => ({ bind: (...b) => st(q, b.map(fix)), all: async () => ({ results: s.prepare(q).all(...a) }), first: async () => s.prepare(q).get(...a) || null,
  run: async () => { const r = s.prepare(q).run(...a); return { meta: { changes: Number(r.changes) } }; }, _x: () => /^\s*(select|pragma|with)/i.test(q) ? { results: s.prepare(q).all(...a), meta: {} } : { results: [], meta: { changes: Number(s.prepare(q).run(...a).changes) } } });
const db = { prepare: q => st(q), batch: async L => L.map(x => x._x()), exec: async q => s.exec(q) };
const imp = f => import('file://' + ROOT + '/api/src/' + f + '.js');
const C = await imp('crm'), Z = await imp('zsale');
s.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8')); await C.ensureSchema(db);
s.exec("INSERT INTO users (email, name, role, active, recv, ord) VALUES ('a@x.vn', 'An', 'Sale & CSKH', 1, 'Có', 1), ('q@x.vn', 'Quân', 'Quản lý', 1, 'Có', 2), ('s@x.vn', 'Sếp', 'Quản trị', 1, 'Có', 3)");
for (const k of ['a', 'q', 's']) s.prepare('INSERT INTO sessions (token, email, exp) VALUES (?, ?, ?)').run(({ a: 'a', q: 'b', s: 'c' })[k].repeat(64), k + '@x.vn', Date.now() + 9e9);
const T = { a: 'a'.repeat(64), q: 'b'.repeat(64), s: 'c'.repeat(64) };
const VA = { ZS_KEY_CRM: '1', ZS_STAFF: 'vietanbio|pet lanh', CHAM_KHACH: '1', OFF: 'tro-ly-zalo,zalo-ai', ZBOT_KEY: 'khoa-chung', ANTHROPIC_API_KEY: 'co' }, TDL = { ZBOT_KEY: 'khoa-chung' };
const x = env => ({ db, env, later: p => p && p.catch && p.catch(() => {}) });
const crm = (who, action, d = {}, env = VA) => C.crmApi(x(env), Object.assign({ action, token: T[who] }, d), {}, {});
const bot = (ev, d = {}, key = KEY, env = VA) => Z.zsale(x(env), Object.assign({ type: 'zsale', key, ev }, d));
let KEY = '';

{ // 1. khoá: chỉ Quản trị lấy, kho chỉ giữ dấu băm, lấy lại thì khoá cũ hết dùng, khoá chung của công ty kia không vào được
  assert.equal((await bot('poll', {}, '')).error, 'key'); assert.equal((await bot('poll', {}, 'khoa-chung')).error, 'key');
  assert.equal((await crm('a', 'zs_key')).ok, false); assert.equal((await crm('q', 'zs_key')).ok, false);
  const k1 = (await crm('s', 'zs_key')).key; KEY = (await crm('s', 'zs_key')).key; assert.match(KEY, /^[0-9a-f]{64}$/); assert.notEqual(k1, KEY);
  assert.equal((await bot('poll', {}, k1)).error, 'key'); assert.ok(!JSON.stringify(s.prepare('SELECT * FROM kv').all()).includes(KEY)); assert.ok(!JSON.stringify(s.prepare('SELECT * FROM logs').all()).includes(KEY));
  assert.equal((await crm('s', 'zs_key', {}, TDL)).ok, false, 'Thực Dưỡng Lành vẫn dùng khoá đặt sẵn');
}
{ // 2. chưa cài: sale chưa thấy thẻ nối; cài xong (poll) thì thấy
  let j = await crm('a', 'zs_mine'); assert.equal(j.on, false); assert.equal(j.can, false);
  assert.deepEqual((await bot('poll', { sales: [] })).want, []); j = await crm('a', 'zs_mine'); assert.equal(j.can, true);
  assert.equal((await crm('a', 'zs_self', { op: 'connect' })).ok, false, 'phải tích đồng ý'); assert.ok((await crm('a', 'zs_self', { op: 'connect', agree: 1 })).ok);
  assert.deepEqual((await bot('poll', { sales: [] })).want, [{ sale: 'an', name: 'An' }]);
  await bot('qr', { sale: 'an', img: 'data:image/png;base64,AAAA' }); assert.match((await crm('a', 'zs_qr', { sale: 'an' })).qr, /^data:image/);
  await bot('connected', { sale: 'an', name: 'An VA', uid: '1' }); await bot('poll', { sales: [{ sale: 'an', name: 'An VA', uid: '1' }] }); j = await crm('a', 'zs_mine'); assert.equal(j.on, true); assert.equal(j.online, true);
}
{ // 3. khách nhắn chờ trả lời: sale thấy + biết là khách đang chăm; đồng nghiệp bỏ qua; quản lý chỉ thấy con số; AI không chạy
  const t = Date.now(); s.prepare("INSERT INTO leads (id, time, name, phone, channel, status, owner) VALUES ('L1', ?, 'Anh Tùng', '0123010001', 'Facebook', 'Đang tư vấn', 'An')").run(t - 864e5);
  await bot('msg', { sale: 'an', uid: 'u1', zname: 'Tung Tom', phone: '0123010001', self: 0, text: 'Men tạt ao giá bao nhiêu em', msgId: '1', ts: t - 45 * 60e3 }); await bot('msg', { sale: 'an', uid: 'u2', zname: 'Hoa Pet Lành', self: 0, text: 'họp nhé chị ơi', msgId: '2', ts: t - 40 * 60e3 });
  let j = await crm('a', 'zs_mine'); assert.equal(j.list.length, 1); assert.equal(j.list[0].name, 'Anh Tùng'); assert.ok(j.list[0].wait && j.list[0].mins >= 44); assert.equal(j.list[0].tag.k, 'lead'); assert.ok(!/ưu đãi/.test(j.list[0].tag.do));
  const v = await crm('q', 'zs_view'); assert.equal(v.perSale[0].waiting, 1); assert.equal(v.keyCrm, true); assert.ok(!JSON.stringify(v).includes('Men tạt ao')); assert.equal((await crm('q', 'zs_thread', { sale: 'an', uid: 'u1' })).ok, false); assert.equal((await crm('s', 'zs_thread', { sale: 'an', uid: 'u1' })).ok, false);
  assert.equal((await crm('a', 'zs_ai', { uid: 'u1' })).ok, false); const o = await crm('a', 'zs_order', { uid: 'u1' }); assert.ok(o.ok); assert.equal(o.phone, '0123010001');
  await bot('msg', { sale: 'an', uid: 'u1', self: 1, text: 'Dạ em gửi anh giá ạ', msgId: '3', ts: t }); j = await crm('a', 'zs_mine'); assert.equal(j.list[0].wait, false);
}
{ // 4. Zalo mở ở nơi khác: dừng hẳn, không vào lại; sale bấm nối thì mới xin lại
  await bot('gone', { sale: 'an', reason: 'dup' }); assert.deepEqual((await bot('poll', { sales: [] })).want, []); let j = await crm('a', 'zs_mine'); assert.equal(j.on, false); assert.ok(j.dup);
  await crm('a', 'zs_self', { op: 'connect', agree: 1 }); assert.equal((await crm('a', 'zs_qr', { sale: 'an' })).on, false); assert.equal((await bot('poll', { sales: [] })).want.length, 1); j = await crm('a', 'zs_mine'); assert.ok(!j.dup);
}
{ // 4b. Quản lý (CRM Việt An) tự nối Zalo của mình, đọc đúng tin của mình, không đọc được tin của sale; Thực Dưỡng Lành thì quản lý vẫn chỉ xem con số
  assert.ok((await crm('q', 'zs_self', { op: 'connect', agree: 1 })).ok); assert.ok((await bot('poll', { sales: [] })).want.some(w => w.sale === 'quan')); await bot('qr', { sale: 'quan', img: 'data:image/png;base64,BBBB' }); assert.match((await crm('q', 'zs_qr', { sale: 'quan' })).qr, /^data:image/);
  await bot('connected', { sale: 'quan', name: 'Quân VA', uid: '2' }); await bot('poll', { sales: [{ sale: 'quan', name: 'Quân VA', uid: '2' }] });
  await bot('msg', { sale: 'quan', uid: 'k1', zname: 'Bác Tư', phone: '0123010002', self: 0, text: 'Cho bác hỏi men ủ phân', msgId: '9', ts: Date.now() - 20 * 60e3 });
  const j = await crm('q', 'zs_mine'); assert.ok(j.on); assert.equal(j.list.length, 1); assert.ok(j.list[0].wait); assert.match(JSON.stringify((await crm('q', 'zs_thread', { sale: '', uid: 'k1' })).msgs), /men ủ phân/);
  assert.equal((await crm('q', 'zs_thread', { sale: 'an', uid: 'u1' })).ok, false); assert.ok(!JSON.stringify(await crm('q', 'zs_thread', { phone: '0123010001' })).includes('Men tạt ao')); assert.equal((await crm('q', 'zs_link', { sale: 'an', uid: 'u1', phone: '0123010009' })).ok, false); assert.equal((await crm('q', 'zs_private', { sale: 'an', uid: 'u1' })).ok, false);
  assert.ok((await crm('q', 'zs_order', { uid: 'k1' })).ok); assert.ok((await crm('q', 'zs_view')).ok, 'vẫn xem được con số cả nhóm'); assert.equal((await crm('s', 'zs_thread', { sale: 'quan', uid: 'k1' })).ok, false, 'Quản trị không đọc'); assert.equal((await crm('a', 'zs_thread', { uid: 'k1' })).msgs.length, 0);
  for (const a of ['zs_thread', 'zs_order', 'zs_link']) assert.equal((await crm('q', a, { uid: 'k1', phone: '0123010002' }, TDL)).ok, false, a);
}
{ // 5. dọn tin quá 12 tháng vẫn chạy khi lịch chung của công ty chưa bật; Thực Dưỡng Lành dùng khoá chung như cũ
  const src = readFileSync(ROOT + '/api/src/cron.js', 'utf8'); assert.match(src, /ZS_KEY_CRM && on\('zalo-sale'\)/);
  assert.ok((await bot('poll', { sales: [] }, 'khoa-chung', TDL)).ok); assert.equal((await bot('poll', {}, KEY, TDL)).error, 'key');
  const b = JSON.parse(readFileSync(ROOT + '/brands/vietan.json', 'utf8')); assert.ok(!b.off.includes('zalo-sale') && b.off.includes('zalo-ai')); assert.ok(b.cfg.zalo_sale.hoi.includes('{kia}'));
}
console.log('✅ Quét QR nối Zalo CRM Việt An: đạt');
