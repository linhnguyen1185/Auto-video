# User guide

All screenshots come from the tool itself. The interface is in Vietnamese; the [glossary](#ui-glossary-vietnamese--english) at the end maps every label to English.

1. [Open the tool](#1-open-the-tool)
2. [Your first reel in two minutes (templates)](#2-your-first-reel-in-two-minutes-templates)
3. [Auto-build from your own video](#3-auto-build-from-your-own-video)
4. [Retouch and clean voice](#4-retouch-and-clean-voice)
5. [Voice speed](#5-voice-speed)
6. [Subtitles: edit and recolour](#6-subtitles-edit-and-recolour)
7. [Look & feel: fonts, colours, frames](#7-look--feel-fonts-colours-frames)
8. [Effects and the timeline](#8-effects-and-the-timeline)
9. [Save as a video](#9-save-as-a-video)
10. [Tips and troubleshooting](#10-tips-and-troubleshooting)
11. [Adapting to another language](#adapting-to-another-language)
12. [UI glossary](#ui-glossary-vietnamese--english)

## 1. Open the tool

Run `python3 server.py --open` (or double-click `start-mac.command` / `start-windows.bat`). Your browser opens <http://127.0.0.1:8787>. Keep the terminal window open while you work; closing it stops the tool.

The window has four areas:

![Editor](img/editor.png)

| Area | What it is |
|---|---|
| **Top bar** | Auto-build, import, cut silences, retouch, aspect ratio, music/SFX, project save/open, export. |
| **Left panel** | Tabs: *Templates*, *Look* (theme), *Effects*, *Script*, *Subtitles*, *Media*. |
| **Centre** | Live preview, the big **💾 Save as video (MP4)** button and the voice speed slider. |
| **Bottom** | Timeline with tracks: Scenes, Illustrations, Text, Graphics, Subtitles. Click a block to edit it on the right; drag to move; drag its right edge to resize. |

Shortcuts: `Space` play/pause · arrows seek · `Delete` remove block · `Cmd/Ctrl+Z` undo.

## 2. Your first reel in two minutes (templates)

1. Open the **Templates** tab and click one, for example **6 · Sales pitch**.
2. The tool writes the voice-over (text-to-speech), builds scenes, text, effects and subtitles. Press ▶.
3. Click **💾 Save as video (MP4)**.

The 12 templates cover tech news, step-by-step tutorials, one-tap recolour, sales, breaking news, three tips, motivation, story-time, viral glitch and magazine review.

## 3. Auto-build from your own video

Click **✨ Auto-build from video**.

![Auto-build dialog](img/auto-build.png)

1. **File** — choose a video, a voice-only file (`mp3`, `m4a`, `wav` …), or several files. Several files are merged in the order you set (▲ ▼ in the *Merge videos* box). Add photos or short clips to use them as illustrations.
2. **Style** — *Pick by content* analyses the transcript (sales, news, lesson, motivation, story …). You can also force a style: Viral, News, Sales, Lesson, Motivation, Story, Magazine, Life advice, Tech, Step-by-step, Editor, One-tap recolour.
3. **Cut silences** (on by default) — removes pauses. Silence is detected on a noise-reduced copy, so fan or street noise does not count as speech. Clips without speech (silent B-roll) are kept.
4. **Retouch + noise reduction** (on by default) — uses the settings of the 💄 button (see next section).
5. **Use the style's colours and fonts** — each style ships a matching look.
6. **Voice speed** — default 1.00×, adjustable 0.7×–1.6×.
7. Click **Start building**. Long videos take a few minutes (speech recognition, retouch).

Result: subtitles split word by word, scenes and effects placed from what is said. Review the *Subtitles* tab — Whisper can mishear proper names.

**Voice only?** A voice file builds an animated background with kinetic text and effects; no video is required.

**Tips for the best result:** record vertically (9:16), turn HDR off, keep your face in the middle of the frame. Wide videos are fitted without cropping. If a face is cut off in small frames, drag the **Face framing** slider.

## 4. Retouch and clean voice

Click **💄 Retouch + clean voice**.

![Retouch dialog](img/beauty-dialog.png)

**Picture**

| Control | Effect |
|---|---|
| Style presets | *Natural*, *Fair & rosy*, *Radiant*, *Warm*, *Rescue dark video*, or *Custom*. |
| Smooth skin | Edge-preserving smoothing on skin-coloured areas only. Eyes, brows, lips and hair stay sharp. |
| Brighten skin | Lifts skin tones without blowing out highlights. |
| Rosy | Adds a healthy warm tint to skin. |
| Sharpen | Gentle unsharp mask over the whole frame. |
| Film colour | Keep original, vivid, warm, cool, soft pink, cinematic. |
| Auto exposure | One consistent curve for the whole clip (no flicker) for dark or washed-out footage. |
| Denoise | Reduces sensor grain from low-light shooting. |

Click **👁 Preview current frame** for a before/after of the frame under the playhead, then **Apply to the open video**. The original file is never changed: you can re-apply with different values as often as you like, and **↶** undoes it.

> Retouch only adjusts skin tone, light and colour. It does **not** reshape faces or bodies (no face slimming, eye enlarging, body or leg reshaping). Skin-coloured backgrounds such as wooden furniture may be brightened slightly too.

**Voice**

| Option | Chain |
|---|---|
| Keep original | no processing |
| Light noise reduction, clearer voice | high-pass, FFT denoise, gentle gate, mud cut at 280 Hz, presence boost at 3.2 kHz, air at 9.5 kHz, de-esser, compressor, loudness normalisation (-16 LUFS) |
| Strong noise reduction | all of the above, plus non-local-means denoise and a stronger gate — for fans, traffic, echoey rooms |

In a synthetic test (speech over pink noise) the light preset lowered the background by about 21 dB and the strong preset by about 33 dB. If speech starts to sound clipped, go back to *Light*.

Speed note: retouching runs at roughly 2× real time (a 1-minute video takes about 2 minutes).

## 5. Voice speed

The slider under the preview goes from slow (0.7×) to fast (1.6×); default is **1.00×**. Move it and press **Apply**: voice and picture are re-timed with pitch preserved, and every subtitle, effect and block on the timeline stretches with them. Speed is always computed from the original, so changing it many times does not degrade quality. In the Auto-build dialog the same control sets the initial speed.

## 6. Subtitles: edit and recolour

![Subtitle colours](img/subtitle-colors.png)

Open the **Subtitles** tab.

- Click a line to edit its text; click its timestamp to jump there.
- Tick individual lines, or press **Select all** / **Clear selection**.
- **Text colour** changes the whole line; **Keyword colour** changes the highlighted word. Pick a swatch or the colour picker.
- **Reset to default colours** clears the override on ticked lines.
- To copy one line's colour, style and size onto every subtitle, select the block on the timeline and use *Apply this colour, style and size to ALL subtitles*.

## 7. Look & feel: fonts, colours, frames

![Look tab](img/theme.png)

The **Look** tab changes everything at once or part by part:

- **13 presets** (including *Sales*, *Comic*, *Luxury black & gold*, *Diary*, *Glitch*) and a 🎲 random button; save your own with **＋ Save my preset**.
- **10 fonts**, **11 colour palettes**, title style, subtitle style (serif, yellow box, karaoke, outline, bar), how text appears, frame, backdrop behind the frame, **10 transitions**, colour filter, Remotion effects.
- **Default image** when no video is loaded: male/female presenter, silhouette with microphone, landscape, or your own picture.
- Choices are remembered for the next video. Tick *Shuffle look for every new video* for variety.

## 8. Effects and the timeline

![Effects tab](img/effects.png)

The **Effects** tab lists ready-made blocks you can add at the playhead: scene layouts, graphics and text styles. Notable ones:

- **Scenes (layouts):** full frame, frame, phone, circle, Polaroid, duo split, news bar, magazine cover, strips, cinema bars, dim, tech frame, number card, checklist, editor window …
- **Graphics:** confetti, rain of icons, light rays, flying hearts, stars, bar chart, progress ring, arrow, progress bar, punch-in zoom.
- **Text:** typewriter, ribbon, big block, glitch, price tag, stamp, serif/sans hook titles.

If the face takes up much of the frame, small-frame layouts (phone, card, window) automatically switch to a split layout so the picture stays large.

**Adding your own media:** *Media* tab → add photos, icons (type an emoji) or clips. The tool reads the text and objects in each picture and places it where it is talked about; add a note such as "the editor software" to steer it. Press *Arrange by speech* to re-run placement; blocks you moved by hand are kept.

## 9. Save as a video

Press **💾 Save as video (MP4)** (or **⬇ Export video** in the top bar).

![Saved dialog](img/saved.png)

- The tool renders every frame in your browser, mixes voice, music and effects, and encodes with ffmpeg to 1080×1920, 30 fps.
- If **Remotion effects** is ticked, a second pass adds light leaks, bursts, hand-drawn frames and dust, producing `<name>-remotion.mp4` (the plain version is kept as well). Untick it for a faster export.
- When it finishes a preview opens with **Download**, and **Open folder** to reveal the file in Finder / Explorer. Files live in `xuat/`.
- **Save project** only saves a small `.json` project file to reopen later with **Open**; it is not a video.

## 10. Tips and troubleshooting

| Problem | Fix |
|---|---|
| "No module named …" / speech not working | `python3 -m pip install -r requirements.txt` and make sure `ffmpeg` is on your `PATH`. |
| First subtitles take very long | The Whisper model is downloading (~1.6 GB). Use `WHISPER_MODEL=small` on weak machines. |
| Fonts look plain | Fonts load from Google Fonts: the first run needs internet. |
| No Remotion pass | Run `npm install` inside `remotion/`; set `REMOTION_BROWSER` to your Chrome executable if it is not in the default location. |
| Templates are silent (Windows) | Install a Vietnamese (`vi-VN`) Windows speech voice. |
| Port already in use | Another copy is running; the tool just opens the browser to it. Or set `PORT=8800`. |
| Export button not visible | The top bar wraps on small windows; use **💾 Save as video** under the preview. |

## Adapting to another language

- **Speech recognition:** `language="vi"` in `whisper_words()` in `server.py` (two places), and the `prompt` hint above it.
- **Text-to-speech:** `speak()` in `server.py` — change `say -v Linh` (macOS) or the `vi-VN` voice filter (Windows).
- **Interface and templates:** strings live in `web/index.html`, `web/data.js` (templates) and `web/auto.js` (style detection keywords such as "bình luận", "thứ nhất").

## UI glossary (Vietnamese → English)

| Vietnamese | English |
|---|---|
| Xưởng Reel | Reel Workshop (app name) |
| Tự dựng từ video | Auto-build from video |
| Nhập video / giọng đọc | Import video / voice |
| Thêm media | Add media |
| Cắt lặng | Cut silences |
| Làm đẹp + lọc tiếng | Retouch + clean voice |
| Tự tạo phụ đề | Auto subtitles |
| Xuất video / Lưu thành video (MP4) | Export / Save as video (MP4) |
| Lưu dự án / Mở | Save project / Open |
| Hiệu ứng Remotion | Remotion effects |
| Mẫu sẵn · Giao diện · Hiệu ứng · Kịch bản · Phụ đề · Media | Templates · Look · Effects · Script · Subtitles · Media |
| Cảnh · Minh hoạ · Chữ · Đồ hoạ · Phụ đề | Scenes · Illustrations · Text · Graphics · Subtitles |
| Tốc độ giọng · Áp dụng | Voice speed · Apply |
| Khung mặt · Né mặt | Face framing · Avoid faces |
| Chọn tất cả · Bỏ chọn hết | Select all · Clear selection |
| Màu chữ · Màu từ khoá | Text colour · Keyword colour |
| Mịn da · Sáng da · Hồng hào · Nét hơn | Smooth skin · Brighten skin · Rosy · Sharpen |
| Xem thử · Áp dụng cho video đang mở | Preview · Apply to the open video |
| Tải về máy · Mở thư mục chứa video | Download · Open folder |
