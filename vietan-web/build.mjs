// Gom tệp tĩnh của vietanbio.vn vào vietan-web/dist (ảnh, CSS, JS, trang /admin). Trang web không dựng sẵn nữa: src/worker.js dựng khi khách mở.
// Chạy: node vietan-web/build.mjs → in ra số bản (dùng cho --var ASSET_V).
import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const H = fileURLToPath(new URL('.', import.meta.url)), R = H + '../', O = H + 'dist/', md = L => createHash('md5').update(Buffer.concat(L.map(f => readFileSync(f)))).digest('hex').slice(0, 8);
rmSync(O, { recursive: true, force: true }); mkdirSync(O, { recursive: true });
cpSync(H + 'assets', O + 'assets', { recursive: true });
cpSync(R + 'assets/js/le-hoi.js', O + 'assets/le-hoi.js'); // 🎄 hiệu ứng ngày lễ, dùng chung file với thucduonglanh.vn
for (const n of ['dilvang-tdl-lam-viec-nha-may', 'dilvang-doi-che-vang']) cpSync(`${R}assets/uploads/cau-chuyen/${n}.webp`, `${O}assets/${n}.webp`); // ảnh câu chuyện, dùng chung với thucduonglanh.vn
cpSync(H + 'admin', O + 'admin', { recursive: true });
writeFileSync(O + 'admin/index.html', readFileSync(H + 'admin/index.html', 'utf8').replaceAll('__V__', md([H + 'admin/app.js', H + 'admin/app.css'])));
// /admin chỉ chạy mã của chính nó, không cho trang khác nhúng, không vào Google. Khung xem trước cũng theo luật này nên không chạy mã nào.
writeFileSync(O + '_headers', `/admin/*\n  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\n  X-Robots-Tag: noindex\n  Referrer-Policy: same-origin\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n`);
if (process.env.XEMTHU) { // bản xem thử có thêm /thu/: giao diện quản trị chạy hoàn toàn trong trình duyệt, không lưu gì lên máy chủ
  cpSync(H + 'thu/index.html', O + 'thu/index.html'); for (const f of ['vietan-web/src', 'vietan-web/data', 'vietan-web/thu/gia.js', 'brands/vietan.json']) cpSync(R + f, `${O}thu/w/${f}`, { recursive: true });
}
console.log(md([H + 'assets/style.css', H + 'assets/main.js', R + 'assets/js/le-hoi.js']));
