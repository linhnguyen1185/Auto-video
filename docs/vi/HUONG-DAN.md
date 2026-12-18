# Xưởng Reel

Mở: bấm đúp **Mo Tool.command** (hoặc `python3 server.py --open`). Dùng Chrome.
Nếu macOS hỏi quyền truy cập thư mục thì cần cho phép để tool đọc được file.

- **Mẫu sẵn**: 5 mẫu kèm lời thoại, giọng đọc tiếng Việt (giọng máy), cảnh và hiệu ứng.
- **Kịch bản**: dán mỗi câu một dòng, bọc *từ khoá* để tô nổi.
- **Video của bạn**: bấm Nhập video, tool tự cắt lặng, nghe giọng và dựng lại phụ đề, cảnh theo video mới (nội dung cũ được thay; bấm ↶ để quay lại).
  Muốn giữ cảnh của mẫu: bấm mẫu trước, nhập video sau, rồi chỉnh mốc trên timeline.
- Phím: Space phát/dừng · mũi tên tua · Delete xoá · Cmd+Z hoàn tác.
- File xuất nằm trong thư mục `xuat/` (1080x1920, 30fps).

Nhân vật hình vẽ chỉ là chỗ giữ chỗ khi chưa nhập video. Màn hình "editor" trong video là hình mô phỏng.

## Tự dựng từ video thật
Bấm **✨ Tự dựng từ video** → chọn video → chọn kiểu → Bắt đầu dựng.
Tool cắt lặng, nghe giọng (Whisper chạy trên máy, tiếng Việt), chia phụ đề theo từng từ, rồi xếp cảnh, chữ, đồ hoạ
và cửa sổ Editor dựa trên lời nói (số liệu → thẻ số, liệt kê → checklist, “bình luận …” → ô CTA).
Nên quay dọc 9:16, tắt HDR, mặt ở giữa khung. Video ngang sẽ bị cắt giữa. Mặt bị lệch thì kéo thanh **Khung mặt**.

## Chữ và né mặt
- Phụ đề theo kiểu kênh mẫu: chữ sans đậm (Inter) + từ khoá serif nghiêng (Playfair Display) màu trắng chuyển đào,
  hoặc hộp vàng; từng từ hiện từ mờ sang nét đúng lúc nói. Bộ chữ tải từ Google Fonts nên cần có mạng.
- Ô **Né mặt**: tool nhận diện khuôn mặt (Vision của macOS) rồi tự dời, thu nhỏ chữ và hình khỏi mặt.
  Muốn đặt tay một khối: sửa ô "Vị trí dọc", khối đó sẽ giữ nguyên chỗ bạn chọn.

## Thêm ảnh, icon, video để dẫn giải
1. Bấm **Thêm media** (chọn được nhiều file) hoặc mở tab **Media**. Icon emoji: gõ vào ô rồi bấm "Thêm icon".
2. Tool tự xem nội dung (chữ trên hình, vật trong hình, tên file), đặt vào đoạn đang nói về nó. Không khớp được thì rải theo thứ tự thêm vào.
3. Muốn khớp đúng: ghi ô **"Nói về gì?"** (vd: phần mềm editor). Mô tả cũng thành chú thích trên hình.
4. Hiệu ứng: thẻ nảy, chia đôi, toàn màn hình + người ở ô tròn, khung điện thoại, cửa sổ trình duyệt có con trỏ, icon nảy, xoè nhiều hình. Chọn riêng cho từng media được.
5. Mặt chiếm nhiều khung thì thẻ / cửa sổ / điện thoại tự đổi sang chia đôi cho hình đủ lớn.
6. Khối đã kéo hoặc sửa trên timeline (rãnh "Minh hoạ") được giữ nguyên; nút "Tự xếp theo lời nói" thì xếp lại từ đầu.

Tiếng của video minh hoạ không được ghép vào. Hiệu ứng làm theo kiểu Remotion nhưng chạy ngay trong tool, không cần cài Remotion.

## Video danh sách, phong cách đời sống
- Nói "thứ nhất…, thứ hai…" (từ 2 mục): tool tự làm thẻ số lớn kèm tên mục, thanh tiến độ k/N, icon bay vào lúc mở đầu và tiêu đề ghép từ số mục.
- Đổi tiêu đề mở đầu: tab **Hiệu ứng**, mục "Tiêu đề mở đầu".
- Kiểu **Đời sống / lời khuyên**: tông điện ảnh tối, chữ vàng, không có cửa sổ Editor. Để "Tự chọn theo nội dung" thì tool tự chọn.
- **Tốc độ giọng** chọn trong hộp "Tự dựng từ video" (mặc định nhanh 1,15 lần, giữ cao độ).
- Từ "nặng" (mất, tương lai, nợ…) được phóng zoom kèm tiếng nhấn; là khối "Zoom nhấn" trên timeline, xoá được.

## Khung hình
Chọn 9:16, 1:1 hoặc 16:9 trên thanh công cụ. Ô "Video" bên cạnh quyết định phủ kín (cắt mép) hay giữ trọn trên nền mờ; để tự động là được.

## Hiệu ứng Remotion
Ô "Hiệu ứng Remotion" cạnh nút Xuất MP4 (đang bật sẵn). Tool xuất video xong sẽ đưa qua Remotion để thêm loé sáng chuyển cảnh, chùm hình ở từ nhấn, viền tự vẽ và bụi sáng, ra file `<tên>-remotion.mp4`; bản không hiệu ứng Remotion vẫn được giữ. Cần Node và thư viện ở `SKILL VIDEO/remotion-effects` (đang nối qua `remotion/node_modules`).
Cửa sổ Editor giả chỉ xuất hiện khi chọn mẫu hoặc kiểu dựng Editor.

## Ghép nhiều video
Bấm "Nhập video" rồi chọn nhiều file cùng lúc (hoặc kéo thả vào cửa sổ). Hộp "Ghép video" cho đổi thứ tự, sau đó tool ghép, cắt lặng, làm phụ đề và dựng. Đoạn khác tỉ lệ được giữ trọn trên nền mờ; đoạn không có lời được giữ nguyên, không bị cắt.

## Giao diện: đổi chữ, màu, khung, hiệu ứng cho từng video
Tab "Giao diện" ở cột trái.
- **Bộ phối sẵn** (8 bộ): bấm một cái đổi cả chữ, màu, khung, nền, phụ đề, chuyển cảnh. "🎲 Ngẫu nhiên" đổi bộ bất kỳ. "＋ Lưu bộ của tôi" để dùng lại.
- **Chỉnh từng phần**: phông chữ (7), bảng màu (8), kiểu tiêu đề, kiểu phụ đề, cách chữ xuất hiện, khung, nền phía sau khung, chuyển cảnh, màu video, hiệu ứng Remotion.
- **Ảnh mặc định** khi chưa có video: người dẫn nam/nữ, bóng người + micro, phong cảnh, hoặc ảnh của bạn. Nền phía sau khung cũng dùng được ảnh của bạn.
- Khung và nền chỉ thấy ở cảnh chia đôi, khung viền, khung công nghệ và đoạn có minh hoạ.
- Lựa chọn được nhớ cho video sau. Muốn mỗi video một kiểu: tick "Mỗi video mới tự đổi một bộ giao diện khác" trong hộp Tự dựng.
- Đổi bảng màu sẽ xoá màu đã chỉnh tay trên từng khối chữ (bấm ↶ để hoàn tác).

## Chỉ có giọng đọc (không quay video)

1. Bấm **Nhập video / giọng đọc** (hoặc kéo thả) và chọn file mp3, m4a, wav, ogg, aac… Ghi âm trên điện thoại dùng được.
2. Muốn có hình minh hoạ thì chọn kèm ảnh hoặc video ngắn trong cùng lượt ở nút **✨ Tự dựng từ video**.
3. Nhiều file giọng được nối theo thứ tự bạn xếp.
4. Tool tự cân âm lượng, cắt lặng, nghe và chia phụ đề, dựng hình nền chuyển động, chữ lớn chạy theo lời, biểu tượng theo ý, thẻ số, checklist, lời kêu gọi.
5. Đổi màu, phông ở tab **Giao diện**. Ô **Hình nền cho giọng đọc** cho phép dùng nhân vật hoặc ảnh của bạn thay cho đồ hoạ.
6. Rà lại phụ đề trước khi xuất vì máy có thể nghe sai.

## Lưu video, tốc độ giọng, màu phụ đề, mẫu mới

- **Lưu video:** bấm **💾 Lưu thành video (MP4)** dưới khung xem trước (hoặc **⬇ Xuất video** trên thanh công cụ). Xong sẽ hiện hộp xem lại, có nút **Tải về máy** và **Mở thư mục chứa video**. **Lưu dự án** chỉ lưu file để sửa tiếp, không phải video.
- **Tốc độ giọng:** kéo thanh dưới khung xem trước (0,7× đến 1,6×) rồi bấm **Áp dụng**. Phụ đề và hiệu ứng tự co giãn theo.
- **Màu phụ đề:** tab **Phụ đề**, tick từng dòng hoặc **Chọn tất cả**, rồi bấm ô màu ở **Màu chữ** hoặc **Màu từ khoá**.
- **Mẫu và kiểu dựng:** 12 mẫu sẵn; thêm kiểu Viral, Bản tin, Bán hàng, Mẹo hay, Truyền cảm hứng, Kể chuyện, Tạp chí trong hộp **Tự dựng**.

## Làm đẹp hình và lọc tiếng

- Khi **Tự dựng**, ô **Làm đẹp da + lọc tạp âm** được bật sẵn (kiểu Tự nhiên, lọc nhẹ). Video dài thì bước này mất vài phút.
- Nút **💄 Làm đẹp + lọc tiếng**: chọn kiểu (Tự nhiên, Trắng hồng, Rạng rỡ, Ấm áp, Cứu video tối) hoặc kéo từng thanh, bấm **Xem thử**, rồi **Áp dụng**. Phụ đề giữ nguyên.
- Lọc **mạnh** dùng khi phòng ồn; nếu nghe giọng bị cụt chữ thì về mức nhẹ.
- Chỉ chỉnh da, ánh sáng và màu; không bóp mặt, không chỉnh dáng.
- Tốc độ giọng mặc định là 1,00×. Khoảng lặng được tự cắt khi Tự dựng, kể cả khi có tiếng ồn nền.
