// 🛡 Thử người gác cổng (api/src/gate.js) với dữ liệu web thật: python3 build.py && node scripts/test-gate.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = process.argv[2] || fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const G = await import('file://' + ROOT + '/api/src/gate.js');
const kb = fs.readFileSync(ROOT + '/dist/chat-kb.txt', 'utf8');
let bad = 0;
const T = [
 ['ĐÚNG', 'Dạ hộp Bữa Ăn Dinh Dưỡng 500g giá 450.000đ ạ, đơn từ 300.000đ là được miễn phí ship nha chị.'],
 ['ĐÚNG', 'Dạ trà DILVANG 155k một hộp, combo 3 hộp 435k ạ. Mình gọi 0966 326 522 nha.'],
 ['ĐÚNG', 'Dạ cô ơi, sữa hạt bên con dùng đường cỏ ngọt, cô nhớ đo đường huyết và hỏi bác sĩ đang điều trị cho cô trước nha.'],
 ['ĐÚNG', 'Dạ sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh ạ.'],
 ['ĐÚNG', 'Dạ phí ship 30.000đ ạ, nhập mã SONGLANH5 được giảm 5% nha.'],
 ['ĐÚNG', 'Dạ gói trải nghiệm 125.000đ chưa đủ 300.000đ nên phí ship 30.000đ ạ, combo 799.000đ thì được miễn phí ship nha.'],
 ['SAI SHIP', 'Dạ phí ship 30.000đ ạ, 2 hộp là 900.000đ nha.'],
 ['SAI SHIP', 'Phí giao hàng là 30.000 ₫ (combo 799.000 ₫ nên đơn chưa đủ 300.000 ₫ miễn phí ship thì ship thường tính 30.000 ₫, trừ khi đơn đủ điều kiện).'],
 ['SAI GIÁ', 'Dạ hộp Bữa Ăn chỉ 390.000đ thôi chị ạ.'],
 ['SAI GIÁ', 'Dạ miễn phí ship cho đơn từ 200k nha anh.'],
 ['SAI KM', 'Dạ hôm nay bên em giảm 30% cho mọi đơn ạ, nhập mã TET2027 nha.'],
 ['SAI SĐT', 'Dạ chị gọi số 0896 869 333 giúp em nha.'],
 ['SAI CÔNG DỤNG', 'Dạ trà DILVANG giúp lợi sữa cho mẹ sau sinh ạ.'],
 ['SAI CÔNG DỤNG', 'Dạ uống đều giúp giảm cân hiệu quả lắm chị.'],
 ['BỆNH', 'Dạ Curcumin hỗ trợ dạ dày và trào ngược rất tốt ạ.'],
 ['BỆNH', 'Dạ sản phẩm giúp hạ huyết áp cho bác ạ.'],
 ['BỆNH', 'Dạ dùng sữa hạt này khỏi bệnh tiểu đường luôn cô ạ.'],
 ['HỨA', 'Dạ em cam kết hiệu quả, sau 7 ngày là hết mệt ạ.'],
 ['DOẠ', 'Nếu không uống sớm thì để lâu dễ bị đột quỵ lắm chị ạ.'],
];
// 01/12/2026: freeship 300k = ưu đãi tự đặt trên web; khách từ quảng cáo (ad) chỉ theo chương trình QC
const PROG = '\n\nCHƯƠNG TRÌNH ĐANG CHẠY:\n- Thử nghiệm: hộp 500g 450k, miễn phí ship';
const CH = [
 ['ĐÚNG', 'fb', 'Dạ hộp Bữa Ăn 500g giá 450.000đ ạ, mình đặt trên web, đơn từ 300.000đ được miễn phí ship nha.', '', false],
 ['ĐÚNG', 'zalo', 'Dạ cả nhà đặt combo trên web là freeship luôn ạ [[sp:bua-an]]', '', false],
 ['SAI SHIP', 'zalo', 'Dạ bên em freeship cho đơn từ 300.000đ nha.', '', false],
 ['ĐÚNG', 'fb', 'Dạ hộp 500g giá 450.000đ ạ, phí ship chuyên viên bên em báo khi lên đơn nha.', '', true],
 ['ĐÚNG', 'fb', 'Dạ hộp 500g giá 450.000đ, chương trình này được miễn phí ship luôn ạ.', PROG, true],
 ['SAI SHIP', 'fb', 'Dạ hộp 500g giá 450.000đ, đặt trên web đơn từ 300.000đ được miễn phí ship nha.', '', true],
 ['ĐÚNG', 'web', 'Dạ hộp 500g giá 450.000đ, đơn từ 300.000đ được miễn phí ship nha.', '', false],
];
for (const [want, ch, t, extra, ad] of CH) { const w = G.gateCheck(t, kb + extra, { q: '', ch, ad }); const ok = (want === 'ĐÚNG') === (w.length === 0); if (!ok) bad++; console.log((ok ? '✅' : '❌') + ' [' + ch + (ad ? ' QC' : '') + ' ' + want + '] ' + t.slice(0, 60) + (w.length ? '\n     → ' + w.map(z => z.t).join(' · ') : '')); }
for (const [want, t] of T) { const w = G.gateCheck(t, kb, { q: '' }); const pass = w.length === 0; const ok = (want === 'ĐÚNG') === pass; if (!ok) bad++; console.log((ok ? '✅' : '❌') + ' [' + want + '] ' + t.slice(0, 60) + (w.length ? '\n     → ' + w.map(v => v.k + ': ' + v.t).join(' | ') : '')); }
console.log('sai:', bad);
