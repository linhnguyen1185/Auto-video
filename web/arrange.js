// Tự xếp media (ảnh, icon, video) vào đúng đoạn đang nói và chọn hiệu ứng dẫn giải.
import { keyword } from './auto.js';

export const EFFECTS = { card: 'Thẻ nảy kèm chú thích', split: 'Chia đôi: minh hoạ trên, người dưới', full: 'Toàn màn hình + người ở ô tròn', phone: 'Khung điện thoại', window: 'Cửa sổ trình duyệt có con trỏ', pop: 'Icon nảy', stack: 'Xoè nhiều hình' };
const uid = () => Math.random().toString(36).slice(2, 9);
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const tokens = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean);
const SKIP = new Set('img screenshot screen shot video photo image anh hinh file copy final png jpg jpeg mp4 mov webp heic và là thì mà của cho với các những một cái này đó kia ở để được bị sẽ đang đã rồi cũng nhưng nên khi nếu vì như thế nào gì không có lại ra vào lên xuống mình bạn tôi nha nhé ạ à ơi luôn rất hơn từ trong ngoài trên dưới the a of and to'.split(' '));
const useful = w => w.length > 1 && !SKIP.has(w) && !/^\d{3,}$/.test(w);
// nhãn tiếng Anh của Vision → từ tiếng Việt có thể được nói
const VI = {
  computer: 'máy tính', laptop: 'máy tính laptop', phone: 'điện thoại', telephone: 'điện thoại', keyboard: 'bàn phím', screen: 'màn hình', monitor: 'màn hình', document: 'tài liệu văn bản', book: 'sách', paper: 'giấy tài liệu',
  money: 'tiền thu nhập', currency: 'tiền', coin: 'tiền', food: 'đồ ăn món ăn', drink: 'đồ uống', coffee: 'cà phê', car: 'xe ô tô', vehicle: 'xe', motorcycle: 'xe máy', bicycle: 'xe đạp', house: 'nhà', building: 'toà nhà công ty', office: 'văn phòng công ty',
  people: 'người khách hàng', person: 'người', child: 'con trẻ em', baby: 'em bé con', dog: 'chó', cat: 'mèo', tree: 'cây', flower: 'hoa', sky: 'trời', beach: 'biển du lịch', mountain: 'núi du lịch', chart: 'biểu đồ số liệu', diagram: 'sơ đồ quy trình',
  camera: 'máy quay camera', microphone: 'micro giọng nói', clothing: 'quần áo thời trang', shoes: 'giày', bag: 'túi', cosmetics: 'mỹ phẩm', furniture: 'nội thất', kitchen: 'bếp', map: 'bản đồ', clock: 'thời gian đồng hồ', calendar: 'lịch',
};

function bag(a) {
  const out = new Map(), add = (text, weight) => tokens(text).filter(useful).forEach(w => out.set(w, Math.max(out.get(w) || 0, weight)));
  for (const l of a.seen?.labels || []) for (const part of l.split('_')) add(VI[part] || part, 1);
  add((a.seen?.text || []).join(' '), 1);
  add(a.name?.replace(/\.\w+$/, ''), 2);
  add(a.note, 4);
  return out;
}
function score(b, text) {
  const words = tokens(text).filter(useful);
  let total = 0;
  words.forEach((w, i) => {
    // tên file thường không dấu ("may tinh") nên so thêm dạng bỏ dấu
    const hit = b.get(w) ?? (w.length > 2 && b.has(plain(w)) ? b.get(plain(w)) * 0.6 : 0);
    total += hit;
    if (hit && i && b.has(words[i - 1])) total += 1; // hai từ liền nhau cùng khớp
  });
  return total;
}

// chú thích: cụm từ liền nhau dài nhất vừa được nói vừa có trên media; không có thì lấy từ khoá của câu
function spoken(b, text) {
  let best = [], run = [];
  for (const word of text.split(/\s+/)) {
    const t = tokens(word)[0];
    if (t && b.has(t)) { run.push(word); if (run.length > best.length) best = [...run]; } else run = [];
    if (/[.,!?:;]$/.test(word)) run = [];
  }
  return best.length >= 2 ? best.slice(0, 4).join(' ') : keyword(text);
}

// Chia lời nói thành đoạn 1,3–3,2 giây (nhiều media thì chia ngắn hơn), mỗi đoạn đủ chỗ cho một minh hoạ.
export function segments(project, count = 1) {
  const words = project.words?.length
    ? project.words
    : project.clips.filter(c => c.track === 'sub').sort((a, b) => a.start - b.start).map(c => ({ w: c.props.text, s: c.start, e: c.start + c.dur }));
  const out = []; let cur = [];
  const max = Math.min(3.2, Math.max(1.5, project.duration / Math.max(1, count))), min = Math.min(1.6, max * 0.75);
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1], len = w.e - cur[0].s;
    if (!next || (len >= min && (/[.!?…,]$/.test(w.w) || next.s - w.e > 0.3)) || len >= max) { out.push({ s: cur[0].s, e: w.e, text: cur.map(x => x.w).join(' ') }); cur = []; }
  });
  if (out.length > 1 && out.at(-1).e - out.at(-1).s < min * 0.6) { const last = out.pop(), prev = out.at(-1); prev.e = last.e; prev.text += ' ' + last.text; }
  out.forEach((g, i) => { g.s = i ? g.s : 0; g.e = i + 1 < out.length ? out[i + 1].s : project.duration; });
  return out;
}

function pickEffect(a, turn) {
  if (a.effect && a.effect !== 'auto') return a.effect;
  if (a.kind === 'icon' || a.icon) return 'pop';
  const ratio = (a.w || 1) / (a.h || 1), wordy = (a.seen?.text?.length || 0) >= 6;
  if (wordy) return ratio < 0.75 ? 'phone' : 'window';       // ảnh chụp màn hình
  if (ratio < 0.65) return a.kind === 'video' ? 'full' : 'phone';
  if (a.kind === 'video') return ['split', 'full'][turn % 2];
  return ['card', 'split', 'full'][turn % 3];
}

// Trả về { clips, report }: khối minh hoạ mới; khối người dùng đã sửa tay được giữ nguyên.
export function arrange(project) {
  const kept = project.clips.filter(c => c.track === 'media' && c.props.manual);
  const used = new Set(kept.flatMap(c => [c.props.asset, ...(c.props.extra || [])]));
  const assets = (project.assets || []).filter(a => !used.has(a.id));
  const segs = segments(project, (project.assets || []).length);
  if (!segs.length || !assets.length) return { clips: kept, report: [] };
  const free = segs.map((g, i) => i).filter(i => !kept.some(c => c.start < segs[i].e - 0.3 && c.start + c.dur > segs[i].s + 0.3));
  const slot = new Map(), at = new Map(); // đoạn → [media], media → đoạn
  const put = (a, i, why) => { if (!slot.has(i)) slot.set(i, []); slot.get(i).push(a); at.set(a.id, { i, why }); };
  // 1. khớp theo nội dung
  const bags = assets.map(bag);
  const pairs = assets.flatMap((a, n) => free.map(i => ({ a, i, v: score(bags[n], segs[i].text) }))).filter(p => p.v >= 2).sort((x, y) => y.v - x.v || x.i - y.i);
  for (const p of pairs) if (!at.has(p.a.id) && !slot.has(p.i)) put(p.a, p.i, 'khớp lời');
  // 2. còn lại: rải đều theo thứ tự thêm vào, chừa câu mở đầu và câu kêu gọi nếu còn chỗ
  const rest = assets.filter(a => !at.has(a.id));
  let open = free.filter(i => !slot.has(i));
  const middle = open.filter(i => i > 0 && !/(bình luận|comment|theo dõi|follow|đăng ký)/i.test(segs[i].text));
  if (middle.length >= rest.length) open = middle;
  rest.forEach((a, n) => {
    if (open.length >= rest.length) put(a, open[Math.floor((n + 0.5) * open.length / rest.length)], 'xếp theo thứ tự');
    else if (n < open.length) put(a, open[n], 'xếp theo thứ tự');
    else { const all = free.length ? free : segs.map((_, i) => i); put(a, all[n % all.length], 'gộp chung đoạn'); }
  });
  const clips = [...kept], report = [];
  let turn = 0;
  [...slot.keys()].sort((a, b) => a - b).forEach(i => {
    const g = segs[i], [a, ...more] = slot.get(i);
    const effect = more.length ? 'stack' : pickEffect(a, turn++);
    const caption = (a.note?.trim() || spoken(bag(a), g.text)).replace(/[.,!?]+$/, '');
    clips.push({ id: uid(), track: 'media', start: +g.s.toFixed(2), dur: +Math.max(0.8, Math.min(g.e - g.s, 5)).toFixed(2), props: { asset: a.id, extra: more.map(x => x.id), effect, caption, side: turn % 2 ? 'left' : 'right' } });
    for (const x of slot.get(i)) report.push({ name: x.name, at: g.s, text: g.text, why: at.get(x.id).why });
  });
  return { clips, report };
}
