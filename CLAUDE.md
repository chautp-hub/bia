# Sổ ván bi-a bài

App ghi ván bi-a bài cho nhóm bạn. React + Vite + Tailwind 4 + Firebase (project `biaga-fdf6f`).
Luật tính lá nằm ở `src/lib/bia.ts`, có test ở `src/lib/bia.test.ts`.

## Quy trình khi sửa code

Chủ repo chỉ duyệt và merge PR, không tự chạy lệnh git. Vì vậy mỗi thay đổi:

1. Không bao giờ commit hay push thẳng lên `main`. Merge vào `main` là app tự deploy lên https://bia-ga.web.app (site `bia-ga` trong `firebase.json`).
2. Tạo nhánh mới từ `main` mới nhất: `git switch main; git pull; git switch -c <ten-nhanh>`.
3. Sửa xong phải chạy qua `npx vitest run src` và `npm run build`.
4. Commit, `git push -u origin <ten-nhanh>`, rồi `gh pr create` với tiêu đề và mô tả bằng tiếng Việt: thay đổi gì, đã kiểm tra thế nào.
5. Gửi link PR cho chủ repo. GitHub Actions chạy test và build trên PR; merge xong thì tự deploy.

Trên máy Windows này: git ở `C:\Program Files\Git\cmd\git.exe`, gh ở `C:\Program Files\GitHub CLI\gh.exe`.

## Lệnh

- `npm run dev`: chạy thử (không có `.env.local` thì dùng dữ liệu trên máy, không đụng Firebase).
- `npx vitest run src`: test luật tính lá.
- `npm run test:rules`: test luật bảo mật `firestore.rules` trên trình giả lập (cần Java; máy này chưa có nên để GitHub Actions chạy trên PR).
- `npm run build`: kiểm tra kiểu và build.
