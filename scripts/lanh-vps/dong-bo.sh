#!/bin/bash
# Đồng bộ Drive cho Lành trên VPS (rclone, tài khoản vitagreennutrition, gốc = thư mục 02_VITAGREEN). CHỈ CHÉP, KHÔNG BAO GIỜ XOÁ.
#   keo: Drive → VPS: thư mục phòng 09 + tài liệu công ty 00, 01, 02, 03, 08 (CLAUDE.md của phòng đọc ở ../). Không kéo 04–07, Sàn TMĐT, video.
#   day: VPS → Drive: chỉ 09/08_Kết quả công việc và 09/05_Bảng việc. Bên nào mới hơn thì giữ (--update).
R=/opt/lanh/vitagreen; O=(--update --fast-list --drive-skip-gdocs --skip-links -q)
case "$1" in
  keo) exec rclone copy tdl-drive: "$R" "${O[@]}" --filter '- *.{mp4,MP4,mov,MOV,zip}' --filter '+ /0[0-3]_*/**' --filter '+ /08_*/**' --filter '+ /09_*/**' --filter '- **' ;;
  day) exec rclone copy "$R" tdl-drive: "${O[@]}" --filter '+ /09_*/08_*/**' --filter '+ /09_*/05_*/**' --filter '- **' ;;
  *) echo "Cách dùng: $0 keo|day"; exit 1 ;;
esac
