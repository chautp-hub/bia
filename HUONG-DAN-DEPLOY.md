# Đưa app lên mạng

Repo: https://github.com/chautp-hub/bia
Làm một lần. Sau đó mỗi lần đẩy code lên, GitHub tự đưa app lên Firebase (file `.github/workflows/deploy.yml`).

## A. Trên Firebase (console.firebase.google.com)

1. **Thêm project**, đặt tên `bia`.
2. Menu trái **Authentication** › Bắt đầu › **Anonymous** › Bật › Lưu.
3. Menu trái **Firestore Database** › Tạo › chọn Singapore (`asia-southeast1`) › chế độ production.
4. Menu trái **Hosting** › Bắt đầu › bấm Tiếp đến hết (không cần gõ lệnh nào trong đó).
5. Bánh răng › **Project settings** › kéo xuống "Your apps" › bấm `</>` › đặt tên `bia` › Đăng ký.
   Chép 4 dòng `apiKey`, `authDomain`, `projectId`, `appId` vào `.env.production`, và `projectId` vào `.firebaserc`.
6. Vẫn trong Project settings › tab **Service accounts** › **Generate new private key** › tải file `.json` về.

## B. Trên GitHub

7. Repo `bia` › **Settings** › **Secrets and variables** › **Actions** › **New repository secret**
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Secret: mở file `.json` ở bước 6 bằng Notepad, chép hết, dán vào › Add secret.
   - Xong thì xoá file `.json`.

## C. Đẩy code

```powershell
git init
git add .
git commit -m "Sổ ván bi-a bài"
git branch -M main
git remote add origin https://github.com/chautp-hub/bia.git
git push -u origin main
```

Vào tab **Actions** của repo, đợi 2 đến 3 phút hiện dấu xanh. App ở https://nhomgabia.web.app (đặt trong `firebase.json`, mục `hosting.site`).

Lần sau sửa code: `git add .`, `git commit -m "..."`, `git push` là tự lên.
