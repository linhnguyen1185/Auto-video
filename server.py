#!/usr/bin/env python3
"""Máy chủ cục bộ cho Xưởng Reel. Chỉ dùng thư viện chuẩn + ffmpeg (+ say, mlx_whisper nếu có)."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, threading, uuid, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse, unquote

import lam_dep

ROOT = Path(__file__).resolve().parent
WEB, DATA, OUT = ROOT / "web", ROOT / "du-lieu", ROOT / "xuat"
MEDIA, JOBS = DATA / "media", DATA / "jobs"
PORT = int(os.environ.get("PORT", "8787"))
MAC = sys.platform == "darwin"
if (ROOT / "ffmpeg").is_dir():  # bản Windows đóng gói kèm ffmpeg
    os.environ["PATH"] = str(ROOT / "ffmpeg") + os.pathsep + os.environ.get("PATH", "")
for d in (MEDIA, JOBS, OUT):
    d.mkdir(parents=True, exist_ok=True)


def run(*cmd):
    p = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8", errors="replace")
    if p.returncode:
        raise RuntimeError((p.stderr or p.stdout)[-800:])
    return p


def probe(path):
    p = run("ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", path)
    j = json.loads(p.stdout)
    return float(j["format"].get("duration", 0)), [s["codec_type"] for s in j.get("streams", [])]


def media_path(url):
    p = MEDIA / Path(url).name
    if not p.is_file():
        raise RuntimeError("Không thấy file media")
    return p


def size(path):
    p = run("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", path)
    s = json.loads(p.stdout)["streams"][0]
    return {"w": s["width"], "h": s["height"]}


def normalize(src):
    """Đưa video về 30fps, cạnh dài tối đa 1920, giữ nguyên tỉ lệ, keyframe dày để tua khi xuất không lệch khung."""
    out = MEDIA / f"v_{uuid.uuid4().hex[:8]}.mp4"
    _, kinds = probe(src)
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", src, "-map", "0:v:0"]
    if "audio" in kinds:
        cmd += ["-map", "0:a:0", "-c:a", "aac", "-ar", "48000", "-b:a", "192k"]
    cmd += ["-vf", "scale=iw*sar:ih,setsar=1,scale=w='min(1920,iw)':h='min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-g", "10", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart", out]
    run(*cmd)
    return {"url": f"/media/{out.name}", "duration": probe(out)[0], "kind": "video", "hasAudio": "audio" in kinds, **size(out)}


AUDIO_EXT = (".mp3", ".m4a", ".wav", ".aac", ".ogg", ".opus", ".flac", ".wma", ".amr")


def is_voice(path):
    """File chỉ có tiếng (kể cả mp3 có ảnh bìa)."""
    return path.suffix.lower() in AUDIO_EXT


def voice_out(args, filt):
    """Ghi file giọng đọc đã xử lý, trả thông tin cho giao diện."""
    out = MEDIA / f"a_{uuid.uuid4().hex[:8]}.m4a"
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as f:
        f.write(filt)
    try:
        run("ffmpeg", "-y", "-v", "error", *args, "-/filter_complex", f.name, "-map", "[a]", "-c:a", "aac", "-ar", "48000",
            "-ac", "2", "-b:a", "192k", "-movflags", "+faststart", out)
    finally:
        os.unlink(f.name)
    return {"url": f"/media/{out.name}", "duration": probe(out)[0], "kind": "audio", "hasAudio": True}


def normalize_voice(src):
    """Giọng đọc ghi bằng điện thoại thường nhỏ, không đều: cân về âm lượng chuẩn."""
    if "audio" not in probe(src)[1]:
        raise RuntimeError("File không có tiếng")
    return voice_out(["-i", src], "[0:a:0]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]")


def merge_voices(files):
    """Nối nhiều đoạn giọng đọc theo thứ tự."""
    parts, joins, total = [], [], 0.0
    for i, f in enumerate(files):
        dur = probe(f)[0]
        parts.append(f"[{i}:a]atrim=0:{dur:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,apad=pad_dur=0.25[s{i}];")
        if i:
            joins.append(round(total, 3))
        total += dur + 0.25
    args = [x for f in files for x in ("-i", f)]
    chain = "".join(f"[s{i}]" for i in range(len(files)))
    return {**voice_out(args, "".join(parts) + f"{chain}concat=n={len(files)}:v=0:a=1[a]"), "joins": joins}


def merge(urls):
    """Ghép nhiều video đã chuẩn hoá thành một. Đoạn khác tỉ lệ được giữ trọn trên nền mờ, tiếng cân đều."""
    files = [media_path(u) for u in urls][:40]
    if len(files) < 2:
        raise RuntimeError("Cần ít nhất 2 video để ghép")
    if all(is_voice(f) for f in files):
        return merge_voices(files)
    info = [(probe(f), size(f)) for f in files]
    groups = {}  # khung chung lấy theo tỉ lệ chiếm nhiều thời lượng nhất
    for (dur, _), s in info:
        g = groups.setdefault(round(s["w"] / s["h"], 1), [0, s])
        g[0] += dur
        if s["w"] * s["h"] > g[1]["w"] * g[1]["h"]:
            g[1] = s
    best = max(groups.values(), key=lambda g: g[0])[1]
    W, H = best["w"], best["h"]
    parts, joins, total = [], [], 0.0
    for i, ((dur, kinds), s) in enumerate(info):
        if abs((s["w"] / s["h"]) / (W / H) - 1) < 0.03:
            parts.append(f"[{i}:v]scale={W}:{H},setsar=1,fps=30,format=yuv420p[v{i}];")
        else:
            parts.append(f"[{i}:v]split[a{i}][b{i}];"
                         f"[a{i}]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:2,eq=brightness=-0.08[bg{i}];"
                         f"[b{i}]scale={W}:{H}:force_original_aspect_ratio=decrease:force_divisible_by=2[fg{i}];"
                         f"[bg{i}][fg{i}]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=30,format=yuv420p[v{i}];")
        if "audio" in kinds:
            sound = f"[{i}:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo,apad"
        else:
            sound = "anullsrc=r=48000:cl=stereo"
        parts.append(f"{sound},atrim=0:{dur:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={max(0, dur - 0.04):.3f}:d=0.04[s{i}];")
        if i:
            joins.append(round(total, 3))
        total += dur
    chain = "".join(f"[v{i}][s{i}]" for i in range(len(files)))
    out = MEDIA / f"v_{uuid.uuid4().hex[:8]}.mp4"
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as f:
        f.write("".join(parts) + f"{chain}concat=n={len(files)}:v=1:a=1[v][a]")
    try:
        cmd = ["ffmpeg", "-y", "-v", "error"]
        for src in files:
            cmd += ["-i", src]
        run(*cmd, "-/filter_complex", f.name, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast",
            "-crf", "20", "-g", "10", "-c:a", "aac", "-ar", "48000", "-b:a", "192k", "-movflags", "+faststart", out)
    finally:
        os.unlink(f.name)
    return {"url": f"/media/{out.name}", "duration": probe(out)[0], "kind": "video",
            "hasAudio": any("audio" in kinds for (_, kinds), _ in info), "joins": joins, "w": W, "h": H}


CLEAN = {
    # nhẹ: bỏ ù, giảm ồn nền, bớt đục, rõ tiếng, đều âm lượng
    "nhe": "highpass=f=75,afftdn=nr=18:nf=-30:tn=1,agate=threshold=0.014:ratio=1.8:range=0.2:attack=6:release=250,equalizer=f=280:t=q:w=1:g=-2.5,equalizer=f=3200:t=q:w=1.2:g=3,"
           "equalizer=f=9500:t=q:w=1:g=2,deesser=i=0.25,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=140:makeup=2,"
           "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
    # mạnh: phòng ồn, quạt, xe cộ
    "manh": "highpass=f=95,lowpass=f=13000,afftdn=nr=24:nf=-32:tn=1,anlmdn=s=0.0008:p=0.004:r=0.008,"
            "agate=threshold=0.018:ratio=2.5:attack=6:release=220,equalizer=f=280:t=q:w=1:g=-3,equalizer=f=3000:t=q:w=1.2:g=3.5,"
            "deesser=i=0.3,acompressor=threshold=-21dB:ratio=3:attack=8:release=160:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
}


def enhance(url, clean=None, beauty=None):
    """Lọc tiếng và làm đẹp hình. Độ dài không đổi nên phụ đề vẫn khớp."""
    src = media_path(url)
    dur, kinds = probe(src)
    filt = CLEAN.get(clean or "") if "audio" in kinds else None
    if is_voice(src):
        return voice_out(["-i", src], f"[0:a]{filt}[a]") if filt else {"url": url, "duration": dur, "kind": "audio", "hasAudio": True}
    look = lam_dep.wanted(beauty)
    if not filt and not look:
        return {"url": url, "duration": dur, "kind": "video", "hasAudio": "audio" in kinds, **size(src)}
    out = MEDIA / f"v_{uuid.uuid4().hex[:8]}.mp4"
    if look:
        lam_dep.video(src, out, beauty, filt)
    else:  # chỉ lọc tiếng: chép nguyên hình
        run("ffmpeg", "-y", "-v", "error", "-i", src, "-map", "0:v:0", "-map", "0:a:0", "-c:v", "copy", "-af", filt,
            "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out)
    return {"url": f"/media/{out.name}", "duration": probe(out)[0], "kind": "video", "hasAudio": "audio" in kinds, **size(out)}


def beauty_preview(url, beauty, t):
    src = media_path(url)
    name = uuid.uuid4().hex[:8]
    for old in MEDIA.glob("pv_*.jpg"):
        old.unlink(missing_ok=True)
    before, after = MEDIA / f"pv_{name}_a.jpg", MEDIA / f"pv_{name}_b.jpg"
    lam_dep.preview(src, beauty or {}, t, before, after)
    return {"before": f"/media/{before.name}", "after": f"/media/{after.name}"}


def silence_level(src):
    """Ngưỡng lặng theo độ to thật của bản đã lọc ồn, để tiếng quạt, tiếng xe không bị tính là đang nói."""
    log = run("ffmpeg", "-i", src, "-vn", "-af", DENOISE + ",volumedetect", "-f", "null", "-").stderr
    m = re.search(r"max_volume: (-?[\d.]+) dB", log)
    return max(-48.0, min(-22.0, float(m[1]) - 30)) if m else -34.0


DENOISE = "highpass=f=90,afftdn=nr=20:nf=-30:tn=1"


def cut_silence(url, marks=()):
    src = media_path(url)
    dur, kinds = probe(src)
    if "audio" not in kinds:
        raise RuntimeError("Video không có tiếng để cắt lặng")
    voice = is_voice(src)
    log = run("ffmpeg", "-i", src, "-vn", "-af", f"{DENOISE},silencedetect=n={silence_level(src):.1f}dB:d=0.25", "-f", "null", "-").stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    keep, pos = [], 0.0
    for i, s in enumerate(starts):
        e = ends[i] if i < len(ends) else dur
        if s + 0.06 > pos:
            keep.append((pos, min(s + 0.06, dur)))
        pos = max(pos, e - 0.06)
    if dur - pos > 0.1:
        keep.append((pos, dur))
    keep = [(a, b) for a, b in keep if b - a > 0.12]
    # video ghép: đoạn nào gần như không có lời (clip câm, cảnh minh hoạ) thì giữ nguyên, không xoá mất
    edges = [0.0, *marks, dur] if marks else []
    mute = [(a, b) for a, b in zip(edges, edges[1:]) if sum(max(0, min(b, y) - max(a, x)) for x, y in keep) < 0.25 * (b - a)]
    merged = []
    for a, b in sorted(keep + mute):
        if merged and a <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    keep = merged
    if not keep:
        raise RuntimeError("Cả file đều im lặng, không có lời để dựng")
    # chỗ nối các đoạn dời theo phần đã cắt
    joins_new = [round(sum(max(0, min(b, t) - a) for a, b in keep), 3) for t in marks]
    if voice:
        filt = "".join(f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[a{i}];" for i, (a, b) in enumerate(keep))
        res = voice_out(["-i", src], filt + "".join(f"[a{i}]" for i in range(len(keep))) + f"concat=n={len(keep)}:v=0:a=1[a]")
        return {**res, "joins": joins_new, "removed": round(dur - res["duration"], 2)}
    parts = "".join(f"[0:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS[v{i}];[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[a{i}];"
                    for i, (a, b) in enumerate(keep))
    joins = "".join(f"[v{i}][a{i}]" for i in range(len(keep)))
    out = MEDIA / f"v_{uuid.uuid4().hex[:8]}.mp4"
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as f:
        f.write(f"{parts}{joins}concat=n={len(keep)}:v=1:a=1[v][a]")
    try:
        run("ffmpeg", "-y", "-v", "error", "-i", src, "-/filter_complex", f.name, "-map", "[v]", "-map", "[a]",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-g", "10", "-c:a", "aac", "-b:a", "192k", out)
    finally:
        os.unlink(f.name)
    new = probe(out)[0]
    return {"url": f"/media/{out.name}", "joins": joins_new, "duration": new, "removed": round(dur - new, 2), "kind": "video", "hasAudio": True, **size(out)}


def speed_up(url, k):
    """Tăng tốc giọng và hình, giữ nguyên cao độ."""
    k = max(0.5, min(2.0, float(k)))
    src = media_path(url)
    if is_voice(src):
        return voice_out(["-i", src], f"[0:a]atempo={k}[a]")
    out = MEDIA / f"v_{uuid.uuid4().hex[:8]}.mp4"
    run("ffmpeg", "-y", "-v", "error", "-i", src, "-filter_complex", f"[0:v]setpts=PTS/{k},fps=30[v];[0:a]atempo={k}[a]",
        "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-g", "10", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out)
    return {"url": f"/media/{out.name}", "duration": probe(out)[0], "kind": "video", "hasAudio": True, **size(out)}


def swift_tool(name, source):
    """Biên dịch 1 lần công cụ dùng Vision có sẵn của macOS."""
    exe, src = DATA / name, ROOT / source
    if not exe.is_file() or exe.stat().st_mtime < src.stat().st_mtime:
        if not shutil.which("swiftc"):
            raise RuntimeError("Máy chưa có swiftc (cài Xcode Command Line Tools) nên không nhận diện được hình")
        run("swiftc", "-O", src, "-o", exe)
    return exe


def broll(src):
    """Video minh hoạ: giữ nguyên tỉ lệ (không cắt khung), bỏ tiếng."""
    out = MEDIA / f"b_{uuid.uuid4().hex[:8]}.mp4"
    run("ffmpeg", "-y", "-v", "error", "-i", src, "-map", "0:v:0", "-an", "-t", "60",
        "-vf", "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-g", "10", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out)
    return {"url": f"/media/{out.name}", "duration": probe(out)[0], "kind": "video"}


def see(url):
    """Đoán nội dung ảnh / video minh hoạ: nhãn vật thể và chữ trên hình."""
    src = media_path(url)
    cache = DATA / f"see_{src.stem}.json"
    if cache.is_file():
        return json.loads(cache.read_text(encoding="utf-8"))
    if not MAC:  # Windows: khớp media theo tên file và mô tả người dùng ghi
        return {"labels": [], "text": []}
    exe = swift_tool("seebin", "see.swift")
    with tempfile.TemporaryDirectory() as td:
        if src.suffix == ".mp4":
            dur = probe(src)[0]
            for i, at in enumerate((0.15, 0.5, 0.85)):
                run("ffmpeg", "-y", "-v", "error", "-ss", f"{dur * at:.2f}", "-i", src, "-frames:v", "1", Path(td) / f"{i}.jpg")
            frames = sorted(Path(td).glob("*.jpg"))
        else:
            frames = [src]
        lines = run(exe, *frames).stdout.splitlines() if frames else []
    labels, text = [], []
    for line in lines:
        j = json.loads(line or "{}")
        labels += [x for x in j.get("labels", []) if x not in labels]
        text += [x for x in j.get("text", []) if x not in text]
    res = {"labels": labels[:12], "text": text[:60]}
    cache.write_text(json.dumps(res), encoding="utf-8")
    return res


def faces_opencv(frames):
    """Windows / Linux: nhận diện mặt bằng OpenCV, trả [x, y, w, h] theo tỉ lệ khung."""
    try:
        import cv2
        import numpy as np
    except ImportError:
        raise RuntimeError("Chưa cài opencv-python-headless nên không nhận diện được mặt")
    net = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    for f in frames:
        # đọc qua numpy vì cv2.imread không mở được đường dẫn có dấu tiếng Việt
        img = cv2.imdecode(np.fromfile(str(f), np.uint8), cv2.IMREAD_GRAYSCALE)
        h, w = img.shape
        found = net.detectMultiScale(img, scaleFactor=1.1, minNeighbors=6, minSize=(w // 10, w // 10))
        yield [[float(x / w), float(y / h), float(bw / w), float(bh / h)] for x, y, bw, bh in found]


def faces(url):
    src = media_path(url)
    cache = DATA / f"faces_{src.stem}.json"
    if cache.is_file():
        return json.loads(cache.read_text(encoding="utf-8"))
    step = 0.4
    exe = swift_tool("facebin", "face.swift") if MAC else None
    with tempfile.TemporaryDirectory() as td:
        run("ffmpeg", "-y", "-v", "error", "-i", src, "-vf", f"fps={1 / step},scale=640:640:force_original_aspect_ratio=decrease", "-q:v", "4", Path(td) / "%05d.jpg")
        frames = sorted(Path(td).glob("*.jpg"))
        if MAC:
            lines = run(exe, *frames).stdout.split() if frames else []
        else:
            lines = [json.dumps(found) for found in faces_opencv(frames)]
    out = []
    for i, line in enumerate(lines):
        found = json.loads(line) or []
        out.append({"t": round(i * step, 2), "b": max(found, key=lambda b: b[2] * b[3]) if found else None})
    res = {"list": out}
    cache.write_text(json.dumps(res), encoding="utf-8")
    return res


def pcm16k(path):
    """Tiếng của video thành mảng mẫu 16 kHz. Không dùng bộ đọc của faster-whisper vì PyAV mới bỏ tham số nó gọi."""
    import numpy as np
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                       capture_output=True)
    if p.returncode or not p.stdout:
        raise RuntimeError("Không đọc được tiếng của video: " + p.stderr.decode("utf-8", "replace")[-300:])
    return np.frombuffer(p.stdout, np.float32).copy()


def whisper_words(path):
    """Mốc từng từ: Mac chip Apple dùng mlx_whisper, máy khác dùng faster-whisper."""
    prompt = "Video tiếng Việt nói về AI, Claude, ChatGPT, editor, edit video, phụ đề."
    try:
        import mlx_whisper
    except ImportError:
        pass
    else:
        r = mlx_whisper.transcribe(path, path_or_hf_repo="mlx-community/whisper-large-v3-turbo", language="vi",
                                   word_timestamps=True, condition_on_previous_text=False, initial_prompt=prompt)
        return [{"w": w["word"].strip(), "s": w["start"], "e": w["end"]} for seg in r["segments"] for w in seg.get("words", [])]
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        raise RuntimeError("Chưa cài bộ nghe giọng (faster-whisper) nên không tự tạo phụ đề được")
    global WHISPER
    if WHISPER is None:  # lần đầu tải mô hình về thư mục du-lieu
        WHISPER = WhisperModel(os.environ.get("WHISPER_MODEL", "large-v3-turbo"), device="cpu", compute_type="int8",
                               download_root=str(DATA / "model"))
    segments, _ = WHISPER.transcribe(pcm16k(path), language="vi", word_timestamps=True, condition_on_previous_text=False,
                                     initial_prompt=prompt)
    return [{"w": w.word.strip(), "s": float(w.start), "e": float(w.end)} for seg in segments for w in seg.words or []]


WHISPER = None


def transcribe(url):
    words = whisper_words(str(media_path(url)))
    for i in range(len(words) - 2):  # lỗi nghe hay gặp
        if words[i]["w"].lower() == "vai" and words[i + 1]["w"].lower() == "nặng" and words[i + 2]["w"].lower().startswith("lãi"):
            words[i]["w"] = "vay" if words[i]["w"].islower() else "Vay"
    return {"words": words}


def speak(txt, out, line, rate):
    """Đọc 1 câu ra file. Máy không có giọng tiếng Việt thì tạo khoảng lặng đúng độ dài để vẫn dựng được mẫu."""
    if MAC:
        run("say", "-v", "Linh", "-r", str(rate), "-o", out, "-f", txt)
        return out
    wav = out.with_suffix(".say.wav")
    if sys.platform == "win32":
        script = ("Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                  "$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'vi-VN' } | Select-Object -First 1; "
                  "if (-not $v) { exit 2 }; $s.SelectVoice($v.VoiceInfo.Name); "
                  f"$s.SetOutputToWaveFile('{wav}'); $s.Speak([IO.File]::ReadAllText('{txt}', [Text.Encoding]::UTF8)); $s.Dispose()")
        if subprocess.run(["powershell", "-NoProfile", "-Command", script], capture_output=True).returncode == 0:
            return wav
    # tiếng rất nhỏ (không nghe được) để bước cắt lặng không xoá mất cả câu
    seconds = max(1.0, len(line.split()) * 60 / rate * 0.95)
    run("ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=40:sample_rate=48000", "-af", "volume=-20dB",
        "-t", f"{seconds:.2f}", wav)
    return wav


def tts(lines, rate):
    """Đọc từng câu bằng giọng tiếng Việt của macOS, trả mốc thời gian chính xác theo câu."""
    lines = [str(x).strip() for x in lines if str(x).strip()][:200]
    key = hashlib.sha1(json.dumps([lines, rate, 2]).encode()).hexdigest()[:12]
    wav, meta = MEDIA / f"tts_{key}.wav", MEDIA / f"tts_{key}.json"
    if wav.is_file() and meta.is_file():
        return json.loads(meta.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory() as td:
        times, t, files = [], 0.15, []
        silence = Path(td) / "lead.wav"
        run("ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "0.15", silence)
        files.append(silence)
        for i, line in enumerate(lines):
            txt, aiff, part = Path(td) / f"{i}.txt", Path(td) / f"{i}.aiff", Path(td) / f"{i}.wav"
            txt.write_text(line, encoding="utf-8")
            aiff = speak(txt, aiff, line, int(rate))
            run("ffmpeg", "-y", "-v", "error", "-i", aiff, "-af",
                "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                "silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.16",
                "-ar", "48000", "-ac", "1", part)
            d = probe(part)[0]
            times.append({"s": round(t, 3), "e": round(t + d, 3)})
            t += d
            files.append(part)
        lst = Path(td) / "list.txt"
        lst.write_text("".join(f"file '{p.as_posix()}'\n" for p in files), encoding="utf-8")
        run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", wav)
    res = {"url": f"/media/{wav.name}", "times": times, "duration": round(t + 0.6, 2)}
    meta.write_text(json.dumps(res), encoding="utf-8")
    return res


def job_dir(job):
    if not re.fullmatch(r"[0-9a-f]{32}", job or ""):
        raise RuntimeError("Job không hợp lệ")
    return JOBS / job


def node_bin():
    """node có thể nằm trong nvm và không có trong PATH khi mở tool bằng cách bấm đúp."""
    packed = ROOT.parent / "node" / "node.exe"  # bản Windows đóng gói kèm
    if packed.is_file():
        return str(packed)
    found = sorted(Path.home().glob(".nvm/versions/node/*/bin/node"))
    return shutil.which("node") or (str(found[-1]) if found else None)


def remotion_ready():
    return bool(node_bin()) and (ROOT / "remotion" / "node_modules" / "@remotion" / "renderer").is_dir()


def remotion_fx(name, plan):
    """Cho Remotion phủ hiệu ứng lên video vừa xuất, ra một file mới."""
    if not remotion_ready():
        raise RuntimeError("Máy này chưa có Remotion")
    src = OUT / Path(name).name
    if not src.is_file():
        raise RuntimeError("Không thấy video vừa xuất")
    out = src.with_name(f"{src.stem}-remotion.mp4")
    with tempfile.TemporaryDirectory() as td:
        f = Path(td) / "plan.json"
        f.write_text(json.dumps(plan), encoding="utf-8")
        run(node_bin(), ROOT / "remotion" / "render.mjs", src, f, out)
    return {"url": f"/xuat/{out.name}", "path": str(out)}


def finish(job, name, fps):
    d = job_dir(job)
    safe = re.sub(r"[^\w\- ]+", "", name, flags=re.UNICODE).strip() or "reel"
    out, n = OUT / f"{safe}.mp4", 2
    while out.exists():
        out, n = OUT / f"{safe}-{n}.mp4", n + 1
    run("ffmpeg", "-y", "-v", "error", "-framerate", str(int(fps)), "-i", d / "%06d.jpg", "-i", d / "audio.wav",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart", out)
    shutil.rmtree(d)
    return {"url": f"/xuat/{out.name}", "path": str(out)}


def reveal(url):
    """Mở thư mục chứa video đã xuất và chọn sẵn file."""
    p = OUT / Path(unquote(url)).name
    if not p.is_file():
        raise RuntimeError("Không thấy video đã xuất")
    if sys.platform == "win32":
        subprocess.Popen(f'explorer /select,"{p}"')
    elif MAC:
        subprocess.Popen(["open", "-R", str(p)])
    else:
        subprocess.Popen(["xdg-open", str(p.parent)])
    return {}


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mp4": "video/mp4", ".wav": "audio/wav"}

    def log_message(self, fmt, *args):
        if args and str(args[1] if len(args) > 1 else "")[:1] in "45":
            super().log_message(fmt, *args)

    def local_only(self):
        ok_hosts = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
        origin = self.headers.get("Origin")
        if self.headers.get("Host") not in ok_hosts or (origin and urlparse(origin).netloc not in ok_hosts):
            self.send_error(403)
            return False
        return True

    def translate_path(self, path):
        p = urlparse(path).path
        from urllib.parse import unquote
        p = unquote(p)
        if p.startswith("/media/"):
            return str(MEDIA / Path(p).name)
        if p.startswith("/xuat/"):
            return str(OUT / Path(p).name)
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if not self.local_only():
            return
        # Trả theo khoảng (Range) để trình duyệt tua được video
        rng = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        path = Path(self.translate_path(self.path))
        if rng and path.is_file():
            size = path.stat().st_size
            a = int(rng[1]) if rng[1] else max(0, size - int(rng[2] or 0))
            b = min(int(rng[2]), size - 1) if rng[1] and rng[2] else size - 1
            self.send_response(206)
            self.send_header("Content-Type", self.guess_type(str(path)))
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
            self.send_header("Content-Length", str(max(0, b - a + 1)))
            self.end_headers()
            with open(path, "rb") as f:
                f.seek(a)
                try:
                    self.wfile.write(f.read(b - a + 1))
                except (BrokenPipeError, ConnectionResetError):
                    pass
            return
        super().do_GET()

    def do_POST(self):
        if not self.local_only():
            return
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        n = int(self.headers.get("Content-Length", 0))
        try:
            if u.path == "/api/upload":
                ext = Path(q.get("name", "x.mp4")).suffix.lower()
                if ext not in (".mp4", ".mov", ".m4v", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".heic", ".gif", *AUDIO_EXT):
                    raise RuntimeError("Định dạng không hỗ trợ")
                raw = MEDIA / f"u_{uuid.uuid4().hex[:8]}{ext}"
                with open(raw, "wb") as f:
                    left = n
                    while left > 0:
                        chunk = self.rfile.read(min(left, 1 << 20))
                        if not chunk:
                            break
                        f.write(chunk)
                        left -= len(chunk)
                if q.get("broll") and ext in (".mp4", ".mov", ".m4v", ".webm", ".gif"):
                    res = broll(raw)
                    raw.unlink()
                elif ext == ".heic":
                    jpg = raw.with_suffix(".jpg")
                    if not MAC:
                        raw.unlink()
                        raise RuntimeError("Ảnh HEIC chưa mở được trên Windows, hãy lưu lại thành JPG")
                    run("sips", "-s", "format", "jpeg", raw, "--out", jpg)
                    raw.unlink()
                    res = {"url": f"/media/{jpg.name}", "kind": "image"}
                elif ext in (".mp4", ".mov", ".m4v", ".webm"):
                    # ghi âm đôi khi mang đuôi .mp4 / .webm: không có hình thì coi là giọng đọc
                    res = normalize(raw) if "video" in probe(raw)[1] else normalize_voice(raw)
                    raw.unlink()
                elif ext in AUDIO_EXT:
                    res = normalize_voice(raw)
                    raw.unlink()
                else:
                    res = {"url": f"/media/{raw.name}", "kind": "image"}
            else:
                body = self.rfile.read(n)
                if u.path == "/api/export/frame":
                    (job_dir(q["job"]) / f"{int(q['i']):06d}.jpg").write_bytes(body)
                    res = {}
                elif u.path == "/api/export/audio":
                    (job_dir(q["job"]) / "audio.wav").write_bytes(body)
                    res = {}
                else:
                    j = json.loads(body or b"{}")
                    if u.path == "/api/export/start":
                        job = uuid.uuid4().hex
                        (JOBS / job).mkdir()
                        res = {"job": job}
                    elif u.path == "/api/remotion/status":
                        res = {"ready": remotion_ready()}
                    elif u.path == "/api/remotion":
                        res = remotion_fx(j["name"], j["plan"])
                    elif u.path == "/api/export/finish":
                        res = finish(j["job"], j.get("name", "reel"), j.get("fps", 30))
                    elif u.path == "/api/reveal":
                        res = reveal(j["url"])
                    elif u.path == "/api/tts":
                        res = tts(j["lines"], j.get("rate", 230))
                    elif u.path == "/api/cut":
                        res = cut_silence(j["url"], j.get("joins") or [])
                    elif u.path == "/api/merge":
                        res = merge(j["urls"])
                    elif u.path == "/api/faces":
                        res = faces(j["url"])
                    elif u.path == "/api/speed":
                        res = speed_up(j["url"], j["k"])
                    elif u.path == "/api/enhance":
                        res = enhance(j["url"], j.get("clean"), j.get("beauty"))
                    elif u.path == "/api/beauty_preview":
                        res = beauty_preview(j["url"], j.get("beauty"), j.get("t", 1))
                    elif u.path == "/api/see":
                        res = see(j["url"])
                    elif u.path == "/api/transcribe":
                        res = transcribe(j["url"])
                    else:
                        return self.send_error(404)
            self.reply(200, res)
        except Exception as e:  # trả lỗi đọc được cho giao diện
            self.reply(500, {"error": str(e)})

    def reply(self, code, obj):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    os.chdir(WEB)
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:  # đã có một cửa sổ đang chạy tool
        webbrowser.open(f"http://127.0.0.1:{PORT}")
        sys.exit(f"Cổng {PORT} đang được dùng, đã mở trình duyệt tới đó.")
    print(f"Xưởng Reel: http://127.0.0.1:{PORT}  (Ctrl+C để tắt)")
    if "--open" in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(f"http://127.0.0.1:{PORT}")).start()
    srv.serve_forever()
