// Tự dựng: từ lời nói (mốc từng từ) → phụ đề, cảnh, chữ, đồ hoạ theo công thức từng kiểu.
// Chữ trên hình chỉ lấy từ lời trong video, không tự bịa số liệu hay nội dung.
const uid = () => Math.random().toString(36).slice(2, 9);
const clip = (track, start, end, props) => ({ id: uid(), track, start: +start.toFixed(2), dur: +Math.max(0.3, end - start).toFixed(2), props });
const bare = s => s.toLowerCase().replace(/[.,!?:;…"“”()]/g, '');

const EMOTION = ['đáng sợ', 'gây sốc', 'tin sốc', 'sốc', 'kinh khủng', 'bất ngờ', 'siêu đẹp', 'đỉnh', 'cú lừa', 'sai lầm', 'bí mật', 'nguy hiểm', 'khủng', 'tuyệt vời', 'miễn phí', 'cực kỳ', 'quan trọng'];
const POWER = [...EMOTION, 'tự động', 'edit video', 'trí tuệ nhân tạo', 'claude code', 'claude', 'chatgpt', 'gemini', 'capcut', 'editor', 'phụ đề', 'hiệu ứng', 'một cú bấm', 'không tốn token', 'không cần', 'ngay', 'ai'];
const SCREEN = /(editor|phần mềm|giao diện|công cụ|chỉnh|sửa|cắt|timeline|phụ đề|hiệu ứng|xuất|màn hình|cài|mở|app|tool|máy tính|trang web)/;
const FOLDER = /(thư mục|folder|file|bước)/;
const CTA = /(bình luận|comment|cmt|để lại|follow|theo dõi|đăng ký|inbox|nhắn|chia sẻ cho)/;
// từ ghép hay gặp: không cắt tiêu đề mở đầu vào giữa
const GLUE = new Set(['ý chí', 'nhất định', 'tự vận', 'vận hành', 'tương lai', 'đàn ông', 'phụ nữ', 'cuộc sống', 'bản lĩnh', 'kỷ luật', 'thành công', 'trí tuệ', 'nhân tạo', 'công việc', 'kinh doanh', 'bây giờ', 'hôm nay', 'chắc chắn', 'bắt buộc', 'có thể', 'không thể', 'tất cả', 'mọi người']);
const STOP = new Set('và là thì mà của cho với các những một cái này đó kia ở để được bị sẽ đang đã rồi cũng nhưng nên khi nếu vì do như vậy thế nào gì không có lại ra vào lên xuống mình bạn tôi các_bạn nha nhé ạ à ơi luôn rất hơn hết nữa đến từ trong ngoài trên dưới'.split(' '));

export function sentences(words) {
  const out = []; let cur = [];
  const flush = () => { if (cur.length) out.push(cur); cur = []; };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1], long = cur.at(-1).e - cur[0].s;
    if (!next || /[.!?…]$/.test(w.w) || next.s - w.e > 0.5 || (/,$/.test(w.w) && long > 3.5) || cur.length >= 18) flush();
  });
  flush();
  // câu quá ngắn thì gộp vào câu trước
  return out.reduce((acc, s) => {
    const prev = acc.at(-1);
    if (prev && s.at(-1).e - s[0].s < 1.1 && prev.length + s.length <= 20) prev.push(...s); else acc.push([...s]);
    return acc;
  }, []);
}

export function keyword(text) {
  const words = text.split(/\s+/), low = words.map(bare);
  const find = phrase => {
    const p = phrase.split(' ');
    const i = low.findIndex((_, k) => p.every((x, j) => low[k + j] === x));
    return i < 0 ? '' : words.slice(i, i + p.length).join(' ').replace(/[.,!?:;…]+$/, '');
  };
  for (const p of POWER) { const hit = find(p); if (hit) return hit; }
  const num = text.match(/\d+[\d.,]*\s?(%|phần trăm|đô|k|triệu|tỷ|nghìn|giây|phút|giờ|ngày|bước|cách)?/i);
  if (num) return num[0].trim().replace(/[.,]$/, '');
  for (let i = words.length - 2; i >= 0; i--)
    if (!STOP.has(low[i]) && !STOP.has(low[i + 1]) && !/[.,!?]$/.test(words[i])) return `${words[i]} ${words[i + 1]}`.replace(/[.,!?:;…]+$/, '');
  return '';
}

const listItems = text => {
  const parts = text.replace(/[.!?…]+$/, '').split(/,| và | rồi /).map(s => s.trim()).filter(Boolean);
  return parts.length >= 3 && parts.every(p => p.split(' ').length <= 6) ? parts.slice(0, 4) : null;
};
const short = (s, n) => s.split(' ').slice(0, n).join(' ').replace(/[.,!?:;…]+$/, '');

export function subtitles(words, { y = 1360, style = 'serif' } = {}) {
  const out = []; let g = [];
  words.forEach((w, i) => {
    g.push(w);
    const next = words[i + 1], len = g.map(x => x.w).join(' ').length;
    if (!next || g.length >= 6 || len >= 28 || /[.!?…,]$/.test(w.w) || next.s - w.e > 0.35) {
      const start = g[0].s, end = next ? Math.min(next.s, w.e + 0.6) : w.e + 0.4;
      const text = g.map(x => x.w).join(' ');
      out.push(clip('sub', start, end, { text, hl: keyword(text), style, y, size: 62, at: g.map(x => +(x.s - start).toFixed(2)) }));
      g = [];
    }
  });
  return out;
}

// Công thức từng kiểu: nhịp cảnh lặp lại cho các câu giữa.
const F = (zoom, zoomTo) => ({ kind: 'full', zoom, zoomTo: zoomTo ?? zoom + 0.04 });
export const STYLES = {
  doisong: { name: 'Đời sống / lời khuyên (điện ảnh, chữ vàng)', accent: '#E8A92E', hook: 'none', beats: [F(1.0, 1.08), F(1.18), F(1.04), F(1.14, 1.2)] },
  editor: { name: 'Claude dựng video + mở editor', accent: '#E0714A', hook: 'screen', beats: [{ kind: 'editor' }, F(1.16), { kind: 'editor', zoom: 1.14, zoomTo: 1.2 }, F(1.0), { kind: 'frame' }, F(1.18), { kind: 'dim' }, F(1.04)] },
  steps: { name: 'Hướng dẫn từng bước', accent: '#E06C32', hook: 'cards', beats: [{ kind: 'split' }, F(1.15), { kind: 'split' }, F(1.02), { kind: 'editor' }, F(1.18)] },
  color: { name: 'Đổi màu 1 chạm', accent: '#C0447A', hook: 'sticker', beats: [{ kind: 'editor' }, F(1.14), { kind: 'split' }, F(1.0), { kind: 'frame' }] },
  tech: { name: 'Bản tin công nghệ khung xanh', accent: '#3D7BFF', hook: 'none', beats: [{ kind: 'tech' }, { kind: 'tech', zoom: 1.12 }, F(1.1), { kind: 'split' }, { kind: 'tech' }, F(1.0)] },
  viral: { name: 'Viral nhanh (chữ to, đổi cảnh liên tục)', accent: '#8B5CF6', hook: 'none', theme: 'Giật nhiễu', openFx: 'rays', ctaFx: 'arrow', emph: ['glitch', 'big', 'stamp'], beats: [{ kind: 'strips' }, F(1.18), { kind: 'circle' }, F(1.02), { kind: 'duo' }, { kind: 'kinetic' }, F(1.14)] },
  news: { name: 'Bản tin thời sự', accent: '#E5262B', hook: 'none', theme: 'Tin nóng', ctaFx: 'arrow', emph: ['ribbon', 'stamp'], beats: [{ kind: 'news' }, F(1.12), { kind: 'duo' }, { kind: 'news', zoom: 1.12 }, { kind: 'magazine' }] },
  sale: { name: 'Bán hàng / giới thiệu sản phẩm', accent: '#C2571F', hook: 'none', theme: 'Bán hàng', openFx: 'confetti', ctaFx: 'confetti', numberFx: 'ring', emph: ['tag', 'stamp', 'ribbon'], beats: [{ kind: 'phone' }, F(1.15), { kind: 'circle' }, { kind: 'polaroid' }, F(1.02), { kind: 'duo' }] },
  lesson: { name: 'Mẹo hay / bài học', accent: '#0EA5A8', hook: 'none', theme: 'Truyện tranh', ctaFx: 'arrow', numberFx: 'ring', emph: ['ribbon', 'big', 'type'], beats: [{ kind: 'duo' }, F(1.14), { kind: 'split' }, { kind: 'circle' }, F(1.02), { kind: 'kinetic' }] },
  motivation: { name: 'Truyền cảm hứng (điện ảnh)', accent: '#C9A227', hook: 'none', theme: 'Sang trọng đen vàng', openFx: 'rays', ctaFx: 'hearts', emph: ['big', 'type'], beats: [{ kind: 'cinema' }, F(1.16), { kind: 'kinetic' }, { kind: 'cinema', zoom: 1.14, zoomTo: 1.2 }, F(1.0)] },
  story: { name: 'Kể chuyện / tâm sự', accent: '#C2571F', hook: 'none', theme: 'Nhật ký', ctaFx: 'hearts', emph: ['type', 'ribbon'], beats: [{ kind: 'polaroid' }, F(1.1), { kind: 'cinema' }, F(1.18), { kind: 'circle' }] },
  magazine: { name: 'Tạp chí / review', accent: '#C9C9CF', hook: 'none', theme: 'Tạp chí', ctaFx: 'arrow', numberFx: 'ring', emph: ['ribbon', 'tag'], beats: [{ kind: 'magazine' }, F(1.14), { kind: 'phone' }, { kind: 'magazine', zoom: 1.1 }, { kind: 'polaroid' }] },
  noprompt: { name: 'Sửa không cần prompt', accent: '#6A5CFF', hook: 'cards', beats: [{ kind: 'editor' }, F(1.15), { kind: 'split' }, F(1.02), { kind: 'frame' }] },
};

// ---------- Danh sách "thứ nhất, thứ hai…" ----------
const ORDER = { 'nhất': 1, '1': 1, 'hai': 2, '2': 2, 'ba': 3, '3': 3, 'tư': 4, 'bốn': 4, '4': 4, 'năm': 5, '5': 5, 'sáu': 6, '6': 6, 'bảy': 7, '7': 7 };
export function listOf(words) {
  const low = words.map(w => bare(w.w)), marks = [];
  for (let i = 0; i + 1 < words.length; i++)
    if (low[i] === 'thứ' && ORDER[low[i + 1]] === marks.length + 1) marks.push(i);
  if (marks.length < 2) return [];
  return marks.map((from, k) => {
    let to = marks[k + 1] ?? words.length;
    if (k === marks.length - 1) { const stop = words.findIndex((w, i) => i > from + 2 && /[.!?…]$/.test(w.w)); if (stop >= 0) to = stop + 1; }
    const name = [];
    for (let i = from + 2; i < to && name.length < 5; i++) {
      if (!name.length && low[i] === 'là') continue;
      name.push(words[i].w.replace(/[.,!?:;…]+$/, ''));
      // tên mục dừng ở dấu câu, chỗ ngắt hơi, hoặc sau 4 chữ (trừ khi đang dở một từ ghép)
      if (/[.,!?:;…]$/.test(words[i].w) || (name.length >= 2 && words[i + 1]?.s - words[i].e > 0.12)) break;
      if (name.length >= 4 && !GLUE.has(low[i] + ' ' + low[i + 1])) break;
    }
    return { from, to, n: k + 1, total: marks.length, name: name.join(' ') };
  });
}
const ICONS = [['🎲', ['cờ bạc', 'đỏ đen', 'cá cược', 'lô đề']], ['💸', ['vay', 'nợ', 'lãi']], ['🚬', ['nghiện', 'rượu', 'thuốc', 'ma túy']], ['🌹', ['mê sắc', 'gái', 'trai', 'ngoại tình']],
  ['💰', ['tiền', 'thu nhập', 'tiết kiệm']], ['😴', ['lười', 'ngủ', 'trì hoãn']], ['🔥', ['nóng giận', 'tức giận', 'nóng nảy']], ['📱', ['điện thoại', 'mạng xã hội']], ['📚', ['học', 'sách', 'kiến thức']], ['❤️', ['sức khỏe', 'gia đình', 'yêu']], ['🤝', ['bạn bè', 'quan hệ']]];
export const iconFor = name => ICONS.find(([, keys]) => keys.some(k => (' ' + bare(name) + ' ').includes(' ' + k + ' ')))?.[0] || '⚠️';

// 3 tiêu đề mở đầu, ghép từ đúng những gì được nói
export function titles(words) {
  const items = listOf(words), intro = bare(words.slice(0, items[0]?.from ?? 14).map(w => w.w).join(' '));
  const who = ['đàn ông', 'phụ nữ', 'người trẻ', 'cha mẹ'].find(x => intro.includes(x));
  const found = intro.match(/(?:\d+|hai|ba|bốn|năm|sáu|bảy) (cạm bẫy|sai lầm|điều|cách|thói quen|bài học|dấu hiệu|bước|lý do|nguyên tắc)/);
  const out = [];
  if (items.length) {
    const noun = found?.[1] || 'điều', n = items.length, bad = /cạm bẫy|sai lầm|thói quen|dấu hiệu/.test(noun), avoid = intro.includes('tránh');
    const Who = who ? who[0].toUpperCase() + who.slice(1) : 'Bạn';
    out.push(`${Who} ${avoid ? 'phải tránh' : 'cần biết'}|${n} ${noun}`, bad ? `Bạn dính mấy|trong ${n} ${noun}?` : `Đừng bỏ lỡ|${n} ${noun} này`, `${n} ${noun}|bạn cần biết`);
  }
  const head = words.slice(0, 8).map(w => w.w.replace(/[.,!?]+$/, ''));
  const tail = head.splice(-Math.min(3, Math.floor(head.length / 2)));
  while (head.length > 2 && GLUE.has(bare(head.at(-1) + ' ' + tail[0]))) tail.unshift(head.pop());
  out.push(head.join(' ') + '|' + tail.join(' '));
  return out;
}

// Từ "nặng": phóng zoom và đệm tiếng nhấn đúng lúc nói
const HEAVY = ['mất', 'tương lai', 'kỷ luật', 'cạm bẫy', 'tránh', 'nợ', 'nghiện', 'chết', 'cấm', 'sai lầm', 'nguy hiểm', 'bản lĩnh', 'tiền', 'bí mật', 'sốc', 'thất bại', 'thành công', 'quan trọng', 'đừng', 'không bao giờ'];
function punches(words) {
  const low = words.map(w => bare(w.w)), out = [];
  let last = -9;
  words.forEach((w, i) => {
    const two = low[i] + ' ' + (low[i + 1] || '');
    if (w.s - last >= 2.6 && w.s > 1 && HEAVY.some(h => h.includes(' ') ? two === h : low[i] === h)) { out.push(clip('fx', w.s, w.s + 0.9, { kind: 'punch' })); last = w.s; }
  });
  return out;
}

// Tự chọn: nội dung công nghệ dùng khung xanh, còn lại kiểu đời sống. Cửa sổ Editor chỉ có khi người dùng tự chọn kiểu đó.
export const pickStyle = words => {
  const text = ' ' + bare(words.map(w => w.w).join(' ')) + ' ';
  return [['tech', /(claude|chatgpt|gemini|capcut|editor|phần mềm|công cụ|trí tuệ nhân tạo| ai |prompt)/], ['sale', / (giảm giá|khuyến mãi|đặt hàng|mua ngay|sản phẩm|ưu đãi|chốt đơn|freeship) /],
    ['news', / (tin nóng|mới đây|công bố|chính thức|thời sự|cảnh báo) /], ['lesson', / (mẹo|bí quyết|bước một|cách làm|hướng dẫn) /], ['motivation', / (thành công|kỷ luật|ước mơ|cố gắng|bản lĩnh|quyết tâm) /]]
    .find(([, re]) => re.test(text))?.[0] || 'doisong';
};

// Chỉ có giọng đọc: nhịp cảnh xen giữa chữ lớn chạy theo lời, hình biểu tượng, thẻ thông tin
const VOICE_BEATS = [{ kind: 'kinetic' }, F(1.0, 1.08), { kind: 'split' }, { kind: 'kinetic' }, F(1.1, 1.16), { kind: 'frame' }, { kind: 'kinetic' }, { kind: 'dim' }, F(1.04, 1.1)];
const TOPICS = [['🤖', ['ai', 'claude', 'chatgpt', 'gemini', 'trí tuệ nhân tạo', 'robot', 'tự động']], ['🎬', ['video', 'edit', 'quay', 'capcut', 'dựng']], ['💬', ['phụ đề', 'bình luận', 'nói', 'nhắn tin']], ['🛠️', ['công cụ', 'phần mềm', 'cài đặt', 'sửa']],
  ['📈', ['tăng', 'kênh', 'lượt xem', 'doanh thu', 'phát triển', 'thành công']], ['⏱️', ['phút', 'giờ', 'giây', 'nhanh', 'thời gian']], ['💡', ['ý tưởng', 'bí quyết', 'mẹo', 'cách', 'bài học']], ['🎯', ['mục tiêu', 'tập trung', 'kỷ luật', 'quyết tâm']],
  ['🎁', ['miễn phí', 'quà', 'tặng']], ['💻', ['máy tính', 'màn hình', 'trang web']], ['🚀', ['bắt đầu', 'khởi nghiệp', 'kinh doanh', 'tương lai']], ['⚠️', ['sai lầm', 'nguy hiểm', 'cạm bẫy', 'tránh', 'đừng']]];
const SPARE = ['🎙️', '✨', '📌', '🔔', '👉', '⭐'];
export function topicIcon(text, i = 0) {
  const low = ' ' + bare(text) + ' ';
  return [...ICONS, ...TOPICS].find(([, keys]) => keys.some(k => low.includes(' ' + k + ' ')))?.[0] || SPARE[i % SPARE.length];
}

export const LABELLED = ['tech', 'circle', 'duo', 'news', 'polaroid', 'magazine'];
export function autoBuild(words, duration, styleId = 'doisong', { voice = false } = {}) {
  const chosen = STYLES[styleId] || STYLES.doisong, life = chosen === STYLES.doisong;
  // giọng đọc: kiểu mới thì xen chữ lớn giữa các bố cục riêng của kiểu, kiểu cũ dùng nhịp chung
  const style = voice ? { ...chosen, hook: 'none', beats: chosen.emph ? chosen.beats.flatMap(b => b.kind === 'kinetic' ? [b] : [{ kind: 'kinetic' }, b]) : VOICE_BEATS } : chosen;
  const ranked = listOf(words), title = ranked.length ? titles(words)[0] : '';
  // mỗi mục trong danh sách bắt đầu một đoạn riêng
  const cuts = [...new Set([0, ...ranked.flatMap(it => [it.from, it.to]), words.length])].sort((a, b) => a - b);
  const sents = cuts.slice(0, -1).flatMap((a, k) => sentences(words.slice(a, cuts[k + 1])));
  const itemAt = new Map(ranked.map(it => [words[it.from], it]));
  let current = null;
  const clips = [], kinds = [];
  let beat = 0, lastSpecial = -9, neon = 0, usedExport = false;
  sents.forEach((sent, i) => {
    const s = i === 0 ? 0 : sent[0].s, e = i + 1 < sents.length ? sents[i + 1][0].s : duration;
    const text = sent.map(w => w.w).join(' '), low = bare(text), kw = keyword(text);
    const first = i === 0, last = i === sents.length - 1 && sents.length > 1;
    const fx = [], txt = [];
    let hookN = 0, hookEnd = 0;
    let scene;
    const item = itemAt.get(sent[0]);
    if (item) current = item;
    if (current && words.indexOf(sent[0]) >= current.to) current = null;
    const items = listItems(text), emo = EMOTION.find(w => (' ' + low + ' ').includes(' ' + w + ' '));
    const num = text.match(/\d+[\d.,]*\s?(%|phần trăm|đô|k\b|triệu|tỷ|nghìn)/i);

    if (first && title) {
      scene = F(1.04, 1.16);
      txt.push({ style: 'hook', text: title, y: 270, size: 118 });
      fx.push({ kind: 'fly', items: ranked.map(it => iconFor(it.name)).join(','), y: 1020 });
    } else if (current) {
      scene = F(current.n % 2 ? 1.02 : 1.18);
      if (item) {
        const end = current.to < words.length ? words[current.to].s : duration;
        clips.push(clip('text', s + 0.05, end, { style: 'item', text: current.name, n: current.n, icon: iconFor(current.name), y: 360 }));
        clips.push(clip('fx', s, end, { kind: 'progress', items: `${current.n},${current.total}` }));
      }
    } else if (first) {
      scene = F(1.02, 1.12);
      // lấy tối đa 8 từ đầu (ưu tiên dừng ở dấu câu) làm tiêu đề 2 dòng
      const stop = sent.slice(0, 8).findIndex(w => /[.,!?]$/.test(w.w));
      hookN = stop >= 2 ? stop + 1 : Math.min(sent.length, 7);
      while (hookN > 3 && hookN < sent.length && GLUE.has(bare(sent[hookN - 1].w + ' ' + sent[hookN].w))) hookN--;
      hookEnd = hookN < sent.length ? sent[hookN].s : e;
      const head = sent.slice(0, hookN).map(w => w.w.replace(/[.,!?]+$/, ''));
      const tail = head.length > 3 ? head.splice(-Math.min(3, Math.floor(head.length / 2))) : [];
      txt.push({ style: style.hook === 'sticker' ? 'sticker' : 'hook', text: head.join(' ') + (tail.length ? '|' + tail.join(' ') : ''), y: 270 });
      if (style.hook === 'screen') fx.push({ kind: 'screen', y: 1250 });
      if (style.hook === 'cards') fx.push({ kind: 'cards', items: 'Video gốc,Thành phẩm', y: 1000 });
    } else if (life && !voice) {
      if (CTA.test(low)) { scene = F(1.08); txt.push({ style: 'comment', text: (kw || 'Bình luận').toUpperCase(), y: 1560 }); }
      else scene = { ...style.beats[beat++ % style.beats.length] };
    } else if (CTA.test(low)) {
      scene = F(1.08);
      const word = text.match(/(?:bình luận|comment|cmt)\s+(?:chữ|từ)?\s*["“]?([\p{L}\d]+)/iu)?.[1];
      txt.push({ style: 'comment', text: (word && !STOP.has(word.toLowerCase()) ? word : kw || 'Bình luận').toUpperCase(), y: 1560 });
    } else if (num && (voice || i - lastSpecial > 2)) {
      scene = { kind: 'number', number: num[0].replace(/phần trăm/i, '%').replace(/\s+%/, '%'), label: text.split(' ').length <= 11 ? text.replace(/[.!?]+$/, '') : short(text, 9) + '…' }; lastSpecial = i;
    } else if (items && !(voice && kinds.at(-1) === 'split')) {
      scene = { kind: 'split' }; fx.push({ kind: 'checklist', items: items.map(x => short(x, 5)).join(','), y: 320 }); lastSpecial = i;
    } else if (style.emph && (emo || i % 3 === 2) && (emo || kw)) {
      scene = { ...style.beats[beat++ % style.beats.length] };
      // cảnh chữ lớn đã đủ chữ, không chồng thêm
      if (scene.kind !== 'kinetic') txt.push({ style: style.emph[neon++ % style.emph.length], text: (emo || short(kw, 3)).toUpperCase(), y: 420 });
    } else if (emo && neon < 3) {
      scene = neon++ % 2 ? { kind: 'frame', zoom: 1.1 } : F(1.2);
      txt.push({ style: neon % 2 ? 'led' : 'neon', text: emo.toUpperCase(), color: neon % 2 ? '#FF9A2E' : '#FF2D55', y: 380 });
    } else if (FOLDER.test(low) && style.hook !== 'screen' && i - lastSpecial > 2) {
      scene = { kind: 'split' }; lastSpecial = i;
    } else if (style === STYLES.editor && SCREEN.test(low) && !['editor', 'split'].includes(kinds.at(-1))) {
      scene = { kind: 'editor' };
      if (/(màu|phông|font)/.test(low)) fx.push({ kind: 'swatches', y: 330 });
      if (/xuất/.test(low) && !usedExport) { fx.push({ kind: 'export', y: 700 }); usedExport = true; }
    } else if (voice && items) scene = { kind: 'dim' };
    else {
      scene = { ...style.beats[beat++ % style.beats.length] };
      if (voice && scene.kind === kinds.at(-1)) scene = { ...style.beats[beat++ % style.beats.length] };
    }

    // không để hai cảnh che mặt đứng liền nhau
    if (['editor', 'dim'].includes(scene.kind) && ['editor', 'number', 'dim'].includes(kinds.at(-1))) scene = F(1.12);
    if (LABELLED.includes(scene.kind)) scene.label = (kw || short(text, 4)).toUpperCase();
    if (first && style.openFx) fx.push({ kind: style.openFx });
    if (CTA.test(low) && style.ctaFx) fx.push({ kind: style.ctaFx, y: 1270 });
    if (scene.kind === 'number' && style.numberFx === 'ring' && /%/.test(scene.number)) {
      fx.push({ kind: 'ring', items: String(parseInt(scene.number)), y: 620 });
      scene = { ...F(1.06) };
    }
    if (scene.kind === 'frame') fx.push({ kind: 'badge', items: '✳', y: 140 });
    if (scene.kind === 'dim') {
      if (items) fx.push({ kind: 'nodes', items: [kw || short(text, 3), ...items.slice(0, 3).map(x => short(x, 3))].join(','), y: 620 });
      else txt.push({ style: 'glass', text: kw || short(text, 4), y: 760 });
    }
    if (voice) scene.icon = topicIcon(text, i);
    kinds.push(scene.kind);

    // câu dài: nhảy zoom giữa câu cho đỡ đứng hình
    if (scene.kind === 'full' && e - s > 4.5) {
      const mid = sent[Math.floor(sent.length / 2)].s;
      clips.push(clip('scene', s, mid, scene), clip('scene', mid, e, voice ? { kind: 'kinetic', icon: scene.icon } : F((scene.zoom || 1) > 1.08 ? 1.0 : 1.16)));
    } else clips.push(clip('scene', s, e, scene));
    for (const f of fx) clips.push(clip('fx', s + 0.1, first ? Math.min(e, s + 3) : e, f));
    const isHead = first && title;
    for (const t of txt) clips.push(clip('text', s + 0.1, isHead ? Math.min(e, s + 3.2) : first ? Math.max(s + 1.2, hookEnd) : Math.min(e, s + (t.style === 'comment' ? 8 : 3)), t));

    const y = first && style.hook === 'screen' ? 1130 : { split: 1070, editor: 1620, number: 1520, frame: 1420, tech: 1420 }[scene.kind] || 1360;
    if (sent.length > hookN) clips.push(...subtitles(sent.slice(hookN), { y, style: scene.kind === 'split' ? 'cream' : style === STYLES.editor ? 'yellow' : 'serif' }));
  });
  // phụ đề không đè lên nhau
  const subs = clips.filter(c => c.track === 'sub').sort((a, b) => a.start - b.start);
  subs.forEach((c, i) => { const next = subs[i + 1]; if (next) c.dur = +Math.max(0.1, Math.min(c.dur, next.start - c.start)).toFixed(2); });
  if (life) for (const c of clips) if (c.track === 'sub') c.props.color = '#FFC94D';
  clips.push(...punches(words));
  return clips;
}
