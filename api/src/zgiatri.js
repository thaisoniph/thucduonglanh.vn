/* ================================================================ 🎁 Bài nhóm Zalo nào cũng cho người đọc 1 điều mang về (24/12/2026, anh Sơn)
 * Lời anh: "phải trả lời được câu hỏi là người đọc sẽ nhận được cái giá trị gì từ cái bài viết đó, chứ không chỉ là những câu chúc thông thường …
 * có thêm một cái hiểu biết, một cái kiến thức hữu ích, một cách rất ngắn gọn để người ta đọc nhanh"; ngày lễ thì nói sự tích, nguồn gốc, ý nghĩa, việc nên làm.
 * Dùng ở zbot.js (zWrite viết bài, zPlanMake lập chủ đề). CHỈ bài nhóm Zalo: Fanpage dùng chung lịch zday.js nhưng không đọc file này.
 * KNOW = điều đáng biết từng dịp, đã đối chiếu nguồn 24/12/2026 (báo Nhân Dân, VOV, VTC News, VnExpress, history.com, National Geographic, Wikipedia…). Sửa / thêm thì kiểm chứng trước,
 * vì trợ lý được dặn chỉ kể đúng các ý này. Khoá: '<id dịp zday.js>' hoặc '<id>:<lệch ngày>:<sang|toi>' cho riêng 1 bài của dịp (ưu tiên hơn). Thử: node scripts/test-zgiatri.mjs */

export const VALUE_RULE = `# MỖI BÀI PHẢI CHO NGƯỜI ĐỌC 1 ĐIỀU MANG VỀ (bắt buộc, quan trọng hơn mọi gợi ý khác về chủ đề)
Trước khi viết, tự trả lời: "Đọc xong bài này, cô chú, anh chị BIẾT THÊM hoặc LÀM ĐƯỢC THÊM điều gì cụ thể?" Chưa trả lời được bằng 1 câu rõ ràng thì đổi góc viết.
- Điều mang về là 1 hiểu biết (nguồn gốc, sự tích, ý nghĩa, vì sao, cách phân biệt, cách chọn) hoặc 1 việc làm được ngay (mẹo, cách làm có bước, có lượng, có thời gian). Nói đủ để người đọc kể lại hoặc làm theo được, không nói chung chung kiểu "hãy sống chậm", "nhớ giữ sức khỏe", "ăn uống lành mạnh".
- KHÔNG viết bài chỉ gồm lời chúc, lời cảm ơn, lời hỏi thăm, câu mời chia sẻ. Khung hay kế hoạch ghi "lời chúc", "hỏi thăm", "suy ngẫm", "mời khoe ảnh", "câu hỏi tương tác" thì vẫn phải có điều mang về; lời chúc tối đa 1 câu ngắn, để cuối bài.
- Vào thẳng điều hay trong 1–2 câu đầu. 1 bài chỉ 1 điều chính (thêm tối đa 1 ý phụ), câu ngắn, đoạn 1–2 câu, đọc xong trong nửa phút.
- Viết thẳng cho người đọc: không chép lời dặn vào bài ("Nói với cô chú…:", "Người đọc là…"), không kể trợ lý tự làm, tự thử ("tối nay em sẽ thử", "mình thử nghiệm và thấy"), không bịa người quen ("em có một chị…").
- Đúng sự thật: chỉ nói điều chắc chắn đúng. Không chắc một chi tiết (năm, tên người, con số, công dụng) thì bỏ chi tiết đó.`;

export const DAY_RULE = `Hôm nay có dịp: phần chính của bài là 1 trong 3 hướng: (a) sự tích hoặc nguồn gốc của ngày này, (b) ý nghĩa của ngày, (c) 1–2 việc nên làm trong ngày. Chọn 1 hướng làm chính.
Chỉ dùng năm, tên người, sự tích có trong mục ĐIỀU ĐÁNG BIẾT, không tự thêm. Kể lại bằng lời đời thường, không chép nguyên câu. Sự tích dân gian thì nói rõ là "tương truyền", "tích xưa kể". Dịp của một tôn giáo: kể như nét văn hoá, tôn trọng, không giảng đạo, không so sánh các đạo, không khuyên cúng bái hay nói linh nghiệm.`;

const TRANG_TRON = 'Ngày rằm là lúc Trái Đất nằm giữa Mặt Trời và Mặt Trăng, nửa trăng quay về phía mình được chiếu sáng trọn vẹn nên thấy trăng tròn. Người xưa gọi là ngày "vọng".';
export const KNOW = {
  noel: ['Lễ Giáng sinh kỷ niệm ngày Chúa Giê-su ra đời theo niềm tin của người Công giáo, Tin Lành. Nay nhiều gia đình không theo đạo cũng coi đây là dịp sum họp và trao nhau món quà nhỏ.',
    'Kinh Thánh không ghi Chúa Giê-su sinh ngày nào. Ngày 25/12 được chọn về sau, ghi chép sớm nhất còn lại là ở Rome, năm 336.',
    'Tối 24/12 gọi là lễ vọng, tức đêm trước ngày lễ chính 25/12, nên nhiều nơi quây quần ngay từ tối nay.',
    'Tục trang trí cây thông trong nhà có từ nước Đức khoảng thế kỷ 16. Cây vẫn xanh giữa mùa đông nên được coi là hình ảnh của sức sống và hy vọng.',
    'Việc nên làm tối nay: cả nhà cất điện thoại trong bữa tối; gọi cho 1 người thân ở xa hoặc đang ở một mình; pha 1 ấm trà gừng (3–4 lát gừng tươi, nước sôi, đậy nắp 5–10 phút).'],
  'tetduong:-1:toi': ['Tên tháng Một trong tiếng Anh (January) gắn với Janus, vị thần La Mã coi sự khởi đầu và chuyển giao, thường được tạc có hai khuôn mặt: một nhìn lại phía sau, một nhìn về phía trước.',
    'Cách nhìn lại 1 năm trong 5 phút, viết 3 dòng ra giấy: 1 điều mình biết ơn, 1 điều mình học được, 1 thói quen muốn giữ sang năm mới. Cất tờ giấy, cuối năm sau mở ra đọc lại.'],
  tetduong: ['Ngày 1/1 được lấy làm ngày đầu năm từ khi La Mã dùng lịch Julius, năm 45 trước Công nguyên. Bộ lịch nhiều nước đang dùng hôm nay (lịch Gregory) có từ năm 1582 và giữ mốc này.',
    'Cách đặt mục tiêu dễ giữ: chọn 1 việc thật nhỏ và gắn vào việc ngày nào mình cũng làm, ví dụ đánh răng xong thì uống 1 ly nước ấm, ăn tối xong thì đi bộ 10 phút. Lỡ 1 hôm thì hôm sau làm tiếp, không bỏ luôn.'],
  'tet:-4:sang': ['Mẹo đi chợ Tết không thừa: ghi số bữa cả nhà thật sự ăn ở nhà trong 3 ngày Tết rồi mới tính lượng thức ăn; đồ tươi mua đủ 2–3 ngày vì nhiều chợ mở lại sớm.',
    'Mâm cỗ đỡ ngán: cứ 1 món chiên hoặc nhiều mỡ thì thêm 1 món rau luộc hoặc dưa góp.'],
  'tet:-1:sang': ['Tất niên: "tất" là xong, "niên" là năm. Bữa cơm tất niên là bữa khép lại năm cũ, cả nhà ngồi cùng nhau.',
    'Mẹo cho chiều nay: luộc rau, làm dưa góp trước, món nóng nấu sau cùng; chia mỗi người 1 việc để người nấu cũng được ngồi vào mâm.'],
  'tet:-1:toi': ['Giao thừa: "giao" là trao lại, "thừa" là tiếp nhận. Đó là lúc năm cũ trao lại cho năm mới.',
    'Việc nên làm trước giao thừa: mỗi người trong nhà nói 1 điều cảm ơn 1 người khác trong nhà, chỉ mất vài phút.'],
  'tet:0:sang': ['"Nguyên" nghĩa là đầu, "đán" là buổi sớm: Nguyên Đán là buổi sớm mở đầu năm mới.',
    'Tích bánh chưng, bánh giầy: tương truyền hoàng tử Lang Liêu, đời Hùng Vương, nghèo nên lấy chính gạo nếp quê nhà làm bánh dâng vua cha và được truyền ngôi. Ý là món quý nhất nằm ở tấm lòng và hạt gạo mình làm ra.',
    'Ăn Tết cho nhẹ bụng: xen 1 đĩa rau hoặc dưa góp vào mỗi bữa, ăn xong đi bộ 10–15 phút, giữ giờ ngủ gần như ngày thường.'],
  'tet:0:toi': ['Câu "Mùng 1 Tết cha, mùng 2 Tết mẹ, mùng 3 Tết thầy" nhắc thứ tự đi chúc Tết của người Việt: nhà nội, nhà ngoại, rồi tới thầy cô.',
    'Mẹo cho đồ ăn ngày Tết còn dư: chia hộp nhỏ, để nguội bớt rồi cất tủ lạnh trong vòng 2 tiếng, khi ăn chỉ hâm đúng phần đủ dùng.'],
  'tet:1:sang': ['Câu "Mùng 1 Tết cha, mùng 2 Tết mẹ" nhắc con cháu mùng 2 về bên ngoại, để hai bên nội ngoại đều có ngày sum họp.',
    'Món thanh nhẹ từ đồ có sẵn: canh rau củ (su hào, cà rốt, nấm) nấu 15 phút, ăn cùng cơm nóng, đỡ ngán sau mấy bữa nhiều đồ chiên.'],
  'tet:2:sang': ['Câu "Mùng 3 Tết thầy": người xưa dành ngày thứ ba của năm để tới thăm thầy dạy chữ, dạy nghề, nhắc đạo "tôn sư trọng đạo".',
    'Mẹo lấy lại nếp ngủ trước ngày đi làm, đi học: mỗi tối lên giường sớm hơn 20–30 phút, sáng dậy đúng giờ thường ngày.'],
  tao: ['Tích xưa kể: Trọng Cao và Thị Nhi là vợ chồng rồi xa nhau, Thị Nhi về sống với Phạm Lang. Cả ba vì nghĩa tình mà cùng mất trong lửa, được phong làm Táo quân trông coi bếp núc. Vì vậy dân gian gọi "hai ông một bà".',
    'Cá chép đi cùng ngày này vì theo tích xưa, cá chép hoá rồng đưa ông Táo về trời vào 23 tháng Chạp.',
    'Mẹo dọn bếp trong 20 phút: bỏ hết đồ trong 1 ngăn tủ lạnh ra, vứt đồ quá hạn, lau, xếp lại đồ cần dùng trước ra phía ngoài. Mỗi ngày 1 ngăn là kịp Tết.'],
  nguyentieu: ['"Nguyên tiêu" nghĩa là đêm rằm đầu tiên của năm mới. Rằm tháng Giêng còn gọi là Thượng nguyên, mở đầu ba rằm lớn: tháng Giêng, tháng Bảy, tháng Mười.',
    'Mâm chay dễ mà đủ chất: 1 món đậu (đậu phụ, đậu lăng), 1 món rau xanh, 1 món củ hoặc nấm, ăn với cơm trộn ít hạt như vừng, lạc.'],
  hanthuc: ['"Hàn thực" nghĩa là đồ ăn nguội. Tích xưa bên Trung Quốc kể về Giới Tử Thôi, người có công mà không nhận thưởng; ngày này kiêng lửa để tưởng nhớ ông.',
    'Về Việt Nam, ngày này thành dịp nhớ tổ tiên với bánh trôi, bánh chay. Viên bánh trôi tròn trắng xếp cạnh nhau gợi chuyện bọc trăm trứng của mẹ Âu Cơ.',
    'Mẹo làm bánh trôi không nứt: nhồi bột nếp với nước ấm tới khi dẻo mịn, ủ 20–30 phút, viên kín nhân; bánh nổi thì đợi thêm khoảng 1 phút rồi vớt vào nước nguội.'],
  gioto: ['Tín ngưỡng thờ cúng Hùng Vương được UNESCO ghi danh là di sản văn hoá phi vật thể đại diện của nhân loại năm 2012.',
    'Tương truyền bánh chưng, bánh giầy có từ đời Hùng Vương: hoàng tử Lang Liêu làm bánh từ gạo nếp dâng vua cha, một thứ vuông, một thứ tròn.',
    'Việc nên làm hôm nay: hỏi ông bà, cha mẹ 1 chuyện về đời cụ kỵ rồi ghi lại tên, quê, nghề của các cụ cho con cháu biết.'],
  phatdan: ['Phật đản là lễ mừng ngày Đức Phật Thích Ca ra đời. Năm 1999, Liên Hợp Quốc công nhận đại lễ Vesak (Phật đản) là dịp lễ văn hoá quốc tế.',
    'Món chay thanh nhẹ, đủ đạm: đậu phụ non sốt nấm, thêm bát canh rau và cơm, nấu trong khoảng 20 phút.'],
  doanngo: ['Tết Đoan Ngọ, mùng 5 tháng 5 âm, dân gian còn gọi là "Tết diệt sâu bọ": ngày nhà nông bắt sâu, giữ mùa màng, và ăn cơm rượu nếp, trái cây đầu mùa như mận, vải.',
    'Cơm rượu nếp có cồn: trẻ nhỏ, phụ nữ mang thai và người sắp lái xe thì nên thay bằng trái cây.'],
  vulan: ['Tích xưa kể tôn giả Mục Kiền Liên thương mẹ chịu khổ, tìm cách cứu mẹ và nhờ sức của nhiều người vào rằm tháng Bảy mới làm được. Từ đó Vu Lan thành mùa báo hiếu.',
    'Tục cài bông hồng ở Việt Nam bắt đầu từ mùa Vu Lan năm 1962, theo bài "Bông hồng cài áo" của thiền sư Thích Nhất Hạnh: hoa đỏ cho người còn cha mẹ, hoa trắng cho người đã mất cha mẹ.',
    'Việc nên làm: ghi lại 1 món ăn, 1 câu dặn của cha mẹ, ông bà để con cháu còn giữ.'],
  'trungthu:-1:toi': ['Người xưa ngắm trăng rằm tháng 8, nhìn màu trăng để đoán mùa màng năm tới.',
    'Mẹo làm đèn lồng cùng các cháu trong 15 phút: gấp đôi tờ giấy màu, cắt các đường song song từ mép gấp, mở ra cuộn thành ống, dán quai, đặt đèn pin nhỏ bên trong thay nến cho an toàn.'],
  trungthu: ['"Trung thu" nghĩa là giữa mùa thu. Xưa đây là lúc cuối mùa vụ, có nhiều sản vật ngon nên nhà nhà bày cỗ, trông trăng; về sau thành Tết của trẻ em.',
    'Mẹo ăn bánh Trung thu: cắt bánh thành 8 miếng nhỏ, mỗi người 1 miếng, uống cùng trà nhạt, và ăn thay cho bữa phụ chứ không thêm vào bữa phụ.'],
  hanguyen: ['Rằm tháng Mười còn gọi là Hạ nguyên hay Tết Cơm mới: gặt xong, nhà nông lấy gạo mới nấu xôi, nấu chè, làm bánh để tạ ơn trời đất, tổ tiên.',
    'Mẹo nấu gạo lứt mềm: ngâm 6–8 tiếng hoặc qua đêm, nước nhiều hơn gạo trắng một chút, cơm chín ủ thêm 10–15 phút rồi mới mở nắp.'],
  mung1: ['Mùng 1 là ngày "sóc", lúc Mặt Trăng nằm giữa Trái Đất và Mặt Trời nên đêm gần như không thấy trăng. Tháng âm bắt đầu lại từ đây.',
    'Một tháng âm chỉ có 29 hoặc 30 ngày, vì trăng đi hết một vòng tròn khuyết khoảng 29 ngày rưỡi. Vì vậy có tháng thiếu, tháng đủ.',
    'Năm âm ngắn hơn năm dương khoảng 11 ngày, nên cứ vài năm lại có 1 tháng nhuận để Tết không bị lệch mùa.',
    'Ăn chay mùng 1 cho đủ chất: trong ngày có đủ 3 nhóm là đậu đỗ, ngũ cốc (cơm, ngô, khoai) và rau xanh, thêm 1 nắm nhỏ lạc hoặc vừng.',
    'Cách bắt đầu 1 thói quen mới từ mùng 1: chọn 1 việc dưới 5 phút, làm cùng 1 giờ mỗi ngày, đánh dấu lên lịch treo tường tới rằm rồi nhìn lại.',
    'Mẹo đầu tháng: dành 10 phút xem lại tủ bếp, món nào gần hết hạn thì xếp ra ngoài và lên thực đơn dùng trước.'],
  'ram:-1:toi': ['Món chay 15 phút: đậu phụ áp chảo ít dầu, sốt cà chua, rắc hành lá. Áp chảo trước cho vàng mặt thì đậu không nát khi sốt.',
    'Canh chay ngọt nước không cần hạt nêm: ninh su hào hoặc củ cải, cà rốt, ngô ngọt khoảng 20–30 phút rồi mới cho rau.',
    'Nấm xào không ra nước: để chảo thật nóng, cho nấm vào từng ít một, gần chín mới nêm muối.',
    'Mẹo chọn đậu phụ: miếng đậu màu trắng ngà, cầm chắc tay, có mùi thơm đậu nành, không chua, không nhớt.',
    'Rau luộc xanh: nước sôi già mới cho rau, thêm chút muối, mở vung, vừa chín thì vớt ngay.',
    'Ăn chay mà no lâu: thêm 1 món đậu và 1 nắm lạc hoặc vừng vào mâm, đừng chỉ ăn rau với cơm trắng.'],
  ram: [TRANG_TRON,
    'Trăng tròn nhất có khi rơi vào đêm 16 chứ không đúng 15, nên dân gian có câu "trăng 16 tròn hơn trăng 15".',
    'Trong năm có ba rằm lớn: tháng Giêng (Thượng nguyên), tháng Bảy (Trung nguyên, mùa Vu Lan), tháng Mười (Hạ nguyên, Tết Cơm mới).',
    'Người xưa không có đồng hồ, lịch treo: nhìn trăng khuyết hay tròn là biết đang đầu tháng, giữa tháng hay cuối tháng để định ngày gieo trồng, đi biển.',
    'Bữa chay rằm đủ chất: 1 món đậu hoặc đậu phụ, 1 món rau xanh, 1 món củ hoặc nấm, ăn với cơm.',
    'Tập biết ơn trong 1 phút: trước khi ăn, mỗi người nói 1 điều tốt trong ngày và cảm ơn 1 người đã góp vào bữa cơm.'],
  'ram:0:toi': ['Đi bộ ngắm trăng 15 phút sau bữa tối: đi thong thả sau khi ăn khoảng 30 phút, bụng nhẹ hơn là ngồi hay nằm ngay.',
    'Cách viết nhật ký biết ơn: mỗi tối 1 dòng, ghi thật cụ thể (ai, việc gì), ví dụ "cô hàng xóm mang cho mớ rau", dễ nhớ hơn ghi chung chung.',
    'Cơm canh chay còn dư: để nguội bớt, chia hộp nhỏ, cất tủ lạnh trong vòng 2 tiếng, mai hâm nóng kỹ rồi ăn.',
    'Mẹo cho giấc ngủ tối nay: trước giờ ngủ 30–60 phút thì giảm đèn, cất điện thoại, uống nước từng ngụm nhỏ thay vì uống nhiều một lúc.',
    TRANG_TRON,
    'Trăng mới mọc trông to hơn lúc lên cao là do mắt mình so với cây cối, mái nhà ở chân trời. Trăng không đổi cỡ.'],
  thaythuoc: ['Ngày 27/2/1955, Bác Hồ gửi thư cho hội nghị cán bộ y tế, dặn thương yêu người bệnh như ruột thịt và nhắc câu "Lương y phải như từ mẫu". Từ năm 1985, ngày này là Ngày Thầy thuốc Việt Nam.',
    'Mẹo đi khám đỡ quên: ghi sẵn 3 dòng gồm mình thấy gì và từ bao giờ, thuốc đang uống, điều muốn hỏi; mang theo kết quả khám lần trước.'],
  pn83: ['Ngày 8/3 bắt nguồn từ phong trào phụ nữ đòi quyền lợi đầu thế kỷ 20; Liên Hợp Quốc bắt đầu kỷ niệm ngày này từ năm 1975.',
    'Việc nên làm: hỏi mẹ, hỏi vợ "hôm nay em muốn được nghỉ việc gì?" rồi làm thay đúng việc đó.',
    'Với chị em: đặt 15 phút trong ngày chỉ cho riêng mình và nói trước với cả nhà, coi như một cái hẹn.'],
  pn2010: ['Hội Liên hiệp Phụ nữ Việt Nam lấy ngày 20/10/1930 làm ngày thành lập Hội, vì vậy 20/10 là Ngày Phụ nữ Việt Nam.',
    'Với chị em: bữa sáng nhanh mà đủ chất gồm 1 món tinh bột, 1 món đạm (trứng, đậu, sữa) và 1 ít trái cây.'],
  le304: ['Ngày 30/4/1975, miền Nam được giải phóng, đất nước thống nhất. Ngày 1/5 bắt nguồn từ cuộc đấu tranh năm 1886 của công nhân Mỹ, nhất là ở Chicago, đòi ngày làm 8 giờ.',
    'Mẹo đi chơi xa: mang bình nước riêng, trái cây ít dập như táo, quýt; đồ tươi để thùng giữ lạnh; cứ 2 tiếng lái xe thì dừng nghỉ 15 phút.'],
  thieunhi: ['Ngày 1/6 được Liên đoàn Phụ nữ Dân chủ Quốc tế đề xuất năm 1949 để nhắc mọi người bảo vệ trẻ em, nhất là sau những năm chiến tranh.',
    'Cho cháu vào bếp theo tuổi: 3–5 tuổi rửa rau, nhặt lá; 6–8 tuổi trộn salad, nặn bánh; lớn hơn thì tập nấu 1 món có người lớn đứng cạnh. Trẻ thường chịu ăn món mình tự làm.'],
  giadinh: ['Ngày 28/6 được chọn làm Ngày Gia đình Việt Nam từ năm 2001.',
    'Mẹo cho bữa tối nay: để 1 cái rổ ở góc bàn, cả nhà bỏ điện thoại vào, rồi mỗi người kể 1 chuyện vui, 1 chuyện khó trong ngày.'],
  tbls: ['Tháng 6/1947, hội nghị tại Đại Từ, Thái Nguyên chọn 27/7/1947 làm Ngày Thương binh toàn quốc theo chỉ thị của Chủ tịch Hồ Chí Minh. Từ năm 1955 gọi là Ngày Thương binh Liệt sĩ.',
    'Việc nên làm: thắp nén hương ở nghĩa trang liệt sĩ gần nhà, hoặc ghé thăm một gia đình thương binh, liệt sĩ trong xóm.'],
  quockhanh: ['Ngày 2/9/1945, tại Quảng trường Ba Đình, Hà Nội, Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập, khai sinh nước Việt Nam Dân chủ Cộng hoà. Vì vậy 2/9 còn được gọi là Tết Độc lập.',
    'Mẹo ăn uống khi tụ họp: ăn rau và món đạm trước, uống nước xen kẽ, để đồ ngọt cuối bữa.'],
  nhagiao: ['Từ năm 1982, ngày 20/11 chính thức là Ngày Nhà giáo Việt Nam.',
    'Việc nên làm: nhắn thầy cô cũ 1 tin kể đúng 1 điều thầy cô từng dạy mà mình còn dùng tới hôm nay. Tin cụ thể như vậy thường quý hơn một câu chúc.']
};

/** Điều đáng biết cho 1 bài theo dịp (t = kết quả dayTheme: evId, evO, evS). Danh sách dài (mùng 1, rằm: tháng nào cũng có) thì xoay 2 ý / tháng âm để không lặp. */
export function knowOf(t, turn) {
  if (!t || !t.evId || t.moved || t.f === 'BOFU') return [];
  const L = KNOW[t.evId + ':' + t.evO + ':' + t.evS] || KNOW[t.evId] || [];
  if (L.length <= 5) return L;
  const k = (((Number(turn) || 0) * 2) % L.length + L.length) % L.length;
  return [L[k], L[(k + 1) % L.length]];
}
const GT_SKIP = new Set('biết cách làm được thêm người đọc và để cho của một các những này khi thì là có với ngay trong từ vào ra mà việc điều cô chú anh chị nhà mình đơn giản cụ thể bữa tối sáng'.split(' '));
/** 🧪 Tự kiểm bài vừa viết (24/12/2026: AI miễn phí có lúc viết quá ngắn, chép cả lời dặn vào bài). Trả danh sách điều chưa đạt, rỗng = đạt */
export function valueMiss(body, gt, sang) {
  const b = String(body || ''), n = b.replace(/[*_#]/g, '').trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length, min = sang ? 90 : 50, out = [];
  if (n < min) out.push('quá ngắn (' + n + ' chữ, cần ít nhất ' + min + '): nói đủ cách làm hoặc lý do để người đọc làm theo, kể lại được');
  if (String(gt || '').trim().length < 15) out.push('thiếu dòng GIÁ TRỊ nói rõ người đọc biết thêm hoặc làm được thêm điều gì');
  if (/(^|\n)[\s*]*(người đọc (là|nhận được)|(chủ đề|giá trị|issue|tension|insight|idea|góc kể|ngôn từ|sản phẩm|ảnh)\s*:)/i.test(b) || /nói với (anh|chị|cô|chú|bác|các|mẹ|mẹ bỉm|người|khách|dân)[^:.!?\n]{0,70}:/i.test(b)) out.push('chép lời dặn / ghi chú vào bài: bỏ hẳn, viết thẳng cho người đọc');
  // điều hứa ở GIÁ TRỊ phải có thật trong bài (27/12/2026: ghi "biết cách làm canh rau ngót" mà bài chỉ mời khoe mâm cơm + chúc)
  const W = t => String(t).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [], bw = new Set(W(b)), gw = [...new Set(W(gt))].filter(w => w.length > 1 && !GT_SKIP.has(w));
  if (gw.length >= 3 && gw.filter(w => bw.has(w)).length / gw.length < 0.5) out.push('điều ghi ở GIÁ TRỊ ("' + String(gt).slice(0, 120) + '") chưa có trong bài: viết hẳn cách làm / hiểu biết đó vào bài, đặt ngay 1–2 câu đầu');
  if (/em (sẽ|cũng sẽ|đã|vừa) (thử|làm thử)/i.test(b)) out.push('kể trợ lý tự thử: bỏ câu đó');
  if (/(?<!nhà |\p{L})(em|mình) (đã |vừa |cũng |từng )*(thử nghiệm|từng thử|có thói quen|thấy rằng)/iu.test(b) || /(^|[^\p{L}])em (có|quen) (một |1 )?(người quen|người bạn|chị|cô|chú|bác|anh)(?! (chị )?khách)(?=[^\p{L}])/iu.test(b)) out.push('bịa trải nghiệm hoặc người quen của trợ lý: bỏ hẳn, nói thẳng cách làm và vì sao');
  return out;
}
/** Phần chèn vào câu lệnh viết bài */
export function valueBlock(t, turn) {
  const L = knowOf(t, turn), day = !!(t && t.ev && !t.moved && t.f !== 'BOFU');
  return VALUE_RULE + (day ? '\n' + DAY_RULE : '') + (L.length ? '\nĐIỀU ĐÁNG BIẾT (đã kiểm chứng, chọn 1 ý chính, thêm tối đa 1 ý phụ):\n' + L.map(s => '- ' + s).join('\n') : '');
}

/** 24/12/2026: câu chữ sửa tay cho 3 bài sắp đăng (đọc duyệt trọn bài: 2 bài bịa trải nghiệm, 1 bài khuyên bọc rau bằng giấy báo). [đoạn cũ, đoạn mới]; đoạn cũ '' = thay cả bài */
export const FIX1 = {
  '20261225_sang': [[/Em có một người quen[\s\S]*?chỉ mất một phút\./, 'Thói quen nào cũng có lúc đứt quãng, riêng vươn vai buổi sáng thì dễ giữ, vì chỉ mất một phút.'],
    [/kéo dài người cho lưng kêu răng rắc, giữ vài giây rồi thả lỏng\./, 'kéo dài người vừa sức, giữ vài giây rồi thả lỏng. Hôm nào đang đau lưng thì bỏ qua bước này.']],
  '20261225_toi': [[/^[\s\S]*$/, `Tối nằm xuống mà đầu vẫn chạy việc, cô chú, anh chị thử cách này nhé: lấy một tờ giấy, ghi ra ba việc đang nghĩ.

📝 Mỗi việc một dòng, kèm một bước nhỏ sẽ làm ngày mai. Ví dụ: "Gọi thợ sửa vòi nước, 9 giờ sáng".

Ghi xong thì gấp tờ giấy lại, để ngoài phòng ngủ rồi tắt đèn. Việc đã nằm trên giấy, mình khỏi phải cố nhớ nên dễ thả lỏng hơn ạ.

Tối nay cô chú, anh chị ghi việc gì đầu tiên ạ? 💚`]],
  '20261227_toi': [[/bọc giấy báo cho ráo/, 'bọc khăn giấy sạch cho ráo']]
};
