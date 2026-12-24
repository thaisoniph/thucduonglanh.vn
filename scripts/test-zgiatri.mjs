// Thử "bài nhóm Zalo nào cũng có 1 điều người đọc mang về" (zgiatri.js, zbot.js zWrite / zPlanMake / zValueMig) trên SQLite trong máy, AI giả. Không gọi dịch vụ thật.
// Chạy: node scripts/test-zgiatri.mjs (cần python3 build.py + thư viện @anthropic-ai/sdk). DUMP=<thư mục> → ghi câu lệnh thật của vài ngày ra file để đọc / đưa AI viết thử.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync } from 'node:fs';
const sq = new DatabaseSync(':memory:');
const DB = { prepare(sql) { return { _a: [], bind(...a) { this._a = a.map(v => v === undefined ? null : typeof v === 'boolean' ? Number(v) : v); return this; },
  async all() { return { results: sq.prepare(sql).all(...this._a) }; }, async first() { return sq.prepare(sql).get(...this._a) || null; }, async run() { const r = sq.prepare(sql).run(...this._a); return { meta: { changes: r.changes } }; } }; } };
sq.exec('CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER); CREATE TABLE orders (source TEXT, first_source TEXT, total INTEGER, status TEXT, time INTEGER); CREATE TABLE logs (rid INTEGER PRIMARY KEY, time INTEGER, by_name TEXT, what TEXT, ref TEXT, name TEXT, result TEXT, note TEXT)');
const KB = readFileSync(new URL('../dist/chat-kb.txt', import.meta.url), 'utf8'), calls = []; let fail = false;
const LONG = 'Nội dung mới. ' + 'một mẹo nhỏ dễ làm '.repeat(25).trim() + '.'; let short = 0;
const POST = 'CHỦ ĐỀ: Bài thử\nGIÁ TRỊ: Biết một mẹo nhỏ dễ làm\nNHÓM KHÁCH: x\nTENSION: a ↔ b\nSẢN PHẨM: không\nẢNH: không\n---\n' + LONG;
globalThis.fetch = async (url, init) => { url = String(url);
  if (url.includes('chat-kb.txt')) return new Response(KB);
  if (url.includes('anh-zalo.json')) return new Response('[]');
  if (url.includes('api.telegram.org')) return new Response('{"ok":true}');
  if (url.includes('anthropic.com')) { if (fail) return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"thử lỗi"}}', { status: 400, headers: { 'content-type': 'application/json' } });
    const b = JSON.parse(init.body); calls.push(b); return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: b.model, content: [{ type: 'text', text: b.messages[0].content.startsWith('Lập KẾ') ? '[]' : short-- > 0 ? POST.replace(LONG, 'Nói với cô chú hay trằn trọc: ghi ra giấy.') : POST }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { 'content-type': 'application/json' } }); }
  throw new Error('không gọi mạng ' + url); };
const ce = console.error; console.error = () => { };
const x = { db: DB, env: { DB, ANTHROPIC_API_KEY: 'x' }, later: () => { } };
const Z = await import('../api/src/zbot.js'), D = await import('../api/src/zday.js'), G = await import('../api/src/zgiatri.js'), { fmtDate } = await import('../api/src/lib.js'), { lunar } = await import('../api/src/lunar.js');
await Z.zbotSchema(DB);
const ok = (c, m) => { if (!c) { ce('❌', m); process.exitCode = 1; } else console.log('✅', m); };

// 1) mọi dịp lễ (TOFU / MOFU) trong 400 ngày đều có điều đáng biết; bài bán không kèm; mùng 1 / rằm liền nhau không lặp ý
const base = () => ({ f: 'TOFU', t: 'x' }), miss = new Set(), seen = {}; let nEv = 0;
for (let i = 0, d = '20261224'; i < 400; i++, d = D.addDay(d, 1)) for (const s of ['sang', 'toi']) {
  const t = D.dayTheme(d, s, base, [{ id: 'ngaydoi' }]), k = G.knowOf(t, lunar(d).m); if (!t.ev) continue; nEv++;
  if (t.f === 'BOFU') { if (k.length) miss.add('bài bán có kèm: ' + t.ev); continue; }
  if (!k.length && !t.moved) miss.add(t.evId + ':' + t.evO + ':' + s);
  const key = t.evId + t.evO + s; if (/^(mung1|ram)$/.test(t.evId)) { if (seen[key] && i - seen[key].i < 75 && k.some(v => seen[key].k.includes(v))) miss.add('lặp ' + key + ' ' + d); seen[key] = { i, k }; }
}
ok(!miss.size, nEv + ' bài theo dịp / 400 ngày đều có điều đáng biết' + (miss.size ? ': thiếu ' + [...miss].join(', ') : ''));
ok(Object.values(G.KNOW).flat().every(s => !/chữa|điều trị|khỏi bệnh|thanh lọc|giải độc|hạ huyết áp|—/.test(s)), 'điều đáng biết không có chữ cấm');

// 2) câu lệnh viết bài: ngày lễ có luật + điều đáng biết; ngày thường có luật, không có phần ngày lễ
const ask = async (d, s) => { calls.length = 0; await Z.zWrite(x, d, s, ''); return calls[0].messages[0].content; };
const noel = await ask('20271224', 'toi'), thuong = await ask('20270112', 'sang'), hoi = await ask('20270111', 'toi');
ok(/1 ĐIỀU MANG VỀ/.test(noel) && /Kinh Thánh không ghi/.test(noel) && /sự tích hoặc nguồn gốc/.test(noel) && /GIÁ TRỊ: </.test(noel), 'Giáng sinh: luật + sự tích + dòng GIÁ TRỊ');
ok(/1 ĐIỀU MANG VỀ/.test(thuong) && !/Hôm nay có dịp/.test(thuong) && !/ĐIỀU ĐÁNG BIẾT \(đã/.test(thuong), 'ngày thường: chỉ có luật chung');
ok(JSON.parse(sq.prepare("SELECT ins FROM zb_posts WHERE id = '20271224_toi'").get().ins).gt === 'Biết một mẹo nhỏ dễ làm', 'lưu điều người đọc nhận được');
ok(sq.prepare("SELECT text FROM zb_posts WHERE id = '20271224_toi'").get().text === LONG, 'dòng GIÁ TRỊ không lọt vào bài');
// chấm bằng 3 bài thật trợ lý viết 24/12/2026: 2 bài tối chưa đạt, 1 bài mẫu đạt
const pad = ' Cứ thong thả làm từng bước một thôi ạ, xong rồi mình kể lại cho cả nhóm cùng nghe nhé, em chờ tin của mọi người trong nhóm mình tối nay ạ.';
const M = (b, g) => G.valueMiss(b, g, false).join(' | ');
ok(/điều ghi ở GIÁ TRỊ/.test(M('Tối Chủ nhật rồi, nói với anh chị: cuối tuần có thời gian nấu, mời mọi người khoe mâm cơm tối nay và chúc cả nhà tuần mới bình an.' + pad, 'Biết cách làm canh rau ngót đơn giản cho bữa tối')), 'hứa một đằng viết một nẻo → chưa đạt');
ok(/chép lời dặn/.test(M('Tối Chủ nhật rồi, nói với anh chị: hôm nay nấu gì.' + pad, 'Biết cách làm canh rau ngót đơn giản')) && /quá ngắn/.test(M('Nói với cô chú hay trằn trọc: trước khi tắt đèn, thử ghi ba việc đang nghĩ ra giấy, để lại đó đến sáng mai nghĩ tiếp, đầu óc nhẹ hơn.', 'Biết cách ghi ba điều lo ra giấy trước ngủ')), 'chép lời dặn, quá ngắn → chưa đạt');
ok(M('Giáng sinh là ngày 25/12, sao phố xá lại rộn ràng từ tối 24 cô chú, anh chị nhỉ? Vì tối nay là lễ vọng, tức đêm trước ngày lễ chính, nên nhiều nơi đã quây quần từ lúc này rồi ạ.\n\nTối nay nhà mình pha một ấm trà gừng nhé: 3–4 lát gừng tươi, rót nước sôi, đậy nắp 5–10 phút.\n\nTối nay nhà mình quây quần được mấy người ạ?', 'Biết vì sao Giáng sinh là 25/12 mà nhiều nơi quây quần từ tối 24, và biết cách pha 1 ấm trà gừng cho cả nhà.') === '', 'bài mẫu Giáng sinh → đạt');
// bài ngắn, chép lời dặn → tự viết lại 1 lần; vẫn chưa đạt thì giữ bản đầu, không gọi mãi
short = 1; await ask('20270113', 'toi'); ok(calls.length === 2 && /Bài chưa đạt: quá ngắn.*chép lời dặn/.test(calls[1].messages[2].content) && sq.prepare("SELECT text FROM zb_posts WHERE id = '20270113_toi'").get().text === LONG, 'bài chưa đạt được viết lại 1 lần');
short = 9; await ask('20270114', 'toi'); ok(calls.length === 2, 'không gọi AI quá 2 lần / bài'); short = 0;
if (process.env.DUMP) for (const [d, s] of (process.env.DAYS || '20271224_toi,20261225_sang,20261227_sang,20261227_toi,20261228_toi,20261231_toi,20270101_sang').split(',').map(v => v.split('_'))) { sq.exec('DELETE FROM zb_posts'); await ask(d, s); const c = calls[0]; writeFileSync(process.env.DUMP + '/' + d + '_' + s + '.txt', c.system.map(b => b.text).join('\n\n') + '\n\n=====\n\n' + c.messages[0].content); }

// 3) soạn lại 1 lần bài AI đã viết sẵn: chừa bài hôm nay, bài đã duyệt, bài người sửa; AI lỗi thì giữ bài cũ
sq.exec('DELETE FROM zb_posts');
const T = fmtDate(Date.now(), 'yyyyMMdd'), d1 = D.addDay(T, 1), d2 = D.addDay(T, 2), ins = (id, st, by, ed) => sq.prepare("INSERT INTO zb_posts (id, day, slot, topic, text, status, by_name, ed_by, at_time) VALUES (?, ?, ?, 'cũ', 'bài cũ', ?, ?, ?, '')").run(id, ...id.split('_'), st, by, ed || '');
ins(T + '_toi', 'draft', 'AI'); ins(d1 + '_sang', 'draft', 'AI'); ins(d1 + '_toi', 'ok', 'Thủy'); ins(d2 + '_sang', 'draft', 'AI'); ins(d2 + '_toi', 'draft', 'AI'); ins(D.addDay(T, 3) + '_sang', 'draft', 'Thủy', 'Thủy');
const txt = id => sq.prepare('SELECT text FROM zb_posts WHERE id = ?').get(id).text;
fail = true; for (let i = 0; i < 2; i++) await Z.zValueMig(x); ok(txt(d1 + '_sang') === 'bài cũ', 'AI lỗi: bài cũ còn nguyên'); fail = false;
for (let i = 0; i < 4; i++) await Z.zValueMig(x);
ok([d1 + '_sang', d2 + '_sang', d2 + '_toi'].every(id => txt(id) === LONG), 'soạn lại đủ 3 bài AI chưa duyệt');
ok([T + '_toi', d1 + '_toi', D.addDay(T, 3) + '_sang'].every(id => txt(id) === 'bài cũ'), 'không đụng bài hôm nay, bài đã duyệt, bài người sửa');
ok(JSON.parse(sq.prepare('SELECT v FROM kv WHERE k = ?').get('zgt_bak2_' + d1 + '_sang').v).text === 'bài cũ' && sq.prepare("SELECT count(*) n FROM logs WHERE result LIKE 'Đọc duyệt%(1)'").get().n === 3 && sq.prepare('SELECT max(length(note)) n FROM logs').get().n <= 280, 'giữ bản cũ + ghi nhật ký');
ok(sq.prepare("SELECT count(*) n FROM logs WHERE result LIKE 'Đọc duyệt bỏ qua%'").get().n === 2, 'ghi rõ bài bỏ qua và lý do, 1 lần');
ok(await Z.zValueMig(x) === null, 'chỉ chạy 1 lần');

// 4) không bịa trải nghiệm / người quen; sửa 1 lần 3 bài
ok(/bịa trải nghiệm/.test(M('Mình thử nghiệm và thấy rằng sáng hôm sau nhẹ đầu.' + pad, 'x')) && /bịa trải nghiệm/.test(M('Em có một người quen tuần nào cũng ăn ngoài.' + pad, 'x')) && !/bịa trải nghiệm/.test(M('Em có một chị khách kể lại. Nhà mình có thói quen gì ạ? Em mời cô chú, anh chị.' + pad, 'x')), 'bắt được trải nghiệm bịa, không bắt nhầm cảm nhận khách');
sq.exec('DELETE FROM zb_posts');
const S25 = 'Chào cô chú, anh chị! Em có một người quen tuần nào cũng ăn trưa ngoài. Chị bảo thói quen nào cũng "đứt" vài lần, vì chỉ mất một phút.\n\n🙆 **Vươn vai 3 nhịp:** nằm ngửa, kéo dài người cho lưng kêu răng rắc, giữ vài giây rồi thả lỏng.\n\nHết.';
ins('20261225_sang', 'draft', 'AI'); ins('20261225_toi', 'draft', 'AI'); ins('20261227_toi', 'draft', 'AI', 'Thủy');
sq.prepare("UPDATE zb_posts SET text = ? WHERE id = '20261225_sang'").run(S25);
const now0 = Date.now; Date.now = () => Date.UTC(2026, 11, 24, 9);
await Z.zFix1(x); ok(!/người quen|răng rắc/.test(txt('20261225_sang')) && /Hết\.$/.test(txt('20261225_sang')) && /tờ giấy/.test(txt('20261225_toi')) && txt('20261227_toi') === 'bài cũ', 'sửa đúng đoạn, bài người đã sửa thì giữ');
ok(await Z.zFix1(x) === null, 'chỉ sửa 1 lần'); Date.now = now0;
ok(M(txt('20261225_toi'), 'Biết cách ghi ba việc đang nghĩ ra giấy trước khi tắt đèn') === '' && G.valueMiss(txt('20261225_sang'), 'Biết cách vươn vai 3 nhịp trên giường', false).every(v => /quá ngắn/.test(v)), 'bài sửa đạt bước tự kiểm');
console.log(process.exitCode ? 'CÓ LỖI' : 'Tất cả đều ổn');
