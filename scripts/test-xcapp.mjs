// Kiểm ⇄ chuyển CRM ngay trong ứng dụng (25/12/2026): bản CRM bên kia đặt ở thư mục con phải đủ tệp, không trỏ lẫn, dữ liệu trên máy của 2 công ty không chung ô.
// Chạy: python3 build.py && CRM_BRAND=vietan python3 build.py && node scripts/test-xcapp.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const ROOT = path.resolve(import.meta.dirname, '..'), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

// 1. app.js không gọi thẳng bộ nhớ trình duyệt (trừ xbStore và đoạn mã chạy trên trang Shopee): gọi thẳng là 2 công ty đè dữ liệu của nhau
rd('crm/app.js').split('\n').forEach((l, i) => { if (/var SAI_BMK/.test(l)) return; assert.ok(!/\b(localStorage|sessionStorage)\s*(\.\s*[a-zA-Z]+\s*[(=]|\[)/.test(l.replace(/\/\/.*$/, '')), 'crm/app.js dòng ' + (i + 1) + ': dùng LS / SS thay cho localStorage / sessionStorage'); });
assert.equal((rd('crm/app.js').match(/indexedDB\.open\(/g) || []).length, 1); assert.match(rd('crm/app.js'), /indexedDB\.open\(XB_DB,/);

// 2. xbStore: cùng 1 bộ nhớ máy, 3 bản không thấy dữ liệu của nhau; xoá sạch bản này không mất bản kia
const src = rd('crm/app.js'), a = src.indexOf('  var XB = '), part = src.slice(a, src.indexOf('\n', src.indexOf('  var LS = xbStore')));
function run(pathname, mem) {
  const st = new Proxy({}, { get: (_, k) => k === 'getItem' ? x => (x in mem ? mem[x] : null) : k === 'setItem' ? (x, v) => { mem[x] = String(v); } : k === 'removeItem' ? x => { delete mem[x]; } : undefined, ownKeys: () => Object.keys(mem), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
  return vm.runInNewContext('(function () {' + part + '; return { XB: XB, LS: LS, DB: XB_DB, xbStore: xbStore }; })()', { window: { localStorage: st, sessionStorage: st }, location: { pathname } });
}
const mem = {}, T = run('/', mem), V = run('/viet-an/', mem), D = run('/thuc-duong-lanh/index.html', mem);
assert.deepEqual([T.XB, V.XB, D.XB], ['', 'viet-an', 'thuc-duong-lanh']); assert.equal(new Set([T.DB, V.DB, D.DB]).size, 3); assert.equal(T.DB, 'crm-tdl', 'bản gốc giữ nguyên tên kho cũ để không ai phải tải lại');
T.LS.setItem('crm_token', 'tdl'); V.LS.setItem('crm_token', 'va'); assert.equal(mem.crm_token, 'tdl', 'bản gốc giữ nguyên tên ô cũ để không ai bị đăng xuất'); assert.equal(T.LS.getItem('crm_token'), 'tdl'); assert.equal(V.LS.getItem('crm_token'), 'va'); assert.equal(D.LS.getItem('crm_token'), null);
assert.equal(T.xbStore('localStorage', 'viet-an').getItem('crm_token'), 'va'); assert.equal(V.xbStore('localStorage', '').getItem('crm_token'), 'tdl');
T.LS.clear(); assert.equal(V.LS.getItem('crm_token'), 'va'); T.LS.setItem('x', '1'); V.LS.clear(); assert.deepEqual(mem, { x: '1' });

// 3. bản build: đủ tệp, đúng máy chủ, không còn link về gốc, không cài riêng được từ thư mục con
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]); }
for (const [out, dir, dom, host, name] of [['dist-crm', 'viet-an', 'vietanbio.vn', 'thucduonglanh.vn', 'Việt An'], ['dist-crm-vietan', 'thuc-duong-lanh', 'thucduonglanh.vn', 'vietanbio.vn', 'Thực Dưỡng Lành']]) {
  const sub = path.join(ROOT, out, dir); assert.ok(fs.existsSync(sub), 'chưa build ' + out + '/' + dir);
  const cfg = f => { const w = {}; vm.runInNewContext(rd(out, f), { window: w }); return w; }, main = cfg('crm-data.js'), inn = cfg(dir + '/crm-data.js');
  assert.equal(main.CRM_CONFIG.endpoint, 'https://api.' + host + '/api'); assert.equal(inn.CRM_CONFIG.endpoint, 'https://api.' + dom + '/api', 'bản trong thư mục con phải gọi máy chủ của công ty nó');
  assert.equal(main.CRM_XC.path, dir); assert.equal(main.CRM_XC.name, name); assert.equal(inn.CRM_XC.path, ''); assert.notEqual(main.CRM_XC.first, inn.CRM_XC.first, 'thứ tự 2 ô phải giống nhau ở cả 2 bản');
  const ix = rd(out, dir, 'index.html'); assert.ok(!/rel="manifest"/.test(ix)); assert.ok(ix.includes('CRM ' + name)); assert.ok(!fs.existsSync(path.join(sub, 'manifest.webmanifest')));
  for (const f of walk(sub).filter(f => /\.html$/.test(f))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    assert.ok(m[1].startsWith('/' + dir + '/'), path.relative(ROOT, f) + ' trỏ ra ngoài: ' + m[1]); const t = path.join(ROOT, out, m[1]); assert.ok(fs.existsSync(t), path.relative(ROOT, f) + ' trỏ tới tệp không có: ' + m[1]);
  }
  for (const m of rd(out, dir, 'app.js').matchAll(/["'](\/[a-z][a-z0-9-]*\.(?:js|json|png|webp|xlsx))/g)) assert.ok(false, dir + '/app.js còn ' + m[1]);
  const h = rd(out, '_headers'); assert.match(h, new RegExp("connect-src 'self' https://api\\." + dom.replace('.', '\\.') + ' https://api\\.' + host.replace('.', '\\.') + ' ')); assert.match(h, /frame-ancestors 'none'/); assert.match(h, /X-Frame-Options: DENY/); assert.ok(h.includes('/' + dir + '/crm-data.js\n  Cache-Control: no-cache'));
}
console.log('✅ xcapp: dữ liệu 2 công ty tách riêng trên máy, bản CRM trong thư mục con đủ tệp, đúng máy chủ, không trỏ lẫn');
