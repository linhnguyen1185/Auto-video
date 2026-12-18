# How it works

```
Browser (web/)                                   Python server (server.py)
┌──────────────────────────────┐   HTTP/JSON   ┌──────────────────────────────────┐
│ app.js    UI, project state  │ ────────────▶ │ /api/upload   normalise to 30 fps│
│ render.js canvas renderer    │               │ /api/merge    join clips         │
│ auto.js   transcript → scenes│               │ /api/cut      silence removal    │
│ arrange.js place media       │               │ /api/enhance  retouch + voice    │
│ theme.js  fonts/palettes     │               │ /api/speed    atempo + setpts    │
│ data.js   templates          │               │ /api/transcribe  Whisper         │
│ audio.js  OfflineAudioContext│               │ /api/faces    Vision / OpenCV    │
└──────────────────────────────┘               │ /api/tts      say / SAPI         │
                                               │ /api/export/* frames+WAV → MP4   │
                                               │ /api/remotion optional FX pass   │
                                               └──────────────────────────────────┘
```

## Project model

The whole project is one JSON object (`localStorage["xuongreel"]`, exportable as a file):

- `media` — the imported video/voice: `url`, `duration`, `speed`, and for non-destructive editing `plain` (before retouch), `base` (before speed change), `enh` (retouch options).
- `words` — word-level transcript `{w, s, e}`.
- `clips[]` — blocks on the timeline, each `{id, track, start, dur, props}` with `track` ∈ `scene | media | text | fx | sub`.
- `theme` — font, palette, frame, backdrop, subtitle style, transition …

`render.js` draws any project at time *t* onto a canvas (`draw(ctx, project, t, video)`), both for the live preview and for export.

## Auto-build pipeline

`upload → (merge) → cut silences → retouch / clean voice → speed → transcribe → faces → autoBuild(words) → setProject`

- **Cut silences** detects pauses on a denoised copy with a threshold relative to the speech level, keeps 60 ms of padding, and leaves speech-free clips untouched.
- **Retouch** pipes frames from ffmpeg through `lam_dep.py` (skin mask in YCrCb, bilateral smoothing on the skin bounding box, brighten/rosy lift, one global exposure LUT) and back into ffmpeg; the audio chain is applied in the same pass.
- **autoBuild** (`web/auto.js`) picks a style from the transcript, then emits clips: sentence → scene kind, numbers → number cards, lists → checklists, emphasis → zoom punches and kinetic text.

## Export

The browser renders each frame to JPEG and posts it to `/api/export/frame`, mixes audio with an `OfflineAudioContext` into a WAV, then `/api/export/finish` runs ffmpeg. If enabled, `remotion/render.mjs` composites light leaks, bursts and dust over the result (`remotion/fx.jsx`).

## Platform notes

| Feature | macOS | Windows / Linux |
|---|---|---|
| Speech recognition | `mlx-whisper` if installed, else `faster-whisper` | `faster-whisper` (CPU, int8) |
| Face detection | Vision framework via `face.swift` (needs `swiftc`) | OpenCV Haar cascade |
| Image labels | `see.swift` (Vision) | not available |
| Text-to-speech | `say -v Linh` | Windows SAPI `vi-VN` voice, else silent placeholder |

The server only listens on `127.0.0.1` and rejects requests from other origins.
