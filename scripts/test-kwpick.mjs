// 🔑 Bài web lấy từ khoá: xoay vòng nhóm khách. Chạy: node scripts/test-kwpick.mjs (không gọi AI)
import assert from 'node:assert/strict';
const { kwPick } = await import('../api/src/insight.js');
const kw = (k, g, f = 'TOFU') => ({ k, g, f, used: '' });
const store = { bl_kw: { list: [kw('a1', 'ba-o-cu'), kw('a2', 'ba-o-cu'), kw('b1', 'van-phong'), kw('b2', 'van-phong'), kw('c1', 'an-chay'), kw('c2', 'an-chay', 'BOFU'), kw('off', 'me-bim')] },
  ins_bank: { groups: ['ba-o-cu', 'van-phong', 'an-chay', 'me-bim'].map(id => ({ id, name: id, on: id !== 'me-bim', tensions: ['muốn ↔ ngại'] })) },
  ins_log: [{ ch: 'web', g: 'ba-o-cu', at: 1 }, { ch: 'zalo', g: 'van-phong', at: 99 }] };
const x = { db: { prepare: () => ({ bind: k => ({ first: async () => store[k] ? { v: JSON.stringify(store[k]) } : null }) }) } };
const got = [];
for (let i = 0; i < 5; i++) { const v = await kwPick(x, 'TOFU'); got.push(v.k); store.bl_kw.list.find(y => y.k === v.k).used = 'x'; store.ins_log.push({ ch: 'web', g: v.g, at: 10 + i }); }
assert.deepEqual(got, ['b1', 'c1', 'a1', 'b2', 'a2']); // xoay nhóm, bỏ nhóm tắt, Zalo không tính
assert.equal((await kwPick(x, 'TOFU')).k, 'c2'); // hết đúng tầng → lấy tầng khác
store.bl_kw.list = []; assert.equal(await kwPick(x, 'TOFU'), null);
console.log('✅ từ khoá bài web xoay vòng nhóm khách');
