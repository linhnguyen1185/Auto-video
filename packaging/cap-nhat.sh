#!/bin/bash
# Đóng gói bản cập nhật Windows (chỉ server.py + web), không cần tải thêm gì.
set -euo pipefail
export LC_ALL=en_US.UTF-8
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
WORK="$(mktemp -d)"
mkdir -p "$WORK/stage/app" "$WORK/zip" "$ROOT/ban-windows"
cp "$ROOT/server.py" "$ROOT/lam_dep.py" "$WORK/stage/app/"
cp -R "$ROOT/web" "$WORK/stage/app/web"
cp "$HERE/HUONG-DAN-WINDOWS.txt" "$WORK/stage/"
find "$WORK/stage" -name .DS_Store -delete
makensis -V2 -DSTAGE="$WORK/stage" -DOUT="$WORK/zip/XuongReel-CapNhat.exe" "$HERE/cap-nhat.nsi"
cp "$HERE/HUONG-DAN-WINDOWS.txt" "$WORK/zip/"
rm -f "$ROOT/ban-windows/XuongReel-CapNhat.zip"
( cd "$WORK/zip" && zip -q "$ROOT/ban-windows/XuongReel-CapNhat.zip" XuongReel-CapNhat.exe HUONG-DAN-WINDOWS.txt )
rm -rf "$WORK"
ls -lh "$ROOT/ban-windows/XuongReel-CapNhat.zip"
