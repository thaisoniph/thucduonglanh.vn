#!/bin/bash
# Anh Sơn chạy 1 lần trên Mac:  ssh -t tdl-vps sudo /opt/lanh/dang-nhap-claude.sh
# Đăng nhập Claude cho Lành bằng tài khoản công ty vitagreennutrition@gmail.com. Mã dùng 1 năm, lưu ở /opt/lanh/lanh.env (chỉ người dùng lanh đọc được).
set -e
[ "$(id -u)" = 0 ] || { echo "Chạy bằng: sudo $0"; exit 1; }
cd /opt/lanh
echo "① Mở link hiện ra dưới đây, đăng nhập vitagreennutrition@gmail.com, chép mã trên trang dán lại vào đây."
sudo -u lanh env HOME=/opt/lanh claude setup-token
echo
read -rsp "② Dán MÃ DÀI vừa hiện ở trên (bắt đầu bằng sk-ant-oat) rồi Enter — chữ không hiện ra là bình thường: " T
while read -rs -t 1 L; do T="$T$L"; done; echo   # mã hiện trên 2 dòng → dán ra 2 dòng: gom hết phần dán tiếp theo
T="${T//[[:space:]]/}"
case "$T" in sk-ant-oat*) ;; *) echo "❌ Mã không đúng dạng sk-ant-oat…, anh chạy lại lệnh."; exit 1 ;; esac
umask 077; F=/opt/lanh/lanh.env
{ grep -v '^CLAUDE_CODE_OAUTH_TOKEN=' "$F" 2>/dev/null || true; echo "CLAUDE_CODE_OAUTH_TOKEN=$T"; } > "$F.n"; mv "$F.n" "$F"; chown lanh:lanh "$F"
echo "③ Thử Claude…"
if sudo -u lanh bash -c 'set -a; . /opt/lanh/lanh.env; cd /opt/lanh; HOME=/opt/lanh claude -p "Trả lời đúng 1 chữ: OK"' | grep -q OK; then echo "✅ Claude cho Lành đã đăng nhập xong (hết hạn sau 1 năm)."; else echo "❌ Claude chưa chạy được, chụp màn hình gửi Claude Code."; exit 1; fi
