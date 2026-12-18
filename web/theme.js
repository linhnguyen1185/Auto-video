// Các lựa chọn giao diện: phông chữ, bảng màu, khung, nền, phụ đề, chuyển động, ảnh mặc định và bộ phối sẵn.
// "auto" = giữ đúng kiểu gốc của mẫu đang dựng.

// sans: chữ thường · serif: chữ nhấn · italic: phông nhấn có nghiêng không · w: độ đậm chữ nhấn · k: hệ số cỡ chữ nhấn
export const FONTS = {
  kenh: { name: 'Kênh mẫu (Inter + Playfair)', sans: 'Inter', serif: 'Playfair Display', italic: true },
  viet: { name: 'Hiện đại (Be Vietnam Pro)', sans: 'Be Vietnam Pro', serif: 'Be Vietnam Pro', italic: true, w: 800, k: 0.92 },
  manh: { name: 'Mạnh mẽ (Oswald + Anton)', sans: 'Oswald', serif: 'Anton', italic: false, w: 400 },
  sang: { name: 'Sang trọng (Montserrat + Cormorant)', sans: 'Montserrat', serif: 'Cormorant Garamond', italic: true, w: 700, k: 1.1 },
  tay: { name: 'Viết tay (Nunito + Dancing Script)', sans: 'Nunito', serif: 'Dancing Script', italic: false, w: 700, k: 1.08 },
  vui: { name: 'Vui tươi (Baloo + Pacifico)', sans: 'Baloo 2', serif: 'Pacifico', italic: false, w: 400, k: 0.9 },
  bao: { name: 'Tạp chí (Lora)', sans: 'Lora', serif: 'Lora', italic: true, w: 700 },
  truyen: { name: 'Truyện tranh (Lexend + Bangers)', sans: 'Lexend', serif: 'Bangers', italic: false, w: 400, k: 1.1 },
  poster: { name: 'Áp phích (Saira + Alfa Slab)', sans: 'Saira Condensed', serif: 'Alfa Slab One', italic: false, w: 400, k: 0.9 },
  nhatky: { name: 'Nhật ký (Lexend + Patrick Hand)', sans: 'Lexend', serif: 'Patrick Hand', italic: false, w: 400, k: 1.15 },
};

// accent: màu chính · hi: màu chữ nhấn · mark: hộp tô · paper/ink: nền sáng và chữ trên nền đó · chip: thẻ tối
const pal = (name, accent, hi, mark, paper, ink, chip, deepA, deepB, wall, veil, accent2) =>
  ({ name, accent, hi, mark, paper, ink, chip, deepA, deepB, wall, veil, accent2 });
export const PALETTES = {
  cam: pal('Kem cam', '#E0714A', '#FFB592', '#F9E37A', '#FBF1E8', '#4A2E1E', 'rgba(62,34,20,.82)', '#071a55', '#0b3bb5', '#53616f', 'rgba(96,40,18,.82)', '#C9601F'),
  vang: pal('Vàng điện ảnh', '#E8A92E', '#FFD36B', '#FFE27A', '#FBF5E6', '#3B2A10', 'rgba(32,24,10,.84)', '#1a1206', '#5a3d0c', '#4b4234', 'rgba(60,42,8,.84)', '#B87F0E'),
  xanh: pal('Xanh công nghệ', '#3D7BFF', '#8FD0FF', '#8FF0FF', '#EEF4FF', '#10254D', 'rgba(9,24,60,.85)', '#071a55', '#0b3bb5', '#28395c', 'rgba(8,26,80,.84)', '#2157D9'),
  hong: pal('Hồng pastel', '#E5608F', '#FFB8D2', '#FFD1E3', '#FFF0F5', '#5A2038', 'rgba(90,26,52,.82)', '#4a1030', '#b23a6b', '#8a6070', 'rgba(100,24,56,.82)', '#C23C6E'),
  la: pal('Xanh lá tươi', '#1FA67A', '#8FF0C4', '#C6F76B', '#EDF9F2', '#0F3A2A', 'rgba(8,48,34,.84)', '#05251b', '#0d6b4c', '#3d5a4f', 'rgba(6,58,40,.84)', '#137A58'),
  do: pal('Đỏ đen (tin nóng)', '#E5262B', '#FF8A8A', '#FFE24A', '#F6F4F2', '#1A1010', 'rgba(14,10,10,.88)', '#140404', '#7a0a10', '#232025', 'rgba(70,4,8,.86)', '#B5121B'),
  tim: pal('Tím neon', '#8B5CF6', '#D3B8FF', '#7DF9FF', '#F4F0FF', '#2A1650', 'rgba(32,14,66,.85)', '#12062e', '#4c1d95', '#2f2750', 'rgba(40,12,90,.84)', '#6D35E0'),
  camdat: pal('Cam đất ấm', '#C2571F', '#FFC08A', '#FFD36B', '#F7EBDD', '#3A1F0F', 'rgba(52,24,8,.85)', '#24100a', '#7c3410', '#5a4034', 'rgba(70,28,8,.85)', '#9C3F0F'),
  ngoc: pal('Xanh ngọc', '#0EA5A8', '#9AF3F0', '#FFF07A', '#ECFBFB', '#06383A', 'rgba(4,44,46,.85)', '#032527', '#0a6b70', '#2f5254', 'rgba(4,52,56,.85)', '#0A7D80'),
  vanggold: pal('Đen vàng sang', '#C9A227', '#F5DA7A', '#FFE9A0', '#F8F3E3', '#1c1708', 'rgba(8,7,3,.9)', '#07060a', '#2a2208', '#1f1d18', 'rgba(12,10,2,.9)', '#8A6D0F'),
  den: pal('Đen trắng tối giản', '#C9C9CF', '#FFFFFF', '#FFFFFF', '#F4F4F4', '#121212', 'rgba(10,10,10,.82)', '#0d0d0f', '#34343a', '#2a2a2e', 'rgba(16,16,18,.86)', '#77777f'),
};

export const FRAMES = { auto: 'Bo tròn viền trắng', vuong: 'Vuông góc', polaroid: 'Ảnh Polaroid', neon: 'Viền neon phát sáng', kep: 'Viền kép', kinh: 'Kính mờ', khong: 'Không viền' };
export const BACKDROPS = { auto: 'Theo mẫu', kem: 'Sáng đốm màu', luoi: 'Lưới tối', cham: 'Chấm bi', soc: 'Sọc chéo', chuyen: 'Chuyển màu', mo: 'Video làm mờ', anh: 'Ảnh của bạn' };
export const SUBS = { auto: 'Theo mẫu', serif: 'Từ khoá chữ nhấn', yellow: 'Từ khoá trong hộp', karaoke: 'Karaoke: sáng từng từ', outline: 'IN HOA viền đen', bar: 'Dải nền tối' };
export const TITLES = { auto: 'Theo mẫu', hop: 'Hộp màu', vien: 'IN HOA viền dày', gach: 'Gạch chân màu' };
export const REVEALS = { auto: 'Nhoè rồi nét', bat: 'Bật nảy', truot: 'Trượt ngang', mo: 'Mờ dần' };
export const TRANSITIONS = { auto: 'Chớp sáng + zoom', zoom: 'Phóng sâu', truot: 'Trượt vào', toi: 'Tối rồi sáng', day: 'Đẩy từ dưới lên', xoay: 'Xoay phóng', lui: 'Lùi xa vào gần', tron: 'Mở tròn', nhieu: 'Nhiễu tín hiệu', cat: 'Cắt thẳng' };
export const TONES = { auto: 'Theo mẫu', goc: 'Màu gốc', am: 'Ấm điện ảnh', tuoi: 'Tươi rực', lanh: 'Lạnh', film: 'Film hoài cổ', bw: 'Đen trắng' };
export const FILTERS = { tuoi: 'saturate(1.35) contrast(1.06) brightness(1.03)', lanh: 'saturate(.85) hue-rotate(12deg) contrast(1.08)', film: 'sepia(.3) contrast(1.06) saturate(1.1)', bw: 'grayscale(1) contrast(1.15)' };
export const COVERS = { nam: 'Người dẫn nam', nu: 'Người dẫn nữ', mic: 'Bóng người + micro', canh: 'Phong cảnh hoàng hôn', anh: 'Ảnh của bạn' };
export const REMOTION = { leak: 'Loé sáng', burst: 'Chùm hình', frame: 'Viền tự vẽ', dust: 'Bụi sáng' };

// hình nền khi chỉ có giọng đọc, không có video quay
export const VOICES = { motion: 'Đồ hoạ chuyển động (không cần người)', host: 'Nhân vật / ảnh mặc định' };
export const DEFAULT_THEME = { voice: 'motion',
  font: 'kenh', palette: 'auto', frame: 'auto', backdrop: 'auto', sub: 'auto', title: 'auto', reveal: 'auto',
  transition: 'auto', tone: 'auto', cover: 'nam', coverUrl: null, backdropUrl: null, layers: Object.keys(REMOTION),
};

// Bộ phối sẵn: bấm một cái là đổi cả chữ, màu, khung, hiệu ứng (giữ nguyên ảnh của người dùng).
const preset = (name, o) => ({ name, set: { ...DEFAULT_THEME, ...o } });
export const PRESETS = [
  preset('Kênh mẫu', {}),
  preset('Điện ảnh vàng', { font: 'sang', palette: 'vang', frame: 'kep', backdrop: 'chuyen', tone: 'am', transition: 'toi', reveal: 'mo', layers: ['leak', 'dust'] }),
  preset('Công nghệ', { font: 'viet', palette: 'xanh', frame: 'neon', backdrop: 'luoi', sub: 'karaoke', transition: 'truot', reveal: 'truot' }),
  preset('Tin nóng', { font: 'manh', palette: 'do', frame: 'vuong', backdrop: 'soc', sub: 'bar', title: 'hop', transition: 'zoom', reveal: 'bat', layers: ['leak', 'frame'] }),
  preset('Nhẹ nhàng', { font: 'tay', palette: 'hong', frame: 'polaroid', backdrop: 'cham', sub: 'serif', title: 'gach', transition: 'toi', reveal: 'mo', layers: ['dust'] }),
  preset('Trẻ trung', { font: 'vui', palette: 'la', frame: 'auto', backdrop: 'kem', sub: 'outline', title: 'vien', tone: 'tuoi', reveal: 'bat', transition: 'zoom' }),
  preset('Tạp chí', { font: 'bao', palette: 'den', frame: 'khong', backdrop: 'mo', sub: 'bar', title: 'gach', tone: 'film', transition: 'cat', reveal: 'mo', layers: [] }),
  preset('Bán hàng', { font: 'poster', palette: 'camdat', frame: 'polaroid', backdrop: 'soc', sub: 'outline', title: 'hop', transition: 'day', reveal: 'bat' }),
  preset('Truyện tranh', { font: 'truyen', palette: 'ngoc', frame: 'vuong', backdrop: 'cham', sub: 'outline', title: 'vien', transition: 'xoay', reveal: 'bat', tone: 'tuoi' }),
  preset('Sang trọng đen vàng', { font: 'sang', palette: 'vanggold', frame: 'kep', backdrop: 'mo', title: 'gach', transition: 'tron', reveal: 'mo', tone: 'am', layers: ['dust', 'frame'] }),
  preset('Nhật ký', { font: 'nhatky', palette: 'camdat', frame: 'polaroid', backdrop: 'kem', sub: 'serif', transition: 'toi', reveal: 'mo', tone: 'film', layers: ['dust'] }),
  preset('Giật nhiễu', { font: 'manh', palette: 'tim', frame: 'neon', backdrop: 'luoi', sub: 'karaoke', transition: 'nhieu', reveal: 'truot' }),
  preset('Tím neon', { font: 'viet', palette: 'tim', frame: 'kinh', backdrop: 'chuyen', sub: 'karaoke', title: 'vien', transition: 'truot' }),
];

export const FONT_CSS = 'https://fonts.googleapis.com/css2?' + [
  'Be+Vietnam+Pro:ital,wght@0,600;0,700;0,800;0,900;1,800', 'Inter:opsz,wght@14..32,600;14..32,700;14..32,800', 'Playfair+Display:ital,wght@0,800;1,700;1,800',
  'Oswald:wght@600;700', 'Anton', 'Montserrat:wght@600;700;800', 'Cormorant+Garamond:ital,wght@0,700;1,700', 'Nunito:wght@600;700;800', 'Dancing+Script:wght@700',
  'Baloo+2:wght@600;700;800', 'Pacifico', 'Lexend:wght@600;700;800', 'Bangers', 'Saira+Condensed:wght@600;700;800', 'Alfa+Slab+One', 'Patrick+Hand', 'Lora:ital,wght@0,600;0,700;1,700',
].map(f => 'family=' + f).join('&') + '&display=swap';
