// Vẽ 1 khung 1080x1920 tại giây t. Xem trước và xuất file dùng chung hàm này nên giống hệt nhau.
// Khung xuất đổi được: 9:16, 1:1, 16:9. Chữ và đồ hoạ vẽ trong một "cột" rộng 1080 đơn vị đặt giữa khung,
// phóng theo U; cột cao DH đơn vị, lệch ngang OX. Toạ độ trong dự án luôn tính trên cột cao 1920.
import { FONTS, PALETTES, FILTERS, DEFAULT_THEME, FONT_CSS } from './theme.js';

export const RATIOS = { '9:16': [1080, 1920, 1], '1:1': [1080, 1080, 0.74], '16:9': [1920, 1080, 0.74] };
export let W = 1080, H = 1920;
let U = 1, OX = 0, DH = 1920;
export function setRatio(name) {
  [W, H, U] = RATIOS[name] || RATIOS['9:16'];
  DH = H / U; OX = W / U / 2 - 540;
  if (face.width !== W || face.height !== H) { face.width = W; face.height = H; }
}
const wide = () => W >= H;                       // vuông hoặc ngang
const toDesign = r => r && [r[0] / U - OX, r[1] / U, r[2] / U - OX, r[3] / U];
// cảnh vẽ sẵn cho khung dọc: ở khung vuông / ngang thì phóng phần [y0, y1] cho vừa chiều cao. Trả [x, y, tỉ lệ].
const PARTS = { editor: [270, 1440], number: [650, 1300], tech: [188, 1660] };
function column(kind) {
  if (!wide()) return [0, 0, 1];
  const [y0, y1] = PARTS[kind], s = Math.min(W / 1080, H / (y1 - y0 + 100));
  return [(W - 1080 * s) / 2, H / 2 - (y0 + y1) / 2 * s, s];
}
const toColumn = (g, kind) => { const [x, y, s] = column(kind); g.translate(x, y); g.scale(s, s); };
const fromColumn = (kind, [x0, y0, x1, y1]) => { const [x, y, s] = column(kind); return toDesign([x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s]); };
// Giải mã từ kênh mẫu: sans đậm khít (Inter) + serif nghiêng đậm (Playfair Display), trắng chuyển màu đào.
// Giao diện đang chọn: phông (SANS/SERIF), bảng màu C, các lựa chọn T.
let SANS = '', SERIF = '', F = FONTS.kenh, C = PALETTES.cam, T = DEFAULT_THEME;
function useTheme(project) {
  T = { ...DEFAULT_THEME, ...project.theme };
  F = FONTS[T.font] || FONTS.kenh;
  SANS = `"${F.sans}", -apple-system, "Helvetica Neue", sans-serif`;
  SERIF = `"${F.serif}", "Times New Roman", serif`;
  C = { ...(PALETTES[T.palette] || PALETTES.cam) };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const back = x => { x = clamp(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
function font(px, w = 800, fam = SANS, it = '') {
  if (fam === SERIF) { if (!F.italic) it = ''; w = F.w ?? w; px *= F.k ?? 1; }
  return `${it} ${w} ${px}px ${fam}`;
}
// canvas không tự tải bộ chữ tiếng Việt: phải gọi tải trước khi vẽ / xuất
const VN = 'AaĂăÂâĐđÊêÔôƠơƯư ắằẳẵặấầẩẫậếềểễệốồổỗộớờởỡợứừửữự ỳýỷỹỵ';
export function loadFonts() {
  let link = document.querySelector('link[data-theme-fonts]');
  if (!link) {
    link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONT_CSS }); link.dataset.themeFonts = 1;
    link.ready = new Promise(res => { link.onload = link.onerror = res; setTimeout(res, 8000); });
    document.head.append(link);
  }
  const names = [...new Set(Object.values(FONTS).flatMap(f => [f.sans, f.serif]))];
  return link.ready.then(() => Promise.all(names.flatMap(n => ['600', '700', '800', 'italic 700', 'italic 800'].map(w => document.fonts.load(`${w} 60px "${n}"`, VN).catch(() => {})))));
}
function grad(g, y, h, a, b) { const l = g.createLinearGradient(0, y - h / 2, 0, y + h / 2); l.addColorStop(0.3, a); l.addColorStop(1, b); return l; }
// một cụm chữ hiện kiểu kênh: nhoè → nét và trồi lên
function reveal(g, k, fn) {
  if (k <= 0) return;
  g.save(); g.globalAlpha *= ease(k);
  if (T.reveal === 'bat') g.translate(0, (1 - back(k)) * 46);
  else if (T.reveal === 'truot') g.translate((ease(k) - 1) * 90, 0);
  else if (T.reveal !== 'mo') { g.translate(0, (1 - ease(k)) * 18); if (k < 1) g.filter = `blur(${((1 - k) * 10).toFixed(1)}px)`; }
  fn(); g.restore();
}
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function box(g, x, y, w, h, r, fill, stroke, sw = 3) {
  rr(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.stroke(); }
}
function txt(g, s, x, y, px, color = '#fff', opt = {}) {
  g.font = font(px, opt.w ?? 800, opt.fam ?? SANS, opt.it ?? '');
  g.textAlign = opt.align ?? 'center'; g.textBaseline = 'middle';
  if (opt.max) { const m = g.measureText(s).width; if (m > opt.max) g.font = font(px * opt.max / m, opt.w ?? 800, opt.fam ?? SANS, opt.it ?? ''); }
  g.fillStyle = color; g.fillText(s, x, y);
}
function wrap(g, text, maxW) {
  const lines = []; let cur = '';
  for (const word of String(text).split(/\s+/)) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && g.measureText(next).width > maxW) { lines.push(cur); cur = word; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- Người nói ----------
// Có video thì vẽ video; chưa có thì vẽ nhân vật mẫu (hình vẽ) để dựng thử.
function drawPresenter(g, t, talking, accent) {
  if (T.cover === 'canh') return drawScenery(g, t);
  if (T.cover === 'mic') return drawSpeaker(g, t, talking, accent);
  const she = T.cover === 'nu';
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#cdbfae'); bg.addColorStop(1, '#8d7663');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  box(g, 60, 180, 300, 1000, 12, '#a98f77'); box(g, 760, 120, 270, 1100, 12, '#5b4638');
  for (let i = 0; i < 5; i++) box(g, 790, 190 + i * 190, 210, 14, 7, '#7a604d');
  const bob = Math.sin(t * 2.1) * 6;
  g.save(); g.translate(0, bob);
  g.fillStyle = she ? '#4a2c22' : '#2b2421'; g.beginPath(); g.ellipse(540, she ? 990 : 930, she ? 285 : 255, she ? 420 : 330, 0, 0, 7); g.fill();
  g.fillStyle = she ? '#c8677f' : '#4a7fb0'; rr(g, 220, 1170, 640, 800, 220); g.fill();
  g.fillStyle = '#f0c3a0'; rr(g, 480, 1060, 120, 170, 50); g.fill();
  g.beginPath(); g.ellipse(540, 900, 180, 215, 0, 0, 7); g.fill();
  g.fillStyle = she ? '#4a2c22' : '#2b2421'; g.beginPath(); g.ellipse(540, 735, 200, 110, 0, Math.PI, 0); g.fill();
  const blink = (t % 3.4) < 0.12 ? 0.15 : 1;
  for (const x of [470, 610]) {
    g.fillStyle = '#2b2421'; g.beginPath(); g.ellipse(x, 890, 15, 19 * blink, 0, 0, 7); g.fill();
    if (!she) { g.strokeStyle = '#3a2d28'; g.lineWidth = 7; g.beginPath(); g.arc(x, 890, 55, 0, 7); g.stroke(); }
  }
  if (!she) { g.beginPath(); g.moveTo(525, 885); g.quadraticCurveTo(540, 870, 555, 885); g.stroke(); }
  const open = talking ? 8 + Math.abs(Math.sin(t * 14)) * 26 : 6;
  g.fillStyle = '#9c3f42'; g.beginPath(); g.ellipse(540, 1010, 46, open, 0, 0, 7); g.fill();
  const hand = Math.sin(t * 3.2) * 25;
  g.fillStyle = '#f0c3a0'; g.beginPath(); g.ellipse(330, 1470 + hand, 70, 92, -0.5, 0, 7); g.fill();
  g.beginPath(); g.ellipse(755, 1470 - hand, 70, 92, 0.5, 0, 7); g.fill();
  box(g, 455, 1320, 170, 170, 40, accent); txt(g, '✳', 540, 1408, 110, '#fff');
  g.restore();
  box(g, 0, 1640, W, 280, 0, '#b08a63');
}

function drawSpeaker(g, t, talking, accent) {
  const bg = g.createRadialGradient(540, 820, 80, 540, 960, 1300);
  bg.addColorStop(0, C.deepB); bg.addColorStop(1, '#05040a'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = '#100d14'; g.beginPath(); g.ellipse(540, 870, 190, 230, 0, 0, 7); g.fill(); rr(g, 190, 1130, 700, 850, 260); g.fill();
  g.strokeStyle = accent; g.lineWidth = 8; g.beginPath(); g.ellipse(540, 870, 190, 230, 0, -2.6, -0.5); g.stroke();
  const a = talking ? 1 + Math.abs(Math.sin(t * 9)) * 0.5 : 1;
  for (let i = 1; i < 4; i++) { g.globalAlpha = 0.4 / i; g.beginPath(); g.arc(540, 1210, (70 + i * 45) * a, 0, 7); g.stroke(); }
  g.globalAlpha = 1; box(g, 480, 1130, 120, 190, 60, '#d9d9e0'); box(g, 525, 1320, 30, 300, 10, '#7d7d86'); box(g, 420, 1600, 240, 36, 18, '#7d7d86');
}
function drawScenery(g, t) {
  const sky = g.createLinearGradient(0, 0, 0, 1400); sky.addColorStop(0, '#2b2a63'); sky.addColorStop(0.55, '#e06a6a'); sky.addColorStop(1, '#ffd08a');
  g.fillStyle = sky; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(540, 1080 + Math.sin(t * 0.4) * 12, 170, 0, 7); g.fill();
  [['#8a4a6a', 1180, 130], ['#4f2f52', 1330, 110], ['#241a33', 1500, 90]].forEach(([c, y, h], k) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, 1920);
    for (let x = 0; x <= 1080; x += 40) g.lineTo(x, y + Math.sin(x / (150 + k * 60) + k * 2) * h);
    g.lineTo(1080, 1920); g.fill();
  });
}

// Đặt video gốc vào khung đích: tỉ lệ gần nhau thì phủ kín quanh khuôn mặt, lệch nhiều thì giữ trọn trên nền mờ.
// Dự án chỉ có giọng đọc: không có hình quay, tool tự vẽ hình nền chuyển động
export const voiceOnly = project => project.media?.kind === 'audio';
const hosted = project => project.theme?.voice === 'host';
const orb = () => ({ x: W / 2, y: H * (wide() ? 0.46 : 0.42), r: Math.min(W, H) * (wide() ? 0.14 : 0.2) });
// Hình nền giọng đọc: chuyển màu, đốm sáng trôi, vòng tròn biểu tượng theo ý đang nói, sóng âm theo tiếng
function drawVoice({ g, t, talking, accent, icon, iconAge, images }) {
  const own = T.backdrop === 'anh' && T.backdropUrl ? images(T.backdropUrl) : null;
  g.save();
  if (own?.naturalWidth) {
    const s = Math.max(W / own.naturalWidth, H / own.naturalHeight) * (1.05 + Math.sin(t * 0.2) * 0.03);
    g.drawImage(own, (W - own.naturalWidth * s) / 2, (H - own.naturalHeight * s) / 2, own.naturalWidth * s, own.naturalHeight * s);
    g.fillStyle = 'rgba(8,6,10,.45)'; g.fillRect(0, 0, W, H);
  } else {
    const l = g.createLinearGradient(0, 0, W * 0.6, H); l.addColorStop(0, C.deepA); l.addColorStop(1, C.deepB);
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const x = W * (0.5 + 0.42 * Math.sin(t * (0.11 + i * 0.03) + i * 2.2)), y = H * (0.5 + 0.42 * Math.cos(t * (0.09 + i * 0.02) + i * 1.4)), r = Math.min(W, H) * 0.6;
      const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, accent + (i % 2 ? '40' : '66')); rg.addColorStop(1, accent + '00');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    g.save(); g.translate(0, (t * 20) % 90 - 90); grid(g, 'rgba(255,255,255,.055)', 90); g.restore();
  }
  const { x, y, r } = orb(), beat = talking ? Math.abs(Math.sin(t * 8.3)) * 0.6 + Math.abs(Math.sin(t * 5.1)) * 0.4 : 0.1;
  g.strokeStyle = accent;
  for (let i = 1; i <= 3; i++) { g.globalAlpha = 0.5 / i; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r * (1 + i * 0.13 * (0.6 + beat * 0.6)), 0, 7); g.stroke(); }
  g.globalAlpha = 1;
  g.shadowColor = accent; g.shadowBlur = 60; g.fillStyle = C.paper; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowBlur = 0;
  g.lineWidth = r * 0.07; g.strokeStyle = accent; g.beginPath(); g.arc(x, y, r * 0.94, -1.57 + t * 0.6, 2.6 + t * 0.6); g.stroke();
  const k = back(clamp(iconAge / 0.35));
  g.save(); g.translate(x, y + Math.sin(t * 2) * r * 0.04); g.scale(k, k); glyph(g, icon || '🎙️', r * 0.95); g.restore();
  const n = 25, step = r * 3.4 / n, by = y + r * 1.6;
  for (let i = 0; i < n; i++) {
    const h = r * (0.07 + beat * 0.42 * Math.abs(Math.sin(i * 1.9 + t * 9) * Math.sin(i * 0.55 + t * 3.1)) * (1 - Math.abs(i - n / 2) / n));
    box(g, x - r * 1.7 + i * step, by - h / 2, step * 0.55, h, step * 0.27, i % 3 ? 'rgba(255,255,255,.85)' : C.hi);
  }
  g.restore();
}

const srcSize = project => project.media ? [project.media.w || 1080, project.media.h || 1920] : [1080, 1920];
function videoRect(project, vw, vh) {
  const off = (vw / vh) / (W / H), mode = project.fit && project.fit !== 'auto' ? project.fit : off > 1.03 || off < 0.97 ? 'contain' : 'cover';
  const s = (mode === 'cover' ? Math.max : Math.min)(W / vw, H / vh), dw = vw * s, dh = vh * s;
  let x = (W - dw) / 2, y = (H - dh) / 2;
  const f = rawFocus(project);
  if (mode === 'cover' && f) { x = clamp(W / 2 - f[0] * dw, W - dw, 0); y = clamp(H * 0.4 - f[1] * dh, H - dh, 0); }
  return { x, y, dw, dh, mode };
}
// video đang được giữ trọn (khác tỉ lệ khung) thì không zoom, không nhét vào khung nhỏ vì sẽ cắt mất hình
function keepsWhole(project) {
  if (voiceOnly(project)) return false;
  const [vw, vh] = srcSize(project), off = (vw / vh) / (W / H);
  return videoRect(project, vw, vh).mode === 'contain' && (off > 1.03 || off < 0.97);
}
const demo = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 });
function source(env) {
  const { g, video, t, talking, accent, project } = env;
  if (voiceOnly(project) && !hosted(project)) return drawVoice(env);
  let img = video, vw = video?.videoWidth, vh = video?.videoHeight;
  if (!video || video.readyState < 2) {
    const own = T.cover === 'anh' && T.coverUrl ? env.images(T.coverUrl) : null;
    if (own?.naturalWidth) { img = own; vw = own.naturalWidth; vh = own.naturalHeight; }
    else { drawPresenter(demo.getContext('2d'), t, talking, accent); img = demo; vw = 1080; vh = 1920; }
  }
  const r = videoRect(project, vw, vh);
  if (r.mode === 'contain') {
    const s = Math.max(W / vw, H / vh) * 1.15;
    g.save(); g.filter = 'blur(36px)'; g.drawImage(img, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s); g.restore();
    g.fillStyle = 'rgba(8,6,4,.4)'; g.fillRect(0, 0, W, H);
  }
  g.save(); g.filter = FILTERS[T.tone] || 'none'; g.drawImage(img, r.x, r.y, r.dw, r.dh); g.restore();
}

// khung người nói đã render sẵn để đặt vào nhiều bố cục
const face = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 });
const tiny = Object.assign(document.createElement('canvas'), { width: 54, height: 96 });
function cover(g, img, x, y, w, h, r, zoom = 1, fy = 0.5, focus = null) {
  const [dx, dy, s] = placeImage(img.width, img.height, [x, y, w, h], zoom, focus, fy);
  g.save(); rr(g, x, y, w, h, r); g.clip();
  g.drawImage(img, dx, dy, img.width * s, img.height * s);
  g.restore();
}
function blurred(g, dark) {
  const tg = tiny.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(face, 0, 0, 54, 96);
  g.imageSmoothingQuality = 'high'; g.save(); g.filter = 'blur(16px)'; g.drawImage(tiny, -40, -40, W + 80, H + 80); g.restore();
  g.fillStyle = dark; g.fillRect(0, 0, W, H);
}
function grid(g, color, step = 60) {
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
  for (let x = 0; x <= W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); }
  for (let y = 0; y <= H; y += step) { g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke();
}

// Khung quanh người nói / minh hoạ. paint(r) vẽ nội dung với độ bo r.
function framed(e, x, y, w, h, r, paint, shadow = 'rgba(0,0,0,.4)') {
  const g = e.g, kind = T.frame, R = kind === 'vuong' || kind === 'polaroid' ? 0 : r;
  g.save(); g.shadowColor = shadow; g.shadowBlur = 45; g.shadowOffsetY = 12;
  if (kind === 'auto') box(g, x - 10, y - 10, w + 20, h + 20, r + 6, '#fff');
  else if (kind === 'vuong') box(g, x - 10, y - 10, w + 20, h + 20, 0, '#fff');
  else if (kind === 'polaroid') box(g, x - 18, y - 18, w + 36, h + 72, 8, '#fff');
  else if (kind === 'kinh') box(g, x - 22, y - 22, w + 44, h + 44, r + 20, 'rgba(255,255,255,.3)', 'rgba(255,255,255,.75)', 3);
  else box(g, x, y, w, h, R, '#000');
  g.restore();
  paint(R);
  if (kind === 'neon') { g.save(); g.shadowColor = e.accent; g.shadowBlur = 45; for (let i = 0; i < 2; i++) box(g, x, y, w, h, r, null, e.accent, 10); g.shadowBlur = 0; box(g, x, y, w, h, r, null, '#fff', 3); g.restore(); }
  if (kind === 'kep') { box(g, x - 16, y - 16, w + 32, h + 32, r + 16, null, e.accent, 7); box(g, x, y, w, h, r, null, '#fff', 5); }
}
const DARK_BACKDROPS = ['luoi', 'chuyen', 'mo', 'anh', 'soc'];
// Nền phía sau khung. base = kiểu gốc của cảnh khi chọn "Theo mẫu".
function backdrop(e, base) {
  const g = e.g, kind = T.backdrop === 'auto' ? base : T.backdrop;
  if (kind === 'xam') { g.fillStyle = C.wall; g.fillRect(0, 0, W, H); return grid(g, 'rgba(255,255,255,.13)'); }
  if (kind === 'mo') return blurred(g, 'rgba(10,8,12,.45)');
  if (kind === 'anh') {
    const img = T.backdropUrl && e.images(T.backdropUrl);
    if (img?.naturalWidth) { const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * (1.03 + Math.sin(e.t * 0.15) * 0.02); g.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s); g.fillStyle = 'rgba(0,0,0,.22)'; return g.fillRect(0, 0, W, H); }
    return blurred(g, 'rgba(10,8,12,.45)');
  }
  if (kind === 'luoi') { g.fillStyle = C.deepA; g.fillRect(0, 0, W, H); g.save(); g.translate(0, (e.t * 18) % 60 - 60); grid(g, 'rgba(255,255,255,.1)'); g.restore(); }
  else if (kind === 'chuyen') { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, C.deepA); l.addColorStop(0.6, C.deepB); l.addColorStop(1, e.accent); g.fillStyle = l; g.fillRect(0, 0, W, H); }
  else if (kind === 'soc') {
    g.fillStyle = C.deepA; g.fillRect(0, 0, W, H); g.save(); g.strokeStyle = e.accent; g.globalAlpha = 0.3; g.lineWidth = 60; g.beginPath();
    for (let x = -H + (e.t * 30) % 170; x < W + 60; x += 170) { g.moveTo(x, H); g.lineTo(x + H, 0); }
    g.stroke(); g.restore();
  } else {
    g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
    if (kind === 'kemvua') {
      g.save(); g.translate(0, (e.t * 18) % 60 - 60); grid(g, 'rgba(120,70,40,.07)'); g.restore();
      const rg = g.createRadialGradient(W / 2, H * 0.22, 0, W / 2, H * 0.22, 760); rg.addColorStop(0, e.accent + '55'); rg.addColorStop(1, e.accent + '00');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    if (kind === 'cham') { g.fillStyle = e.accent + '40'; for (let y = 30; y < H; y += 74) for (let x = (y / 74 & 1) * 37 + 20; x < W; x += 74) { g.beginPath(); g.arc(x, y + (e.t * 10) % 74 - 37, 11, 0, 7); g.fill(); } }
    else if (kind === 'kem') for (const [x, y, r] of [[120, 200, 430], [1000, 1000, 500], [200, 1750, 420]]) {
      const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, e.accent + '55'); rg.addColorStop(1, e.accent + '00');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
  }
}

// Cửa sổ editor: vẽ từ chính dự án đang dựng (khung hình, phụ đề, các rãnh, đầu phát).
function editorWindow(g, x, y, w, h, t, accent, project) {
  g.save(); g.translate(x, y); const k = w / 1000; g.scale(k, k); const H2 = h / k;
  const dur = project.duration || 1, subs = project.clips.filter(c => c.track === 'sub').sort((a, b) => a.start - b.start);
  const cur = subs.findIndex(c => t >= c.start && t < c.start + c.dur);
  box(g, 0, 0, 1000, H2, 28, '#FBFAF7', '#d8d2c8');
  box(g, 0, 0, 1000, 74, [28, 28, 0, 0], '#EFEBE4');
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(34 + i * 30, 37, 10, 0, 7); g.fill(); });
  txt(g, `Xưởng Reel · ${project.name}`, 500, 38, 27, '#5b5249', { w: 600, max: 560 });
  box(g, 850, 18, 120, 40, 12, accent); txt(g, 'Xuất', 910, 39, 23);
  const mid = H2 * 0.56, rows = Math.floor((mid - 110) / 52), from = Math.max(0, Math.min(subs.length - rows, cur - 2));
  subs.slice(from, from + rows).forEach((c, i) => {
    const yy = 100 + i * 52, on = from + i === cur;
    box(g, 20, yy, 270, 44, 10, on ? accent : '#F1EEE8');
    g.save(); rr(g, 20, yy, 262, 44, 10); g.clip();
    txt(g, c.props.text, 32, yy + 23, 19, on ? '#fff' : '#6d645a', { align: 'left', w: 600 }); g.restore();
  });
  const ph = mid - 120, pw = ph * 9 / 16, px = 500 - pw / 2;
  cover(g, face, px, 100, pw, ph, 14);
  if (cur >= 0) {
    box(g, px + 6, 100 + ph * 0.68, pw - 12, 42, 8, 'rgba(0,0,0,.65)');
    txt(g, subs[cur].props.text, 500, 100 + ph * 0.68 + 22, 21, '#fff', { max: pw - 26 });
  }
  [['Phông chữ', 'Be Vietnam'], ['Màu', ''], ['Vị trí', 'Giữa dưới'], ['Cỡ chữ', String(subs[cur]?.props.size || 62)], ['Hiệu ứng', 'Hiện từng từ']].forEach(([name, val], i) => {
    txt(g, name, 750, 120 + i * 66, 22, '#6d645a', { align: 'left', w: 600 });
    box(g, 750, 138 + i * 66, 225, 32, 8, name === 'Màu' ? accent : '#fff', '#d8d2c8', 2);
    if (val) txt(g, val, 762, 155 + i * 66, 19, '#3a342e', { align: 'left', w: 600 });
  });
  [['scene', 'Cảnh', '#F4A7B9'], ['sub', 'Phụ đề', '#F9D57E'], ['text', 'Chữ', '#A8D8B9'], ['fx', 'Đồ hoạ', '#A9C7F5']].forEach(([tr, name, color], r) => {
    const yy = mid + 24 + r * ((H2 - mid - 100) / 4);
    txt(g, name, 24, yy + 22, 22, '#6d645a', { align: 'left', w: 600 });
    for (const c of project.clips) if (c.track === tr) box(g, 130 + c.start / dur * 845, yy, Math.max(4, c.dur / dur * 845 - 4), 44, 7, color);
  });
  const yy = H2 - 66;
  txt(g, 'Âm', 24, yy + 22, 22, '#6d645a', { align: 'left', w: 600 });
  for (let i = 0; i < 140; i++) { const a = 6 + Math.abs(Math.sin(i * 1.7) * Math.sin(i * 0.31)) * 34; box(g, 130 + i * 6.05, yy + 22 - a / 2, 3, a, 1.5, '#CDB4F0'); }
  box(g, 130 + clamp(t / dur) * 845, mid + 8, 5, H2 - mid - 20, 2, '#e5484d');
  g.restore();
}

// Thẻ thông tin: từ khoá và trọn câu đang nói, chữ tự xuống dòng và thu nhỏ cho đủ, không cắt mất.
function infoCard(e, x, y, w, h) {
  const g = e.g, subs = e.project.clips.filter(c => c.track === 'sub').sort((a, b) => a.start - b.start);
  if (!subs.length) return;
  let i = subs.findIndex(c => e.t < c.start + c.dur); if (i < 0) i = subs.length - 1;
  let from = i, to = i; // gom các mảnh phụ đề thành trọn câu
  while (from > 0 && i - from < 6 && !/[.!?…,;:]$/.test(subs[from - 1].props.text)) from--;
  while (to < subs.length - 1 && to - i < 6 && !/[.!?…,;:]$/.test(subs[to].props.text)) to++;
  const text = subs.slice(from, to + 1).map(c => c.props.text).join(' '), key = subs[i].props.hl || subs[from].props.hl || '';
  const k = spring(e.local, 8, 10), cx = x + w / 2;
  g.save(); g.translate(0, (1 - k) * -60);
  box(g, cx - 70, y + 70, 140, 12, 6, e.accent);
  let size = 66, lines;
  do { g.font = font(size, 700); lines = wrap(g, text, w - 100); size -= 4; } while (lines.length * size * 1.35 > h - 330 && size > 28);
  if (key) txt(g, key, cx, y + 170, 92, e.accent, { fam: SERIF, it: 'italic', w: 800, max: w - 80 });
  const top = y + (key ? 280 : 180), room_ = h - (top - y) - 40, step = (size + 4) * 1.35, start = top + Math.max(0, (room_ - lines.length * step) / 2) + step / 2;
  lines.forEach((line, n) => reveal(g, (e.local - n * 0.08) / 0.25, () => txt(g, line, cx, start + n * step, size + 4, C.ink, { w: 700, max: w - 80 })));
  g.restore();
}

// ---------- Cảnh ----------
// Toàn bộ câu đang nói hiện thành chữ lớn, chữ nào đọc tới đâu nhảy ra tới đó
function kineticWords(project, from, to) {
  return project.clips.filter(c => c.track === 'sub' && c.start < to && c.start + c.dur > from).sort((a, b) => a.start - b.start).flatMap(c => {
    const words = String(c.props.text).split(/\s+/).filter(Boolean), hl = norm(String(c.props.hl || '')).split(/\s+/).filter(Boolean), all = words.map(norm);
    const at = all.findIndex((_, i) => hl.length && hl.every((h, j) => all[i + j] === h));
    return words.map((s, i) => ({ s, color: c.props.color, textColor: c.props.textColor, t: c.start + (c.props.at?.length === words.length ? c.props.at[i] : i * c.dur * 0.7 / words.length), key: at >= 0 && i >= at && i < at + hl.length }));
  }).filter(w => w.t >= from - 0.15 && w.t < to - 0.05);
}
function kinetic(e, p) {
  const g = e.g; backdrop(e, 'kemvua');
  const dark = DARK_BACKDROPS.includes(T.backdrop), from = e.t - e.local, words = kineticWords(e.project, from, from + e.dur);
  if (!words.length) return;
  const maxW = W * 0.84, maxH = H * 0.56;
  let size = Math.min(W, H) * 0.105, rows;
  for (;;) {
    rows = [[]]; let w = 0, widest = 0;
    words.forEach((it, i) => {
      it.px = it.key ? size * 1.5 : size;
      g.font = it.key ? font(it.px, 800, SERIF, 'italic') : font(it.px, 800);
      it.f = g.font; it.w = g.measureText(it.s).width; it.gap = size * 0.28; widest = Math.max(widest, it.w);
      if (rows.at(-1).length && (w + it.w > maxW || (i && it.key !== words[i - 1].key))) { rows.push([]); w = 0; }
      rows.at(-1).push(it); w += it.w + it.gap;
    });
    const total = rows.reduce((a, r) => a + (r[0].key ? size * 1.85 : size * 1.28), 0);
    if ((total <= maxH && widest <= maxW) || size < 26) { rows.total = total; break; }
    size *= 0.94;
  }
  const said = words.reduce((last, w, i) => e.t >= w.t - 0.04 ? i : last, -1);
  let y = H * 0.55 - rows.total / 2;
  if (p.icon) pop(g, W / 2, Math.max(H * 0.1, y - size * 1.1), e.local / 0.4, () => { g.rotate(Math.sin(e.t * 2.2) * 0.08); glyph(g, p.icon, Math.min(W, H) * 0.13); });
  for (const row of rows) {
    const h = row[0].key ? size * 1.85 : size * 1.28, cy = y + h / 2; y += h;
    let x = W / 2 - (row.reduce((a, b) => a + b.w + b.gap, 0) - row.at(-1).gap) / 2;
    for (const it of row) {
      reveal(g, (e.t - it.t + 0.06) / 0.2, () => {
        g.font = it.f; g.textAlign = 'left'; g.textBaseline = 'middle';
        if (dark) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 18; }
        g.fillStyle = it.key ? it.color || (dark ? C.hi : grad(g, cy, it.px, e.accent, C.accent2)) : words.indexOf(it) === said ? (dark ? C.mark : e.accent) : it.textColor || (dark ? '#fff' : C.ink);
        g.fillText(it.s, x, cy);
      });
      x += it.w + it.gap;
    }
  }
  box(g, W / 2 - 90 * ease(e.local / 0.6), Math.min(H * 0.9, y + size * 0.4), 180 * ease(e.local / 0.6), 12, 6, e.accent);
}

const SCENES = {
  kinetic,
  full(e, p) { cover(e.g, face, 0, 0, W, H, 0, e.z, e.faceY, e.focus); },
  frame(e, p) {
    const g = e.g, [x, y, w, h] = frames().frame; backdrop(e, 'xam');
    framed(e, x, y, w, h, 34, r => cover(g, face, x, y, w, h, r, e.z, e.faceY, e.focus));
  },
  dim(e) { blurred(e.g, 'rgba(8,8,14,.68)'); },
  split(e) {
    const g = e.g; backdrop(e, 'kem');
    const [px, py, pw, ph] = wide() ? [W * 0.03, H * 0.04, W * 0.45, H * 0.76] : [70, 130, 940, 800], [x, y, w, h] = frames().split;
    g.shadowColor = 'rgba(90,50,30,.3)'; g.shadowBlur = 45; box(g, px, py, pw, ph, T.frame === 'vuong' ? 0 : 34, '#fff'); g.shadowBlur = 0;
    // đang có checklist thì thẻ để trống, khỏi hai lớp chữ đè nhau
    if (!active(e.project, 'fx', e.t).some(c => c.props.kind === 'checklist')) infoCard(e, px, py, pw, ph);
    framed(e, x, y, w, h, 34, r => cover(g, face, x, y, w, h, r, e.z, e.faceY, e.focus), 'rgba(90,50,30,.3)');
  },
  editor(e) {
    const g = e.g; blurred(g, 'rgba(20,16,14,.55)');
    g.save(); toColumn(g, 'editor');
    g.translate(540, 800); g.scale(e.z, e.z); g.rotate(Math.sin(e.t * 0.7) * 0.012); g.translate(-540, -800);
    box(g, 20, 270, 1040, 1100, 40, '#1b1b1e');
    editorWindow(g, 45, 295, 990, 1050, e.t, e.accent, e.project);
    box(g, 0, 1370, 1080, 70, 14, '#9b9ea4');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) box(g, 20 + c * 88, 1462 + r * 78, 76, 66, 12, '#222327');
    g.restore();
  },
  number(e, p) {
    const g = e.g; blurred(g, C.veil); grid(g, 'rgba(255,230,210,.07)', 54);
    const s = back(e.local / 0.45), m = /^(\d+)(.*)$/.exec(p.number || '');
    const shown = m ? Math.round(+m[1] * ease(e.local / 0.9)) + m[2] : (p.number || '');
    g.save(); toColumn(g, 'number');
    g.save(); g.translate(540, 900); g.scale(s, s);
    g.shadowColor = e.accent; g.shadowBlur = 90;
    box(g, -390, -230, 780, 460, 44, e.accent, '#ffe8d6', 4); g.shadowBlur = 0;
    txt(g, shown, 0, 5, 230, '#fff', { w: 900, max: 700 });
    g.restore();
    txt(g, p.label || '', 540, 1240, 52, '#ffe8d6', { max: 940 }); g.restore();
  },
  tech(e, p) {
    const g = e.g; const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, C.deepA); bg.addColorStop(1, C.deepB);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(150,200,255,.2)';
    for (let i = 0; i < 16; i++) {
      const x = i % 2 ? 40 + (i * 37) % 90 : 950 + (i * 23) % 100, y = (i * 263 + e.t * 30) % H;
      g.beginPath(); g.moveTo(x, y - 90); g.lineTo(x + 70, y + 40); g.lineTo(x - 80, y + 60); g.fill();
    }
    const [x, y, w, h] = frames().tech; framed(e, x, y, w, h, 36, r => cover(g, face, x, y, w, h, r, e.z, e.faceY, e.focus));
    g.save(); toColumn(g, 'tech');
    const sh = g.createLinearGradient(0, 220, 0, 620); sh.addColorStop(0, 'rgba(3,10,40,.92)'); sh.addColorStop(1, 'rgba(3,10,40,0)');
    box(g, 120, 220, 840, 400, [36, 36, 0, 0], sh);
    g.strokeStyle = '#6fd0ff'; g.lineWidth = 5; g.beginPath(); g.arc(540, 250, 62, 0, 7); g.stroke();
    box(g, 478, 188, 124, 124, 62, '#08204f', '#6fd0ff'); txt(g, '✦', 540, 252, 68, '#9fe3ff');
    txt(g, p.label || '', 540, 390, 62, C.mark, { w: 900, max: 780 }); g.restore();
  },
};

// ---------- Đồ hoạ ----------
function pop(g, x, y, k, fn) { if (k <= 0) return; g.save(); g.translate(x, y); g.scale(back(k), back(k)); fn(); g.restore(); }
const FX = {
  badge(e, p, y) { pop(e.g, 540, y, e.local / 0.35, () => { box(e.g, -75, -75, 150, 150, 36, e.accent); txt(e.g, list(p.items)[0] || '✳', 0, 6, 100); }); },
  icons(e, p, y) {
    const it = list(p.items), cols = ['#fff', '#ffe9dd', '#e5efff', '#1d1d22', '#e6f7ec'];
    it.forEach((s, i) => pop(e.g, 540 + (i - (it.length - 1) / 2) * 125, y, (e.local - i * 0.09) / 0.3, () => {
      box(e.g, -52, -52, 104, 104, 26, cols[i % 5]); txt(e.g, s, 0, 4, 62, i % 5 === 3 ? '#fff' : e.accent); }));
  },
  nodes(e, p, y) {
    const g = e.g, [root, ...kids] = list(p.items), pos = kids.map((_, i) => [540 + (i - (kids.length - 1) / 2) * Math.min(440, 720 / Math.max(1, kids.length - 1)), y + 520]);
    pos.forEach(([x, yy], i) => {
      const k = ease((e.local - 0.3 - i * 0.2) / 0.5); if (k <= 0) return;
      g.strokeStyle = e.accent; g.lineWidth = 6; g.setLineDash([18, 12]); g.lineDashOffset = -e.t * 60;
      g.beginPath(); g.moveTo(540, y + 70);
      g.bezierCurveTo(540, y + 300, x, y + 230, 540 + (x - 540) * k, y + 70 + 390 * k); g.stroke(); g.setLineDash([]);
      pop(g, x, yy, (e.local - 0.6 - i * 0.2) / 0.3, () => { box(g, -170, -55, 340, 110, 24, '#fff'); txt(g, kids[i], 0, 2, 40, '#161616', { max: 300 }); });
    });
    pop(g, 540, y, e.local / 0.35, () => { g.shadowColor = e.accent; g.shadowBlur = 50; box(g, -210, -68, 420, 136, 68, '#14141a', e.accent, 5); g.shadowBlur = 0; txt(g, root || '', 0, 2, 44, '#fff', { max: 380 }); });
  },
  checklist(e, p, y) {
    list(p.items).forEach((s, i) => pop(e.g, 540, y + i * 140, (e.local - i * 0.35) / 0.3, () => {
      box(e.g, -390, -58, 780, 116, 28, C.chip, 'rgba(255,236,220,.5)');
      box(e.g, -355, -32, 64, 64, 18, e.accent); txt(e.g, '✓', -323, 2, 46);
      txt(e.g, s, -255, 2, 48, '#fff', { align: 'left', max: 600 }); }));
  },
  folders(e, p, y) {
    const it = list(p.items);
    pop(e.g, 540, y - 70, e.local / 0.3, () => { box(e.g, -200, -55, 400, 110, 26, C.ink); txt(e.g, 'Thư mục AI', 0, 2, 46); });
    it.forEach((s, i) => pop(e.g, 540 + (i - (it.length - 1) / 2) * 300, y + 200, (e.local - 0.3 - i * 0.25) / 0.3, () => {
      box(e.g, -105, -95, 100, 40, 12, e.accent); box(e.g, -110, -70, 220, 160, 20, e.accent);
      txt(e.g, s, 0, 135, 36, C.ink, { max: 270 }); }));
  },
  cards(e, p, y) {
    list(p.items).slice(0, 2).forEach((s, i) => {
      const k = ease((e.local - i * 0.12) / 0.4), side = i ? 1 : -1;
      const g = e.g; g.save(); g.globalAlpha *= k; g.translate(540 + side * (370 + (1 - k) * 260), y + i * 40); g.rotate(side * 0.11);
      g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 30; box(g, -150, -225, 300, 450, 26, '#fff'); g.shadowBlur = 0;
      cover(g, face, -138, -213, 276, 370, 18, 1.2 + i * 0.25, 0.4); txt(g, s, 0, 192, 36, '#222', { max: 270 }); g.restore();
    });
  },
  screen(e, p, y) {
    pop(e.g, 540, y + 260, e.local / 0.4, () => { e.g.shadowColor = 'rgba(0,0,0,.5)'; e.g.shadowBlur = 40; editorWindow(e.g, -400, -240, 800, 480, e.t, e.accent, e.project); });
  },
  swatches(e, p, y) {
    const cols = ['#E0714A', '#C0447A', '#6A5CFF', '#3D7BFF', '#1FA67A', '#F2B81E'];
    pop(e.g, 540, y, e.local / 0.3, () => {
      box(e.g, -440, -80, 880, 160, 40, '#fff');
      cols.forEach((c, i) => { e.g.fillStyle = c; e.g.beginPath(); e.g.arc(-350 + i * 140, 0, i === Math.floor(e.local * 4) % 6 ? 56 : 42, 0, 7); e.g.fill(); });
    });
  },
  export(e, p, y) {
    const k = clamp(e.local / Math.max(0.5, e.dur - 0.4));
    pop(e.g, 540, y, e.local / 0.3, () => {
      box(e.g, -380, -170, 760, 340, 36, '#fff', '#ddd');
      txt(e.g, k < 1 ? 'Đang xuất video…' : 'Đã xuất xong ✓', 0, -80, 52, '#1d1d22');
      box(e.g, -310, 0, 620, 34, 17, '#eee'); box(e.g, -310, 0, Math.max(34, 620 * k), 34, 17, e.accent);
      txt(e.g, Math.round(k * 100) + '%', 0, 100, 46, '#555');
    });
  },
  punch() {},
  // icon bay vào từ hai bên lúc mở đầu
  fly(e, p, y) {
    const g = e.g, it = list(p.items).slice(0, 4);
    it.forEach((s, i) => {
      const k = spring(e.local - 0.15 - i * 0.14, 8, 10); if (k <= 0) return;
      const x = 540 + (i - (it.length - 1) / 2) * Math.min(250, 920 / it.length), side = i < it.length / 2 ? -1 : 1;
      g.save(); g.translate(x + side * (1 - k) * 700, y + Math.sin(e.local * 3 + i) * 10); g.rotate((i % 2 ? 1 : -1) * 0.1 + side * (1 - k));
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; box(g, -105, -105, 210, 210, 44, 'rgba(255,248,238,.96)'); g.shadowBlur = 0; glyph(g, s, 118); g.restore();
    });
  },
  // thanh tiến độ k/N cố định trên đỉnh
  progress(e, p) {
    const g = e.g, [n, total] = list(p.items).map(Number); if (!total) return;
    const w = (820 - (total - 1) * 14) / total;
    for (let i = 0; i < total; i++) {
      const x = 70 + i * (w + 14), k = i < n - 1 ? 1 : i === n - 1 ? clamp(e.local / Math.max(0.5, e.dur - 0.2)) : 0;
      box(g, x, 112, w, 14, 7, 'rgba(255,255,255,.35)'); if (k) box(g, x, 112, Math.max(14, w * k), 14, 7, e.accent);
    }
    box(g, 912, 84, 118, 70, 35, 'rgba(15,12,8,.75)', e.accent, 4); txt(g, `${n}/${total}`, 971, 121, 42);
  },
  image(e, p, y) {
    const img = e.images(p.url); if (!img || !img.naturalWidth) return;
    const w = +p.size || 600, h = w * img.naturalHeight / img.naturalWidth;
    pop(e.g, +p.x || 540, y, e.local / 0.3, () => { rr(e.g, -w / 2, -h / 2, w, h, 24); e.g.clip(); e.g.drawImage(img, -w / 2, -h / 2, w, h); });
  },
};

// ---------- Minh hoạ từ media người dùng (chuyển động lò xo kiểu Remotion) ----------
const spring = (t, damp = 9, freq = 11) => t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(freq * t);
function mediaOf(e, a) {
  if (!a) return null;
  if (a.kind === 'icon') return { emoji: a.emoji, w: 1, h: 1 };
  if (a.kind === 'video') { const v = e.videos(a.url); return v && v.readyState >= 2 ? { el: v, w: v.videoWidth, h: v.videoHeight } : null; }
  const img = e.images(a.url); return img?.naturalWidth ? { el: img, w: img.naturalWidth, h: img.naturalHeight } : null;
}
// đặt media vào khung: lệch tỉ lệ nhiều thì giữ trọn hình trên nền mờ của chính nó
function fit(g, m, x, y, w, h, r, zoom = 1) {
  g.save(); rr(g, x, y, w, h, r); g.clip();
  const off = (m.w / m.h) / (w / h), whole = off > 1.03 || off < 0.97;
  const draw1 = (s) => g.drawImage(m.el, x + (w - m.w * s) / 2, y + (h - m.h * s) / 2, m.w * s, m.h * s);
  if (whole) {
    g.save(); g.filter = 'blur(28px)'; draw1(Math.max(w / m.w, h / m.h) * 1.15); g.restore();
    g.fillStyle = 'rgba(20,14,10,.35)'; g.fillRect(x, y, w, h);
    draw1(Math.min(w / m.w, h / m.h) * Math.min(zoom, 1.04));
  } else draw1(Math.max(w / m.w, h / m.h) * zoom);
  g.restore();
}
const kenburns = e => 1.02 + 0.09 * clamp(e.local / Math.max(1, e.dur));
// nhãn dẫn giải + gạch chân tự vẽ
function caption(e, text, x, y, k, size = 56) {
  if (!text) return; const g = e.g;
  reveal(g, k, () => {
    g.font = font(size, 700, SERIF, 'italic');
    const w = Math.min(940, g.measureText(text).width + 70);
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24; box(g, x - w / 2, y - 54, w, 108, 54, '#FFF6EF'); g.shadowBlur = 0;
    txt(g, text, x, y - 3, size, C.ink, { fam: SERIF, it: 'italic', w: 700, max: w - 50 });
    g.strokeStyle = e.accent; g.lineWidth = 7; g.lineCap = 'round';
    const u = ease((e.local - 0.35) / 0.45), half = (w - 130) / 2;
    if (u > 0 && half > 0) { g.beginPath(); g.moveTo(x - half, y + 34); g.quadraticCurveTo(x, y + 46, x - half + 2 * half * u, y + 32); g.stroke(); }
  });
}
function glyph(g, emoji, size) { g.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(emoji, 0, size * 0.06); }

// kích thước khối nổi [rộng, cao] để xếp chỗ tránh mặt
function floatSize(e, effect, a) {
  const ratio = a?.w && a?.h ? a.w / a.h : 1;
  if (effect === 'pop') return [300, 380];
  if (effect === 'phone') return [440, 860];
  if (effect === 'stack') return [900, 560];
  const w = effect === 'window' ? 860 : 700, h = clamp(w / ratio, 340, 640);
  return [w, h + (effect === 'window' ? 70 : 28) + 100];
}
// vẽ khối nổi quanh gốc (0,0) là tâm khối
const FLOATS = {
  card(e, m, p, w, h) {
    const g = e.g, k = spring(e.local), mh = h - 128, top = -h / 2;
    g.save(); g.translate(0, (1 - k) * 240); g.rotate((p.side === 'left' ? -1 : 1) * (0.022 + (1 - k) * 0.16)); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
    framed(e, -w / 2 + 14, top + 14, w - 28, mh, 24, r => fit(g, m, -w / 2 + 14, top + 14, w - 28, mh, r, kenburns(e))); g.restore();
    caption(e, p.caption, 0, h / 2 - 54, (e.local - 0.25) / 0.25);
  },
  window(e, m, p, w, h) {
    const g = e.g, k = spring(e.local), mh = h - 170, top = -h / 2;
    g.save(); g.scale(0.7 + 0.3 * k, k);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 45; box(g, -w / 2, top, w, mh + 70, 26, '#fff'); g.shadowBlur = 0;
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(-w / 2 + 34 + i * 32, top + 31, 11, 0, 7); g.fill(); });
    box(g, -w / 2 + 145, top + 12, w - 175, 38, 19, '#EFEBE4');
    fit(g, m, -w / 2 + 12, top + 62, w - 24, mh - 4, 14);
    // con trỏ bay vào rồi bấm
    const c = ease((e.local - 0.35) / 0.7), cx = w * 0.45 - c * w * 0.33, cy = top + mh - c * mh * 0.34, tap = e.local - 1.1;
    if (tap > 0 && tap < 0.45) { g.strokeStyle = e.accent; g.lineWidth = 7 * (1 - tap / 0.45); g.beginPath(); g.arc(cx, cy, 14 + tap * 150, 0, 7); g.stroke(); }
    g.translate(cx, cy); g.fillStyle = '#111'; g.strokeStyle = '#fff'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 62); g.lineTo(17, 46); g.lineTo(29, 72); g.lineTo(43, 65); g.lineTo(31, 40); g.lineTo(54, 39); g.closePath(); g.stroke(); g.fill();
    g.restore();
    caption(e, p.caption, 0, h / 2 - 54, (e.local - 0.3) / 0.25);
  },
  phone(e, m, p, w, h) {
    const g = e.g, k = spring(e.local, 8, 9), side = p.side === 'left' ? -1 : 1, ph = h - 120, pw = w - 20, top = -h / 2;
    g.save(); g.translate(side * (1 - k) * 700, 0); g.rotate(side * (0.04 + (1 - k) * 0.35) + Math.sin(e.local * 1.6) * 0.008);
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 45; box(g, -pw / 2, top, pw, ph, 62, '#111114', '#4a4a52', 4); g.shadowBlur = 0;
    fit(g, m, -pw / 2 + 16, top + 16, pw - 32, ph - 32, 48, kenburns(e));
    box(g, -60, top + 26, 120, 30, 15, '#000'); g.restore();
    caption(e, p.caption, 0, h / 2 - 54, (e.local - 0.35) / 0.25);
  },
  pop(e, m, p) {
    const g = e.g, k = spring(e.local, 7, 13);
    g.save(); g.translate(0, -55 + Math.sin(e.local * 3) * 10); g.scale(k, k); g.rotate((1 - k) * -0.6 + Math.sin(e.local * 4) * 0.04);
    for (let i = 0; i < 10; i++) { const u = (e.local - 0.12) / 0.45; if (u <= 0 || u >= 1) break; g.save(); g.rotate(i * Math.PI / 5); box(g, 128 + u * 80, -5, 34 * (1 - u), 10, 5, e.accent); g.restore(); }
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 34;
    if (m.emoji) { g.fillStyle = '#FFF6EF'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.shadowBlur = 0; glyph(g, m.emoji, 140); }
    else { const s = 250 / Math.max(m.w, m.h); g.drawImage(m.el, -m.w * s / 2, -m.h * s / 2, m.w * s, m.h * s); }
    g.restore();
    caption(e, p.caption, 0, 136, (e.local - 0.2) / 0.25, 46);
  },
  stack(e, m, p, w, h, all) {
    const g = e.g, n = all.length, mh = h - 130;
    all.forEach((x, i) => {
      const k = spring(e.local - i * 0.18); if (k <= 0) return;
      const mid = i - (n - 1) / 2, cw = Math.min(440, 940 / n + 90), ch = Math.min(mh, cw * 1.3);
      g.save(); g.translate(mid * Math.min(300, 620 / Math.max(1, n - 1)), -65 + Math.abs(mid) * 26 + (1 - k) * 300); g.rotate(mid * 0.12 * k); g.scale(k, k);
      g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 30; box(g, -cw / 2, -ch / 2, cw, ch, 28, '#fff'); g.shadowBlur = 0;
      if (x.emoji) glyph(g, x.emoji, cw * 0.55); else fit(g, x, -cw / 2 + 12, -ch / 2 + 12, cw - 24, ch - 24, 20);
      g.restore();
    });
    caption(e, p.caption, 0, h / 2 - 54, (e.local - 0.35) / 0.25);
  },
};
// hai bố cục đổi cả khung hình
SCENES.msplit = (e) => {
  const g = e.g, p = e.clip.props; backdrop(e, 'kemvua');
  const m = mediaOf(e, e.asset), k = spring(e.local), [x, y, w, h] = mediaBox(), cx = x + w / 2;
  const all = [e.asset, ...(p.extra || []).map(id => (e.project.assets || []).find(a => a.id === id))].map(a => mediaOf(e, a)).filter(Boolean);
  if (all.length > 1) {
    g.save(); g.translate(cx, y + h / 2 + 30); g.scale(Math.min(1, w / 940), Math.min(1, w / 940)); FLOATS.stack(e, all[0], { ...p, caption: '' }, 940, h, all); g.restore();
  } else if (m) {
    g.save(); g.translate(cx, y + h / 2 + (1 - k) * -300); g.scale(0.75 + 0.25 * k, 0.75 + 0.25 * k); g.rotate((1 - k) * -0.08);
    framed(e, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 24, r => {
      if (m.emoji) { box(g, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, r, '#fff'); glyph(g, m.emoji, 380); } else fit(g, m, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, r, kenburns(e));
    }, 'rgba(90,50,30,.35)');
    g.restore();
  }
  const [fx, fy, fw, fh] = frames().msplit;
  g.shadowColor = 'rgba(90,50,30,.25)'; g.shadowBlur = 30; box(g, fx - (wide() ? 8 : 0), fy - 10, fw + (wide() ? 16 : 0), fh + 18, [46, 46, wide() ? 46 : 0, wide() ? 46 : 0], '#fff'); g.shadowBlur = 0;
  cover(g, face, fx, fy, fw, fh, wide() ? 40 : [40, 40, 0, 0], e.z, e.faceY, e.focus);
  caption(e, p.caption, cx, y + h + 40, (e.local - 0.25) / 0.25);
};
const pip = () => wide() ? [36, 36, 270, 270] : [56, 1440, 340, 340];
const mediaBox = () => wide() ? [W * 0.03, H * 0.04, W * 0.46, H * 0.64] : [60, 90, 960, 690];
SCENES.mfull = (e) => {
  const g = e.g, p = e.clip.props, m = mediaOf(e, e.asset);
  backdrop(e, 'kemvua');
  const k = ease(e.local / 0.3);
  g.save(); g.translate(W / 2, H / 2); g.scale(1.12 - 0.12 * k, 1.12 - 0.12 * k); g.translate(-W / 2, -H / 2);
  if (m) { if (m.emoji) { g.translate(W / 2, H * 0.47); glyph(g, m.emoji, 560); g.translate(-W / 2, -H * 0.47); } else fit(g, m, 0, 0, W, H, 0, kenburns(e)); }
  g.restore();
  caption(e, p.caption, W / 2, wide() ? 110 : 190, (e.local - 0.2) / 0.25, 62);
  // người nói ở ô tròn
  const [x, y, s] = pip(), r = s / 2 * spring(e.local - 0.1);
  if (r > 5) {
    g.save(); g.beginPath(); g.arc(x + s / 2, y + s / 2, r, 0, 7); g.clip();
    cover(g, face, x, y, s, s, 0, 2.1, 0.4, e.focus); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(x + s / 2, y + s / 2, r, 0, 7); g.stroke();
    g.strokeStyle = e.accent; g.lineWidth = 5; g.beginPath(); g.arc(x + s / 2, y + s / 2, r + 9, 0, 7); g.stroke();
  }
};
const MEDIA_KIND = { split: 'msplit', full: 'mfull' };

// ---------- Chữ ----------
const led = Object.assign(document.createElement('canvas'), { width: 1080, height: 300 });
const dot = Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
{ const d = dot.getContext('2d'); d.beginPath(); d.arc(4, 4, 3.6, 0, 7); d.fill(); }
const TEXT = {
  // thẻ mục trong danh sách: số lớn + icon + tên mục
  item(e, p, y) {
    const g = e.g, k = spring(e.local, 8, 10);
    g.font = font(70, 800, SERIF, 'italic');
    const name = String(p.text), w = clamp(g.measureText(name).width + 270, 560, 990), x = 540 - w / 2;
    g.save(); g.translate((1 - k) * -900, 0);
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 34; box(g, x, y - 92, w, 184, 40, 'rgba(18,14,9,.86)', e.accent, 5); g.shadowBlur = 0;
    g.save(); g.translate(x + 98, y); g.scale(spring(e.local - 0.15), spring(e.local - 0.15));
    box(g, -72, -72, 144, 144, 34, e.accent); txt(g, String(p.n), 0, 6, 108, '#1a1206', { w: 800 }); g.restore();
    reveal(g, (e.local - 0.25) / 0.25, () => txt(g, name, x + 200, y, 70, grad(g, y, 80, '#FFFBF2', C.hi), { align: 'left', fam: SERIF, it: 'italic', w: 800, max: w - 225 }));
    g.restore();
    const pop2 = spring(e.local - 0.35, 7, 13);
    if (p.icon && pop2 > 0) { g.save(); g.translate(x + w - 24, y - 92); g.rotate(0.14 + Math.sin(e.local * 4) * 0.05); g.scale(pop2, pop2); glyph(g, p.icon, 112); g.restore(); }
  },
  led(e, p, y) {
    const g = e.g, size = +p.size || 160, c = p.color || e.accent, lg = led.getContext('2d');
    lg.clearRect(0, 0, led.width, led.height); txt(lg, String(p.text).toUpperCase(), 540, 150, size, c, { w: 800, max: 960 });
    lg.globalCompositeOperation = 'destination-in'; lg.fillStyle = lg.createPattern(dot, 'repeat'); lg.fillRect(0, 0, led.width, led.height);
    lg.globalCompositeOperation = 'source-over';
    g.globalAlpha *= e.local < 0.4 && Math.floor(e.local * 24) % 3 === 0 ? 0.3 : 1;
    g.shadowColor = c; g.shadowBlur = 34; g.drawImage(led, 0, y - 150); g.shadowBlur = 10; g.drawImage(led, 0, y - 150);
  },
  neon(e, p, y) {
    const g = e.g, flick = e.local < 0.35 ? (Math.floor(e.local * 30) % 3 ? 1 : 0.25) : 1;
    const c = p.color || e.accent, size = +p.size || 170, s = 1 + (1 - ease(e.local / 0.25)) * 0.35;
    g.save(); g.translate(540, y); g.scale(s, s); g.globalAlpha *= flick;
    g.shadowColor = c; g.shadowBlur = 55;
    for (let i = 0; i < 3; i++) txt(g, p.text, 0, 0, size, c, { w: 900, max: 960 });
    g.shadowBlur = 8; txt(g, p.text, 0, 0, size, '#fff6ee', { w: 900, max: 960 });
    g.globalAlpha *= 0.45; txt(g, p.text, 0, 0, size, c, { w: 900, max: 960 });
    g.restore();
  },
  hook(e, p, y) {
    const [a, b] = String(p.text).split('|'), g = e.g, size = +p.size || 100;
    if (T.title !== 'auto') return [a, b].filter(Boolean).forEach((str, i) => {
      const px = size * (i ? 1.1 : 0.66), yy = y + i * size * 1.1, k = (e.local - i * 0.22) / 0.3, fam = i ? SERIF : SANS, it = i && T.title !== 'vien' ? 'italic' : '';
      if (T.title === 'vien') str = str.toUpperCase();
      g.font = font(px, 800, fam, it); const w = Math.min(980, g.measureText(str).width);
      if (T.title === 'hop') return pop(g, 540, yy, k, () => { box(g, -w / 2 - 30, -px * 0.72, w + 60, px * 1.44, 14, i ? e.accent : '#fff'); txt(g, str, 0, 4, px, i ? '#fff' : C.ink, { fam, it, max: w }); });
      reveal(g, k, () => {
        if (T.title === 'vien') {
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#111'; g.lineWidth = px * 0.2;
          g.font = font(px * Math.min(1, 980 / g.measureText(str).width), 800, fam); g.strokeText(str, 540, yy); g.fillStyle = i ? p.color || C.mark : '#fff'; g.fillText(str, 540, yy);
        } else {
          g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 22; txt(g, str, 540, yy, px, '#fff', { fam, it, max: 980 }); g.shadowBlur = 0;
          if (i || !b) box(g, 540 - w / 2 * ease(e.local / 0.8), yy + px * 0.66, w * ease(e.local / 0.8), 14, 7, p.color || e.accent);
        }
      });
    });
    shade(g, y + size * 0.6, size * 2.1, e.local / 0.25);
    const line = (str, yy, px, fill, w, fam, it, k) => reveal(g, k, () => {
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 22; g.shadowOffsetY = 4; g.letterSpacing = fam === SANS ? '-2px' : '0px';
      txt(g, str, 540, yy, px, fill, { fam, it, w, max: 980 }); g.letterSpacing = '0px';
    });
    line(a, y, size * 0.62, '#fff', 700, SANS, '', e.local / 0.25);
    if (b) line(b, y + size * 1.05, size * 1.3, grad(g, y + size * 1.05, size * 1.3, '#FFF6EF', p.color || C.hi), 700, SERIF, 'italic', (e.local - 0.22) / 0.25);
  },
  sticker(e, p, y) {
    String(p.text).split('|').forEach((s, i) => pop(e.g, 540, y + i * 125, (e.local - i * 0.15) / 0.3, () => {
      const g = e.g; g.rotate(-0.025); g.font = font(+p.size || 66, 800, SERIF, 'italic');
      const w = Math.min(980, g.measureText(s).width + 70);
      box(g, -w / 2, -58, w, 116, 18, '#fff5f7'); txt(g, s, 0, 2, +p.size || 66, p.color || e.accent, { fam: SERIF, it: 'italic', max: w - 40 }); }));
  },
  glass(e, p, y) {
    pop(e.g, 540, y, e.local / 0.3, () => {
      e.g.font = font(+p.size || 56); const w = Math.min(980, e.g.measureText(p.text).width + 90);
      box(e.g, -w / 2, -65, w, 130, 65, C.chip, 'rgba(255,236,220,.55)'); txt(e.g, p.text, 0, 2, +p.size || 56, p.color || '#fff', { max: w - 50 }); });
  },
  comment(e, p, y) {
    const g = e.g, n = Math.floor(e.local * 12), typed = String(p.text).slice(0, n);
    pop(g, 540, y, e.local / 0.3, () => {
      g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 30; box(g, -440, -85, 880, 170, 85, '#fff'); g.shadowBlur = 0;
      g.fillStyle = e.accent; g.beginPath(); g.arc(-355, 0, 52, 0, 7); g.fill(); txt(g, '☺', -355, 3, 62);
      txt(g, typed + (Math.floor(e.t * 3) % 2 ? '|' : ''), -275, 3, 58, '#111', { align: 'left', max: 520 });
      box(g, 270, -52, 140, 104, 52, n >= String(p.text).length ? e.accent : '#ccc'); txt(g, '➤', 340, 3, 52);
    });
  },
};

// ---------- Bộ bổ sung: thêm bố cục, đồ hoạ, kiểu chữ ----------
const person = (e, x, y, w, h, r, zoom = e.z) => cover(e.g, face, x, y, w, h, r, zoom, e.faceY, e.focus);
// chữ tiêu đề tự thu cho vừa, tối đa 2 dòng
function headline(g, s, cx, cy, px, color, maxW, fam = SANS, w = 900) {
  g.font = font(px, w, fam);
  let lines = wrap(g, s, maxW);
  while (lines.length > 2 && px > 24) { px *= 0.9; g.font = font(px, w, fam); lines = wrap(g, s, maxW); }
  lines.forEach((line, i) => txt(g, line, cx, cy + (i - (lines.length - 1) / 2) * px * 1.15, px, color, { fam, w, max: maxW }));
}
Object.assign(SCENES, {
  circle(e, p) {
    const g = e.g; backdrop(e, 'kem');
    const [x, y, w, h] = frames().circle, cx = x + w / 2, cy = y + h / 2;
    g.save(); g.shadowColor = e.accent; g.shadowBlur = 70; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, w / 2 + 16, 0, 7); g.fill(); g.restore();
    person(e, x, y, w, h, w / 2);
    g.save(); g.strokeStyle = e.accent; g.lineWidth = 12; g.lineCap = 'round'; g.setLineDash([60, 40]); g.lineDashOffset = -e.t * 90;
    g.beginPath(); g.arc(cx, cy, w / 2 + 46, 0, 7); g.stroke(); g.restore();
    if (p.label) pop(g, cx, Math.max(H * 0.09, y - H * 0.1), e.local / 0.4, () => { g.font = font(58, 900); const tw = Math.min(W * 0.86, g.measureText(p.label).width + 70); box(g, -tw / 2, -52, tw, 104, 52, e.accent); txt(g, p.label, 0, 3, 58, '#fff', { max: tw - 50 }); });
  },
  cinema(e) {
    const g = e.g; person(e, 0, 0, W, H, 0);
    const k = ease(e.local / 0.5), bar = H * 0.11 * k;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
    g.fillStyle = e.accent; g.fillRect(W / 2 - W * 0.3 * k, bar, W * 0.6 * k, 6);
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.65); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = v; g.fillRect(0, bar + 6, W, H - bar * 2 - 6);
  },
  news(e, p) {
    const g = e.g; person(e, 0, 0, W, H, 0);
    const k = ease(e.local / 0.4), y = H * 0.775, h = H * 0.11, tag = Math.min(W, H) * 0.3;
    g.save(); g.translate((k - 1) * W, 0);
    g.fillStyle = e.accent; g.fillRect(0, y - h * 0.34, tag, h * 0.34); txt(g, 'TIN MỚI', tag / 2, y - h * 0.17, h * 0.2, '#fff', { max: tag - 30 });
    g.fillStyle = '#fff'; g.fillRect(0, y, W, h); g.fillStyle = e.accent; g.fillRect(0, y, 18, h);
    headline(g, p.label || '', W / 2, y + h / 2, h * 0.34, '#15151a', W * 0.9);
    g.fillStyle = C.chip; g.fillRect(0, y + h, W, h * 0.34);
    g.font = font(h * 0.18, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    const run = ((p.label || '') + '   •   ').repeat(6), rw = g.measureText(run).width / 6;
    g.fillText(run, -((e.t * 140) % rw), y + h * 1.17);
    g.restore();
    pop(g, W * 0.09, H * 0.06, e.local / 0.3, () => { box(g, -52, -30, 150, 60, 10, '#e5262b'); g.fillStyle = '#fff'; g.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(e.t * 4)); g.beginPath(); g.arc(-22, 0, 11, 0, 7); g.fill(); g.globalAlpha = 1; txt(g, 'LIVE', 38, 2, 34); });
  },
  phone(e) {
    const g = e.g; backdrop(e, 'kemvua');
    const [x, y, w, h] = frames().phone, k = spring(e.local, 8, 9), tilt = (1 - k) * 0.12 + Math.sin(e.t * 0.8) * 0.012;
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(tilt); g.translate(-x - w / 2, -y - h / 2 + (1 - k) * 260);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 60; g.shadowOffsetY = 24; box(g, x - 22, y - 22, w + 44, h + 44, 84, '#141417'); g.shadowColor = 'transparent';
    person(e, x, y, w, h, 62);
    box(g, x + w / 2 - w * 0.16, y + 14, w * 0.32, 36, 18, '#141417');
    [['❤️', '12K'], ['💬', '860'], ['↗️', '2K']].forEach(([i, n], q) => pop(g, x + w - 62, y + h * 0.5 + q * 130, (e.local - 0.4 - q * 0.15) / 0.3, () => { glyph(g, i, 62); txt(g, n, 0, 50, 28); }));
    g.restore();
  },
  duo(e, p) {
    const g = e.g, k = ease(e.local / 0.4), top = H * 0.4;
    person(e, 0, top, W, H - top, 0);
    g.save(); g.translate(0, (k - 1) * top);
    g.fillStyle = e.accent; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, top - 40); g.lineTo(0, top + 40); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, top + 40); g.lineTo(W, top - 40); g.stroke();
    g.globalAlpha = 0.14; g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(W * (0.1 + i * 0.22), top * (0.25 + (i % 2) * 0.5), 40 + i * 14, 0, 7); g.fill(); }
    g.globalAlpha = 1; headline(g, p.label || '', W / 2, top * 0.48, Math.min(W, H) * 0.11, '#fff', W * 0.86);
    g.restore();
  },
  polaroid(e, p) {
    const g = e.g; backdrop(e, 'kem');
    const [x, y, w, h] = frames().polaroid, k = spring(e.local, 7, 9);
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.045 + (1 - k) * 0.3); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); g.translate(-x - w / 2, -y - h / 2);
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 20; box(g, x - 34, y - 34, w + 68, h + 190, 10, '#fffdf8'); g.shadowColor = 'transparent';
    person(e, x, y, w, h, 4);
    headline(g, p.label || '', x + w / 2, y + h + 76, 62, '#2a241e', w, SERIF, 700);
    box(g, x + w / 2 - 110, y - 70, 220, 70, 4, 'rgba(255,226,120,.75)');
    g.restore();
  },
  magazine(e, p) {
    const g = e.g; person(e, 0, 0, W, H, 0);
    const k = ease(e.local / 0.5);
    const l = g.createLinearGradient(0, 0, 0, H * 0.3); l.addColorStop(0, 'rgba(0,0,0,.7)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H * 0.3);
    g.save(); g.globalAlpha = k; headline(g, p.label || '', W / 2, H * 0.11 - (1 - k) * 60, Math.min(W, H) * 0.13, '#fff', W * 0.9, SERIF, 800); g.restore();
    g.fillStyle = e.accent; g.fillRect(W * 0.05, H * 0.185, W * 0.9 * k, 8);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.strokeRect(W * 0.035, H * 0.025, W * 0.93, H * 0.95);
  },
  strips(e) {
    const g = e.g; backdrop(e, 'xam');
    const [x, y, w, h] = frames().strips, gap = 18, sw = (w - gap * 2) / 3;
    for (let i = 0; i < 3; i++) {
      const k = ease((e.local - i * 0.1) / 0.45), off = (1 - k) * (i % 2 ? -H : H);
      g.save(); g.translate(0, off + (i - 1) * 22); rr(g, x + i * (sw + gap), y, sw, h, 26); g.clip(); person(e, x, y, w + gap * 2, h, 0, e.z * (i === 1 ? 1.06 : 1)); g.restore();
      box(g, x + i * (sw + gap), y + off + (i - 1) * 22, sw, h, 26, null, i === 1 ? e.accent : '#fff', 8);
    }
  },
});

// đồ hoạ phủ cả khung (không cần chỗ đặt)
const AMBIENT = ['punch', 'progress', 'confetti', 'rain', 'rays', 'hearts'];
const rand = i => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
Object.assign(FX, {
  confetti(e) {
    const g = e.g, colors = [e.accent, C.mark, C.hi, '#fff', '#4FC3FF'];
    for (let i = 0; i < 120; i++) {
      const t = e.local - rand(i) * 0.4; if (t <= 0) continue;
      const x = -OX + rand(i + 1) * (1080 + OX * 2) + Math.sin(t * 3 + i) * 40, y = -60 + t * (420 + rand(i + 2) * 520);
      if (y > DH + 60) continue;
      g.save(); g.translate(x, y); g.rotate(t * (4 + rand(i) * 6)); g.fillStyle = colors[i % 5]; g.fillRect(-13, -7, 26, 14 * Math.abs(Math.cos(t * 7 + i))); g.restore();
    }
  },
  rain(e, p) {
    const g = e.g, icons = list(p.items); if (!icons.length) icons.push('✨');
    for (let i = 0; i < 26; i++) {
      const t = e.local - rand(i) * 1.1; if (t <= 0) continue;
      const y = -80 + t * (380 + rand(i + 3) * 380); if (y > DH + 80) continue;
      g.save(); g.translate(-OX + rand(i + 5) * (1080 + OX * 2), y); g.rotate(Math.sin(t * 2 + i) * 0.4); glyph(g, icons[i % icons.length], 56 + rand(i) * 50); g.restore();
    }
  },
  rays(e) {
    const g = e.g; g.save(); g.translate(540, -120); g.rotate(Math.sin(e.t * 0.5) * 0.12); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 0.13 * ease(e.local / 0.5);
    for (let i = -5; i <= 5; i++) { g.save(); g.rotate(i * 0.17 + Math.sin(e.t + i) * 0.03); const l = g.createLinearGradient(0, 0, 0, DH); l.addColorStop(0, '#fff'); l.addColorStop(1, e.accent + '00'); g.fillStyle = l; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.lineTo(95, DH * 1.1); g.lineTo(-95, DH * 1.1); g.fill(); g.restore(); }
    g.restore();
  },
  hearts(e) {
    const g = e.g;
    for (let i = 0; i < 22; i++) {
      const t = e.local - i * 0.11; if (t <= 0 || t > 2.2) continue;
      g.save(); g.globalAlpha *= clamp((2.2 - t) / 0.6); g.translate(960 + OX * 0.8 + Math.sin(t * 4 + i) * 55, DH - 200 - t * 520); glyph(g, i % 4 ? '❤️' : '👍', 46 + rand(i) * 34); g.restore();
    }
  },
  stars(e, p, y) {
    const n = clamp(parseInt(list(p.items)[0]) || 5, 1, 5);
    box(e.g, 210, y - 80, 660 * ease(e.local / 0.25), 160, 80, C.chip);
    for (let i = 0; i < 5; i++) pop(e.g, 300 + i * 120, y, (e.local - 0.2 - i * 0.14) / 0.3, () => txt(e.g, '★', 0, 6, 120, i < n ? '#FFC531' : 'rgba(255,255,255,.3)'));
  },
  bars(e, p, y) {
    const g = e.g, data = list(p.items).slice(0, 4).map(s => { const [name, v] = s.split(':'); return { name: name.trim(), v: Math.max(0, parseFloat(v) || 0) }; });
    if (!data.length) return;
    const max = Math.max(...data.map(d => d.v), 1), bw = 700 / data.length;
    pop(g, 540, y, e.local / 0.3, () => {
      g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 30; box(g, -420, -270, 840, 540, 36, '#fff'); g.shadowBlur = 0;
      data.forEach((d, i) => {
        const k = ease((e.local - 0.3 - i * 0.2) / 0.7), h = 360 * d.v / max * k, x = -350 + i * bw + bw * 0.15, top = i === data.length - 1;
        box(g, x, 180 - h, bw * 0.7, h, 14, top ? (parseInt(e.accent.slice(1, 3), 16) > 180 && parseInt(e.accent.slice(5, 7), 16) > 180 ? '#2b2b33' : e.accent) : '#cfd2da');
        txt(g, String(Math.round(d.v * k)), x + bw * 0.35, 150 - h, 46, '#15151a');
        txt(g, d.name, x + bw * 0.35, 222, 36, '#4a4a55', { max: bw * 0.95, w: 700 });
      });
    });
  },
  ring(e, p, y) {
    const g = e.g, v = clamp(parseFloat(list(p.items)[0]) || 0, 0, 100), k = ease(e.local / 1);
    pop(g, 540, y, e.local / 0.3, () => {
      box(g, -190, -190, 380, 380, 190, C.chip);
      g.lineWidth = 38; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(0, 0, 145, 0, 7); g.stroke();
      g.strokeStyle = e.accent; g.beginPath(); g.arc(0, 0, 145, -1.57, -1.57 + 6.28 * v / 100 * k); g.stroke();
      txt(g, Math.round(v * k) + '%', 0, 6, 100, '#fff', { w: 900, max: 240 });
    });
  },
  arrow(e, p, y) {
    const g = e.g, k = ease(e.local / 0.45), bob = Math.sin(e.t * 6) * 14;
    g.save(); g.translate(540, y + bob); g.strokeStyle = C.mark; g.lineWidth = 24; g.lineCap = g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 16;
    g.setLineDash([520 * k, 600]); g.beginPath(); g.moveTo(-130, -120); g.bezierCurveTo(60, -130, 40, 20, 0, 115); g.stroke(); g.setLineDash([]);
    if (k > 0.85) { g.beginPath(); g.moveTo(-62, 62); g.lineTo(0, 125); g.lineTo(52, 50); g.stroke(); }
    g.restore();
  },
});

Object.assign(TEXT, {
  type(e, p, y) {
    const g = e.g, s = String(p.text), n = Math.floor(e.local * 18), px = +p.size || 60;
    g.font = font(px, 700); const lines = wrap(g, s, 860), h = lines.length * px * 1.3 + 56;
    box(g, 80, y - h / 2, 920, h, 24, C.chip); box(g, 80, y - h / 2, 14, h, 7, p.color || e.accent);
    let left = n;
    lines.forEach((line, i) => { if (left > 0) txt(g, line.slice(0, left) + (left < line.length || (i === lines.length - 1 && Math.floor(e.t * 3) % 2) ? '▌' : ''), 130, y - h / 2 + 28 + (i + 0.5) * px * 1.3, px, '#fff', { align: 'left', w: 700 }); left -= line.length + 1; });
  },
  ribbon(e, p, y) {
    const g = e.g, px = +p.size || 70, k = spring(e.local, 8, 10);
    g.font = font(px, 900); const w = clamp(g.measureText(p.text).width + 120, 360, 940), x = 540 - w / 2, h = px * 1.6, c = p.color || e.accent;
    g.save(); g.translate((1 - k) * 800, 0); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
    g.fillStyle = '#1b1b20'; for (const s of [-1, 1]) { const ex = s < 0 ? x : x + w; g.beginPath(); g.moveTo(ex, y - h / 2 + 18); g.lineTo(ex + s * 80, y - h / 2 + 18); g.lineTo(ex + s * 45, y + 18); g.lineTo(ex + s * 80, y + h / 2 + 18); g.lineTo(ex, y + h / 2 + 18); g.fill(); }
    g.fillStyle = c; g.fillRect(x, y - h / 2, w, h); g.shadowColor = 'transparent';
    txt(g, p.text, 540, y + 3, px, '#fff', { w: 900, max: w - 60 }); g.restore();
  },
  big(e, p, y) {
    const g = e.g, px = +p.size || 170, s = String(p.text).toUpperCase(), k = back(e.local / 0.35);
    g.save(); g.translate(540, y); g.scale(k, k); g.rotate(-0.035);
    g.font = font(px, 900); const fit = px * Math.min(1, 940 / g.measureText(s).width);
    for (let i = 14; i > 0; i -= 2) txt(g, s, i, i, fit, '#14141a', { w: 900 });
    g.lineJoin = 'round'; g.lineWidth = fit * 0.12; g.strokeStyle = '#fff'; g.strokeText(s, 0, 0);
    txt(g, s, 0, 0, fit, p.color || e.accent, { w: 900 });
    g.restore();
  },
  glitch(e, p, y) {
    const g = e.g, px = +p.size || 140, s = String(p.text).toUpperCase(), jolt = e.local < 0.4 || (e.t * 2) % 1 < 0.12;
    const dx = jolt ? Math.sin(e.t * 90) * 16 : 5;
    g.save(); g.globalCompositeOperation = 'source-over'; shade(g, y, px * 1.3, e.local / 0.2);
    txt(g, s, 540 - dx, y, px, '#00E5FF', { w: 900, max: 940 }); txt(g, s, 540 + dx, y + 4, px, '#FF2D6F', { w: 900, max: 940 }); txt(g, s, 540, y, px, p.color || '#fff', { w: 900, max: 940 });
    if (jolt) { g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 3; i++) g.fillRect(140 + rand(i + Math.floor(e.t * 20)) * 600, y - px / 2 + rand(i * 7 + Math.floor(e.t * 20)) * px, 200, 6); }
    g.restore();
  },
  tag(e, p, y) {
    const g = e.g, px = +p.size || 80;
    g.font = font(px, 900); const w = clamp(g.measureText(p.text).width + 170, 380, 920), h = px * 1.8;
    g.save(); g.translate(540 - w / 2, y); g.rotate(Math.sin(e.local * 3.5) * 0.06 * Math.max(0.25, 1 - e.local / 2)); g.scale(spring(e.local), spring(e.local));
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 26; g.fillStyle = p.color || C.mark;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(80, -h / 2); g.lineTo(w, -h / 2); g.lineTo(w, h / 2); g.lineTo(80, h / 2); g.closePath(); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#14141a'; g.beginPath(); g.arc(78, 0, 17, 0, 7); g.fill();
    txt(g, p.text, w / 2 + 50, 4, px, '#14141a', { w: 900, max: w - 140 }); g.restore();
  },
  stamp(e, p, y) {
    const g = e.g, px = +p.size || 110, k = ease(e.local / 0.18), c = p.color || '#FF3B3B';
    g.save(); g.translate(540, y); g.rotate(-0.16); g.scale(1 + (1 - k) * 1.8, 1 + (1 - k) * 1.8); g.globalAlpha *= k;
    g.font = font(px, 900); const w = Math.min(880, g.measureText(p.text).width + 90);
    box(g, -w / 2, -px * 0.85, w, px * 1.7, 22, 'rgba(255,255,255,.93)', c, 14); box(g, -w / 2 + 18, -px * 0.85 + 18, w - 36, px * 1.7 - 36, 12, null, c, 4);
    txt(g, String(p.text).toUpperCase(), 0, 4, px, c, { w: 900, max: w - 60 }); g.restore();
  },
});

const norm = s => s.toLowerCase().replace(/[.,!?:;…"“”]/g, '');
// Bố cục phụ đề: từ thường = sans; cụm từ khoá = serif nghiêng to (hoặc hộp vàng).
function layoutSub(g, p) {
  let style = ({ clean: 'serif', box: 'cream' })[p.style] || p.style || 'serif';
  if (style === 'cream' && (DARK_BACKDROPS.includes(T.backdrop))) style = 'serif';
  if (T.sub !== 'auto' && !(style === 'cream' && (T.sub === 'serif' || T.sub === 'yellow'))) style = T.sub;
  const flat = style === 'karaoke' || style === 'outline' || style === 'bar';
  const size = (+p.size || 62) * (flat ? 1.12 : 1);
  const words = String(p.text || '').split(/\s+/).filter(Boolean).map(w => style === 'outline' ? w.toLocaleUpperCase('vi') : w), all = words.map(norm);
  const hl = norm(String(p.hl || '')).split(/\s+/).filter(Boolean);
  const at = all.findIndex((_, i) => hl.length && hl.every((h, j) => all[i + j] === h));
  const isHl = i => at >= 0 && i >= at && i < at + hl.length;
  const rows = [[]]; let w = 0;
  words.forEach((s, i) => {
    const big = !flat && isHl(i);
    const f = flat ? font(size, 800) : !big ? font(size, 600) : style === 'yellow' ? font(size * 1.3, 800, SERIF) : font(size * 1.5, 700, SERIF, 'italic');
    g.font = f; g.letterSpacing = big ? '0px' : '-1px';
    const ww = g.measureText(s).width, gap = size * (big ? 0.3 : 0.24);
    const newBlock = style === 'yellow' && i > 0 && big !== isHl(i - 1);
    if ((w + ww > 900 || newBlock) && rows.at(-1).length) { rows.push([]); w = 0; }
    rows.at(-1).push({ s, i, ww, gap, f, big, key: isHl(i) }); w += ww + gap;
  });
  g.letterSpacing = '0px';
  const hs = rows.map(r => r.some(x => x.big) ? size * 1.65 : size * 1.18);
  return { rows, hs, h: hs.reduce((a, b) => a + b, 0), size, style, words, flat };
}

// bóng tối mềm sau chữ để chữ trắng vẫn rõ trên áo sáng
function shade(g, y, h, k) {
  g.save(); g.translate(540, y); g.scale(1, (h + 130) / 1000);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 560);
  r.addColorStop(0, `rgba(20,10,4,${0.46 * ease(k)})`); r.addColorStop(0.6, `rgba(20,10,4,${0.3 * ease(k)})`); r.addColorStop(1, 'rgba(20,10,4,0)');
  g.fillStyle = r; g.fillRect(-560, -560, 1120, 1120); g.restore();
}

// y = tâm của cả khối phụ đề
function subtitle(e, p, y) {
  const g = e.g, L = layoutSub(g, p);
  const times = p.at?.length === L.words.length ? p.at : L.words.map((_, i) => i * Math.min(0.28, e.dur * 0.7 / L.words.length));
  const cream = L.style === 'cream';
  if (L.flat) return flatSub(e, p, y, L, times);
  if (!cream) shade(g, y, L.h, e.local / 0.25);
  let yy = y - L.h / 2;
  L.rows.forEach((row, r) => {
    const cy = yy + L.hs[r] / 2; yy += L.hs[r];
    const total = row.reduce((a, b) => a + b.ww + b.gap, 0) - row.at(-1).gap;
    let x = 540 - total / 2;
    const big = row.filter(it => it.big);
    if (L.style === 'yellow' && big.length) {
      const bx = x + row.slice(0, row.indexOf(big[0])).reduce((a, b) => a + b.ww + b.gap, 0);
      const bw = big.reduce((a, b) => a + b.ww + b.gap, 0) - big.at(-1).gap;
      reveal(g, (e.local - times[big[0].i]) / 0.22, () => box(g, bx - 18, cy - L.size * 0.78, bw + 36, L.size * 1.56, 10, p.color || C.mark));
    }
    for (const it of row) {
      reveal(g, (e.local - times[it.i] + 0.04) / 0.22, () => {
        g.font = it.f; g.textAlign = 'left'; g.textBaseline = 'middle'; g.letterSpacing = it.big ? '0px' : '-1px';
        g.shadowColor = cream || (it.big && L.style === 'yellow') ? 'transparent' : 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 3;
        const h = it.big ? L.size * 1.5 : L.size;
        if (cream) g.fillStyle = it.big ? p.color || grad(g, cy, h, e.accent, C.accent2) : p.textColor || C.ink;
        else if (it.big && L.style === 'yellow') g.fillStyle = '#14110a';
        else if (it.big) g.fillStyle = p.color || grad(g, cy, h, '#FFF6EF', C.hi);
        else g.fillStyle = p.textColor || '#fff';
        g.fillText(it.s, x, cy); g.letterSpacing = '0px';
      });
      x += it.ww + it.gap;
    }
  });
}

// Kiểu cùng cỡ chữ: karaoke (sáng từng từ), IN HOA viền đen, dải nền tối.
function flatSub(e, p, y, L, times) {
  const g = e.g, said = times.reduce((last, t, i) => e.local >= t - 0.04 ? i : last, -1);
  let yy = y - L.h / 2;
  L.rows.forEach((row, r) => {
    const cy = yy + L.hs[r] / 2; yy += L.hs[r];
    const total = row.reduce((a, b) => a + b.ww + b.gap, 0) - row.at(-1).gap;
    let x = 540 - total / 2;
    if (L.style === 'bar') reveal(g, (e.local - times[row[0].i]) / 0.2, () => box(g, x - 28, cy - L.hs[r] * 0.52, total + 56, L.hs[r] * 1.04, 16, C.chip));
    for (const it of row) {
      const now = L.style === 'karaoke' && it.i === said;
      reveal(g, L.style === 'karaoke' ? e.local / 0.15 : (e.local - times[it.i] + 0.04) / 0.2, () => {
        g.font = it.f; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.letterSpacing = '-1px';
        if (now) box(g, x - 10, cy - L.size * 0.66, it.ww + 20, L.size * 1.32, 14, e.accent);
        else if (L.style !== 'bar') { g.strokeStyle = 'rgba(10,8,6,.92)'; g.lineWidth = L.size * (L.style === 'outline' ? 0.22 : 0.14); g.strokeText(it.s, x, cy); }
        g.fillStyle = now ? '#fff' : it.key ? p.color || C.mark : p.textColor || '#fff';
        g.fillText(it.s, x, cy); g.letterSpacing = '0px';
      });
      x += it.ww + it.gap;
    }
  });
}

// ---------- Né khuôn mặt ----------
const DEMO_FACE = [0.333, 0.36, 0.334, 0.215]; // mặt của nhân vật vẽ sẵn
const median = a => a.sort((x, y) => x - y)[a.length >> 1];
function rawFaces(project) {
  if (voiceOnly(project) && !hosted(project)) return [];
  if (!project.media || voiceOnly(project)) return ['canh', 'anh'].includes(project.theme?.cover) ? [] : [{ t: 0, b: DEMO_FACE }];
  return project.faces?.url === project.media.url ? project.faces.list.filter(f => f.b) : [];
}
const centre = l => l.length ? [median(l.map(f => f.b[0] + f.b[2] / 2)), median(l.map(f => f.b[1] + f.b[3] / 2))] : null;
const rawFocus = project => centre(rawFaces(project));
function faceList(project) {
  const r = videoRect(project, ...srcSize(project));
  return rawFaces(project).map(({ t, b }) => ({ t, b: [(r.x + b[0] * r.dw) / W, (r.y + b[1] * r.dh) / H, b[2] * r.dw / W, b[3] * r.dh / H] }));
}
const focusPoint = project => centre(faceList(project));
// khung đặt người nói trên màn hình của từng bố cục: [x, y, w, h]
function frames() {
  const [cx, cy, s] = column('tech'), side = [W * 0.52, H * 0.04, W * 0.45, H * 0.76]; // chừa dải dưới cho phụ đề
  return {
    full: [0, 0, W, H], frame: [W * 0.097, H * 0.099, W * 0.806, H * 0.8125], tech: [cx + 120 * s, cy + 220 * s, 840 * s, 1440 * s],
    split: wide() ? side : [120, 1240, 840, 620], msplit: wide() ? side : [0, 1090, 1080, 830],
    cinema: [0, 0, W, H], news: [0, 0, W, H], magazine: [0, 0, W, H], duo: [0, H * 0.4, W, H * 0.6],
    circle: [W / 2 - Math.min(W * 0.4, H * 0.29), H * 0.47 - Math.min(W * 0.4, H * 0.29), Math.min(W * 0.4, H * 0.29) * 2, Math.min(W * 0.4, H * 0.29) * 2],
    phone: [W / 2 - Math.min(W * 0.34, H * 0.22), H * 0.11, Math.min(W * 0.34, H * 0.22) * 2, H * 0.76],
    polaroid: [W / 2 - Math.min(W * 0.39, H * 0.29), H * 0.16, Math.min(W * 0.39, H * 0.29) * 2, H * 0.56],
    strips: [W * 0.05, H * 0.14, W * 0.9, H * 0.68],
  };
}
function placeImage(iw, ih, [x, y, w, h], zoom, focus, fy) {
  const s = Math.max(w / iw, h / ih) * zoom, dw = iw * s, dh = ih * s;
  if (!focus) return [x + (w - dw) / 2, y + (h - dh) * fy, s];
  // phóng quanh khuôn mặt để mặt không trôi ra ngoài khung
  const tx = w >= W ? focus[0] : 0.5, ty = h >= H ? focus[1] : 0.46;
  return [clamp(x + w * tx - focus[0] * dw, x + w - dw, x), clamp(y + h * ty - focus[1] * dh, y + h - dh, y), s];
}
// vùng mặt (kèm tóc, cằm) trên màn hình trong suốt đoạn [from, to] của một cảnh
function faceZone(project, scene, from, to) {
  const kind = scene?.props.kind || 'full', frame = frames()[kind];
  if (!frame) return null;
  if (keepsWhole(project)) { const [dx, dy, s] = placeImage(W, H, frame, 1, null, 0.5); return zoneOf(project, from, to, frame, dx, dy, s); }
  const punched = project.clips.some(c => c.props.kind === 'punch' && c.start < to && c.start + c.dur > from);
  const z = Math.max(+scene?.props.zoom || 1, +scene?.props.zoomTo || (+scene?.props.zoom || 1) + 0.03) * (punched ? PUNCH : 1);
  const [dx, dy, s] = placeImage(W, H, frame, z, focusPoint(project), (project.faceY ?? 40) / 100);
  return zoneOf(project, from, to, frame, dx, dy, s);
}
function zoneOf(project, from, to, frame, dx, dy, s) {
  const list = faceList(project);
  let near = list.filter(f => f.t >= from - 0.4 && f.t <= to + 0.4);
  if (!near.length) near = list;
  if (!near.length) return null;
  let r = null;
  for (const { b } of near) {
    const x0 = dx + b[0] * W * s, x1 = x0 + b[2] * W * s, y0 = dy + (b[1] - b[3] * 0.3) * H * s, y1 = dy + (b[1] + b[3] * 1.1) * H * s;
    r = r ? [Math.min(r[0], x0), Math.min(r[1], y0), Math.max(r[2], x1), Math.max(r[3], y1)] : [x0, y0, x1, y1];
  }
  return [Math.max(r[0], frame[0]), Math.max(r[1], frame[1]), Math.min(r[2], frame[0] + frame[2]), Math.min(r[3], frame[1] + frame[3])];
}

// bố cục đặt người vào khung nhỏ: video khác tỉ lệ thì dùng toàn khung cho khỏi cắt mất hình
const SMALL = ['split', 'frame', 'tech', 'circle', 'phone', 'polaroid', 'strips', 'duo'];
const TOP = 90, PUNCH = 1.13;
const bottom = () => DH - 140;
// chỗ trống lớn nhất trên đầu hoặc dưới cằm (đã chừa phụ đề)
const room = face => Math.max(face[1] - 16 - TOP, bottom() - face[3] - 260);
// mặt choán khung thì khối nổi sẽ bé xíu: chuyển sang chia đôi cho hình đủ lớn
function fitted(project, mc) {
  const want = mc.props.effect;
  if (!['card', 'window', 'phone', 'stack'].includes(want) || project.avoidFace === false || mc.props.y) return mc;
  const face = toDesign(faceZone(project, { props: { kind: 'full', zoom: 1, zoomTo: 1.05 } }, mc.start, mc.start + mc.dur));
  if (!face || room(face) >= (want === 'phone' || want === 'stack' ? 700 : 520)) return mc;
  return { ...mc, props: { ...mc.props, effect: 'split' } };
}
// Tìm vị trí dọc gần ý muốn nhất mà không đè lên vùng cấm; chật quá thì thu nhỏ.
function place(want, h, x0, x1, taken) {
  const block = taken.filter(r => r && r[0] < x1 && r[2] > x0).sort((a, b) => a[1] - b[1]);
  const free = []; let cur = TOP;
  for (const r of block) { if (r[1] - 16 > cur) free.push([cur, r[1] - 16]); cur = Math.max(cur, r[3] + 16); }
  if (bottom() > cur) free.push([cur, bottom()]);
  const fit = free.filter(([a, b]) => b - a >= h).map(([a, b]) => clamp(want, a + h / 2, b - h / 2))
    .sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
  if (fit.length) return { y: fit[0], k: 1 };
  const big = free.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
  if (!big) return { y: clamp(want, TOP, bottom()), k: 0.55 };
  return { y: (big[0] + big[1]) / 2, k: clamp((big[1] - big[0]) / h, 0.45, 1) };
}

// [độ lệch tâm so với y, chiều cao, nửa bề rộng] của từng đồ hoạ / chữ
function extent(e, track, p) {
  const n = String(p.items || '').split(',').filter(Boolean).length, size = +p.size;
  if (track === 'text') return {
    neon: [0, (size || 170) * 1.25, 480], led: [0, (size || 160) * 1.25, 480], hook: [(size || 100) * 0.6, (size || 100) * 2.4, 500],
    sticker: [(String(p.text).split('|').length - 1) * 62, String(p.text).split('|').length * 125, 500],
    glass: [0, 130, 500], comment: [0, 170, 440], item: [-20, 240, 500],
    type: [0, 260, 480], ribbon: [0, (size || 70) * 1.8, 520], big: [0, (size || 170) * 1.3, 490], glitch: [0, (size || 140) * 1.25, 480], tag: [0, (size || 80) * 1.9, 470], stamp: [0, (size || 110) * 2, 460],
  }[p.style] || [0, 150, 500];
  if (p.kind === 'image') { const img = e.images(p.url); const w = +p.size || 600, h = img?.naturalWidth ? w * img.naturalHeight / img.naturalWidth : w; return [0, h, w / 2]; }
  return {
    badge: [0, 150, 75], fly: [0, 240, 500], icons: [0, 104, n * 63], nodes: [255, 650, 460], checklist: [(n - 1) * 70, n * 140, 390],
    folders: [115, 480, 450], cards: [20, 500, 520], screen: [260, 480, 400], swatches: [0, 160, 440], export: [0, 340, 380],
    stars: [0, 170, 330], bars: [0, 550, 420], ring: [0, 390, 200], arrow: [0, 270, 150],
  }[p.kind] || [0, 200, 400];
}

// Tính chỗ đặt cho mọi lớp đang hiện: mặt > phụ đề > chữ > đồ hoạ.
function layout(e, project, scene, t) {
  const out = new Map();
  const kind = scene?.props.kind || 'full';
  const from = scene?.start ?? 0, to = from + (scene?.dur ?? project.duration);
  const face = project.avoidFace === false ? null : toDesign(faceZone(project, scene, from, to));
  const taken = face ? [face] : [];
  if (kind === 'msplit') { const [x, y, w, h] = mediaBox(); taken.push(toDesign([x, y, x + w, y + h + 100])); }
  if (kind === 'mfull') { const [x, y, s] = pip(); taken.push(toDesign([x - 14, y - 14, x + s + 14, y + s + 14]), toDesign([W * 0.06, 40, W * 0.94, wide() ? 180 : 260])); }
  if (voiceOnly(project) && !hosted(project) && (kind === 'full' || kind === 'frame')) {
    const { x, y, r } = orb(); taken.push(toDesign([x - r * 1.4, y - r * 1.45, x + r * 1.4, y + r * 2.1]));
  }
  if (kind === 'duo') taken.push(toDesign([W * 0.05, 0, W * 0.95, H * 0.36]));
  if (kind === 'news') taken.push(toDesign([0, H * 0.73, W, H]));
  if (kind === 'magazine') taken.push(toDesign([0, 0, W, H * 0.2]));
  if (kind === 'number') taken.push(fromColumn('number', [150, 670, 930, 1290]));
  if (active(project, 'fx', t).some(c => c.props.kind === 'progress')) taken.push([60, 84, 1040, 160]);
  if (kind === 'tech') taken.push(fromColumn('tech', [150, 190, 930, 460])); // huy hiệu + tiêu đề của khung công nghệ
  const tall = { split: 1080, editor: 1600, number: 1500, frame: 1420, tech: 1420, msplit: 1000, mfull: 1330, phone: 1500, polaroid: 1640, strips: 1500, circle: 1500, cinema: 1480, news: 1300 }[kind] || 1360;
  const ky = DH / 1920, prefer = wide() ? DH * (kind === 'split' || kind === 'msplit' ? 0.9 : 0.84) : tall;
  for (const c of visible(e, project, 'sub', t)) {
    const h = layoutSub(e.g, c.props).h;
    const want = c.props.manual ? +c.props.y * ky : prefer;
    // mặt chiếm gần hết khung ngang / vuông: phụ đề nằm sát đáy thay vì chen vào giữa mặt
    const low = wide() && face && room(face) < 300 && (kind === 'full' || kind === 'frame');
    const pos = c.props.manual ? { y: want, k: 1 } : low ? { y: DH - 60 - h / 2, k: 1 } : place(want, Math.max(h, 190), 90, 990, taken);
    out.set(c.id, { ...pos, base: pos.y }); taken.push([90, pos.y - h * pos.k / 2, 990, pos.y + h * pos.k / 2]);
  }
  const mc = e.clip;
  if (mc && FLOATS[mc.props.effect]) {
    let [w, h] = floatSize(e, mc.props.effect, e.asset); const small = mc.props.effect === 'pop';
    // thẻ / cửa sổ: hạ chiều cao cho vừa khoảng trống trên đầu thay vì thu nhỏ cả khối
    if (face && (mc.props.effect === 'card' || mc.props.effect === 'window')) { w = 940; h = clamp(h, 430, Math.max(430, room(face))); }
    const cx = +mc.props.x || (small ? (mc.props.side === 'left' ? 200 : 880) : 540);
    const want = (+mc.props.y || (small ? 760 : 420)) * ky;
    const pos = mc.props.manual && mc.props.y ? { y: want, k: 1 } : place(want, h, cx - w / 2 + (small ? 40 : 0), cx + w / 2 - (small ? 40 : 0), taken);
    out.set(mc.id, { ...pos, x: cx, w, h }); taken.push([cx - w * pos.k / 2, pos.y - h * pos.k / 2, cx + w * pos.k / 2, pos.y + h * pos.k / 2]);
  }
  for (const track of ['text', 'fx']) for (const c of visible(e, project, track, t)) {
    if (AMBIENT.includes(c.props.kind)) { out.set(c.id, { y: 0, k: 1, off: 0 }); continue; }
    const [off, h, hw] = extent(e, track, c.props), want = (+c.props.y || 960) * ky, cx = +c.props.x || 540;
    // khung vuông / ngang chia hai cột: checklist nằm gọn trong thẻ bên trái
    if (wide() && kind === 'split' && c.props.kind === 'checklist' && !c.props.manual) {
      const k = Math.min(1, W * 0.21 / U / hw);
      out.set(c.id, { y: DH * 0.42, k, off, dx: W * 0.255 / U - OX - cx }); continue;
    }
    if (c.props.manual || project.avoidFace === false) { out.set(c.id, { y: want + off, k: 1, base: want, off }); continue; }
    // khung vuông / ngang mà mặt chiếm gần hết chiều cao: dạt chữ sang bên còn trống
    if (wide() && face && room(face) < 420) {
      const left = [-OX + 30, face[0] - 20], right = [face[2] + 20, W / U - OX - 30];
      const [a, b] = left[1] - left[0] >= right[1] - right[0] ? left : right;
      if ((b - a) / (2 * hw) >= 0.72) {
        const k = Math.min(1, (b - a) / (2 * hw)), pos = place(want + off, h * k, a, b, taken), mid = (a + b) / 2;
        out.set(c.id, { y: pos.y, k: k * pos.k, off, dx: mid - cx });
        taken.push([a, pos.y - h * k * pos.k / 2, b, pos.y + h * k * pos.k / 2]); continue;
      }
    }
    // thẻ bay nằm hai bên: chỉ tính phần sát mép
    const pos = place(want + off, h, cx - (c.props.kind === 'cards' ? 90 : hw), cx + (c.props.kind === 'cards' ? 90 : hw), taken);
    out.set(c.id, { ...pos, off }); taken.push([cx - hw, pos.y - h * pos.k / 2, cx + hw, pos.y + h * pos.k / 2]);
  }
  return out;
}

// khi đang chiếu minh hoạ thì tạm ẩn đồ hoạ và chữ phụ cho đỡ rối (giữ tiêu đề mở đầu và ô bình luận)
function visible(e, project, track, t) {
  const all = active(project, track, t);
  if (!e.clip) return track === 'sub' && e.kind === 'kinetic' ? [] : all;
  if (track === 'sub' && !FLOATS[e.clip.props.effect]) {
    // chia đôi / toàn màn hình: phụ đề đổi sang kiểu hợp nền; tiêu đề mở đầu chạy như phụ đề để không mất lời
    const style = e.clip.props.effect === 'split' ? 'cream' : null;
    const subs = all.map(c => style ? { ...c, props: { ...c.props, style } } : c);
    const hook = !subs.length && active(project, 'text', t).find(c => c.props.style === 'hook' || c.props.style === 'sticker');
    if (hook) subs.push({ ...hook, props: { text: hook.props.text.replaceAll('|', ' '), style: style || 'serif', size: 62 } });
    return subs;
  }
  if (track === 'fx') return all.filter(c => AMBIENT.includes(c.props.kind));
  if (track === 'text') return all.filter(c => c.props.style === 'comment' || (c.props.style === 'item' && FLOATS[e.clip.props.effect]) || (c.props.style === 'hook' && FLOATS[e.clip.props.effect]));
  return all;
}
export function active(project, track, t) { return project.clips.filter(c => c.track === track && t >= c.start && t < c.start + c.dur); }

export function draw(g, project, t, { video = null, images = () => null, videos = () => null } = {}) {
  const accent = project.accent;
  useTheme(project);
  setRatio(project.ratio);
  if (g.canvas.width !== W || g.canvas.height !== H) { g.canvas.width = W; g.canvas.height = H; }
  const talking = active(project, 'sub', t).length > 0;
  const fg = face.getContext('2d');
  const now = active(project, 'scene', t).at(-1);
  source({ g: fg, video, images, t, talking, accent, project, icon: now?.props.icon, iconAge: now ? t - now.start : t });
  // đang có minh hoạ thì bố cục của minh hoạ thay cho cảnh gốc
  let mc = active(project, 'media', t).at(-1);
  if (mc) mc = fitted(project, mc);
  if (mc && mc.props.effect === 'split' && keepsWhole(project)) mc = { ...mc, props: { ...mc.props, effect: 'card' } };
  const asset = mc && (project.assets || []).find(a => a.id === mc.props.asset);
  const scene = asset ? { start: mc.start, dur: mc.dur, props: { kind: MEDIA_KIND[mc.props.effect] || 'full', zoom: 1, zoomTo: 1.05 } } : active(project, 'scene', t).at(-1);
  g.save(); g.clearRect(0, 0, W, H);
  const whole = keepsWhole(project), kind0 = scene?.props.kind;
  // video thật khác tỉ lệ khung thì không nhét vào khung nhỏ; bố cục có tiêu đề đổi sang bìa toàn khung để giữ chữ
  const p = !scene ? { kind: 'full' } : whole && project.media && SMALL.includes(kind0) ? { ...scene.props, kind: scene.props.label && kind0 !== 'tech' ? 'magazine' : 'full' } : scene.props;
  const local = scene ? t - scene.start : t;
  // hình nền tự vẽ: zoom nhẹ thôi kẻo sóng âm trôi xuống đè phụ đề
  const damp = z => voiceOnly(project) && !hosted(project) ? 1 + (z - 1) * 0.3 : z;
  const z0 = +p.zoom || 1, z1 = +p.zoomTo || z0 + 0.03;
  const base = { g, t, kind: p.kind, accent, images, videos, clip: asset ? mc : null, asset, project, faceY: (project.faceY ?? 40) / 100, focus: focusPoint(project), local, dur: scene ? scene.dur : project.duration };
  // vào cảnh: nhảy zoom nhẹ
  const fresh = !!scene && scene.start > 0.05, way = T.transition;
  const enter = whole || way === 'cat' || way === 'truot' ? 1 : 1 + (1 - ease(local / 0.27)) * (way === 'zoom' ? 0.22 : 0.07);
  g.save(); g.translate(W / 2, H / 2); g.scale(enter, enter); g.translate(-W / 2, -H / 2);
  if (way === 'truot' && fresh && local < 0.24) { g.fillStyle = accent; g.fillRect(0, 0, W, H); g.translate((1 - ease(local / 0.24)) * W, 0); }
  if (way === 'day' && fresh && local < 0.26) { g.fillStyle = accent; g.fillRect(0, 0, W, H); g.translate(0, (1 - ease(local / 0.26)) * H); }
  if ((way === 'xoay' || way === 'lui') && fresh && local < 0.3 && !whole) { const k = 1 - ease(local / 0.3); g.translate(W / 2, H / 2); if (way === 'xoay') g.rotate(k * 0.16); g.scale(1 + k * (way === 'xoay' ? 0.3 : -0.14), 1 + k * (way === 'xoay' ? 0.3 : -0.14)); g.translate(-W / 2, -H / 2); }
  if (way === 'tron' && fresh && local < 0.34) { g.fillStyle = accent; g.fillRect(0, 0, W, H); g.beginPath(); g.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * ease(local / 0.34), 0, 7); g.clip(); }
  const hit = active(project, 'fx', t).find(c => c.props.kind === 'punch');
  const punch = hit ? 1 + (PUNCH - 1) * ease((t - hit.start) / 0.1) * clamp((hit.start + hit.dur - t) / 0.25) : 1;
  (SCENES[p.kind] || SCENES.full)({ ...base, z: whole ? 1 : damp((z0 + (z1 - z0) * clamp(local / base.dur)) * punch), focus: whole ? null : base.focus }, p);
  g.restore();
  if (way === 'auto' && local < 0.13 && fresh) { g.fillStyle = `rgba(255,255,255,${0.3 * (1 - local / 0.13)})`; g.fillRect(0, 0, W, H); }
  if (way === 'nhieu' && fresh && local < 0.2) for (let i = 0; i < 7; i++) { const y = rand(i + Math.floor(local * 30)) * H; g.drawImage(g.canvas, 0, y, W, 60, Math.sin(i * 9 + local * 80) * 90, y, W, 60); g.fillStyle = i % 2 ? 'rgba(0,229,255,.25)' : 'rgba(255,45,111,.25)'; g.fillRect(0, y, W, 12); }
  if (way === 'toi' && fresh && local < 0.22) { g.fillStyle = `rgba(0,0,0,${1 - local / 0.22})`; g.fillRect(0, 0, W, H); }
  const join = project.media?.joins?.find(j => t >= j && t < j + 0.16); // chỗ nối hai video
  if (join !== undefined) { g.fillStyle = `rgba(255,255,255,${0.45 * (1 - (t - join) / 0.16)})`; g.fillRect(0, 0, W, H); }
  if ((T.tone === 'am' || (T.tone === 'auto' && project.look === 'cine')) && !asset) {
    const v = g.createRadialGradient(W / 2, H * 0.43, Math.min(W, H) * 0.39, W / 2, H / 2, Math.max(W, H) * 0.65); v.addColorStop(0, 'rgba(20,12,0,0)'); v.addColorStop(1, 'rgba(12,7,0,.72)');
    g.fillStyle = v; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,170,60,.07)'; g.fillRect(0, 0, W, H);
  }
  const spots = layout(base, project, scene && { ...scene, props: p }, t);
  g.save(); g.scale(U, U); g.translate(OX, 0);
  const spot = asset && spots.get(mc.id);
  if (spot) {
    const all = [asset, ...(mc.props.extra || []).map(id => (project.assets || []).find(a => a.id === id))].map(a => mediaOf(base, a)).filter(Boolean);
    if (all.length) {
      g.save(); g.globalAlpha = clamp((mc.start + mc.dur - t) / 0.15);
      g.translate(spot.x, spot.y); g.scale(spot.k, spot.k);
      FLOATS[mc.props.effect]({ ...base, local: t - mc.start, dur: mc.dur }, all[0], mc.props, spot.w, spot.h, all);
      g.restore();
    }
  }
  for (const [track, map] of [['fx', FX], ['text', TEXT], ['sub', null]]) {
    for (const c of visible(base, project, track, t)) {
      const e = { ...base, local: t - c.start, dur: c.dur }, spot = spots.get(c.id);
      g.save();
      g.globalAlpha = clamp((c.start + c.dur - t) / 0.12);
      if (track === 'sub') {
        g.translate(540, spot.y); g.scale(spot.k, spot.k); g.translate(-540, -spot.y);
        subtitle(e, c.props, spot.y);
      } else {
        const cx = +c.props.x || 540;
        g.translate(cx + (spot.dx || 0), spot.y); g.scale(spot.k, spot.k); g.translate(-cx, -spot.y);
        (map[c.props[track === 'fx' ? 'kind' : 'style']] || (() => {}))(e, c.props, spot.y - spot.off);
      }
      g.restore();
    }
  }
  g.restore();
  g.restore();
}
