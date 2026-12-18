# Auto-video

**Turn a raw talking-head recording (or just a voice recording) into a finished vertical reel — subtitles, scenes, effects, skin retouch and cleaned-up voice — in one click.**

Auto-video (the app window is titled *Xưởng Reel*, "Reel Workshop") is a local, CapCut-style editor that runs in your browser. Everything is processed on your own computer: no account, no upload, no cloud.

![Editor](docs/img/editor.png)

> **Language note.** The interface, the built-in templates and the speech recognition are currently **Vietnamese** (`language="vi"` in `server.py`). The tool itself is language-agnostic — see [Adapting to another language](docs/USER-GUIDE.md#adapting-to-another-language). A UI glossary is in the [user guide](docs/USER-GUIDE.md#ui-glossary-vietnamese--english).

## What it does

| | |
|---|---|
| **Auto-edit** | Drop in a video or a voice-only file. The tool cuts silences, transcribes the speech (Whisper, runs locally), splits it into word-timed subtitles, then lays out scenes, text styles, graphics and sound effects based on what is said (numbers → number cards, lists → checklists, "comment …" → call-to-action box). |
| **Voice-only mode** | Only have a voice recording? It builds an animated background, kinetic text and effects, so the result still looks like a designed reel. |
| **Merge clips** | Select several videos at once, reorder them, and they are joined, de-silenced and edited as one. |
| **Retouch & clean voice** | Skin smoothing, brightening, healthy tone, auto exposure, film looks — plus noise reduction and de-essing for the voice. Surface adjustments only: no face or body reshaping. |
| **12 templates, 13 style presets** | Sales pitch, breaking news, three tips, motivation, story-time, viral glitch, magazine review … each with its own fonts, colours, frames and transitions. |
| **Rich layouts & effects** | Phone, circle, Polaroid, news bar, magazine cover, strips, cinema bars, confetti, hearts, stars, rain, progress ring, bar charts, arrows, stamps, typewriter text, ribbons … |
| **Subtitle control** | Edit text inline; tick single lines or *Select all* and recolour text or keywords. |
| **Voice speed** | Default 1.00×. Slider 0.7×–1.6×, pitch preserved; subtitles and effects re-time automatically. |
| **Aspect ratios** | 9:16, 1:1, 16:9, with face-aware text placement so captions never cover the speaker. |
| **Export** | 1080×1920 / 30 fps MP4, optionally followed by a [Remotion](https://www.remotion.dev) pass (light leaks, bursts, hand-drawn frames, dust). |
| **Windows installer** | Scripts to build a self-contained `.exe` installer (Python, ffmpeg, Whisper, Remotion bundled). |

![Layouts](docs/img/layouts.png)
*A few of the built-in scene layouts, drawn by the tool's own renderer.*

## Quick start

Requirements: **Python 3.10+**, **ffmpeg** on your `PATH`, and **Chrome** (or Edge).

```bash
git clone https://github.com/linhnguyen1185/Auto-video.git
cd Auto-video
python3 -m pip install -r requirements.txt     # Windows: py -m pip install -r requirements.txt
python3 server.py --open                       # opens http://127.0.0.1:8787
```

- macOS: you can also double-click `start-mac.command`.
- Windows: double-click `start-windows.bat`.
- Change the port with the `PORT` environment variable.

Optional extras:

```bash
cd remotion && npm install      # enables the Remotion effects pass after export (Node 20+)
pip install mlx-whisper         # Apple Silicon only: faster speech recognition
```

The first time you create subtitles, the Whisper model (`large-v3-turbo`, about 1.6 GB) is downloaded. Set `WHISPER_MODEL=small` for a lighter, less accurate model.

## Documentation

- **[User guide](docs/USER-GUIDE.md)** — step-by-step with screenshots: first reel in 2 minutes, auto-build, retouch & voice cleanup, subtitles, themes, export.
- **[Windows installer](docs/WINDOWS.md)** — installing the packaged build, or building your own.
- **[How it works](docs/ARCHITECTURE.md)** — code layout, data flow, API endpoints.
- [Vietnamese guide](docs/vi/HUONG-DAN.md) — the original notes (Tiếng Việt).

## Project layout

```
server.py        local HTTP server + ffmpeg / Whisper / TTS / export pipeline
lam_dep.py       skin retouch (OpenCV + numpy)
face.swift       macOS Vision face detection        see.swift  macOS Vision image labels
web/             the editor (plain ES modules, no build step)
remotion/        optional Remotion effects pass
packaging/       Windows installer scripts (NSIS)
docs/            guides and screenshots
```

Runtime data is written next to the code in `du-lieu/` (imported media, caches) and `xuat/` (exported videos). Both are git-ignored.

## Limitations

- Speech recognition and the built-in text-to-speech voice are Vietnamese. Other languages need a small code change.
- Built-in template voices use the macOS `say -v Linh` voice; on Windows a `vi-VN` system voice is needed, otherwise templates are built silent.
- HEIC photos are supported on macOS only.
- The Windows installer has not been tested on a real Windows machine yet; reports are welcome.

## License

[MIT](LICENSE). Third-party components (ffmpeg, Whisper models, OpenCV, Remotion, fonts from Google Fonts) keep their own licenses; note in particular that Remotion has its own [company license terms](https://www.remotion.dev/license) for commercial use.
