// 📣 Thử cổng Lành /pm/agent (api/src/phongai.js): Mac + VPS cùng nhận 1 việc → chỉ 1 máy làm. node scripts/test-phongai.mjs
// D1 giả bằng node:sqlite, không gọi dịch vụ thật.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const raw = new DatabaseSync(':memory:');
raw.exec(readFileSync(ROOT + '/api/schema.sql', 'utf8'));
const DB = { prepare(sql) { const st = raw.prepare(sql); let a = []; const o = { bind(...x) { a = x.map(v => v === undefined ? null : v); return o; },
  async all() { return { results: st.all(...a) }; }, async first() { return st.get(...a) || null; }, async run() { const r = st.run(...a); return { meta: { changes: r.changes } }; } }; return o; } };
globalThis.fetch = async u => { throw new Error('fetch thật bị chặn: ' + u); };
const { pmRoute, pmSchema } = await import(ROOT + '/api/src/phongai.js');
const x = { db: DB, env: { PM_AGENT_KEY: 'k1' } };
const call = async (body, key = 'k1') => { const r = await pmRoute(x, new Request('https://a/pm/agent', { method: 'POST', headers: { 'x-pm-key': key }, body: JSON.stringify(body) }), '/pm/agent'); return [r.status, await r.json()]; };

assert.equal((await call({ op: 'ping' }, 'sai'))[0], 401);
await pmSchema(DB);
raw.prepare("INSERT INTO pm_tasks (title, status, at) VALUES ('Việc thử', 'moi', ?)").run(Date.now());
const [, mac] = await call({ op: 'pull', host: 'Mac' }), [, vps] = await call({ op: 'pull', host: 'VPS' });
assert.equal(mac.tasks.length, 1); assert.equal(vps.tasks.length, 1); // cả 2 máy cùng thấy việc
const id = mac.tasks[0].id;
assert.deepEqual((await call({ op: 'update', id, status: 'dang', host: 'VPS' }))[1], { ok: true });          // VPS nhận trước
assert.deepEqual((await call({ op: 'update', id, status: 'dang', host: 'Mac' }))[1], { ok: true, taken: 1 }); // Mac bỏ qua
const t = raw.prepare('SELECT * FROM pm_tasks WHERE id = ?').get(id);
assert.equal(t.status, 'dang'); assert.match(t.hist, /VPS/); assert.doesNotMatch(t.hist, /Mac/);
assert.equal((await call({ op: 'pull', host: 'Mac' }))[1].tasks.length, 0); // đang làm thì không trả nữa
raw.prepare('UPDATE pm_tasks SET start_at = ? WHERE id = ?').run(Date.now() - 4 * 3600e3, id); // treo > 3 tiếng → nhận lại được
assert.deepEqual((await call({ op: 'update', id, status: 'dang', host: 'Mac' }))[1], { ok: true });
raw.prepare("UPDATE pm_tasks SET status = 'sua' WHERE id = ?").run(id); // anh bấm Sửa lại → nhận lại được
assert.deepEqual((await call({ op: 'update', id, status: 'dang', host: 'VPS' }))[1], { ok: true });
console.log('✅ test-phongai: 2 máy không nhận trùng việc');
