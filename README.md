# Ngôi nhà Kawaii (Kawaii Dollhouse)

Web/PWA cho bé 4–6 tuổi: học số/chữ tiếng Việt, kiếm xu, trang trí nhà 3D. Xem `plan.md`.

## Chạy
```
npm install
npm run dev       # http://localhost:5173
npm test          # 101 test
npm run tts:vps   # giọng Việt từ VieNeu-TTS trên VPS (SSH tunnel → 127.0.0.1:8808); cần TTS_SSH + TTS_API_KEY trong .env.local
npm run tts       # hoặc: VieNeu-TTS chạy ngay trên máy tại 127.0.0.1:8808; chạy song song với npm run dev
npm run build
npm run assets    # tạo lại public/assets + src/data/asset-manifest.json từ docs/ (CraftPix)
npm run questions # tạo lại src/data/math_100.json, vietnamese_100.json, math_extra.json, vietnamese_extra.json (xác định, seed cố định)
```

## Trạng thái so với plan (xem báo cáo trong chat)
Đã làm: P0 (không gồm Supabase chạy thật), P1, P2 (vertical slice mở rộng 4 phòng), P3, P4, phần P5 (FSM mascot, parent settings).
Toàn bộ dữ liệu lưu local bằng zustand `persist` → localStorage (kd.profile.v1, kd.economy.v1, kd.learning.v1, kd.house.v1). Không dùng backend.
Nội thất 3D là mô hình procedural thay thế tạm cho GLB; giọng nói dùng speechSynthesis/Web Speech của trình duyệt.
Cần xác nhận: giấy phép CraftPix (đã chỉnh sửa SVG: bỏ caption tiếng Anh), duyệt nội dung tiếng Việt bởi người bản ngữ.

## Mini game (theo bộ kit CraftPix) — `/games`
10 trò chơi dựng trên **chính các file thiết kế** `Mini_Game/SVG` của hai bộ kit: mỗi màn là sân khấu 1920×1080 (co giãn đều, letterbox).
- `scripts/kit/extract.mjs` + `manifest.mjs`: tách mỗi file preview thành cảnh nền tĩnh (`public/assets/kit/<game>/scene.svg`), các mẫu khung (phím, ô, thẻ…) và tọa độ (`src/data/kit/<game>.json`).
  Cần Chrome + `playwright-core` (`PLAYWRIGHT_CORE=/đường/dẫn/playwright-core/index.mjs node scripts/kit/extract.mjs`). Kết quả đã commit nên chạy app không cần bước này.
- `scripts/kit/trim-objects.mjs`: siết viewBox các hình đồ vật để căn giữa chuẩn.
- Phần động (chữ, hình, số, thẻ) đặt đúng tọa độ thiết kế: `src/features/minigames/games/*`, sân khấu: `kit/KitStage.tsx`.
- Khác thiết kế (bắt buộc): chữ tiêu đề/hướng dẫn tiếng Việt viết lại bằng Baloo 2 (font kit không có dấu tiếng Việt); mascot là mascot bé đã chọn đặt đúng vị trí mascot trong thiết kế; bàn phím chỉ có A–Z như kit nên từ ghép không dấu; thẻ lật 8 thẻ (ô giữa trống); điện thoại dọc hiện lời nhắc xoay ngang.
- Thưởng: 3 xu nếu không sai, 2 xu nếu có sai, trần 20 xu/ngày cho mini game, chống trả thưởng lặp theo mã màn.

## Câu hỏi nâng cao cho bé 5–6 tuổi và tên theo vùng miền

- `math_extra.json`: 130 câu **phép tính bằng chữ số** (không đếm hình), số đến 19: `1 + x = 10`, `x + 5 = 9`, `5 − x = 1`, `10 = 1 + x`, `1 + 2 + 3 = x`, `6 + x − 5 = 9`… (loại `EQUATION`, bé chạm số trong hàng đáp án; x ở đầu, giữa hoặc là kết quả; tính từ trái sang phải, không ra số âm hay quá 19). 30 câu hai ẩn (loại `EQUATION_FILL`), ví dụ `1 + x + y = 5`: hiện một dãy số, bé chạm hoặc kéo số vào ô x và ô y; cặp số nào làm phép tính đúng đều được chấp nhận.
- `vietnamese_extra.json`: 30 câu **chữ ghép** (ch, kh, th, nh, tr, ng, gi, ph): nhìn hình chọn chữ ghép, nghe chọn chữ ghép, ghép tiếng. Mini game "Ghép từ" / "Chữ còn thiếu" có thêm từ bắt đầu bằng chữ ghép (chó, khỉ, thỏ, nhà, chanh…). Chữ ghép `ch` và `tr` không bao giờ đứng cạnh nhau trong các lựa chọn (miền Nam đọc giống nhau).
- Thỏ con vượt chướng ngại vật: nhóm 5–6 tuổi chỉ lấy câu độ khó 2–3, không còn câu đếm hình hay cộng trừ bằng hình; các nhóm nhỏ hơn không gặp câu `EQUATION`.
- **Vùng miền** (Phụ huynh → Cách gọi tên đồ vật, mặc định Miền Bắc): `lợn`/`heo`, `quả`/`trái`, `ô`/`dù`, `mũ`/`nón`, `bút`/`viết`, `vở`/`tập`… Chữ cái đầu đổi theo từ (Miền Bắc "lợn" → L, Miền Nam "heo" → H). Bảng tên ở `learning/content/objectNames.ts` (ngân hàng câu hỏi) và `minigames/content/words.ts` (mini game); cần người bản ngữ duyệt.

## Nhà của bé (Dollhouse)

- Ban đầu nhà chỉ có **1 tầng** với 1 phòng lớn (7×6 ô, Phòng ngủ). Mỗi tầng luôn có đúng 1 phòng; thêm tầng sau bằng cách thêm vào `House.floors`. Chạm nút tầng để vào phòng, nút ← để quay lại.
- Trong phòng: thanh công cụ (Tô màu, Nội thất, Trang trí, Bàn & tường, Yêu thích), tab danh mục, thẻ đồ, bảng màu, giấy dán tường/sàn, xoay camera 0/90/180/270°, hoàn tác/làm lại, chụp & chia sẻ ảnh.
- Kéo thả có phản hồi hợp lệ (✓). Kéo đồ vào tường thì đồ trượt sát tường (không đứng im); gặp đồ khác thì trượt dọc theo hoặc dừng ở chỗ hợp lệ gần nhất; đồ treo tường bám tường.
- Đồ chưa mua hiển thị khoá + giá, chạm sẽ gợi ý sang Cửa hàng. Phòng mẫu chỉ dùng đồ bé đã sở hữu.
- Lưu cục bộ trong `kd.house.v1` (localStorage), theo từng bé.
- Lưu ý: mô hình 3D hiện là **procedural stand-in** (dựng bằng code), chưa phải GLB bóng như bản thiết kế; có thể thay bằng GLB sau.

## Điều hướng

- Trang chủ: 📚 Học bài (`/learning`), ✏️ Bài tập (`/exercises`, 10 bài tập theo bộ kit), 🎮 Trò chơi (`/games`).
- Trò chơi là nơi chơi tự do; game đầu tiên là **Trang trí nhà** (`/dollhouse`). Thêm game mới vào `GAMES` trong `src/features/games/GamesHub.tsx`.
- Link cũ `/games/<bài tập>` tự chuyển sang `/exercises/<bài tập>`.

## Tô màu và Tiệm Nail (`src/features/creative`)

- Hai game trong tab Trò chơi: **Tô màu** (`/creative/coloring`, 6 tranh dựng sẵn) và **Tiệm Nail** (`/creative/nails`, 2 bàn tay, 4 dạng móng, 12 màu sơn, 20 hình dán). Album ở `/creative/album`.
- Dùng chung một bộ vẽ theo vùng (`painting/RegionCanvas.tsx`): mỗi vùng là một nhóm SVG riêng có `clipPath` riêng; nét cọ thuộc vùng bắt đầu nét và không bao giờ sang vùng khác; lớp viền luôn nằm trên cùng. Có test cho các điều này.
- Lưu cục bộ (`kd.creative.v1`): bản nháp tự lưu, album theo từng bé. Thưởng 2 xu cho lần hoàn thành đầu tiên của mỗi tranh (và một lần cho Tiệm Nail), qua sổ cái xu hiện có (idempotent).
- Chưa làm so với `docs/CREATIVE_GAMES_ADDON_IMPLEMENTATION_PLAN.md`: Supabase, trang quản trị tải ảnh lên (PNG/JPG/SVG → vùng), RLS, IndexedDB, xuất PNG. Tranh dựng tay thêm bằng cách khai báo trong `data/pages.ts`.

### Chuyển tranh line-art thành tranh tô được

`node scripts/creative/convert-lineart.mjs` (cần ImageMagick) đọc ảnh trong `docs/draw/`, tìm mọi vùng kín được bao bởi nét đen (mỗi vùng là một hình riêng; chỉ vết bẩn dưới 40 px² mới gộp vào vùng bên cạnh), dò đường viền thành SVG path rồi ghi:
- `public/assets/creative/pages/<id>.png`: nét vẽ gốc (nền trong suốt), luôn nằm trên lớp màu;
- `src/features/creative/data/generated/<id>.json`: các vùng (tải khi mở tranh).

Muốn thêm tranh: thêm ảnh vào `docs/draw/`, thêm một dòng vào `JOBS` trong script (và vào `RASTER` trong `data/pages.ts`), chạy lại script. Mỗi ảnh có thể chỉnh (tham số tùy chọn trong `JOBS`): ngưỡng vết bẩn, độ dày nét để bịt khe hở nhỏ, và "vách ngăn" vẽ tay. Mặc định không dùng vách ngăn: hình nào không được nét đen khép kín (ví dụ vây cá voi để hở) thì không được tách riêng.
Nguồn ảnh trong `docs/draw/` có vẻ là ảnh tải từ kho ảnh trực tuyến: cần kiểm tra giấy phép/ghi công trước khi dùng ngoài bản chạy nội bộ.

## Tô tượng (`src/features/creative/statue`)

Game thứ ba trong tab Trò chơi (`/creative/statue`), dựng theo `docs/Tô Tượng/design/image.png` (màn hình thiết kế tự co giãn theo thiết bị). Nền xưởng là 3 ảnh `docs/Tô Tượng/design/image copy 2/3/4.png` (`public/assets/statue-bg/workshop-1..3.webp`), mỗi lần vào game hiện một ảnh khác lần trước, lần lượt xoay vòng; tiêu đề, mascot nhỏ, trang trí hiển thị bằng CSS sprite thẳng từ `Cute Bunny Painting Game Sticker Pack.png`; các nút còn lại cắt từ `image copy.png` (`python3 scripts/statue-ui/cut.py` → `public/assets/statue-ui/`). Ba màn hình: **Tô Tượng 3D** (chọn tượng, bảng màu, cọ, Xóa hết, Chụp ảnh), **Pha màu nước** (chai màu, khay pha, nhỏ giọt, khuấy, lau khay, cốc nước, "Màu đã pha của bé") và **Tác phẩm của bé** (tượng 3D xoay được, chấm điểm 7–10/10, lưu album, tô tượng khác). Tượng luôn được nhìn trọn, không có phóng to.

- **Tượng:** 15 tượng quét 3D ở `docs/Tô Tượng/new_3D` (thỏ, mèo, rồng, mèo bông, mèo bông hồng, mèo hoa, mèo Kitty, cún trắng, gấu trúc tím, khủng long bông, kỳ lân, búp bê băng giá, công chúa, bé trùm mũ, người nhện; thư mục có 21 file vì 6 file là bản sao). Mỗi file gốc ~60 MB, ~2 triệu tam giác, có sẵn UV và texture màu; `scripts/statue-models/prep.mjs` bỏ màu/texture và rút còn ~29 nghìn tam giác (~0,85 MB), giữ nguyên UV của họa sĩ, kết quả ở `public/assets/statues/new/`. Nét cọ được cắt theo từng "đảo" UV (`islands.ts`) nên không lem sang bộ phận khác. Lưu ý giấy phép: có nhân vật mang thương hiệu (Hello Kitty, Spider-Man, Elsa, công chúa…), cần kiểm tra trước khi dùng ngoài bản nội bộ.
- **Bộ nhớ:** lịch sử hoàn tác chỉ giữ các mảnh 128×128 của texture mà nét cọ chạm vào và bị chặn ở 24 MB (cũ nhất bị quên trước); mỗi tượng tải khi cần, ảnh nhỏ dùng chung một renderer, bản đồ đảo UV chỉ dựng khi bắt đầu tô; rời màn thì giải phóng texture/canvas.
- **Cách tô:** bắn tia từ ngón tay vào tượng, lấy `hit.uv` và vẽ chấm mềm vào một texture. Nét cọ bị cắt theo ô của bộ phận nên không lem sang bộ phận khác; nét đi qua đường nối được lặp sang phía bên kia. Bán kính cọ tính theo kích thước thật trên tượng.
- **Cọ:** `brush.ts` (pha màu kiểu trừ màu, nước làm màu nhạt, màu cạn dần, 5 loại cọ: tròn, dẹt, nhỏ, chấm, quạt) có test. Bản nháp lưu trong IndexedDB, màu bé đã pha lưu trong localStorage.
- **Giới hạn:** tượng thỏ 54.120 tam giác (nặng hơn mục tiêu 5–20k của plan), các mảnh không liền khối (như ghi trong MODEL_NOTES), đường viền các bộ phận chồng nhau có thể lộ khi tô sát mép; chưa có bản đồ ướt/khô; dino, kỳ lân, xe chỉ là ô "Sắp có"; nền xưởng là hình vẽ bằng CSS, không phải ảnh 3D như thiết kế; chưa thử trên iPhone/iPad thật.
