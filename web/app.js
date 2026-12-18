import { TEMPLATES } from './data.js';
import { draw, loadFonts, setRatio, voiceOnly, W, H } from './render.js';
import { mix, toWav } from './audio.js';
import { autoBuild, subtitles, titles, pickStyle, STYLES, LABELLED } from './auto.js';
import { arrange, EFFECTS } from './arrange.js';
import * as TH from './theme.js';

const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), attrs);
  n.append(...kids); return n;
};
const canvas = $('#view'), g = canvas.getContext('2d');
const FPS = 30, TRACKS = [['scene', 'Cảnh'], ['media', 'Minh hoạ'], ['text', 'Chữ'], ['fx', 'Đồ hoạ'], ['sub', 'Phụ đề']];
const uid = () => Math.random().toString(36).slice(2, 9);
// Giao diện đã chọn được nhớ lại cho các video sau
const readStore = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lastTheme = () => ({ ...TH.DEFAULT_THEME, ...readStore('xuongreel-theme', {}) });
const emptyProject = () => ({ theme: lastTheme(), ratio: '9:16', fit: 'auto', look: null, name: 'reel', duration: 10, accent: '#E0714A', faceY: 40, avoidFace: true, faces: null, words: null, media: null, voice: null, musicOn: true, musicVol: 40, sfxOn: true, assets: [], clips: [] });

let project = emptyProject(), time = 0, sel = null, playing = false, busy = false;
let actx, node, startedAt = 0, mixed = null, mixDirty = true, history = [], pxPerSec = 40;
const video = el('video', { muted: true, playsInline: true, preload: 'auto' });
const imgCache = {};
const images = url => { if (!url) return null; if (!imgCache[url]) { imgCache[url] = el('img', { src: url }); imgCache[url].onload = () => paint(); } return imgCache[url]; };

const vids = {};
const videos = url => { if (!vids[url]) { vids[url] = el('video', { muted: true, playsInline: true, preload: 'auto', loop: true, src: url }); vids[url].onseeked = vids[url].onloadeddata = () => !playing && paint(); } return vids[url]; };
const hasVideo = () => !!project.media && !voiceOnly(project);
const env = () => ({ video: hasVideo() ? video : null, images, videos });
const isVoice = f => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg|opus|flac|wma|amr)$/i.test(f.name);
const isFilm = f => !isVoice(f) && (f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name));
const isPicture = f => /\.(png|jpe?g|webp|heic|gif)$/i.test(f.name);
// video minh hoạ đang hiện: chạy theo đầu phát
function mediaVideos(t) {
  return project.clips.filter(c => c.track === 'media' && t >= c.start && t < c.start + c.dur).flatMap(c =>
    [c.props.asset, ...(c.props.extra || [])].map(id => project.assets.find(a => a.id === id)).filter(a => a?.kind === 'video')
      .map(a => ({ v: videos(a.url), at: (t - c.start) % Math.max(0.1, a.duration - 0.05) })));
}
function syncMedia(t) {
  const on = mediaVideos(t), live = new Set(on.map(x => x.v));
  for (const v of Object.values(vids)) if (!live.has(v)) v.pause();
  for (const { v, at } of on) {
    if (Math.abs(v.currentTime - at) > (playing ? 0.3 : 0.02)) v.currentTime = at;
    if (playing) v.play().catch(() => {}); else v.pause();
  }
}

async function api(path, body, raw) {
  const r = await fetch(path, { method: 'POST', body: raw ? body : JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({ error: 'Máy chủ lỗi ' + r.status }));
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}
function status(msg, err) { const s = $('#status'); s.textContent = msg; s.className = err ? 'err' : ''; }
async function job(msg, fn) {
  if (busy) return status('Đang bận, đợi tác vụ trước xong đã', true);
  busy = true; pause(); document.body.classList.add('busy'); status(msg);
  try { await fn(); } catch (e) { console.error(e); status('Lỗi: ' + e.message, true); }
  busy = false; document.body.classList.remove('busy');
  paint();
}

// ---------- Trạng thái ----------
function snapshot() { history.push(JSON.stringify(project)); if (history.length > 80) history.shift(); }
function changed(rebuild = true) {
  mixDirty = true;
  localStorage.setItem('xuongreel', JSON.stringify(project));
  if (rebuild) { timeline(); inspector(); lines(); assetList(); titleList(); }
  paint();
}
function setProject(p) {
  project = { ...emptyProject(), ...p }; sel = null; time = 0;
  project.theme = { ...TH.DEFAULT_THEME, ...project.theme };
  video.removeAttribute('src');
  if (hasVideo()) video.src = project.media.url;
  video.load();
  $('#accent').value = project.accent; $('#music').checked = project.musicOn; $('#sfx').checked = project.sfxOn;
  themePanel(); speedBar();
  $('#musicVol').value = project.musicVol; $('#faceY').value = project.faceY; $('#avoid').checked = project.avoidFace; $('#ratio').value = project.ratio; $('#fit').value = project.fit; shape(); $('#pname').value = project.name;
  changed();
  if (project.media) ensureFaces();
}
function undo() { const s = history.pop(); if (s) { const t = time; setProject(JSON.parse(s)); seek(t); } }

// Tìm khuôn mặt trong video đang mở để chữ và hình tự né.
let facing = null;
async function ensureFaces() {
  const url = project.media?.url;
  if (!url || voiceOnly(project) || project.faces?.url === url || facing === url) return;
  facing = url; status('Đang nhận diện khuôn mặt…');
  try {
    const r = await api('/api/faces', { url });
    if (project.media?.url !== url) return;
    project.faces = { url, list: r.list }; changed(false);
    const n = r.list.filter(f => f.b).length;
    status(n ? `Đã thấy khuôn mặt: chữ và hình sẽ tự né.` : 'Không thấy khuôn mặt nào trong video, chữ đặt theo vị trí mặc định.', !n);
  } catch (e) { status('Không nhận diện được mặt: ' + e.message, true); }
  finally { facing = null; }
}

// ---------- Vẽ ----------
let painting = false;
function paint() {
  if (painting || busy) return; painting = true;
  requestAnimationFrame(() => {
    painting = false; syncMedia(time);
    // chưa có gì trên timeline thì vẽ một đoạn mẫu để xem thử giao diện đang chọn
    if (!project.clips.length && !project.media) draw(g, { ...project, duration: 10, clips: sampleClips() }, 2.4, env());
    else draw(g, project, time, env());
    head();
  });
}
function head() {
  $('#playhead').style.left = 80 + time * pxPerSec + 'px';
  $('#clock').textContent = `${time.toFixed(1)}s / ${project.duration.toFixed(1)}s`;
}
function seek(t) {
  time = Math.max(0, Math.min(project.duration - 0.01, t));
  if (hasVideo()) video.currentTime = Math.min(time, project.media.duration - 0.03);
  if (playing) { pause(); play(); } else paint();
}
video.addEventListener('seeked', () => !playing && paint());
video.addEventListener('loadeddata', () => paint());

async function play() {
  if (busy || playing) return;
  playing = true; $('#play').textContent = '⏸';
  actx ||= new AudioContext(); actx.resume();
  if (mixDirty) { status('Đang trộn âm thanh…'); mixed = await mix(project, project.media?.hasAudio ? project.media.url : null); mixDirty = false; status(''); }
  if (!playing) return;
  if (time >= project.duration - 0.05) time = 0;
  node?.stop(); node = actx.createBufferSource(); node.buffer = mixed; node.connect(actx.destination);
  node.start(0, time); startedAt = actx.currentTime - time;
  if (hasVideo()) { video.currentTime = time; video.play().catch(() => {}); }
  const tick = () => {
    if (!playing) return;
    time = actx.currentTime - startedAt;
    if (time >= project.duration) { time = project.duration - 0.01; pause(); }
    if (hasVideo() && Math.abs(video.currentTime - time) > 0.25 && time < project.media.duration) video.currentTime = time;
    syncMedia(time); draw(g, project, time, env()); head();
    requestAnimationFrame(tick);
  };
  tick();
}
function pause() { playing = false; $('#play').textContent = '▶'; node?.stop(); node = null; video.pause(); for (const v of Object.values(vids)) v.pause(); }
const toggle = () => playing ? pause() : play();

// ---------- Dựng từ kịch bản ----------
function splitSub(text, s, e) {
  const words = text.split(/\s+/), n = Math.ceil(words.length / 7), per = Math.ceil(words.length / n), out = [];
  for (let i = 0; i < words.length; i += per) {
    const part = words.slice(i, i + per);
    out.push({ text: part.join(' '), s: s + (e - s) * i / words.length, e: s + (e - s) * (i + part.length) / words.length });
  }
  return out;
}
const clip = (track, start, dur, props) => ({ id: uid(), track, start: +start.toFixed(2), dur: +Math.max(0.3, dur).toFixed(2), props });

function buildClips(lines, times, duration) {
  const clips = [];
  let scene = null;
  lines.forEach((ln, i) => {
    const s = i === 0 ? 0 : times[i].s, e = i + 1 < lines.length ? times[i + 1].s : duration;
    if (ln.scene || !scene) { scene = clip('scene', s, e - s, { kind: 'full', ...ln.scene }); clips.push(scene); }
    else scene.dur = +(e - scene.start).toFixed(2);
    const kind = scene.props.kind;
    for (const f of ln.fx || []) clips.push(clip('fx', s + 0.1, e - s - 0.1, { ...f }));
    for (const t of ln.text || []) clips.push(clip('text', s + 0.1, e - s - 0.1, { ...t }));
    const y = { split: 1070, editor: 1620, number: 1500, frame: 1400, tech: 1400 }[kind] || 1360;
    for (const part of splitSub(ln.sub || ln.say, times[i].s, times[i].e))
      clips.push(clip('sub', part.s, part.e - part.s, { text: part.text, hl: ln.hl || '', style: kind === 'split' ? 'box' : 'clean', y, size: 62 }));
  });
  return clips;
}
// bộ giao diện đi kèm mẫu / kiểu dựng: giữ nguyên ảnh và lựa chọn giọng đọc của người dùng
function presetTheme(name) {
  const found = TH.PRESETS.find(p => p.name === name);
  if (!found) return null;
  const { cover, coverUrl, backdropUrl, voice, ...rest } = found.set;
  return { ...lastTheme(), ...rest };
}
async function fromLines(name, lines, accent, preset) {
  await job('Đang tạo giọng đọc và dựng cảnh…', async () => {
    const v = await api('/api/tts', { lines: lines.map(l => l.say), rate: +$('#rate').value });
    snapshot();
    const made = buildClips(lines, v.times, v.duration);
    const styled = presetTheme(preset);
    project.theme = styled || (project.styled ? lastTheme() : project.theme);
    project.styled = !!styled;
    if (project.theme.palette !== 'auto') dropColors(made);
    setProject({ ...emptyProject(), theme: project.theme, styled: project.styled, ratio: project.ratio, fit: project.fit, name, accent: themeAccent(accent), voice: v.url, duration: v.duration, clips: made });
    status('Đã dựng xong. Bấm ▶ để xem, bấm vào khối trên timeline để sửa.');
  });
}
const loadTemplate = t => fromLines(t.id, t.lines, t.accent, t.theme);

function scriptToLines(text) {
  const raw = text.split('\n').map(x => x.trim()).filter(Boolean);
  const cycle = [{ kind: 'full', zoom: 1.0 }, { kind: 'full', zoom: 1.15 }, { kind: 'split' }, { kind: 'full', zoom: 1.04 }, { kind: 'frame' }, { kind: 'dim' }];
  return raw.map((line, i) => {
    const marks = [...line.matchAll(/\*(.+?)\*/g)].map(m => m[1]), say = line.replaceAll('*', '');
    const ln = { say, hl: marks[0] || '', scene: { ...cycle[i % cycle.length] } };
    const num = say.match(/\d+\s?(%|đô|k|triệu|giây|phút)/);
    if (i === 0) { ln.scene = { kind: 'full', zoom: 1.0, zoomTo: 1.08 }; ln.text = [{ style: 'hook', text: marks[0] ? marks[0] : say.split(' ').slice(0, 4).join(' '), y: 330 }]; }
    else if (i === raw.length - 1) { ln.scene = { kind: 'full', zoom: 1.08 }; ln.text = [{ style: 'comment', text: marks[0] || 'EDIT', y: 1500 }]; }
    else if (num) ln.scene = { kind: 'number', number: num[0], label: marks[0] || '' };
    else if (ln.scene.kind === 'dim' && marks.length) ln.text = [{ style: 'neon', text: marks[0], color: '#FF8A2A', y: 700 }];
    else if (ln.scene.kind === 'dim') ln.fx = [{ kind: 'nodes', items: 'Ý chính,Ý 1,Ý 2', y: 640 }];
    return ln;
  });
}

// ---------- Timeline ----------
function clipLabel(c) {
  const p = c.props;
  if (c.track === 'media') return (p.caption || project.assets.find(a => a.id === p.asset)?.name || 'Minh hoạ');
  if (c.track === 'scene') return NAMES.scene[p.kind] || p.kind;
  if (c.track === 'fx') return NAMES.fx[p.kind] || p.kind;
  return p.text || p.style;
}
function timeline() {
  const box = $('#tracks'); box.textContent = '';
  const width = Math.max($('#timeline').clientWidth - 80, project.duration * pxPerSec);
  const ruler = el('div', { className: 'ruler' }); ruler.style.width = width + 'px';
  const step = pxPerSec < 30 ? 5 : pxPerSec < 70 ? 2 : 1;
  for (let s = 0; s <= project.duration; s += step) { const m = el('span', { textContent: s + 's' }); m.style.left = s * pxPerSec + 'px'; ruler.append(m); }
  ruler.onpointerdown = e => scrub(e, ruler);
  box.append(el('div', { className: 'row' }, el('b'), ruler));
  for (const [track, label] of TRACKS) {
    // xếp chồng nhiều lớp khi khối trùng thời gian
    const ends = [], lane = el('div', { className: 'lane' }); lane.style.width = width + 'px';
    for (const c of project.clips.filter(c => c.track === track).sort((a, b) => a.start - b.start)) {
      let row = ends.findIndex(x => x <= c.start + 0.01); if (row < 0) row = ends.length; ends[row] = c.start + c.dur;
      const d = el('div', { className: `clip ${track}${c.id === sel ? ' on' : ''}`, textContent: clipLabel(c), title: clipLabel(c) });
      Object.assign(d.style, { left: c.start * pxPerSec + 'px', width: Math.max(8, c.dur * pxPerSec - 2) + 'px', top: 3 + row * 30 + 'px' });
      d.append(el('i'));
      d.onpointerdown = e => drag(e, c, e.target.tagName === 'I');
      lane.append(d);
    }
    lane.style.height = Math.max(1, ends.length) * 30 + 6 + 'px';
    lane.onpointerdown = e => { if (e.target === lane) scrub(e, lane); };
    box.append(el('div', { className: 'row' }, el('b', { textContent: label }), lane));
  }
  head();
}
function track(move, up) {
  const done = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', done); up?.(); };
  addEventListener('pointermove', move); addEventListener('pointerup', done);
}
function scrub(e, ref) {
  const at = ev => seek((ev.clientX - ref.getBoundingClientRect().left) / pxPerSec);
  at(e); track(at);
}
function drag(e, c, resize) {
  e.preventDefault(); e.stopPropagation();
  sel = c.id; inspector(); snapshot();
  const x0 = e.clientX, s0 = c.start, d0 = c.dur; let moved = false;
  if (!playing) seek(Math.max(c.start + Math.min(0.8, c.dur / 2), 0));
  timeline();
  const snap = v => {
    for (const o of project.clips) if (o !== c) for (const p of [o.start, o.start + o.dur]) if (Math.abs(v - p) * pxPerSec < 7) return p;
    return v;
  };
  track(ev => {
    const dx = (ev.clientX - x0) / pxPerSec; if (Math.abs(ev.clientX - x0) < 3 && !moved) return; moved = true;
    if (resize) c.dur = +Math.max(0.2, snap(s0 + d0 + dx) - s0).toFixed(2);
    else c.start = +Math.max(0, snap(s0 + dx)).toFixed(2);
    c.dur = Math.min(c.dur, project.duration - c.start); if (c.track === 'media') c.props.manual = true; changed(false); timeline();
  }, () => { if (!moved) history.pop(); else { inspector(); } });
}

// ---------- Bảng thuộc tính ----------
const NAMES = {
  scene: { full: 'Toàn khung', frame: 'Khung trên nền lưới', split: 'Chia đôi', editor: 'Màn hình editor', dim: 'Nền mờ tối', number: 'Thẻ số lớn', tech: 'Khung công nghệ', kinetic: 'Chữ lớn chạy theo lời', circle: 'Khung tròn viền chạy', cinema: 'Điện ảnh (hai dải đen)', news: 'Bản tin có dải tiêu đề', phone: 'Trong điện thoại', duo: 'Mảng màu + người', polaroid: 'Ảnh Polaroid nghiêng', magazine: 'Bìa tạp chí', strips: 'Ba dải dọc' },
  text: { item: 'Thẻ mục (đếm số)', neon: 'Chữ neon', led: 'Chữ LED chấm', hook: 'Tiêu đề hook', sticker: 'Nhãn dán', glass: 'Nhãn kính', comment: 'Ô bình luận CTA', type: 'Chữ đánh máy', ribbon: 'Dải ruy băng', big: 'Chữ khối 3D', glitch: 'Chữ giật nhiễu', tag: 'Thẻ giá', stamp: 'Con dấu đóng' },
  fx: { punch: 'Zoom nhấn + tiếng', progress: 'Thanh đếm mục', fly: 'Icon bay vào', badge: 'Huy hiệu', icons: 'Dãy icon', nodes: 'Sơ đồ nối', checklist: 'Checklist', folders: 'Cây thư mục', cards: 'Thẻ ảnh bay', screen: 'Cửa sổ editor', swatches: 'Bảng màu', export: 'Thanh xuất file', confetti: 'Pháo giấy', rain: 'Mưa icon', rays: 'Tia sáng', hearts: 'Tim bay', stars: '5 ngôi sao', bars: 'Biểu đồ cột', ring: 'Vòng phần trăm', arrow: 'Mũi tên vẽ tay', image: 'Ảnh của bạn' },
};
const DEFAULTS = {
  scene: k => ({ kind: k, zoom: 1, ...(k === 'number' ? { number: '100%', label: 'Ghi chú' } : {}), ...(LABELLED.includes(k) ? { label: 'TIÊU ĐỀ' } : {}) }),
  text: k => ({ style: k, ...(k === 'item' ? { n: 1, icon: '⚠️' } : {}), text: { item: 'Tên mục', led: 'TIN SỐC', neon: 'TIN SỐC', hook: 'dòng nhỏ|dòng to', sticker: 'Nhãn mới', glass: 'Nhãn mới', comment: 'EDIT', type: 'Đây là điều bạn cần biết', ribbon: 'ƯU ĐÃI HÔM NAY', big: 'SỐC', glitch: 'CẢNH BÁO', tag: 'Chỉ 99K', stamp: 'MIỄN PHÍ' }[k], y: k === 'comment' ? 1500 : 600, ...(k === 'neon' ? { color: '#FF8A2A' } : {}) }),
  fx: k => ({ kind: k, y: k === 'badge' ? 150 : 600, items: { badge: '✳', icons: '✳,✦,◎,✺,❖', nodes: 'Gốc,Nhánh 1,Nhánh 2', fly: '🎲,💸,🌹', progress: '1,3', rain: '💰,✨,🔥', stars: '5', bars: 'Trước:30,Sau:90', ring: '80', checklist: 'Việc 1,Việc 2,Việc 3', folders: 'Video thô,Mẫu,Xuất', cards: 'Trước,Sau' }[k] || '' }),
};
const FIELDS = {
  media: [['effect', 'Hiệu ứng dẫn giải', 'effect'], ['caption', 'Chú thích', 'text'], ['x', 'Ngang (0–1080, khối nổi)', 'number', 10], ['y', 'Vị trí dọc (khối nổi)', 'number', 10]],
  scene: [['kind', 'Kiểu cảnh', 'scene'], ['zoom', 'Zoom đầu', 'number', 0.01], ['zoomTo', 'Zoom cuối', 'number', 0.01], ['number', 'Số lớn', 'text'], ['label', 'Chú thích / tiêu đề', 'text']],
  text: [['style', 'Kiểu chữ', 'text_'], ['text', 'Nội dung (| = xuống dòng)', 'area'], ['size', 'Cỡ chữ', 'number', 2], ['color', 'Màu', 'color'], ['y', 'Vị trí dọc (0–1920)', 'number', 10]],
  fx: [['kind', 'Loại đồ hoạ', 'fx'], ['items', 'Mục (cách nhau dấu phẩy)', 'area'], ['size', 'Rộng ảnh', 'number', 20], ['x', 'Ngang (0–1080)', 'number', 10], ['y', 'Vị trí dọc (0–1920)', 'number', 10]],
  sub: [['text', 'Phụ đề', 'area'], ['hl', 'Từ tô nổi', 'text'], ['style', 'Kiểu phụ đề', 'sub'], ['size', 'Cỡ chữ', 'number', 2], ['textColor', 'Màu chữ', 'color'], ['color', 'Màu từ khoá', 'color'], ['y', 'Vị trí dọc (0–1920)', 'number', 10]],
};
function inspector() {
  const box = $('#props'); box.textContent = '';
  const c = project.clips.find(c => c.id === sel);
  if (!c) { box.append(el('p', { className: 'hint', textContent: 'Bấm vào một khối trên timeline để sửa. Kéo khối để dời, kéo mép phải để đổi độ dài.' })); return; }
  const field = (label, input) => box.append(el('label', {}, label, input));
  const num = (label, key) => {
    const i = el('input', { type: 'number', step: 0.1, min: 0, value: c[key] });
    i.onchange = () => { snapshot(); c[key] = Math.max(key === 'dur' ? 0.2 : 0, +i.value || 0); changed(); };
    field(label, i);
  };
  num('Bắt đầu (giây)', 'start'); num('Dài (giây)', 'dur');
  for (const [key, label, type, step] of FIELDS[c.track]) {
    if (c.track === 'scene' && key === 'number' && c.props.kind !== 'number') continue;
    if (c.track === 'scene' && key === 'label' && c.props.kind !== 'number' && !LABELLED.includes(c.props.kind)) continue;
    if (c.track === 'fx' && ['size', 'x'].includes(key) && c.props.kind !== 'image') continue;
    let i;
    const options = { effect: EFFECTS, scene: NAMES.scene, text_: NAMES.text, fx: NAMES.fx, sub: { serif: 'Kênh: từ khoá serif nghiêng', yellow: 'Kênh: từ khoá hộp vàng', cream: 'Nền kem (cảnh chia đôi)' } }[type];
    if (options) { i = el('select'); for (const [v, n] of Object.entries(options)) i.append(el('option', { value: v, textContent: n })); }
    else if (type === 'area') i = el('textarea', { rows: 2 });
    else i = el('input', { type, step: step || 'any' });
    i.value = (key === 'style' && c.track === 'sub' ? { clean: 'serif', box: 'cream' }[c.props.style] : null) ?? c.props[key] ?? (type === 'color' ? (key === 'textColor' ? '#FFFFFF' : c.track === 'sub' ? '#FFE24A' : project.accent) : '');
    let first = true;
    i.oninput = () => { if (first) { snapshot(); first = false; } c.props[key] = i.value; if (key === 'y' || c.track === 'media') c.props.manual = true; changed(false); timeline(); if (options) inspector(); };
    field(label, i);
  }
  const dup = el('button', { textContent: 'Nhân đôi' }), del = el('button', { textContent: 'Xoá', className: 'danger' });
  dup.onclick = () => { snapshot(); const n = structuredClone(c); n.id = uid(); n.start = Math.min(project.duration - 0.3, c.start + c.dur); project.clips.push(n); sel = n.id; changed(); };
  del.onclick = remove;
  box.append(el('div', { className: 'btns' }, dup, del));
  if (c.track === 'sub') box.append(el('button', { textContent: 'Áp dụng màu, kiểu, cỡ này cho TẤT CẢ phụ đề', onclick: () => {
    snapshot();
    for (const o of project.clips) if (o.track === 'sub' && o !== c) for (const k of ['color', 'textColor', 'style', 'size']) c.props[k] === undefined ? delete o.props[k] : o.props[k] = c.props[k];
    changed(); status('Đã áp dụng cho tất cả phụ đề.');
  } }));
}
function remove() { if (!sel) return; snapshot(); project.clips = project.clips.filter(c => c.id !== sel); sel = null; changed(); }

function addClip(tr, kind) {
  snapshot();
  const c = clip(tr, Math.min(time, project.duration - 0.5), Math.min(2.5, project.duration - time), DEFAULTS[tr](kind));
  c.dur = Math.max(0.5, c.dur);
  if (tr === 'scene') { // cắt cảnh đang có tại đầu phát
    for (const o of project.clips.filter(o => o.track === 'scene')) {
      const end = o.start + o.dur, cEnd = c.start + c.dur;
      if (end <= c.start || o.start >= cEnd) continue;
      if (end > cEnd) project.clips.push({ ...structuredClone(o), id: uid(), start: +cEnd.toFixed(2), dur: +(end - cEnd).toFixed(2) });
      o.dur = +(c.start - o.start).toFixed(2);
    }
    project.clips = project.clips.filter(o => o.dur > 0.05);
  }
  project.clips.push(c); sel = c.id; changed(); seek(c.start + Math.min(0.9, c.dur / 2));
}

// ---------- Media ----------
async function upload(file) { return api('/api/upload?name=' + encodeURIComponent(file.name), file, true); }
// Nhập video mới = nội dung mới: tự nghe và dựng lại, không giữ phụ đề của video cũ
$('#fvideo').onchange = e => {
  const files = [...e.target.files]; e.target.value = '';
  importVideos(files, false, $('#astyle').value, $('#acut').checked, +$('#aspeed').value);
};
// Nhiều video: cho xem và đổi thứ tự rồi ghép thành một
async function importVideos(files, reuse, styleId, cut, speed) {
  if (busy) return status('Đang bận, đợi tác vụ trước xong đã', true);
  // có file giọng đọc thì giọng là chính, ảnh và video kèm theo thành hình minh hoạ
  let extras = [];
  if (!reuse) {
    const voices = files.filter(isVoice);
    if (voices.length) { extras = files.filter(f => !isVoice(f) && (isFilm(f) || isPicture(f))); files = voices; }
    else files = files.filter(isFilm);
  }
  if (!reuse && files.length > 1) files = await askOrder(files);
  if (!reuse && !files.length) return status('Hãy chọn video hoặc file giọng đọc (mp3, m4a, wav…)', true);
  autoRun(files, reuse, styleId, cut, speed, extras);
}
function askOrder(files) {
  const list = [...files].sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })), dlg = $('#mergebox'), box = $('#mlist');
  const urls = new Map(list.map(f => [f, URL.createObjectURL(f)]));
  const show = () => {
    box.textContent = '';
    list.forEach((f, i) => {
      const move = d => () => { list.splice(i, 1); list.splice(i + d, 0, f); show(); };
      const up = el('button', { textContent: '▲', title: 'Lên trước', disabled: !i, onclick: move(-1) });
      const down = el('button', { textContent: '▼', title: 'Xuống sau', disabled: i === list.length - 1, onclick: move(1) });
      const del = el('button', { textContent: '✕', title: 'Bỏ video này', onclick: () => { list.splice(i, 1); show(); } });
      const thumb = isVoice(f) ? el('div', { className: 'emo', textContent: '🎙️' }) : el('video', { src: urls.get(f) + '#t=0.5', muted: true, preload: 'metadata' });
      box.append(el('div', { className: 'part' }, el('b', { textContent: i + 1 }), thumb, el('span', { textContent: f.name }), up, down, del));
    });
    $('#mgo').disabled = !list.length;
  };
  show(); dlg.returnValue = ''; dlg.showModal();
  return new Promise(res => dlg.addEventListener('close', () => { urls.forEach(u => URL.revokeObjectURL(u)); res(dlg.returnValue === 'go' ? list : []); }, { once: true }));
}
$('#mgo').onclick = () => $('#mergebox').close('go');
$('#mclose').onclick = () => $('#mergebox').close();
// kéo thả file vào cửa sổ: video để dựng (nhiều thì ghép), ảnh thì làm minh hoạ
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  if (document.querySelector('dialog[open]')) return;
  const all = [...e.dataTransfer.files];
  const main = all.filter(f => isFilm(f) || isVoice(f)), pics = all.filter(isPicture);
  if (main.length) importVideos(all.some(isVoice) ? all : main, false, $('#astyle').value, $('#acut').checked, +$('#aspeed').value);
  else if (pics.length) addAssets({ files: pics, value: '' });
});
// Đọc kích thước, độ trong suốt của ảnh để chọn hiệu ứng
function measure(url, kind) {
  return new Promise(res => {
    if (kind === 'video') { const v = videos(url); if (v.videoWidth) return res({ w: v.videoWidth, h: v.videoHeight }); v.addEventListener('loadedmetadata', () => res({ w: v.videoWidth, h: v.videoHeight }), { once: true }); v.addEventListener('error', () => res({}), { once: true }); return; }
    const img = el('img', { src: url });
    img.onerror = () => res({});
    img.onload = () => {
      const c = el('canvas', { width: 40, height: 40 }), x = c.getContext('2d'); x.drawImage(img, 0, 0, 40, 40);
      const d = x.getImageData(0, 0, 40, 40).data; let clear = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 30) clear++;
      res({ w: img.naturalWidth, h: img.naturalHeight, icon: clear > 240 || Math.max(img.naturalWidth, img.naturalHeight) <= 320 });
    };
  });
}
async function addAssets(input) {
  const files = [...input.files]; input.value = ''; if (!files.length) return;
  await job('Đang nhập media…', async () => {
    const added = await importAssets(files);
    snapshot(); project.assets.push(...added);
    await autoArrange(added.length);
  });
  document.querySelector('[data-pane=assets]').click();
}
async function importAssets(files) {
  const added = [];
  for (const [n, f] of files.entries()) {
    status(`Đang nhập và xem nội dung ${n + 1}/${files.length}: ${f.name}`);
    const m = await api('/api/upload?broll=1&name=' + encodeURIComponent(f.name), f, true);
    if (m.kind === 'audio') continue;
    const seen = await api('/api/see', { url: m.url }).catch(e => { console.warn(e); return null; });
    added.push({ id: uid(), url: m.url, kind: m.kind, duration: m.duration, name: f.name, note: '', effect: 'auto', seen, ...await measure(m.url, m.kind) });
  }
  return added;
}
// xếp toàn bộ media vào lời nói; chưa có lời thì nghe video trước
async function autoArrange(added = 0) {
  if (!project.words?.length && !project.clips.some(c => c.track === 'sub') && project.media?.hasAudio) {
    status('Đang nghe video để biết nói gì ở đâu…');
    const { words } = await api('/api/transcribe', { url: project.media.url });
    project.words = words; project.clips.push(...subtitles(words));
  }
  const { clips, report } = arrange(project);
  project.clips = [...project.clips.filter(c => c.track !== 'media'), ...clips];
  sel = null; changed();
  const hit = report.filter(r => r.why === 'khớp lời').length;
  if (!project.clips.some(c => c.track === 'sub') && !project.words?.length) status('Đã thêm media. Cần có video hoặc phụ đề thì mới xếp theo lời được.', true);
  else if (report.length) { status(`Đã xếp ${report.length} media: ${hit} khớp theo nội dung, ${report.length - hit} theo thứ tự. Xem tab “Media” để chỉnh mô tả.`); seek(Math.min(...report.map(r => r.at)) + 0.8); }
  else if (added) status('Đã thêm media.');
}
function assetList() {
  const box = $('#alist'); box.textContent = '';
  for (const a of project.assets) {
    const thumb = a.kind === 'icon' ? el('div', { className: 'emo', textContent: a.emoji }) : a.kind === 'video' ? el('video', { src: a.url + '#t=0.3', muted: true, preload: 'metadata' }) : el('img', { src: a.url });
    const used = project.clips.filter(c => c.track === 'media' && (c.props.asset === a.id || c.props.extra?.includes(a.id)));
    const where = el('small', { textContent: used.length ? 'Đang ở giây ' + used.map(c => c.start.toFixed(1)).join(', ') : 'Chưa xếp' });
    const del = el('button', { textContent: '✕', title: 'Bỏ media này' });
    const note = el('input', { type: 'text', placeholder: 'Nói về gì? vd: phần mềm editor', value: a.note || '' });
    const fx = el('select'); fx.append(el('option', { value: 'auto', textContent: 'Hiệu ứng: tự chọn' }));
    for (const [k, n] of Object.entries(EFFECTS)) if (k !== 'stack') fx.append(el('option', { value: k, textContent: n }));
    fx.value = a.effect || 'auto';
    const seen = (a.seen?.text || []).join(' ').slice(0, 50);
    note.onchange = () => { snapshot(); a.note = note.value; redo(); };
    fx.onchange = () => { snapshot(); a.effect = fx.value; redo(); };
    del.onclick = () => {
      snapshot(); project.assets = project.assets.filter(x => x !== a);
      project.clips = project.clips.filter(c => !(c.track === 'media' && c.props.asset === a.id));
      for (const c of project.clips) if (c.props.extra) c.props.extra = c.props.extra.filter(id => id !== a.id);
      sel = null; changed();
    };
    where.style.cursor = 'pointer'; where.onclick = () => used[0] && seek(used[0].start + Math.min(0.9, used[0].dur / 2));
    box.append(el('div', { className: 'asset' }, el('div', { className: 'top' }, thumb, el('div', {}, el('small', { textContent: a.name }), where, el('small', { textContent: seen ? 'Chữ trên hình: ' + seen : '' })), del), note, fx));
  }
}
// mô tả / hiệu ứng đổi thì xếp lại (khối đã sửa tay trên timeline giữ nguyên)
const redo = () => job('Đang xếp lại minh hoạ…', () => autoArrange());
$('#fassets').onchange = e => addAssets(e.target);
$('#fassets2').onchange = e => addAssets(e.target);
$('#arrange').onclick = () => {
  if (!project.assets.length) return status('Hãy thêm ảnh, icon hoặc video trước', true);
  snapshot(); project.clips = project.clips.filter(c => c.track !== 'media');
  redo();
};
$('#addicon').onclick = () => {
  const list = [...new Intl.Segmenter().segment($('#emoji').value)].map(x => x.segment).filter(x => /\p{Extended_Pictographic}/u.test(x));
  if (!list.length) return status('Gõ một emoji vào ô (bấm Control + Command + Space để chọn)', true);
  snapshot(); $('#emoji').value = '';
  project.assets.push(...list.map(e => ({ id: uid(), kind: 'icon', emoji: e, name: 'Icon ' + e, note: '', effect: 'auto', w: 1, h: 1 })));
  redo();
};
$('#cut').onclick = () => {
  if (!project.media) return status('Hãy nhập video của bạn trước', true);
  if (project.clips.some(c => c.track === 'sub') && !confirm('Cắt lặng sẽ làm lệch mốc, phụ đề cũ sẽ bị xoá. Tiếp tục?')) return;
  job('Đang cắt khoảng lặng…', async () => {
    // cắt trên bản gốc rồi mới làm đẹp và đổi tốc độ lại, để không bị chồng hai lần
    const old = project.media, speed = old.speed || 1;
    let m = await api('/api/cut', { url: old.plain || old.base?.url || old.url, joins: old.joins?.map(t => +(t * speed).toFixed(3)) });
    const removed = m.removed, joins = m.joins?.map(t => +(t / speed).toFixed(3));
    if (old.enh) m = await polish(m.url, old.enh, speed, joins);
    else if (Math.abs(speed - 1) > 0.01) m = { ...await api('/api/speed', { url: m.url, k: speed }), speed, base: { url: m.url, speed: 1 }, joins };
    snapshot(); const k = m.duration / old.duration;
    project.media = m; project.words = null; project.duration = +m.duration.toFixed(2);
    project.clips = project.clips.filter(c => c.track !== 'sub').map(c => ({ ...c, start: +(c.start * k).toFixed(2), dur: +(c.dur * k).toFixed(2) }));
    video.src = m.url; time = 0; speedBar(); changed(); ensureFaces(); status(`Đã cắt bỏ ${removed}s khoảng lặng.`);
  });
};
$('#subs').onclick = () => {
  if (!project.media?.hasAudio) return status('Cần nhập video có tiếng trước', true);
  job('Đang nghe và tạo phụ đề (lần đầu hơi lâu)…', async () => {
    const { words } = await api('/api/transcribe', { url: project.media.url });
    if (!words.length) throw new Error('Không nghe được lời nào');
    snapshot(); project.words = words;
    project.clips = [...project.clips.filter(c => c.track !== 'sub'), ...subtitles(words)];
    changed(); status('Đã tạo phụ đề. Máy có thể nghe sai tên riêng, hãy rà lại.');
  });
};

// ---------- Tự dựng từ video thật ----------
$('#astyle').append(el('option', { value: 'auto', textContent: 'Tự chọn theo nội dung' }));
for (const [id, s] of Object.entries(STYLES)) $('#astyle').append(el('option', { value: id, textContent: s.name }));
$('#auto').onclick = () => {
  if (busy) return;
  pause(); $('#reuse').hidden = !project.media?.hasAudio; $('#usecur').checked = false; $('#fauto').value = '';
  $('#autobox').showModal();
};
$('#aclose').onclick = () => $('#autobox').close();
$('#ago').onclick = () => {
  const files = [...$('#fauto').files], reuse = $('#usecur').checked, styleId = $('#astyle').value, cut = $('#acut').checked;
  if (!files.length && !reuse) return alert('Hãy chọn video gốc');
  $('#autobox').close();
  importVideos(files, reuse, styleId, cut, +$('#aspeed').value);
};
// ---------- Làm đẹp hình + lọc tiếng ----------
const LOOKS = {
  off: { name: 'Không làm đẹp', smooth: 0, bright: 0, rosy: 0, sharp: 0, tone: 'none', auto: false, denoise: false },
  natural: { name: 'Tự nhiên', smooth: 45, bright: 22, rosy: 15, sharp: 25, tone: 'none', auto: true, denoise: false },
  fair: { name: 'Trắng hồng', smooth: 65, bright: 50, rosy: 40, sharp: 20, tone: 'hong', auto: true, denoise: false },
  fresh: { name: 'Rạng rỡ', smooth: 55, bright: 35, rosy: 25, sharp: 35, tone: 'tuoi', auto: true, denoise: false },
  warm: { name: 'Ấm áp', smooth: 50, bright: 22, rosy: 22, sharp: 25, tone: 'am', auto: true, denoise: false },
  night: { name: 'Cứu video tối', smooth: 50, bright: 30, rosy: 15, sharp: 30, tone: 'none', auto: true, denoise: true },
};
const LOOK_KEYS = ['smooth', 'bright', 'rosy', 'sharp', 'tone', 'auto', 'denoise'];
const savedLook = () => ({ clean: 'nhe', beauty: { ...LOOKS.natural }, ...JSON.parse(localStorage.getItem('xuongreel-beauty') || '{}') });
function readLook() {
  const beauty = {};
  for (const k of LOOK_KEYS) { const i = $('#b_' + k); beauty[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; }
  return { clean: $('#bclean').value, beauty };
}
function showLook({ clean, beauty }) {
  for (const k of LOOK_KEYS) { const i = $('#b_' + k); if (i.type === 'checkbox') i.checked = !!beauty[k]; else i.value = beauty[k]; if (i.type === 'range') i.previousElementSibling.textContent = i.value; }
  $('#bclean').value = clean;
  $('#bpreset').value = Object.keys(LOOKS).find(id => LOOK_KEYS.every(k => LOOKS[id][k] === beauty[k])) || 'custom';
}
const keepLook = () => { const look = readLook(); localStorage.setItem('xuongreel-beauty', JSON.stringify(look)); showLook(look); };
for (const [id, l] of [...Object.entries(LOOKS), ['custom', { name: 'Tự chỉnh' }]]) $('#bpreset').append(el('option', { value: id, textContent: l.name }));
$('#bpreset').onchange = e => { if (LOOKS[e.target.value]) { showLook({ clean: $('#bclean').value, beauty: LOOKS[e.target.value] }); keepLook(); $('#bpv').hidden = true; } };
for (const k of LOOK_KEYS) $('#b_' + k).oninput = keepLook;
$('#bclean').onchange = keepLook;
$('#beautybtn').onclick = () => {
  if (busy) return;
  pause(); showLook(savedLook()); $('#bpv').hidden = true;
  const film = project.media?.kind === 'video';
  $('#bsee').disabled = !film; $('#bapply').disabled = !project.media?.hasAudio && !film;
  $('#bmsg').textContent = film ? '' : project.media ? 'File giọng đọc: chỉ phần lọc tiếng có tác dụng.' : 'Chưa nhập video. Cài đặt ở đây sẽ dùng cho video bạn nhập tiếp theo.';
  $('#beautybox').showModal();
};
$('#bclose').onclick = () => $('#beautybox').close();
// bản chưa làm đẹp của video đang mở, để đổi mức nhiều lần không bị chồng hiệu ứng
const plainUrl = () => project.media.plain || project.media.base?.url || project.media.url;
$('#bsee').onclick = async () => {
  $('#bmsg').textContent = 'Đang tạo ảnh xem thử…';
  try {
    const r = await api('/api/beauty_preview', { url: plainUrl(), beauty: readLook().beauty, t: time * (project.media.speed || 1) });
    $('#bbefore').src = r.before; $('#bafter').src = r.after; $('#bpv').hidden = false; $('#bmsg').textContent = '';
  } catch (e) { $('#bmsg').textContent = 'Lỗi: ' + e.message; }
};
// Làm đẹp + lọc tiếng rồi đưa về đúng tốc độ đang chọn
async function polish(plain, opt, speed, joins) {
  let media = { ...await api('/api/enhance', { url: plain, ...opt }), joins };
  const base = { url: media.url, speed: 1 };
  if (Math.abs(speed - 1) > 0.01) media = { ...await api('/api/speed', { url: media.url, k: speed }), joins };
  return { ...media, speed, base, plain, enh: opt };
}
$('#bapply').onclick = () => {
  keepLook(); $('#beautybox').close();
  if (!project.media) return;
  job('Đang làm đẹp và lọc tiếng (video dài thì vài phút)…', async () => {
    const old = project.media, opt = readLook();
    const media = await polish(plainUrl(), opt, old.speed || 1, old.joins);
    snapshot();
    setProject({ ...project, media, faces: project.faces && { url: media.url, list: project.faces.list } });
    status('Đã áp dụng làm đẹp + lọc tiếng. Muốn bỏ thì bấm ↶ hoặc chọn “Không làm đẹp” và “Giữ tiếng gốc”.');
  });
};

function autoRun(files, reuse, styleId, cut, speed = 1, extras = []) {
  return job('Bước 1/3: đang nhập video…', async () => {
    let media = project.media, words = project.words;
    if (!reuse) {
      const parts = [];
      for (const [i, f] of files.entries()) {
        if (files.length > 1) status(`Bước 1/3: đang nhập video ${i + 1}/${files.length}: ${f.name}`);
        parts.push(await upload(f));
      }
      if (parts.length > 1) { status(`Đang ghép ${parts.length} video thành một…`); media = await api('/api/merge', { urls: parts.map(m => m.url) }); }
      else media = parts[0];
      words = null;
      if (!media.hasAudio) {
        snapshot();
        setProject({ ...project, media, words: null, faces: null, voice: null, duration: +media.duration.toFixed(2), clips: [] });
        return status('Đã nhập video. Video không có tiếng nên không tạo được phụ đề.', true);
      }
      if (cut) { status('Bước 2/3: đang cắt khoảng lặng…'); media = await api('/api/cut', { url: media.url, joins: media.joins }); }
      const opt = savedLook();
      if ($('#aenh').checked && (opt.clean || media.kind === 'video')) {
        status('Bước 2/3: đang làm đẹp da và lọc tạp âm (video dài thì vài phút)…');
        media = await polish(media.url, opt, 1, media.joins); words = null;
      }
    }
    // video đã tăng tốc rồi thì chỉ tăng phần còn thiếu
    const more = speed / (media.speed || 1);
    if (Math.abs(more - 1) > 0.01) {
      status(`Đang đổi tốc độ giọng ${speed} lần…`);
      const base = media.base || { url: media.url, speed: media.speed || 1 };
      media = { ...await api('/api/speed', { url: base.url, k: speed / base.speed }), speed, base, plain: media.plain, enh: media.enh, joins: media.joins?.map(t => +(t / more).toFixed(3)) }; words = null;
    }
    if (!words) {
      status('Bước 3/3: đang nghe giọng và chia phụ đề (video dài thì lâu hơn)…');
      words = (await api('/api/transcribe', { url: media.url })).words;
    }
    if (!words.length) throw new Error('Không nghe được lời nào trong video');
    const duration = +media.duration.toFixed(2);
    words = words.filter(w => w.s < duration - 0.1);
    status('Đang nhận diện khuôn mặt…');
    const voice = media.kind === 'audio';
    let found = voice ? null : project.faces;
    if (!voice && found?.url !== media.url) found = await api('/api/faces', { url: media.url }).then(r => ({ url: media.url, list: r.list })).catch(() => null);
    snapshot();
    const kind = styleId === 'auto' ? pickStyle(words) : styleId;
    const name = reuse ? project.name : (files[0].name.replace(/\.\w+$/, '') + (files.length > 1 ? '-ghep' : '-dung'));
    const styled = $('#atheme').checked ? presetTheme(STYLES[kind].theme) : null;
    const theme = $('#shuffle').checked ? { ...project.theme, ...randomPreset() } : styled || (project.styled ? lastTheme() : project.theme);
    const clips = autoBuild(words, duration, kind, { voice });
    const assets = extras.length ? [...project.assets, ...await importAssets(extras)] : project.assets;
    if (theme.palette !== 'auto') dropColors(clips);
    setProject({ ...project, styled: !!styled, assets, theme, name, media, words, faces: found, voice: null, duration, accent: theme.palette === 'auto' ? STYLES[kind].accent : TH.PALETTES[theme.palette].accent, look: kind === 'doisong' ? 'cine' : null, clips });
    if (project.assets.length) { project.clips.push(...arrange(project).clips); changed(); }
    status(`Đã dựng xong ${duration.toFixed(0)}s. Rà phụ đề ở tab “Phụ đề” (máy có thể nghe sai tên riêng), rồi bấm Xuất MP4.`);
  });
}

// ---------- Gợi ý tiêu đề mở đầu ----------
function titleList() {
  const box = $('#titles'); box.textContent = '';
  const hook = project.clips.filter(c => c.track === 'text' && c.props.style === 'hook').sort((a, b) => a.start - b.start)[0];
  if (!project.words?.length || !hook) return;
  box.append(el('h4', { textContent: 'Tiêu đề mở đầu (bấm để đổi)' }));
  for (const t of titles(project.words)) {
    const b = el('button', { className: 'tpl', textContent: t.replace('|', ' / ') });
    b.style.borderLeftColor = t === hook.props.text ? project.accent : '#36363e';
    b.onclick = () => { snapshot(); hook.props.text = t; changed(); seek(hook.start + Math.min(1.5, hook.dur * 0.7)); };
    box.append(b);
  }
}

// ---------- Danh sách phụ đề ----------
const picked = new Set();
const SWATCHES = ['#FFFFFF', '#FFE24A', '#FFB23F', '#FF5A5A', '#FF6FB5', '#B98CFF', '#4FC3FF', '#5CE1A0', '#111111'];
function paintSubs(key, value) {
  const list = project.clips.filter(c => c.track === 'sub' && picked.has(c.id));
  if (!list.length) return status('Hãy tick chọn phụ đề cần đổi màu (hoặc bấm “Chọn tất cả”)', true);
  snapshot();
  for (const c of list) {
    if (key) c.props[key] = value;
    else { delete c.props.color; delete c.props.textColor; }
  }
  changed(); status(`Đã đổi màu ${list.length} phụ đề.`);
  seek(time >= list[0].start && time < list[0].start + list[0].dur ? time : list[0].start + list[0].dur * 0.8);
}
function colorTools(subs) {
  const all = subs.length && subs.every(c => picked.has(c.id));
  const toggle = el('button', { textContent: all ? 'Bỏ chọn hết' : 'Chọn tất cả', onclick: () => { picked.clear(); if (!all) subs.forEach(c => picked.add(c.id)); lines(); } });
  const row = (label, key) => {
    const own = el('input', { type: 'color', value: '#FFE24A', title: 'Chọn màu khác' });
    own.onchange = () => paintSubs(key, own.value);
    return el('div', { className: 'btns' }, label, ...SWATCHES.map(c => { const b = el('button', { className: 'sw', title: c, onclick: () => paintSubs(key, c) }); b.style.background = c; return b; }), own);
  };
  const n = subs.filter(c => picked.has(c.id)).length;
  return el('div', { className: 'tools' }, el('div', { className: 'btns' }, toggle, el('span', { id: 'npick', textContent: `Đã chọn ${n}/${subs.length}` })),
    row('Màu chữ', 'textColor'), row('Màu từ khoá', 'color'), el('button', { textContent: 'Trả về màu mặc định', onclick: () => paintSubs(null) }));
}
function lines() {
  const box = $('#lines'); box.textContent = '';
  const subs = project.clips.filter(c => c.track === 'sub').sort((a, b) => a.start - b.start);
  box.append(el('p', { className: 'hint', textContent: subs.length ? 'Sửa chữ trực tiếp. Bấm mốc giây để xem tại đó. Tick các dòng rồi chọn màu để đổi.' : 'Chưa có phụ đề.' }));
  if (subs.length) box.append(colorTools(subs));
  for (const c of subs) {
    const at = el('button', { textContent: c.start.toFixed(1) }), input = el('input', { type: 'text', value: c.props.text });
    at.onclick = () => { sel = c.id; seek(c.start + c.dur * 0.8); timeline(); inspector(); };
    let first = true;
    input.oninput = () => { if (first) { snapshot(); first = false; } c.props.text = input.value; changed(false); timeline(); };
    const tick = el('input', { type: 'checkbox', checked: picked.has(c.id) });
    tick.onchange = () => { tick.checked ? picked.add(c.id) : picked.delete(c.id); $('#npick').textContent = `Đã chọn ${subs.filter(c => picked.has(c.id)).length}/${subs.length}`; };
    box.append(el('div', { className: 'line' }, tick, at, input));
  }
}

// ---------- Xuất ----------
const seekVideo = t => seekTo(video, Math.min(t, project.media.duration - 0.03));
function seekTo(video, target) {
  return new Promise(res => {
    if (Math.abs(video.currentTime - target) < 0.001 && video.readyState >= 2) return res();
    const to = setTimeout(res, 3000);
    video.addEventListener('seeked', () => { clearTimeout(to); res(); }, { once: true });
    video.currentTime = target;
  });
}
async function exportVideo() {
  await job('Chuẩn bị xuất…', async () => {
    await loadFonts();
    setRatio(project.ratio);
    // đợi ảnh và video minh hoạ tải xong rồi mới dựng khung
    for (const a of project.assets) {
      if (a.kind === 'image') await images(a.url).decode().catch(() => {});
      if (a.kind === 'video' && videos(a.url).readyState < 2) await new Promise(r => { videos(a.url).addEventListener('loadeddata', r, { once: true }); setTimeout(r, 4000); });
    }
    const { job: id } = await api('/api/export/start');
    const audio = await mix(project, project.media?.hasAudio ? project.media.url : null);
    await api('/api/export/audio?job=' + id, toWav(audio), true);
    const total = Math.round(project.duration * FPS);
    const off = el('canvas', { width: W, height: H }), og = off.getContext('2d');
    for (let i = 0; i < total; i++) {
      const t = i / FPS;
      if (hasVideo()) await seekVideo(t);
      for (const { v, at } of mediaVideos(t)) await seekTo(v, at);
      draw(og, project, t, env());
      const blob = await new Promise(r => off.toBlob(r, 'image/jpeg', 0.92));
      await api(`/api/export/frame?job=${id}&i=${i}`, blob, true);
      if (i % 15 === 0) { status(`Đang xuất ${Math.round(i / total * 100)}%`); g.drawImage(off, 0, 0); }
    }
    status('Đang ghép MP4…');
    let r = await api('/api/export/finish', { job: id, name: project.name, fps: FPS });
    let note = '';
    if (!$('#remwrap').hidden && $('#rem').checked && project.theme.layers.length) {
      status('Remotion đang thêm hiệu ứng (khoảng vài phút)…');
      try { r = await api('/api/remotion', { name: r.url.split('/').pop(), plan: remotionPlan(total) }); }
      catch (e) { console.error(e); note = ' (Remotion lỗi, đây là bản chưa có hiệu ứng Remotion)'; }
    }
    const s = $('#status'); s.className = 'ok'; s.textContent = 'Đã xuất: ' + decodeURIComponent(r.path) + note + ' ';
    s.append(el('a', { href: r.url, download: '', textContent: '⬇ Tải về' }));
    showDone(r, note);
  });
  paint();
}

// Kịch bản hiệu ứng cho Remotion, lấy từ chính các khối trên timeline (đơn vị: khung hình).
function remotionPlan(total) {
  const at = c => Math.round(c.start * FPS), by = f => project.clips.filter(f).sort((a, b) => a.start - b.start);
  const cuts = (project.media?.joins || []).map(t => Math.round(t * FPS));
  for (const c of by(c => c.track === 'scene' || c.track === 'media')) if (c.start > 0.5 && cuts.every(x => Math.abs(at(c) - x) > FPS * 2)) cuts.push(at(c));
  let punches = by(c => c.props.kind === 'punch').map(at);
  if (!punches.length) punches = by(c => c.track === 'text').slice(1).map(at);
  const marks = by(c => c.track === 'text' && ['hook', 'item', 'comment'].includes(c.props.style)).map(c => ({ from: at(c), length: Math.min(60, Math.max(20, Math.round(c.dur * FPS))) }));
  setRatio(project.ratio);
  return { width: W, height: H, fps: FPS, frames: total, accent: project.accent, cuts, punches, marks, layers: project.theme.layers };
}
api('/api/remotion/status').then(r => $('#remwrap').hidden = !r.ready).catch(() => {});

// ---------- Bộ giao diện: chữ, màu, khung, hiệu ứng, ảnh mặc định ----------
const dropColors = clips => clips.forEach(c => delete c.props.color);
const themeAccent = fallback => project.theme.palette === 'auto' ? fallback : TH.PALETTES[project.theme.palette].accent;
let demoScene = 'full', lastPreset = -1;
function sampleClips() {
  const c = [clip('scene', 0, 10, { kind: demoScene, zoom: 1.02 })];
  c.push(clip('sub', 0, 10, { text: 'Đây là phụ đề mẫu của bạn', hl: 'phụ đề mẫu', style: demoScene === 'split' ? 'cream' : 'serif', y: demoScene === 'split' ? 1070 : 1360, size: 62, at: [0, 0.1, 0.2, 0.3, 0.4, 1.9] }));
  if (demoScene === 'full') c.push(clip('text', 0, 10, { style: 'hook', text: 'Tiêu đề của bạn|thật nổi bật', y: 300 }));
  return c;
}
function randomPreset() {
  let i; do i = Math.floor(Math.random() * TH.PRESETS.length); while (i === lastPreset);
  lastPreset = i;
  const { cover, coverUrl, backdropUrl, ...rest } = TH.PRESETS[i].set; // ảnh của người dùng giữ nguyên
  return rest;
}
function setTheme(patch, show) {
  snapshot();
  const before = project.theme;
  project.theme = { ...before, ...patch };
  if (patch.palette !== undefined && patch.palette !== before.palette) {
    project.accent = TH.PALETTES[patch.palette]?.accent || STYLES.editor.accent;
    if (patch.palette !== 'auto') dropColors(project.clips);
    $('#accent').value = project.accent;
  }
  const { coverUrl, backdropUrl, ...keep } = project.theme;
  localStorage.setItem('xuongreel-theme', JSON.stringify({ ...keep, coverUrl, backdropUrl }));
  if (show) demoScene = show;
  themePanel(); changed(false);
  // nhảy tới đoạn có cảnh cho thấy thay đổi vừa chọn
  if (show && show !== 'full') {
    const want = project.clips.find(c => c.track === 'scene' && ['split', 'frame', 'tech'].includes(c.props.kind)) || project.clips.find(c => c.track === 'media');
    if (want) seek(want.start + Math.min(1, want.dur * 0.7));
  }
}
async function pickImage(key, patch, show) {
  const input = el('input', { type: 'file', accept: 'image/*,.heic' });
  input.onchange = () => job('Đang nhập ảnh…', async () => {
    const f = input.files[0]; if (!f) return;
    const m = await api('/api/upload?broll=1&name=' + encodeURIComponent(f.name), f, true);
    images(m.url);
    setTheme({ ...patch, [key]: m.url }, show); status('Đã đổi ảnh.');
  });
  input.click();
}
function themePanel() {
  const box = $('#theme'); box.textContent = '';
  const t = project.theme;
  const pick = (label, key, map, show, extra) => {
    const s = el('select');
    for (const [v, o] of Object.entries(map)) s.append(el('option', { value: v, textContent: o.name || o }));
    s.value = t[key];
    s.onchange = () => extra?.(s.value) || setTheme({ [key]: s.value }, show);
    box.append(el('label', { className: 'opt' }, label, s));
  };
  const mine = readStore('xuongreel-presets', []);
  if (voiceOnly(project)) pick('Hình nền cho giọng đọc', 'voice', TH.VOICES, 'full');
  box.append(el('h4', { textContent: 'Bộ phối sẵn (bấm là đổi cả bộ)' }));
  const chips = el('div', { className: 'chips' });
  for (const p of [...TH.PRESETS, ...mine]) {
    const c = TH.PALETTES[p.set.palette] || TH.PALETTES.cam;
    const b = el('button', { textContent: p.name });
    b.style.borderLeft = `8px solid ${c.accent}`;
    b.onclick = () => {
      const { cover, coverUrl, backdropUrl, voice, ...rest } = { ...TH.DEFAULT_THEME, ...p.set };
      setTheme(rest, 'full'); status(`Đã đổi sang bộ “${p.name}”.`);
    };
    chips.append(b);
  }
  const rnd = el('button', { textContent: '🎲 Ngẫu nhiên', onclick: () => setTheme(randomPreset(), 'full') });
  const save = el('button', { textContent: '＋ Lưu bộ của tôi' });
  save.onclick = () => {
    const name = prompt('Đặt tên cho bộ giao diện này', 'Bộ của tôi ' + (mine.length + 1));
    if (!name) return;
    localStorage.setItem('xuongreel-presets', JSON.stringify([...mine.filter(p => p.name !== name), { name, set: project.theme }])); themePanel();
  };
  chips.append(rnd, save);
  box.append(chips);
  box.append(el('h4', { textContent: 'Chỉnh từng phần' }));
  pick('Phông chữ', 'font', TH.FONTS, 'full');
  pick('Bảng màu', 'palette', { auto: 'Theo mẫu', ...TH.PALETTES }, 'full');
  pick('Kiểu tiêu đề', 'title', TH.TITLES, 'full');
  pick('Kiểu phụ đề', 'sub', TH.SUBS, 'full');
  pick('Chữ xuất hiện', 'reveal', TH.REVEALS, 'full');
  pick('Khung', 'frame', TH.FRAMES, 'frame');
  pick('Nền phía sau khung', 'backdrop', TH.BACKDROPS, 'split', v => v === 'anh' && (pickImage('backdropUrl', { backdrop: 'anh' }, 'split'), true));
  pick('Chuyển cảnh', 'transition', TH.TRANSITIONS);
  pick('Màu video', 'tone', TH.TONES, 'full');
  pick('Ảnh mặc định (khi chưa có video)', 'cover', TH.COVERS, 'full', v => v === 'anh' && (pickImage('coverUrl', { cover: 'anh' }, 'full'), true));
  if (t.cover === 'anh') box.append(el('button', { textContent: 'Đổi ảnh mặc định…', onclick: () => pickImage('coverUrl', { cover: 'anh' }, 'full') }));
  if (t.backdrop === 'anh') box.append(el('button', { textContent: 'Đổi ảnh nền…', onclick: () => pickImage('backdropUrl', { backdrop: 'anh' }, 'split') }));
  box.append(el('h4', { textContent: 'Hiệu ứng Remotion (hiện trong video xuất ra)' }));
  for (const [k, name] of Object.entries(TH.REMOTION)) {
    const i = el('input', { type: 'checkbox', checked: t.layers.includes(k) });
    i.onchange = () => setTheme({ layers: i.checked ? [...project.theme.layers, k] : project.theme.layers.filter(x => x !== k) });
    box.append(el('label', { className: 'tick' }, i, ' ' + name));
  }
}
$('#shuffle').checked = readStore('xuongreel-shuffle', false);
$('#shuffle').onchange = e => localStorage.setItem('xuongreel-shuffle', e.target.checked);

// ---------- Giao diện ----------
for (const t of TEMPLATES) {
  const b = el('button', { className: 'tpl' }, el('strong', { textContent: t.name }), el('small', { textContent: t.ref }));
  b.style.borderLeftColor = t.accent; b.onclick = () => loadTemplate(t); $('#templates').append(b);
}
for (const [tr, title] of [['scene', 'Cảnh / chuyển bố cục'], ['text', 'Chữ hiệu ứng'], ['fx', 'Đồ hoạ']]) {
  const wrap = el('div', { className: 'chips' });
  for (const [k, n] of Object.entries(NAMES[tr])) {
    if (k === 'image') continue;
    const b = el('button', { textContent: n }); b.onclick = () => addClip(tr, k); wrap.append(b);
  }
  $('#library').append(el('h4', { textContent: title }), wrap);
}
for (const t of document.querySelectorAll('.tabs button')) t.onclick = () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === t));
  document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== t.dataset.pane);
};
$('#make').onclick = () => {
  const lines = scriptToLines($('#script').value);
  if (!lines.length) return status('Hãy dán kịch bản, mỗi câu một dòng', true);
  fromLines('kich-ban', lines, project.accent);
};
$('#play').onclick = toggle;
$('#undo').onclick = undo;
$('#export').onclick = exportVideo;
$('#export2').onclick = exportVideo;
let lastOut = '';
function showDone(r, note) {
  lastOut = r.url;
  $('#donev').src = r.url;
  $('#dl').href = r.url; $('#dl').download = decodeURIComponent(r.url.split('/').pop());
  $('#donep').textContent = 'File nằm ở: ' + decodeURIComponent(r.path) + note;
  $('#done').showModal();
}
$('#reveal').onclick = () => api('/api/reveal', { url: lastOut }).catch(e => status('Không mở được thư mục: ' + e.message, true));
$('#doneclose').onclick = () => $('#done').close();
$('#done').onclose = () => $('#donev').pause();

// ---------- Tốc độ giọng ----------
const voiceSrc = () => project.media?.hasAudio ? project.media.url : !project.media ? project.voice : null;
const voiceRate = () => (project.media ? project.media.speed : project.voiceSpeed) || 1;
function speedBar() {
  $('#speedbar').hidden = !voiceSrc();
  $('#vspeed').value = voiceRate(); $('#vspeedv').textContent = voiceRate().toFixed(2) + '×';
}
$('#vspeed').oninput = e => $('#vspeedv').textContent = (+e.target.value).toFixed(2) + '×';
$('#aspeed').oninput = e => $('#aspeedv').textContent = (+e.target.value).toFixed(2) + '×';
// Đổi tốc độ của video đã dựng: tiếng, hình và mọi khối trên timeline co giãn theo
$('#vspeedgo').onclick = () => {
  const want = +$('#vspeed').value, now = voiceRate();
  if (!voiceSrc() || Math.abs(want - now) < 0.01) return status('Kéo thanh tốc độ sang mức khác rồi bấm Áp dụng', true);
  job(`Đang đổi tốc độ giọng thành ${want.toFixed(2)} lần…`, async () => {
    // luôn tính từ bản gốc để đổi nhiều lần không giảm chất lượng
    const base = (project.media ? project.media.base : project.voiceBase) || { url: voiceSrc(), speed: now };
    const res = await api('/api/speed', { url: base.url, k: want / base.speed });
    snapshot();
    const f = now / want, t = x => +(x * f).toFixed(3), media = project.media;
    const next = {
      ...project, duration: +(media ? res.duration : project.duration * f).toFixed(2),
      words: project.words?.map(w => ({ ...w, s: t(w.s), e: t(w.e) })) ?? null,
      clips: project.clips.map(c => ({ ...c, start: t(c.start), dur: +Math.max(0.1, c.dur * f).toFixed(2), props: c.props.at ? { ...c.props, at: c.props.at.map(t) } : c.props })),
      faces: project.faces && { url: res.url, list: project.faces.list.map(x => ({ ...x, t: t(x.t) })) },
    };
    if (media) next.media = { ...res, speed: want, base, plain: media.plain, enh: media.enh, joins: media.joins?.map(t) };
    else { next.voice = res.url; next.voiceSpeed = want; next.voiceBase = base; next.faces = project.faces; }
    setProject(next);
    status(`Đã đổi tốc độ giọng thành ${want.toFixed(2)}× (video dài ${next.duration.toFixed(1)}s).`);
  });
};
$('#zoom').oninput = e => { pxPerSec = +e.target.value; timeline(); };
$('#accent').onchange = e => { snapshot(); project.accent = e.target.value; changed(false); };
$('#music').onchange = e => { project.musicOn = e.target.checked; changed(false); if (playing) seek(time); };
$('#sfx').onchange = e => { project.sfxOn = e.target.checked; changed(false); if (playing) seek(time); };
$('#musicVol').onchange = e => { project.musicVol = +e.target.value; changed(false); if (playing) seek(time); };
const shape = () => { setRatio(project.ratio); $('#view').style.aspectRatio = project.ratio.replace(':', '/'); };
$('#ratio').onchange = e => { snapshot(); project.ratio = e.target.value; shape(); changed(false); };
$('#fit').onchange = e => { snapshot(); project.fit = e.target.value; changed(false); };
$('#avoid').onchange = e => { project.avoidFace = e.target.checked; changed(false); };
$('#faceY').oninput = e => { project.faceY = +e.target.value; changed(false); };
$('#pname').onchange = e => { project.name = e.target.value; changed(false); };
$('#save').onclick = () => {
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(project, null, 1)], { type: 'application/json' })), download: (project.name || 'reel') + '.json' });
  a.click(); URL.revokeObjectURL(a.href);
};
$('#fproject').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const p = JSON.parse(await f.text()); if (!Array.isArray(p.clips)) throw 0; snapshot(); setProject(p); }
  catch { status('File dự án không hợp lệ', true); }
};
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') remove();
  else if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo(); }
  else if (e.key === 'ArrowLeft') seek(time - 1 / FPS * (e.shiftKey ? 30 : 1));
  else if (e.key === 'ArrowRight') seek(time + 1 / FPS * (e.shiftKey ? 30 : 1));
});
addEventListener('resize', timeline);
loadFonts().then(paint);

let saved = null;
try { saved = JSON.parse(localStorage.getItem('xuongreel')); } catch {}
if (saved?.clips?.length) { setProject(saved); status('Đã mở lại dự án đang làm dở.'); }
else { setProject(emptyProject()); status('Bấm “Nhập video” hoặc “✨ Tự dựng từ video” để bắt đầu.'); }
