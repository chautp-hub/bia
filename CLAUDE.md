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

## Nguyên tắc viết code

Áp dụng mỗi khi viết, sửa hoặc review code. Việc nhỏ, rõ ràng thì làm luôn, không cần máy móc.

1. **Nghĩ trước khi code.** Nói rõ giả định. Yêu cầu hiểu được nhiều cách thì nêu ra, không tự chọn trong im lặng. Có cách đơn giản hơn thì nói. Chưa rõ thì dừng lại hỏi.
2. **Đơn giản trước.** Viết ít code nhất đủ giải quyết việc được giao. Không thêm tính năng, tùy chọn hay lớp trừu tượng không ai yêu cầu. Không xử lý lỗi cho tình huống không thể xảy ra.
3. **Sửa đúng chỗ.** Mỗi dòng thay đổi phải phục vụ trực tiếp yêu cầu. Không tiện tay sửa code, comment hay định dạng xung quanh; theo phong cách sẵn có. Dọn import, biến, hàm bị thừa do chính thay đổi của mình; code chết có từ trước thì báo, không tự xóa.
4. **Làm theo mục tiêu kiểm chứng được.** Đặt tiêu chí hoàn thành trước rồi làm đến khi đạt. Sửa lỗi thì viết test tái hiện lỗi trước nếu viết được. Việc nhiều bước thì nêu kế hoạch ngắn, mỗi bước kèm cách kiểm tra.

Tóm lược từ [andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) (giấy phép MIT).

## Bản đồ code (Floorplan)

Phần gốc của bản đồ nằm ở `.claude/floorplan/` (cấu trúc và mô tả từng file), skill nằm ở `.claude/skills/floorplan/` (chép nguyên từ nguồn, không sửa tay), để session trên cloud cũng dùng được. Thư mục `floorplan/` là bản dựng ra, không đưa lên git.

Khi cần biết "cái này nằm ở đâu", "sửa chỗ này ảnh hưởng gì", tra bản đồ trước rồi đọc code để xác nhận (bản đồ có thể cũ hơn code).

- Chưa có thư mục `floorplan/` thì dựng một lần:
  `mkdir -p floorplan && cp -r .claude/floorplan/. floorplan/ && node .claude/skills/floorplan/scripts/scan.mjs . && node .claude/skills/floorplan/scripts/build.mjs .`
- Tra: `node floorplan/query.mjs find "<từ khoá>"`, `show <đường dẫn file>`, `path <từ> <đến>`, `overview`.
- Cập nhật khi chủ repo yêu cầu: chạy `/floorplan`, rồi chép `floorplan/architecture.json` và `floorplan/descriptions/` về lại `.claude/floorplan/` và mở PR như mọi thay đổi khác. Giữ `.claude/**` trong `ignore` của `architecture.json`.


## Bộ skill Replica (dựng app theo app mẫu)

`.claude/skills/replica-*` là 11 skill của [replica-skill](https://github.com/Jakeschincariol/replica-skill) (MIT, commit 77c9436). Chỉ chép tính năng và luồng dùng của app mẫu, không chép code, logo, chữ hay nội dung của họ. Chạy theo thứ tự, mỗi bước đọc kết quả bước trước trong thư mục `replica/`:

`/replica-recon` → `/replica-architect` → `/replica-design` → `/replica-build` → `/replica-backend` → `/replica-test` → `/replica-diff` → `/replica-entrepreneur` → `/replica-brand` → `/replica-launch` → `/replica-deploy`

Repo này đã có quy trình riêng (PR, deploy khi merge), nên `/replica-deploy` và mọi bước đổi database, đăng nhập hay thanh toán đều phải hỏi chủ app trước.
