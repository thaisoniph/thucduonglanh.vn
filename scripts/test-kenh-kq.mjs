// Kiểm nút 🛒 Bán được hàng không? của Kênh mẫu (op kq). Chạy: node scripts/test-kenh-kq.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { crmKenh } from '../api/src/yt.js';
const sq = new DatabaseSync(':memory:'); sq.exec('CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)');
const st = (q, a) => ({ first: async () => sq.prepare(q).get(...a) ?? null, run: async () => sq.prepare(q).run(...a), all: async () => ({ results: sq.prepare(q).all(...a) }) });
const db = { prepare: q => ({ bind: (...a) => st(q, a), ...st(q, []) }) };
const x = { db, env: {} }, u = { level: 3, name: 'Thử' }, log = async () => {};
let r = await crmKenh(x, u, { op: 'add', u: 'https://www.tiktok.com/@kenhmau' }, log); assert.ok(r.ok, r.error);
const id = r.kenh.list[0].id;
r = await crmKenh(x, u, { op: 'kq', id, kq: 'ban' }, log); assert.equal(r.kenh.list[0].kq, 'ban');
r = await crmKenh(x, u, { op: 'kq', id, kq: 'ban' }, log); assert.equal(r.kenh.list[0].kq, '', 'bấm lại = bỏ chọn');
r = await crmKenh(x, u, { op: 'kq', id, kq: 'xau' }, log); assert.equal(r.kenh.list[0].kq, '', 'giá trị lạ không lưu');
r = await crmKenh(x, u, { op: 'kq', id: 999, kq: 'ban' }, log); assert.equal(r.ok, false);
r = await crmKenh(x, { level: 1, role: 'Sale' }, { op: 'kq', id, kq: 'ban' }, log); assert.equal(r.ok, false, 'sale không sửa được');
console.log('✅ Kênh mẫu: kết quả bán hàng OK');
