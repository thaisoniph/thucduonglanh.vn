// 📈 Thử lượt vào web 7 ngày (api/src/webtuan.js, cfweb.js cfWeek, /dmts-so web). node scripts/test-webtuan.mjs: D1 giả, Cloudflare giả, không gọi mạng thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const raw = new DatabaseSync(':memory:');
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; },
  async batch(l) { const out = []; for (const s of l) out.push(await s.run()); return out; }, async exec(q) { raw.exec(q); } };
raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8'));
const { cfWeek, crmCfToken, cfPart } = await import('file://' + ROOT + '/api/src/cfweb.js');
const { wkSum, wkTip, wkCmp, refName } = await import('file://' + ROOT + '/api/src/webtuan.js');
const { dmtsSo } = await import('file://' + ROOT + '/api/src/dmtsso.js');
const NOW = Date.UTC(2026, 11, 24, 5), H = 3600e3, DAY = 24 * H, x = { env: { DMTS_SO_KEY: 'khoa-thu-123' }, db: DB };

// Cloudflare giả: mỗi dòng = 1 giờ của 1 tên miền; lọc đúng siteTag, tên miền, khoảng giờ như câu hỏi gửi lên
let ROWS = [], MODE = '', Q = [];
const add = (tag, host, at, visits, ref = '', path = '/') => ROWS.push({ tag, host, at, visits, ref, path });
globalThis.fetch = async (u, o) => {
  assert.ok(/^https:\/\/api\.cloudflare\.com\//.test(u), 'gọi mạng lạ ' + u); const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
  if (/tokens\/verify/.test(u)) return J({ success: true, result: { status: 'active' } });
  if (/\/accounts\?/.test(u)) return J({ success: true, result: [{ id: 'a'.repeat(32), name: 'x' }] });
  if (MODE === 'chan') return J({ errors: [{ message: 'not authorized for that account' }] });
  if (MODE === 'treo') return new Promise(() => {});
  const q = JSON.parse(o.body).query, acc = {}; Q.push(q);
  for (const m of q.matchAll(/(\w+): rumPageloadEventsAdaptiveGroups\(filter: \{(.*?)\}(.*?)\) \{ (dimensions \{ ([^}]*) \} )?/g)) {
    const f = m[2], tag = (/siteTag: "(\w+)"/.exec(f) || [])[1], hosts = JSON.parse((/requestHost_in: (\[[^\]]*\])/.exec(f) || [])[1] || 'null'), a = Date.parse(/datetime_geq: "([^"]+)"/.exec(f)[1]), b = Date.parse(/datetime_lt: "([^"]+)"/.exec(f)[1]), dims = (m[5] || '').trim().split(/\s+/).filter(Boolean), g = {};
    for (const r of ROWS) { if (tag && r.tag !== tag || hosts && !hosts.includes(r.host) || r.at < a || r.at >= b) continue; const d = { siteTag: r.tag, requestHost: r.host, refererHost: r.ref, requestPath: r.path, datetimeHour: new Date(r.at).toISOString() }, k = dims.map(z => d[z]).join('|'); (g[k] = g[k] || { dimensions: Object.fromEntries(dims.map(z => [z, d[z]])), sum: { visits: 0 }, count: 0 }); g[k].sum.visits += r.visits; g[k].count += r.visits * 2; }
    acc[m[1]] = Object.values(g).sort((p, z) => z.sum.visits - p.sum.visits);
  }
  return J({ data: { viewer: { accounts: [acc] } } });
};
const W = 'thucduonglanh.vn', T0 = Date.UTC(2026, 11, 23, 17); // 0h 24/12 giờ VN
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

eq(await cfWeek(x, false, NOW), { off: 1 }, 'chưa dán mã → chưa nối, không báo 0');
for (let i = 1; i <= 28; i++) { add('web', W, T0 - i * DAY + 12 * H, i <= 7 ? 10 : 20, i % 2 ? 'www.facebook.com' : ''); add('crm', 'crm.' + W, T0 - i * DAY + 12 * H, 500); add('web', 'crm.' + W, T0 - i * DAY + 12 * H, 300); }
add('web', W, T0 + 2 * H, 999); // hôm nay chưa hết ngày
eq((await crmCfToken(x, { level: 3 }, { cfToken: 'x'.repeat(40) })).ok, true);
eq(JSON.parse(raw.prepare("SELECT v FROM kv WHERE k='cf_wa'").get().v).site, 'web', 'chọn site của web bán hàng, không chọn CRM dù CRM nhiều lượt hơn');
eq((await crmCfToken(x, { level: 2 }, { cfToken: 'x'.repeat(40) })).ok, false, 'chỉ Quản trị');
const lead = (t, ch) => raw.prepare('INSERT INTO leads (id, time, channel) VALUES (?, ?, ?)').run('l' + t + ch, t, ch), ord = (id, t, st, src = '') => raw.prepare('INSERT INTO orders (id, time, status, source) VALUES (?, ?, ?, ?)').run(id, t, st, src);
lead(T0 - 2 * DAY, 'Form website'); lead(T0 - 3 * DAY, 'Chatbot (Website)'); lead(T0 - 3 * DAY, 'Facebook'); lead(T0 - 9 * DAY, 'Form website'); lead(T0 + H, 'Form website');
ord('TDL2612200001', T0 - 4 * DAY, 'Mới', 'facebook / social'); ord('TDL2612200002', T0 - 4 * DAY, 'Huỷ'); ord('S1', T0 - 4 * DAY, 'Mới', 'Nhập tay'); ord('TDL2612100001', T0 - 10 * DAY, 'Đã giao');
const w0 = await cfWeek(x, true, NOW); eq([w0.v, w0.p, w0.tu], [70, null, '2026-12-31'], 'vừa nối: tuần trước chỉ có số ước tính → chưa so, ghi rõ ngày so được'); eq([w0.lh, w0.lhP], [3, 2], 'khách để lại số thì vẫn so được');
raw.exec("DELETE FROM kv WHERE k='cfwk_ngay'"); await cfWeek(x, true, NOW - 7 * DAY); // tuần trước đã tự lưu
const w = await cfWeek(x, true, NOW); eq(Object.keys(JSON.parse(raw.prepare("SELECT v FROM kv WHERE k='cfwk_ngay'").get().v)).length, 14, 'lưu đủ 14 ngày');
eq([w.v, w.p, w.from, w.to], [70, 140, '2026-12-17', '2026-12-23'], '7 ngày trọn, không lẫn CRM, không tính hôm nay'); eq([w.lh, w.don, w.lhP, w.donP], [3, 1, 2, 1], 'khách để lại số + đơn web, bỏ huỷ, bỏ nhập tay');
eq(w.d14.length, 14); ok(/Giảm nhiều nhất ở nguồn/.test(w.tip), w.tip); ok(Q.every(q => !/rumPage/.test(q) || /requestHost_in/.test(q)), 'câu nào cũng lọc tên miền');
ROWS = []; eq((await cfWeek(x, false, NOW)).v, 70, 'mở lại dùng bản lưu tạm'); eq((await cfWeek(x, true, NOW)).v, 70, 'ngày đã lưu thì giữ dù Cloudflare trống'); raw.exec("DELETE FROM kv WHERE k='cfwk_ngay'"); eq((await cfWeek(x, true, NOW)).none, 1, 'Cloudflare trống → chưa đo được, không phải 0');
MODE = 'chan'; ok(/Account Analytics/.test((await cfWeek(x, true, NOW)).err)); 
MODE = ''; const p = await cfPart(x, { from: '2026-12-01', to: '2026-12-24', pf: '2026-11-01', pt: '2026-11-24', fresh: 1 }, '2026-12-24'); ok(p.cf && p.wk);
// /dmts-so: Cloudflare treo thì doanh số vẫn ra, web báo đang lấy
MODE = 'treo'; raw.exec("DELETE FROM kv WHERE k='cfwk2'"); const t = Date.now(), r = await (await dmtsSo(x, new Request('https://a.test/dmts-so', { headers: { authorization: 'Bearer khoa-thu-123' } }), NOW)).json();
ok(r.ok && r.month.n >= 1); eq(r.web, { cho: 1 }); ok(Date.now() - t < 4000);

// tóm tắt: web mới đo chưa đủ 2 tuần → không so; số ít → nói chênh, không nói %
const day = (i, v, r = {}) => [new Date(T0 - i * DAY + 8 * H).toISOString().slice(0, 10), [v, v * 2, r]], S = (days, o) => wkSum({ kho: Object.fromEntries(days), since: days.map(z => z[0]).sort()[0], pages: [['/', 60], ['/a/', 9]] }, Object.assign({ hosts: [W], now: NOW }, o));
const mv = S([1, 2, 3, 4, 5].map(i => day(i, 12, i === 1 ? { '': 30, 'www.facebook.com': 40, 'm.facebook.com': 5, ['crm.' + W]: 9 } : {})), { lh: 0, lhP: 0 }); eq([mv.v, mv.p, mv.lhP, mv.since, mv.tu], [60, null, null, '2026-12-19', '2027-01-02']); ok(mv.d14[0][1] === null, 'ngày chưa đo để trống'); ok(/chưa ai để lại số/.test(mv.tip));
eq(mv.ref[0], ['Facebook', 45, 0]); ok(!mv.ref.some(r => /mình/.test(r[0])), 'không tính trang của mình');
eq(wkCmp(8, 5).txt, '+3 lượt'); eq(wkCmp(80, 100).txt, '20%'); eq(wkCmp(5, null), null); eq(wkCmp(3, 3).txt, 'bằng tuần trước');
ok(/Còn ít người vào/.test(wkTip({ v: 10, p: 5, lh: 0 }))); ok(/Tăng nhờ nguồn Google \(\+60/.test(wkTip({ v: 200, p: 140, lh: 4, lhP: 3, ref: [['Google', 100, 40]], pages: [] }))); ok(/giảm từ 10 xuống 3/.test(wkTip({ v: 200, p: 195, lh: 3, lhP: 10, ref: [], pages: [] }))); ok(/Đang đều/.test(wkTip({ v: 200, p: 195, lh: 9, lhP: 10, ref: [], pages: [['/x/', 3]] })));
eq(refName('l.facebook.com'), 'Facebook'); eq(refName('gemini.google.com'), 'trợ lý AI');
console.log('✅ test-webtuan: ' + n + ' kiểm tra đạt'); process.exit(0);
