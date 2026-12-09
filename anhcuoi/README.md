# 💍 Ảnh Cưới — Trình chiếu ảnh từ Google Drive

Trang web: https://nguyentai219.github.io/anhcuoi/ · App Android: [`android/release/AnhCuoi.apk`](android/release/AnhCuoi.apk)

- **Tự quét khi mở**: đọc các thư mục gốc trong `config.json` (và thư mục thêm trong ⚙ Cài đặt), quét mọi thư mục con.
  - App Android: đọc thẳng Google Drive mỗi lần mở (không cần khoá API).
  - Trình duyệt: dùng `data/index.json` do GitHub Action `.github/workflows/anh-cuoi-quet-drive.yml` quét 30 phút/lần
    (trình duyệt bị chặn đọc thẳng Drive). Thêm thư mục gốc mới (VD "Đám cưới") → thêm đường liên kết vào `config.json`.
  - Thư mục Drive phải chia sẻ **"Bất kỳ ai có đường liên kết"**.
- Chọn trình chiếu **tất cả**, **thư mục gốc** hoặc **thư mục con**; thoát giữa chừng → lần sau mở lại hỏi **Xem tiếp / Chọn lại**.
- Hiệu ứng thu phóng chậm vào vùng chứa **mọi khuôn mặt** (dò bằng face-api SSD MobileNet chạy trên máy trong luồng riêng `face-worker.js` + WebAssembly, `lib/`), mọi khuôn mặt luôn nằm trọn trong màn hình.
- Tự nhận biết thiết bị (điện thoại / máy tính / TV) để đổi giao diện và cách điều khiển.
- Dữ liệu trên máy dùng khoá có tiền tố `anhcuoi_`; cache Service Worker tiền tố `anh-cuoi-`; chỉ xử lý request trong `/anhcuoi/`.

## App Android (`android/`)

WebView toàn màn hình mở trang web trên (sửa web không cần build lại APK) + cầu nối `AnhCuoiApp.fetchText` chỉ cho đọc
`drive.google.com/embeddedfolderview`. Build: `KEYSTORE=anhcuoi.keystore KS_PASS=... android/build.sh`, chép
`android/build/AnhCuoi.apk` vào `android/release/`. Khoá ký `anhcuoi.keystore` do người dùng giữ — **không đưa lên GitHub**;
mỗi lần build lại tăng `versionCode`/`versionName` trong `AndroidManifest.xml`.

## Lịch sử phiên bản

| Phiên bản | Ngày | Thay đổi |
|-----------|------|----------|
| **1.1.3** | 2026-12-09 | 🚀 **Hết giật khi thu phóng** (rõ nhất trên máy tính): dò khuôn mặt chuyển sang luồng riêng (`face-worker.js`, WebAssembly) thay vì chạy trên luồng chính bằng card đồ hoạ; không dò trong lúc chuyển cảnh. Đo thử 30 giây trình chiếu: luồng chính bị khoá từ 15,8 giây (lâu nhất 5,9 giây liền) → 0; dò 1 ảnh ~0,4 giây |
| **1.1.2** | 2026-12-08 | ♻️ Tác vụ quét Drive tự giữ cho mình luôn chạy: 45 ngày không có thay đổi thì ghi `data/keepalive.txt` (GitHub tắt tác vụ chạy theo lịch nếu repo công khai 60 ngày không đổi) |
| **1.1.1** | 2026-12-08 | 🔗 Đổi địa chỉ ngắn, dễ gõ: **nguyentai219.github.io/anhcuoi/** (địa chỉ cũ `/AnhCuoi/` tự chuyển sang); APK 1.1.1 mở địa chỉ mới |
| **1.1.0** | 2026-12-08 | 📺 Tự nhận biết thiết bị: **TV** (giao diện chữ to, điều khiển bằng remote: ◀▶ chuyển ảnh, OK dừng/chạy, Back thoát), **máy tính / màn hình ngang** (thư mục con thành lưới thẻ có ảnh bìa, rê chuột hiện nút, nhấp đúp toàn màn hình, phím ←→ Space F Esc); ảnh bìa mỗi thư mục; tự chờ rồi thử lại khi mạng yếu/Google giới hạn; APK 1.1.0 cài được trên Android TV (hiện ở màn hình chính TV) |
| **1.0.0** | 2026-12-08 | Bản đầu tiên: quét Drive tự động, chọn thư mục, xem tiếp, thu phóng theo khuôn mặt, app Android 1.0.0 |
