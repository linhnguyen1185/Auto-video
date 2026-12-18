# Windows

There are two ways to run Auto-video on Windows.

## A. From source (simplest, no installer)

1. Install **Python 3.12** (tick *Add python.exe to PATH*) and **ffmpeg** (`winget install Gyan.FFmpeg`).
2. In a terminal inside the repo: `py -m pip install -r requirements.txt`.
3. Double-click `start-windows.bat` (or run `py server.py --open`). Use Chrome or Edge.
4. Optional Remotion pass: install Node 20+, run `npm install` inside `remotion/`, and set `REMOTION_BROWSER` to the path of `chrome.exe`.

## B. Self-contained installer

`packaging/dong-goi.sh` builds a single `XuongReel-Setup.exe` containing Python, ffmpeg, Whisper, OpenCV, Node and a headless Chrome for Remotion. It is meant to run on macOS or Linux with [NSIS](https://nsis.sourceforge.io) (`brew install makensis`).

You supply the third-party downloads in a folder (never committed to git) laid out as:

```
assets/
  python-3.12.10-embed-amd64.zip       # python.org, Windows embeddable package
  ffmpeg-release-essentials.zip        # gyan.dev
  wheels/                              # pip download --only-binary=:all: --platform win_amd64 \
                                       #   --python-version 3.12 --implementation cp -d wheels \
                                       #   faster-whisper "opencv-python-headless<5" colorama
  rem-node/node-v24.x-win-x64.zip      # nodejs.org
  rem-node/chrome-headless-shell-win64.zip   # Chrome for Testing
  rem-npm/node_modules/                # npm install --os=win32 --cpu=x64 --ignore-scripts (package.json: see remotion/)
```

Then:

```bash
bash packaging/dong-goi.sh /path/to/assets      # -> ban-windows/XuongReel-Windows.zip
bash packaging/cap-nhat.sh                      # small update installer (code only) for machines that already have it
```

### Installing the result

1. Unzip, run `XuongReel-Setup.exe` (Windows may warn about an unsigned installer: *More info → Run anyway*).
2. Install to `C:\XuongReel` (avoid folders with accented characters).
3. Start **Xưởng Reel** from the desktop. A black console window appears, then the browser opens <http://127.0.0.1:8787>. Keep the console open; closing it stops the tool.
4. Exports are written to `C:\XuongReel\app\xuat`.

The first subtitle run downloads the Whisper model (~1.6 GB). The installer has not yet been tested on a physical Windows machine.
