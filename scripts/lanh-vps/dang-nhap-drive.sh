#!/bin/bash
# Anh Sơn chạy 1 lần trên Mac:  ssh -t -L 53682:127.0.0.1:53682 tdl-vps sudo /opt/lanh/dang-nhap-drive.sh
# (-L … để link đăng nhập Google mở trên trình duyệt Mac quay về được VPS.) Đăng nhập vitagreennutrition@gmail.com, bấm Cho phép.
# rclone chỉ làm việc trong thư mục 02_VITAGREEN (root_folder_id) — thư mục anh đã chia sẻ cho tài khoản này.
set -e
[ "$(id -u)" = 0 ] || { echo "Chạy bằng: sudo $0"; exit 1; }
cd /opt/lanh
echo "① Bấm (hoặc chép) link http://127.0.0.1:53682/auth… hiện ra dưới đây vào trình duyệt trên Mac, đăng nhập vitagreennutrition@gmail.com, bấm Cho phép."
sudo -u lanh env HOME=/opt/lanh rclone config delete tdl-drive 2>/dev/null || true  # lần trước bị ngắt giữa chừng thì làm lại từ đầu
sudo -u lanh env HOME=/opt/lanh rclone config create tdl-drive drive scope=drive root_folder_id=1YdFUq4WbSrJNMNdXCGoElnOqM9d6SMkJ >/dev/null
chmod 600 /opt/lanh/.config/rclone/rclone.conf
echo "② Thử đọc Drive…"
if sudo -u lanh env HOME=/opt/lanh rclone lsd tdl-drive: | grep -q '09_'; then echo "✅ Drive cho Lành đã nối xong (thấy thư mục 09_Phòng Marketing AI)."; else echo "❌ Chưa thấy thư mục phòng, chụp màn hình gửi Claude Code."; exit 1; fi
