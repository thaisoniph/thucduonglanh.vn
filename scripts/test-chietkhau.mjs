// Kiểm bậc chiết khấu theo số kg trên form lên đơn CRM Việt An (crm/app.js qdOf, qdLow). Bậc ở đây là BỊA, bậc thật chỉ nằm trong CRM. Chạy: node scripts/test-chietkhau.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../crm/app.js', import.meta.url), 'utf8');
const cfg = JSON.parse(readFileSync(new URL('../brands/vietan.json', import.meta.url), 'utf8')).cfg;
function fn(name) {
  const i = src.indexOf('    function ' + name + '('); assert.ok(i >= 0, 'không thấy hàm ' + name);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1); }
}
const make = d => new Function('S', 'money', [fn('qdOf'), fn('qdLow'), 'return { qdOf, qdLow };'].join('\n'))({ d }, n => n + 'đ');
const V = make({ bacCk: [[25, 8], [100, 15]] }), kg1 = q => [{ name: 'Bacillus subtilis', variant: '1 kg (chia lẻ)', qty: q, price: 230000 }], bao = q => [{ name: 'Bacillus amyloliquefaciens', variant: 'Bao (25 kg)', qty: q, price: 5750000 }];
for (const [ls, kg, pct] of [[kg1(10), 10, 0], [kg1(24), 24, 0], [bao(1), 25, 8], [kg1(99), 99, 8], [bao(4), 100, 15], [bao(20), 500, 15]]) {
  const r = V.qdOf(ls); assert.deepStrictEqual([r.kg, r.pct], [kg, pct], kg + ' kg phải giảm ' + pct + '%');
}
const q = V.qdOf(bao(4)), want = 19550000;
assert.equal(V.qdLow(q, want, want), '', 'đúng mức thì không nhắc');
assert.match(V.qdLow(q, want, 17000000), /quản lý duyệt/);
assert.equal(make({}).qdOf(kg1(100)), null, 'CRM Thực Dưỡng Lành không có bảng này');
assert.ok(!('qty_discount' in cfg) && !('web_qty_discount' in cfg), 'mức chiết khấu không được ghi vào repo công khai');
const web = readFileSync(new URL("../vietan-web/src/render.js", import.meta.url), "utf8") + readFileSync(new URL("../vietan-web/data/products.json", import.meta.url), "utf8");
assert.ok(!/qty_discount|TIERS/.test(web), 'web chỉ công khai giá lẻ, không đọc bảng chiết khấu');
assert.ok(!/CFG\.qty_discount/.test(src), 'giao diện CRM chỉ lấy bậc từ máy chủ sau khi đăng nhập');
console.log('OK chiết khấu theo số kg');
