#!/bin/bash
# Anh Sơn chạy 1 lần trên Mac:  ssh -t tdl-vps sudo /opt/lanh/dang-nhap-claude.sh
# Đăng nhập Claude cho Lành bằng vitagreennutrition@gmail.com. Claude tự lưu và tự gia hạn đăng nhập trong /opt/lanh/.claude (chỉ người dùng lanh đọc được).
# (Cách cũ setup-token bỏ: Terminal hiện mã dài bị che •••, chép ra là hỏng.)
set -e
[ "$(id -u)" = 0 ] || { echo "Chạy bằng: sudo $0"; exit 1; }
cd /opt/lanh
F=/opt/lanh/lanh.env; umask 077
{ grep -v '^CLAUDE_CODE_OAUTH_TOKEN=' "$F" 2>/dev/null || true; } > "$F.n"; mv "$F.n" "$F"; chown lanh:lanh "$F"   # bỏ mã cũ hỏng
echo "① Mở link hiện ra dưới đây, đăng nhập vitagreennutrition@gmail.com, bấm Authorize, bấm Copy mã trên trang rồi dán vào đây, Enter."
sudo -u lanh env HOME=/opt/lanh claude auth login --claudeai || sudo -u lanh env HOME=/opt/lanh claude auth login
echo "② Thử Claude…"
if sudo -u lanh bash -c 'set -a; . /opt/lanh/lanh.env; cd /opt/lanh; HOME=/opt/lanh claude -p "Trả lời đúng 1 chữ: OK"' | grep -q OK; then echo "✅ Claude cho Lành đã đăng nhập xong."; else echo "❌ Claude chưa chạy được, chụp màn hình gửi Claude Code."; exit 1; fi
