# Hướng dẫn sử dụng & tùy chỉnh web "Giáng Sinh Cho Bé Ỉn" 🎄❄️

## 1. Cách mở web trên máy tính (chỉ cần nhấp đúp!)
- Anh chỉ cần nhấp đúp vào file **`chay_web.bat`** trong thư mục `Giáng sinh cho bé ỉn`.
- Trình duyệt sẽ tự động mở tại địa chỉ `http://localhost:8000`.
- *(Không cần cài thêm phần mềm nào vì máy anh đã có sẵn Python).*

---

## 2. Cách đổi mật mã, lời thoại và lời chúc Giáng Sinh
Mở file **`config.js`** bằng Notepad (hoặc VS Code):
- **Đổi mật mã 4 số** (mặc định là `2512`): tìm dòng `code: "2512"` và sửa thành 4 số bất kỳ (ví dụ ngày sinh nhật bé ỉn).
- **Sửa câu thoại dẫn đường ở Trang 1**: tìm mục `companionLines`.
- **Sửa câu thoại của Người tuyết ở Trang 2**: tìm mục `snowmanMessages`.
- **Sửa thư chúc chạy chữ (Hộp quà 1) & 3 hộp quà kỷ niệm**: tìm mục `gifts`.

---

## 3. Cách thay bằng ảnh thật của anh & bé ỉn
1. Chép ảnh của anh và bé ỉn (`.jpg`, `.png`, `.webp`) vào thư mục **`assets/photos/`**.
2. Mở **`config.js`** và sửa đường dẫn tương ứng:
   - `passcode.photo`: ảnh đứng cạnh bàn phím mật mã
   - `pathPhotos`: 5 ảnh dọc con đường tuyết ở Trang 1
   - `treePhotos`: 6 ảnh treo trên cây thông ở Trang 2
   - `gifts`: 3 ảnh mở ra từ hộp quà kỷ niệm 2, 3, 4

---

## 4. Cách thay nhạc nền riêng (tùy chọn)
- Hiện web đã có sẵn nhạc hộp Giáng Sinh nhẹ nhàng tự phát.
- Nếu muốn dùng bài hát riêng (ví dụ file `.mp3` bài hát kỷ niệm), anh chỉ cần chép vào thư mục **`assets/music/`** và đặt tên đúng là **`bgm.mp3`**.

---

## 5. Cách gửi link online cho bé ỉn mở trên điện thoại / máy tính
1. Vào trang **https://app.netlify.com/drop** (hoặc Vercel / GitHub Pages).
2. Kéo thả **cả thư mục `Giáng sinh cho bé ỉn`** vào ô upload trên trình duyệt.
3. Sau vài giây sẽ có ngay 1 đường link miễn phí để gửi tặng bé ỉn!
