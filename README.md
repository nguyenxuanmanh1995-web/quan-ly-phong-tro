# Quản lý nhà trọ

## Chạy thử
`npm install` rồi `npm run dev`. Kiểm tra lỗi trước khi đưa lên mạng: `npm run build`.

## 1. Firebase (miễn phí)
1. Vào https://console.firebase.google.com, bấm tạo project (tắt Google Analytics cũng được).
2. Authentication > Get started > Sign-in method > bật Email/Password.
3. Authentication > Users > Add user: tạo email và mật khẩu của chủ trọ.
4. Authentication > Settings > User actions: bỏ chọn "Enable create (sign-up)".
5. Firestore Database > Create database > Production mode, chọn vùng asia-southeast1.
6. Thẻ Rules: xóa hết, dán nội dung file `firestore.rules`, bấm Publish.
7. Project settings > Your apps > biểu tượng web `</>`: đăng ký app, lấy apiKey, authDomain, projectId, appId.
8. Muốn thử trên máy: chép `.env.example` thành `.env`, điền 4 giá trị, chạy lại `npm run dev`.

## 2. Đưa lên GitHub Pages
1. Cài GitHub Desktop (https://desktop.github.com), đăng nhập.
2. File > Add local repository > chọn thư mục này > "create a repository" > Create.
3. Publish repository. Kiểm tra nhánh tên là `main`.
4. Trên github.com, mở repo: Settings > Secrets and variables > Actions > New repository secret. Thêm 4 secret trùng tên trong `.env.example`.
5. Settings > Pages > Source: chọn "GitHub Actions".
6. Actions > Deploy > Run workflow. Chờ dấu tích xanh, địa chỉ app hiện ở Settings > Pages.
7. Firebase > Authentication > Settings > Authorized domains: thêm `<tên-tài-khoản>.github.io`.

Lưu ý: tài khoản GitHub Free chỉ bật được Pages cho repo **Public**. Repo Private cần gói trả phí, và trang web đã đăng vẫn ai có link cũng mở được.

## 3. Cài ra màn hình điện thoại
- iPhone: mở link bằng **Safari** > nút Chia sẻ > Thêm vào MH chính.
- Android: mở link bằng **Chrome** > menu 3 chấm > Cài đặt ứng dụng (hoặc Thêm vào MH chính).

Sau khi cài: mở app, vào Cài đặt, đăng nhập, bấm "Tải dữ liệu từ mây", rồi nhập Gemini API Key (key không đồng bộ).
