#!/bin/bash
# Lành trên VPS: systemd (lanh-nhan-viec.timer) chạy file này 5 phút / lần bằng người dùng lanh. Cài bằng scripts/cai-lanh-vps.sh.
R=/opt/lanh/vitagreen
export TDL_PM_ROOM="$(ls -d "$R"/09_* 2>/dev/null | head -1)"  # tên thư mục lấy đúng như trên Drive (dấu tiếng Việt)
export TDL_PM_BEFORE="/opt/lanh/dong-bo.sh keo" TDL_PM_AFTER="/opt/lanh/dong-bo.sh day"
exec python3 /opt/lanh/lanh-nhan-viec.py "$@"
