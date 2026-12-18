"""Làm đẹp hình: mịn da, sáng da, hồng hào, cân sáng, chỉnh màu. Chỉ chỉnh bề mặt, không bóp méo mặt hay người.
Cần numpy + opencv-python-headless (bản Windows đã kèm)."""
import json, subprocess, tempfile
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

try:
    import cv2
    import numpy as np
except ImportError:
    cv2 = np = None

TONES = {  # hệ số (đỏ, lục, lam) và độ rực màu
    "none": (1.0, 1.0, 1.0, 1.0),
    "tuoi": (1.01, 1.01, 1.02, 1.18),
    "am": (1.07, 1.01, 0.93, 1.06),
    "mat": (0.95, 1.0, 1.07, 1.02),
    "hong": (1.05, 0.985, 1.02, 1.06),
    "dienanh": (1.03, 0.99, 0.96, 0.86),
}


def _check():
    if cv2 is None:
        raise RuntimeError("Chưa cài opencv-python-headless nên chưa làm đẹp được hình")


def _num(o, k):
    return max(0.0, min(1.0, float(o.get(k) or 0) / 100))


def wanted(o):
    return bool(o) and (any(_num(o, k) for k in ("smooth", "bright", "rosy", "sharp")) or bool(o.get("auto") or o.get("denoise"))
                        or o.get("tone", "none") != "none")


def _levels(frames):
    """Đường cong cân sáng chung cho cả video (tính một lần để hình không nhấp nháy)."""
    y = np.concatenate([cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)[::4, ::4].ravel() for f in frames])
    lo, hi = np.percentile(y, (0.5, 99.3))
    lo, hi = min(float(lo), 40.0), max(float(hi), 200.0)
    x = np.clip((np.arange(256) - lo) / (hi - lo), 0, 1)
    mid = float(np.clip((np.median(y) - lo) / (hi - lo), 0.05, 0.95))
    gamma = float(np.clip(np.log(0.47) / np.log(mid), 0.7, 1.15))  # tối thì nâng, cháy nhẹ thì hạ
    return (x ** gamma * 255).astype(np.float32)


def prepare(o, samples):
    """Bảng tra màu dùng chung cho mọi khung."""
    base = _levels(samples) if o.get("auto") and samples else np.arange(256, dtype=np.float32)
    r, g, b, sat = TONES.get(o.get("tone", "none"), TONES["none"])
    lut = np.dstack([np.clip(base * k, 0, 255) for k in (b, g, r)]).astype(np.uint8)
    return {"o": o, "lut": lut, "sat": sat}


def skin_mask(small):
    """Vùng da theo màu (0..1), đã làm mềm viền."""
    ycc = cv2.cvtColor(small, cv2.COLOR_BGR2YCrCb)
    m = cv2.inRange(ycc, (45, 134, 80), (250, 180, 132))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.dilate(m, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(m, (0, 0), 4).astype(np.float32) / 255


def apply(img, p):
    o = p["o"]
    smooth, bright, rosy, sharp = (_num(o, k) for k in ("smooth", "bright", "rosy", "sharp"))
    H, W = img.shape[:2]
    if o.get("denoise"):
        img = cv2.bilateralFilter(img, 5, 14, 5)
    img = cv2.LUT(img, p["lut"])
    if p["sat"] != 1.0:
        gray = cv2.cvtColor(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
        img = cv2.addWeighted(img, p["sat"], gray, 1 - p["sat"], 0)
    if smooth or bright or rosy:
        k = max(1.0, max(W, H) / 960)
        small = cv2.resize(img, (round(W / k), round(H / k)), interpolation=cv2.INTER_AREA)
        mask = skin_mask(small)
        ys, xs = np.where(mask > 0.02)
        if len(ys):
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            part, m = small[y0:y1, x0:x1], mask[y0:y1, x0:x1]
            diff = np.zeros(part.shape, np.float32)
            if smooth:
                soft = cv2.bilateralFilter(part, 0, 18 + 50 * smooth, 3 + 5 * smooth)
                diff = soft.astype(np.float32) - part.astype(np.float32)
                # chênh lệch lớn là mắt, lông mày, viền môi: giữ nguyên
                keep = np.clip(1 - (np.abs(diff).max(axis=2) - 22) / 26, 0, 1)
                diff *= (m * keep * min(1.0, 0.45 + smooth * 0.75))[..., None]
            if bright or rosy:
                base = part.astype(np.float32) + diff
                lift = (255 - base) * (0.30 * bright)
                lift += np.array([0.5, -2.0, 9.0], np.float32) * rosy  # thêm sắc hồng
                diff += lift * m[..., None]
            x2, y2 = int(x0 * W / small.shape[1]), int(y0 * H / small.shape[0])
            x3, y3 = int(np.ceil(x1 * W / small.shape[1])), int(np.ceil(y1 * H / small.shape[0]))
            x3, y3 = min(x3, W), min(y3, H)
            big = cv2.resize(diff, (x3 - x2, y3 - y2), interpolation=cv2.INTER_LINEAR)
            roi = img[y2:y3, x2:x3].astype(np.float32) + big
            img[y2:y3, x2:x3] = np.clip(roi, 0, 255).astype(np.uint8)
    if sharp:
        blur = cv2.GaussianBlur(img, (0, 0), 1.4)
        img = cv2.addWeighted(img, 1 + 0.9 * sharp, blur, -0.9 * sharp, 0)
    return img


def _dims(path):
    p = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
                        "-of", "json", str(path)], capture_output=True, text=True, check=True)
    j = json.loads(p.stdout)
    s = j["streams"][0]
    return s["width"], s["height"], float(j["format"]["duration"])


def _frame(path, t, W, H):
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", str(path), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                       capture_output=True, check=True)
    return np.frombuffer(p.stdout[:W * H * 3], np.uint8).reshape(H, W, 3).copy() if len(p.stdout) >= W * H * 3 else None


def _samples(path, W, H, dur):
    return [f for f in (_frame(path, dur * (i + 0.5) / 8, W, H) for i in range(8)) if f is not None]


def preview(src, o, t, before, after):
    """Ghi 2 ảnh trước / sau tại giây t để xem thử."""
    _check()
    W, H, dur = _dims(src)
    img = _frame(src, max(0.0, min(float(t), dur - 0.1)), W, H)
    if img is None:
        raise RuntimeError("Không đọc được khung hình")
    p = prepare(o, _samples(src, W, H, dur) if o.get("auto") else [])
    for path, f in ((before, img), (after, apply(img.copy(), p))):
        ok, data = cv2.imencode(".jpg", f, [cv2.IMWRITE_JPEG_QUALITY, 90])
        data.tofile(str(path))  # cv2.imwrite không ghi được đường dẫn có dấu tiếng Việt


def video(src, out, o, audio_filter=None):
    """Chạy cả video qua bộ làm đẹp; tiếng giữ nguyên hoặc qua bộ lọc."""
    _check()
    W, H, dur = _dims(src)
    p = prepare(o, _samples(src, W, H, dur) if o.get("auto") else [])
    read = ["ffmpeg", "-v", "error", "-i", str(src), "-map", "0:v:0", "-f", "rawvideo", "-pix_fmt", "bgr24", "-r", "30", "-"]
    write = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-i", str(src),
             "-map", "0:v:0", "-map", "1:a:0?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-g", "10", "-pix_fmt", "yuv420p"]
    write += (["-af", audio_filter, "-ar", "48000"] if audio_filter else []) + ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out)]
    size = W * H * 3
    with tempfile.TemporaryFile() as err:
        a = subprocess.Popen(read, stdout=subprocess.PIPE, stderr=err)
        b = subprocess.Popen(write, stdin=subprocess.PIPE, stderr=err)
        try:
            with ThreadPoolExecutor(4) as pool:
                queue = deque()
                while True:
                    raw = a.stdout.read(size)
                    if len(raw) < size:
                        break
                    queue.append(pool.submit(apply, np.frombuffer(raw, np.uint8).reshape(H, W, 3).copy(), p))
                    if len(queue) >= 8:
                        b.stdin.write(queue.popleft().result().tobytes())
                while queue:
                    b.stdin.write(queue.popleft().result().tobytes())
            b.stdin.close()
        except BrokenPipeError:
            pass
        finally:
            a.stdout.close()
        a.wait()
        if b.wait():
            err.seek(0)
            raise RuntimeError(err.read().decode("utf-8", "replace")[-800:])
