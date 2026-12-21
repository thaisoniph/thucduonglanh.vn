// Kiểm nút 📤 File J&T (crm/app.js openJt / jtBuild, 21/12/2026): lấy các hàm trong app.js, giả vài đơn, tạo file từ data/jt-mau.xlsx.
// Chạy: node scripts/test-jt.mjs [file ra .xlsx] → in các dòng, ghi file để mở thử bằng Excel / tải lên J&T.
import assert from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(new URL('../crm/app.js', import.meta.url), 'utf8');
function fn(name) { // cắt "function name(...) {...}" theo dấu ngoặc
  const i = src.indexOf('  function ' + name + '('); assert.ok(i >= 0, 'không thấy hàm ' + name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1); }
}
function vr(name) { const m = src.match(new RegExp('^  var ' + name + ' = .*$', 'm')); assert.ok(m, 'không thấy biến ' + name); return m[0]; }
const code = [vr('CARRIERS'), vr('NOTE_DEFAULT'), vr('JT_SVC'), vr('JT_DEF'), vr('JT_ST'),
  ...['esc', 'pad', 'vnDate', 'money', 'moneyShort', 'norm', 'normPhone', 'isBank', 'guessCarrier', 'carrierOf', 'fullAddr', 'parseItems', 'itemNames', 'noteShort', 'zipDir', 'zipText',
    'jtCfg', 'jtKg', 'jtProd', 'jtW', 'jtCod', 'jtVals', 'jtChk', 'jtX', 'jtCrc', 'jtPack', 'jtRaw', 'jtBuild'].map(fn),
  'return { jtCfg, jtKg, jtW, jtVals, jtChk, jtBuild, zipDir, zipText };'].join('\n');
const store = {}; globalThis.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } };
const CFG = { jt_export: { svc: 'EXPRESS', pay: 'Người gửi cuối tháng trả phí', post: 'Không', part: 'Có', addr: 'old', pack: 7 } };
const T = new Function('CFG', code)(CFG);
const D = Date.UTC(2026, 11, 21, 3);
const O = [ // đơn bịa, số điện thoại 0123… không còn dùng ở VN
  { id: 'Linh211226-01', name: 'Nguyễn Văn Thử', phone: '0123456781', address: 'Thôn 3, xã Ea Tu', ward: 'Phường Buôn Ma Thuột', province: 'Đắk Lắk', addrOld: 'Thôn 3, xã Ea Tu, TP Buôn Ma Thuột, Đắk Lắk', items: 'Bacillus subtilis (1 kg (chia lẻ)) x5 = 1.150.000 ₫\nSaccharomyces cerevisiae (nấm men sống) (1 kg (chia lẻ)) x5 = 1.150.000 ₫', ship: 'Subtilis 1kg x5, Saccharomyces 1kg x5', total: 2300000, payment: 'COD', status: 'Đã xác nhận', note: 'Gọi trước khi giao', time: D },
  { id: 'Linh211226-02', name: 'Trại heo Thử & Con', phone: '+84 123 456 782', address: 'Ấp 2, xã Xuân Đông', province: 'Đồng Nai', items: 'Bacillus amyloliquefaciens (Bao (25 kg)) x2 = 8.050.000 ₫\n🎁 Beta-glucan 20% (1 kg (chia lẻ)) x1 = 0 ₫', total: 8050000, payment: 'Chuyển khoản', paid: 'Có', status: 'Đã xác nhận', note: 'Cho xem hàng, không thử', time: D },
  { id: 'Thu211226-03', name: 'Khách thiếu kg', phone: '0123456783', address: '12 Lê Lợi, Huế', items: 'Men xử lý ao (chai) x2 = 400.000 ₫', total: 400000, payment: 'COD', status: 'Mới', carrier: 'BEST Express', time: D }
];
const c = T.jtCfg();
assert.deepStrictEqual([c.svc, c.pay, c.post, c.part, c.addr, c.pack], ['EXPRESS', 'Người gửi cuối tháng trả phí', 'Không', 'Có', 'old', 7]);
assert.deepStrictEqual(T.jtKg(O[0]), { kg: 10, miss: false });
assert.equal(T.jtW(10, c), 10.7, '10 kg + 7% bao bì = 10,7 kg như file mẫu');
assert.deepStrictEqual(T.jtKg(O[1]), { kg: 51, miss: false }, 'quà cũng tính cân');
assert.equal(T.jtKg(O[2]).miss, true);
assert.equal(T.jtKg({ items: 'Trà (Hộp 500g) x3 = 1 ₫' }).kg, 1.5);
const W = O.map(o => T.jtW(T.jtKg(o).kg, c));
const rows = O.map((o, i) => T.jtVals(o, c, W[i], i + 1));
assert.deepStrictEqual(rows[0], [1, 'Nguyễn Văn Thử', '0123456781', 'Thôn 3, xã Ea Tu, TP Buôn Ma Thuột, Đắk Lắk', 'Linh211226-01', 'EXPRESS', 'Không', 'Người gửi cuối tháng trả phí', 'Subtilis 1kg x5, Saccharomyces 1kg x5', 'HÀNG HÓA', 10.7, '', '', '', 1, 2300000, '', 'Có', 'Gọi trước khi giao']);
assert.equal(rows[1][2], '0123456782'); assert.equal(rows[1][15], '', 'chuyển khoản → không thu hộ'); assert.equal(rows[1][18], '', 'ghi chú mặc định công ty không lặp lại');
assert.equal(rows[1][8], 'Bacillus amyloliquefaciens (Bao (25 kg)) x2, Beta-glucan 20% (1 kg (chia lẻ)) x1 (quà)');
assert.equal(rows[1][3], 'Ấp 2, xã Xuân Đông, Đồng Nai', 'không có địa chỉ cũ → dùng địa chỉ đang ghi');
assert.deepStrictEqual(T.jtChk(O[1], W[1]).bad, [], '54,6 kg vẫn dưới 70');
assert.deepStrictEqual(T.jtChk(O[2], W[2]).bad, ['gõ số kg']);
assert.deepStrictEqual(T.jtChk(O[2], 1).warn, ['đơn đang ghi hãng BEST Express', 'chưa xác nhận']);
assert.deepStrictEqual(T.jtChk(O[0], 80).bad, ['nặng hơn 70 kg: J&T không nhận 1 dòng, tách đơn']);
rows[2][10] = 1.2; // người dùng gõ tay
const blob = await T.jtBuild(new Uint8Array(readFileSync(new URL('../data/jt-mau.xlsx', import.meta.url))), rows);
const u8 = new Uint8Array(await blob.arrayBuffer());
const z = T.zipDir(u8), sh = await T.zipText(u8, z, 'xl/worksheets/sheet1.xml'), ss = await T.zipText(u8, z, 'xl/sharedStrings.xml');
assert.ok(sh.includes('<row r="16" spans="1:27"><c r="A16" s="19"><v>3</v></c>'), 'dòng 3 ở hàng 16');
assert.ok(sh.includes('<row r="17"'), 'các dòng trống sau vẫn giữ'); assert.equal((sh.match(/<row r="14"/g) || []).length, 1);
assert.ok(ss.includes('Trại heo Thử &amp; Con') && /uniqueCount="\d+"/.test(ss));
const out = process.argv[2]; if (out) { writeFileSync(out, u8); console.log('Đã ghi', out, u8.length, 'byte'); }
console.log(rows.map(r => r.join(' | ')).join('\n'));
console.log('✓ test-jt: ' + rows.length + ' đơn');
