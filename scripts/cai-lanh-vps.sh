#!/bin/bash
# 📣 Chuyển Lành (Phòng Marketing AI, nhận việc từ CRM) lên VPS chạy 24/7. Chạy trên Mac anh Sơn:
#   bash scripts/cai-lanh-vps.sh tdl-vps        → cài / cập nhật: người dùng lanh, rclone, chương trình, skill, khoá cổng CRM, lịch 5 phút (CHƯA bật)
#   (anh đăng nhập 1 lần)  ssh -t tdl-vps sudo /opt/lanh/dang-nhap-claude.sh
#                          ssh -t -L 53682:127.0.0.1:53682 tdl-vps sudo /opt/lanh/dang-nhap-drive.sh
#   bash scripts/cai-lanh-vps.sh tdl-vps bat    → kéo Drive về lần đầu, thử kết nối CRM + Claude, bật lịch 5 phút
# Bản trên Mac vẫn chạy làm dự phòng: CRM chia việc nguyên tử nên 2 máy không làm trùng. Không đụng chương trình khác trên VPS.
# Nhật ký: ssh tdl-vps journalctl -u lanh-nhan-viec -n 50   ·   Tắt: ssh tdl-vps systemctl disable --now lanh-nhan-viec.timer
set -e
H="$1"; MODE="$2"
[ -z "$H" ] && { echo "Cách dùng: bash scripts/cai-lanh-vps.sh tdl-vps [bat]"; exit 1; }
SRC="$(cd "$(dirname "$0")" && pwd)"
SSH="ssh -o ConnectTimeout=15 $H"
$SSH true || { echo "❌ Không vào được VPS $H."; exit 1; }

if [ "$MODE" != "bat" ]; then
echo "🖥  Chuẩn bị VPS (người dùng lanh, rclone)…"
$SSH 'bash -s' <<'EOS'
set -e
command -v rclone >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get install -y rclone >/dev/null 2>&1
id lanh >/dev/null 2>&1 || useradd -r -m -d /opt/lanh -s /usr/sbin/nologin lanh
mkdir -p /opt/lanh/vitagreen /opt/lanh/ketqua /opt/lanh/.cache /opt/lanh/.config/rclone /opt/lanh/.claude/skills
chmod 700 /opt/lanh
echo "rclone $(rclone version | head -1 | cut -d' ' -f2) · claude $(claude --version | cut -d' ' -f1)"
EOS

echo "📤 Chép chương trình + skill…"
T="/tmp/lanh-$$"; $SSH "mkdir -p $T && chmod 700 $T"
scp -q "$SRC/lanh-nhan-viec.py" "$SRC"/lanh-vps/*.sh "$H:$T/"
# Skill cả phòng cần (theo .claude/agents của phòng: Lành, Thám, Văn, Chuẩn, Phát). Lấy từ SKILL_SRC (mặc định ~/.claude/skills).
# Skill nằm ngoài repo vì repo công khai (vtg có thông tin nội bộ). Thiếu cái nào thì báo tên, các cái khác vẫn cài.
SKILL_SRC="${SKILL_SRC:-$HOME/.claude/skills}"
SKILLS="he-thong-content-ai plan-marketing-basic nghien-cuu-thi-truong viet-offer-hormozi tim-insights-ta-3c scan-tiktok-facebook vinalink-3c-content viet-bai-ban-hang vtg xay-crm-cham-soc-khach"
CO=""; THIEU=""
for s in $SKILLS; do if [ -f "$SKILL_SRC/$s/SKILL.md" ]; then CO="$CO $s"; else THIEU="$THIEU $s"; fi; done
[ -z "$CO" ] && { echo "❌ Không thấy skill nào trong $SKILL_SRC. Chạy lại với SKILL_SRC=<thư mục đã giải nén bộ skill>."; exit 1; }
[ -n "$THIEU" ] && echo "⚠️  Thiếu skill (chưa cài):$THIEU"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$SKILL_SRC" -czf - $CO | $SSH "cat > $T/skills.tgz"
echo "   skill:$CO"
$SSH "T=$T bash -s" <<'EOS'
set -e
install -o lanh -g lanh -m 755 "$T"/lanh-nhan-viec.py "$T"/chay.sh "$T"/dong-bo.sh /opt/lanh/
install -o root -g root -m 755 "$T"/dang-nhap-claude.sh "$T"/dang-nhap-drive.sh /opt/lanh/   # anh chạy bằng sudo, lanh không sửa được
tar -C /opt/lanh/.claude/skills -xzf "$T/skills.tgz"
rm -rf "$T"
EOS

if ! $SSH "grep -q '^TDL_PM_KEY=' /opt/lanh/lanh.env 2>/dev/null"; then
  echo "🔑 Chép khoá cổng CRM từ Keychain (Mac có thể hỏi: anh bấm Cho phép)…"
  K="$(security find-generic-password -s tdl-pm-agent -w)"; [ -n "$K" ] || { echo "❌ Không thấy khoá tdl-pm-agent trong Keychain"; exit 1; }
  printf 'TDL_PM_KEY=%s\n' "$K" | $SSH 'umask 077; cat >> /opt/lanh/lanh.env'; K=""
fi

echo "⚙️  Lịch chạy 5 phút (chưa bật)…"
$SSH 'bash -s' <<'EOS'
set -e
chown -R lanh:lanh /opt/lanh/vitagreen /opt/lanh/ketqua /opt/lanh/.cache /opt/lanh/.config /opt/lanh/.claude /opt/lanh/lanh.env; chmod 600 /opt/lanh/lanh.env
cat > /etc/systemd/system/lanh-nhan-viec.service <<'UNIT'
[Unit]
Description=Lanh - Phong Marketing AI nhan viec tu CRM (Thuc Duong Lanh)
After=network-online.target
Wants=network-online.target
[Service]
Type=oneshot
User=lanh
WorkingDirectory=/opt/lanh
EnvironmentFile=/opt/lanh/lanh.env
Environment=HOME=/opt/lanh TZ=Asia/Ho_Chi_Minh LANG=C.UTF-8 TDL_PM_HOST=VPS TDL_PM_CLAUDE=/usr/bin/claude TDL_PM_LOCK=/opt/lanh/.cache/lanh.lock TDL_PM_CACHE=/opt/lanh/ketqua
ExecStart=/opt/lanh/chay.sh
TimeoutStartSec=4h
MemoryMax=2G
Nice=5
UNIT
cat > /etc/systemd/system/lanh-nhan-viec.timer <<'UNIT'
[Unit]
Description=Lanh nhan viec 5 phut / lan
[Timer]
OnBootSec=2min
OnCalendar=*:0/5
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
EOS
echo
$SSH 'sudo -u lanh bash -c "set -a; . /opt/lanh/lanh.env; cd /opt/lanh; HOME=/opt/lanh timeout 90 claude -p \"Trả lời đúng 1 chữ: OK\" </dev/null" 2>/dev/null | grep -q OK && echo "✅ Claude đã đăng nhập" || echo "⏳ Claude chưa đăng nhập:  ssh -t tdl-vps sudo /opt/lanh/dang-nhap-claude.sh"
      sudo -u lanh env HOME=/opt/lanh rclone lsd tdl-drive: 2>/dev/null | grep -q 09_ && echo "✅ Drive đã nối" || echo "⏳ Drive chưa nối:  ssh -t -L 53682:127.0.0.1:53682 tdl-vps sudo /opt/lanh/dang-nhap-drive.sh"
      echo "Lịch 5 phút: $(systemctl is-enabled lanh-nhan-viec.timer 2>/dev/null || true) (bật bằng: bash scripts/cai-lanh-vps.sh tdl-vps bat)"'
exit 0
fi

echo "🔎 Kiểm tra trước khi bật…"
$SSH 'bash -s' <<'EOS'
set -e
sudo -u lanh bash -c "set -a; . /opt/lanh/lanh.env; cd /opt/lanh; HOME=/opt/lanh timeout 90 claude -p \"Trả lời đúng 1 chữ: OK\" </dev/null" 2>/dev/null | grep -q OK || { echo "❌ Claude chưa đăng nhập: ssh -t tdl-vps sudo /opt/lanh/dang-nhap-claude.sh"; exit 1; }
sudo -u lanh env HOME=/opt/lanh rclone lsd tdl-drive: </dev/null 2>/dev/null | grep -q 09_ || { echo "❌ Drive chưa nối: ssh -t -L 53682:127.0.0.1:53682 tdl-vps sudo /opt/lanh/dang-nhap-drive.sh"; exit 1; }
echo "📥 Kéo Drive về (lần đầu có thể vài phút)…"
sudo -u lanh env HOME=/opt/lanh /opt/lanh/dong-bo.sh keo </dev/null
ls -d /opt/lanh/vitagreen/09_*/ >/dev/null || { echo "❌ Kéo xong mà không thấy thư mục 09_ phòng"; exit 1; }
du -sh /opt/lanh/vitagreen
echo "📡 Thử kết nối CRM…"
sudo -u lanh bash -c 'set -a; . /opt/lanh/lanh.env; HOME=/opt/lanh TDL_PM_HOST=VPS /opt/lanh/chay.sh --test' </dev/null
systemctl enable --now lanh-nhan-viec.timer >/dev/null 2>&1
systemctl is-active -q lanh-nhan-viec.timer || { echo "❌ Chưa bật được lịch"; exit 1; }
systemctl list-timers lanh-nhan-viec.timer --no-pager | head -2
EOS
[ $? = 0 ] || exit 1   # bước trên VPS hỏng thì không báo ✅
echo "✅ Lành đã chạy trên VPS 5 phút / lần. Bản trên Mac vẫn chạy làm dự phòng."
