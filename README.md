# Sổ ván bi-a bài

Ghi ván bi-a bài cho nhóm bạn: thiết lập luật trước buổi, nhập số lá còn lại, móm, lỗ 10 ăn chung và ăn riêng (đền).
App tự xếp thứ tự ván sau, cho đổi tay khi bằng lá và cộng âm dương số lá cho từng người.
Cùng bộ khung và công nghệ với app Cung đường, giao diện "Bàn bi-a": nỉ xanh, thành bàn gỗ, mỗi người là một viên bi, số ván là một lá bài.

## Luật

Đặt khi tạo buổi, khoá lại khi lưu ván đầu tiên:

- **Số lá chia mỗi người.** Còn nguyên số này khi hết ván là móm (app tự đánh dấu).
- **Người móm đánh** ngay sau người thắng, hoặc cuối cùng.
- **Móm nhân 2.** Móm mất số lá chia; bật nhân 2 thì mất gấp đôi.

Thứ tự ván sau: người thắng (0 lá) → người móm (nếu luật là đánh trước) → còn lại theo số lá tăng dần → người móm (nếu luật là đánh cuối).
Bằng nhau thì giữ thứ tự ván trước, tô cam để cả nhóm tự thỏa thuận rồi đổi tay bằng ↑↓.

Tính lá (N = số người của ván): người thua mất số lá còn lại (móm theo luật trên), người thắng cộng tổng số đó;
mỗi lỗ 10 chung ăn 1 lá của từng người còn lại; mỗi lỗ 10 riêng ăn N lá của người đánh ngay trước
(người đánh số 1 thì người bị ăn là người đánh cuối).

Toàn bộ luật nằm trong `src/lib/bia.ts`, có test ở `src/lib/bia.test.ts`.

## Chạy thử

```
npm install
npm run dev
npx vitest run
```

Không có `.env.local` thì app chạy chế độ "trên máy này" (localStorage). Muốn cả nhóm dùng chung bằng mã mời:

1. Tạo project Firebase, bật **Authentication › Anonymous** và **Firestore**.
2. `cp .env.example .env.local`, điền cấu hình Web app.
3. Hoặc chạy thử không cần project: `VITE_USE_EMULATORS=true` và `npm run emulators`.

## Triển khai

```
npm install -g firebase-tools
firebase login
firebase use --add
npm run deploy
```

## Dữ liệu

Mỗi buổi là một tài liệu `sessions/{mã mời 6 số}` gồm `rules`, `groups[]` (người chơi, các ván: thứ tự và kết quả) và `members[]`.
Mọi thay đổi chạy trong transaction nên hai máy cùng bấm không đè nhau. Luật bảo mật ở `firestore.rules`.
