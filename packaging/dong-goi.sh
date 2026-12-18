#!/bin/bash
# Đóng gói bản Windows. Dùng: dong-goi.sh <thư mục chứa file đã tải> (python embed zip, ffmpeg zip, wheels/)
set -euo pipefail
export LC_ALL=en_US.UTF-8   # makensis cần để đọc file tiếng Việt
DL="$1"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
WORK="$(mktemp -d)"
STAGE="$WORK/stage"
mkdir -p "$STAGE/python/Lib/site-packages" "$STAGE/app/ffmpeg" "$WORK/zip" "$ROOT/ban-windows"

unzip -q "$DL/python-3.12.10-embed-amd64.zip" -d "$STAGE/python"
printf 'python312.zip\r\n.\r\nLib\\site-packages\r\n' > "$STAGE/python/python312._pth"
( cd "$WORK" && python3 -I -m pip install -q --no-compile --no-deps --target "$STAGE/python/Lib/site-packages" \
    --platform win_amd64 --only-binary=:all: --python-version 3.12 --implementation cp "$DL"/wheels/*.whl )

unzip -q -j "$DL/ffmpeg-release-essentials.zip" '*/bin/ffmpeg.exe' '*/bin/ffprobe.exe' -d "$STAGE/app/ffmpeg"
unzip -q -j "$DL/ffmpeg-release-essentials.zip" '*/LICENSE' -d "$STAGE/app/ffmpeg"

# Remotion: node, trình duyệt không giao diện, thư viện bản Windows (rem-npm: npm install --os=win32 --cpu=x64)
mkdir -p "$STAGE/node" "$STAGE/app/remotion" "$WORK/chrome"
NODEZIP="$(ls "$DL"/rem-node/node-*-win-x64.zip)"
NODEDIR="$(basename "$NODEZIP" .zip)"   # chỉ lấy đúng 2 file ở gốc, zip còn nhiều file LICENSE trùng tên
unzip -q -j "$NODEZIP" "$NODEDIR/node.exe" "$NODEDIR/LICENSE" -d "$STAGE/node"
unzip -q "$DL/rem-node/chrome-headless-shell-win64.zip" -d "$WORK/chrome"
mv "$WORK/chrome/chrome-headless-shell-win64" "$STAGE/chrome"
cp "$ROOT/remotion/fx.jsx" "$ROOT/remotion/render.mjs" "$ROOT/remotion/package.json" "$STAGE/app/remotion/"
cp -R "$DL/rem-npm/node_modules" "$STAGE/app/remotion/node_modules"

cp "$ROOT/server.py" "$ROOT/lam_dep.py" "$STAGE/app/"
cp -R "$ROOT/web" "$STAGE/app/web"
cp "$HERE/HUONG-DAN-WINDOWS.txt" "$STAGE/"
find "$STAGE" -name .DS_Store -delete

makensis -V2 -DSTAGE="$STAGE" -DOUT="$WORK/zip/XuongReel-Setup.exe" "$HERE/cai-dat.nsi"
cp "$HERE/HUONG-DAN-WINDOWS.txt" "$WORK/zip/"
rm -f "$ROOT/ban-windows/XuongReel-Windows.zip"
( cd "$WORK/zip" && zip -q "$ROOT/ban-windows/XuongReel-Windows.zip" XuongReel-Setup.exe HUONG-DAN-WINDOWS.txt )
rm -rf "$WORK"
ls -lh "$ROOT/ban-windows/XuongReel-Windows.zip"
