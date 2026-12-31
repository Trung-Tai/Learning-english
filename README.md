# EngPath — Web Học Tiếng Anh Đi Làm Cấp Tốc & Ôn Thi THPT 8+

Ứng dụng Full-stack **Next.js (App Router)** + **PostgreSQL** + **Docker**, thiết kế theo nguyên lý **SOLID**, xác thực **JWT + OAuth 2.0**, chuẩn **RESTful API**, theo dõi **lượt truy cập & thời gian học**, và giao diện theo phong cách "mực xanh & bút dạ quang trên giấy" (màu và thành phần dùng chung khai báo trong `src/app/globals.css`).

---

## 1. Kiến trúc SOLID (`src/core/`)

- **Single Responsibility (`S`):** Tách rõ tầng `repositories/` (PostgreSQL/File I/O), `services/` (nghiệp vụ), `validators/` (Zod), `auth/` (JWT & OAuth 2.0), `http/` (REST response & auth guard).
- **Open/Closed (`O`):** `OAuthProviderRegistry` + `IOAuthProvider` cho phép mở rộng thêm nhà cung cấp OAuth 2.0 mới (Google, GitHub...) mà không sửa code `AuthService`.
- **Liskov Substitution (`L`) & Interface Segregation (`I`):** Các interface nhỏ gọn tách biệt trong `src/core/interfaces/` (`IUserRepository`, `IProgressRepository`, `IAnalyticsRepository`, `ILessonRepository`, `ITokenService`, `IPasswordHasher`).
- **Dependency Inversion (`D`):** Tầng Service chỉ phụ thuộc vào interfaces và được inject qua [src/core/container.ts](file:///t:/Learing%20english/src/core/container.ts).

---

## 2. Chạy bằng Docker (Khuyên dùng)

```powershell
docker compose up --build -d
```

- Web Next.js: `http://localhost:3311`
- PostgreSQL 16: `localhost:5432` (tự chạy `prisma db push` khi container khởi động)

### Deploy lên Vercel

1. **Database:** trong project trên Vercel mở **Storage** → tạo Postgres (Neon hoặc Prisma Postgres) → **Connect** vào project. Web nhận `DATABASE_URL`, hoặc `ENGPATH_DATABASE_URL` nếu lúc kết nối có đặt tiền tố `ENGPATH`. Địa chỉ `localhost` sẽ bị bỏ qua.
2. **Settings → Environment Variables**, thêm cho môi trường Production:
   - `JWT_SECRET`: chuỗi ngẫu nhiên từ 32 ký tự, tạo riêng cho bản này
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: nếu muốn đăng nhập bằng Google
   - `GEMINI_API_KEY`: nếu muốn bật Chat AI
   - Không thêm `NEXT_PUBLIC_APP_URL`, web tự lấy theo tên miền đang mở.
3. **Google Cloud Console → Credentials**, thêm vào *Authorized redirect URIs*: `https://<tên-miền>/api/v1/auth/oauth/google/callback`
4. **Deployments → Redeploy.** Biến môi trường chỉ có hiệu lực từ lần deploy sau. Bảng trong database được tạo tự động lúc build (`scripts/vercel-build.mjs`).

---

## 3. Chạy phát triển local (không dùng Docker cho Web)

1. Tạo file `.env` từ `.env.example` và cấu hình `DATABASE_URL` trỏ tới PostgreSQL.
2. Cài đặt & khởi tạo schema:
   ```powershell
   npm.cmd install
   npx.cmd prisma generate
   npx.cmd prisma db push
   npm.cmd run dev
   ```

---

## 4. Đăng nhập & tài khoản admin

Phải đăng nhập mới xem được trang chủ và bài học. Khách chỉ mở được `/login` và `/register`; đăng nhập xong sẽ quay lại đúng trang đang muốn mở.

Bản chạy production (kể cả Docker) đặt cookie đăng nhập kèm cờ `Secure`, nên trình duyệt chỉ giữ đăng nhập khi mở qua `http://localhost` hoặc `https://`. Mở bằng địa chỉ IP trong mạng LAN (`http://192.168.x.x:3311`) sẽ không đăng nhập được nếu chưa có HTTPS.

Đăng ký mới luôn tạo tài khoản thường. Để một tài khoản thành admin (xem được mục **Thống kê truy cập** và đồng hồ thời gian học), hãy đăng ký tài khoản đó trên web trước, rồi chạy lệnh sau trên máy có quyền truy cập database (đọc `DATABASE_URL` từ `.env`):

```powershell
npm.cmd run admin grant you@example.com
```

- `npm.cmd run admin revoke you@example.com` — thu hồi quyền admin
- `npm.cmd run admin list` — liệt kê các admin hiện có

Quyền có hiệu lực ngay, chỉ cần tải lại trang. Khi chạy web bằng Docker, vẫn chạy lệnh này từ máy host vì PostgreSQL đã mở cổng `5432` (cần `npm.cmd install` và `npx.cmd prisma generate` một lần).

---

## 5. Lộ trình từng ngày

Trang chủ hiện việc cần học hôm nay; trang `/learn/[track]/day/[n]` dẫn đi từng bước của ngày đó. Các ngày được chia tự động từ nội dung trong `data/` (khoảng 20 phút mỗi ngày, riêng đề thi thử 50 phút), xem `src/core/services/studyPlanner.ts`. Thêm hoặc sửa bài học thì lộ trình tự cập nhật. Ngày đã học lưu theo tài khoản qua `PUT /api/v1/progress/[unitId]` với `completedDay`.

Từ mới chỉ được đánh dấu "đã thuộc" khi người học tự gõ đúng từ đó. Trang `/learn/[track]/review` cho gõ lại các từ đã thuộc, mỗi lượt 10 từ: từ lần trước gõ sai lên trước, rồi tới từ chưa ôn và từ lâu chưa ôn (`GET /api/v1/review?track=`).

---

## 6. Chat AI

Trang `/chat` cho người học trò chuyện tiếng Anh với AI (Gemini). AI trả lời theo trình độ, sửa lỗi từng tin kèm giải thích tiếng Việt, có bản dịch, nói bằng mic và đọc to câu trả lời. Đoạn chat lưu theo tài khoản; khi dài quá 40 tin, phần cũ được tóm tắt lại để AI vẫn nhớ ngữ cảnh.

Điều khoản Gemini API không cho người dưới 18 tuổi dùng, nên người học phải xác nhận đủ 18 tuổi trước khi chat, và chat không hiện trong lộ trình THPT. Ở gói miễn phí, Google có thể dùng nội dung chat để cải thiện sản phẩm; gói trả phí thì không.

Để bật, tạo API key trong [Google AI Studio](https://aistudio.google.com/apikey), điền vào `.env` rồi chạy lại `docker compose up -d web`:

- `GEMINI_API_KEY` — để trống thì trang báo Chat AI chưa được bật
- `GEMINI_MODEL` — mặc định `gemini-3.8-flash`
- `GEMINI_FALLBACK_MODEL` — mặc định `gemini-3.5-flash-lite`, dùng khi bản chính quá 10 giây chưa trả lời, quá tải hoặc hết lượt
- `CHAT_DAILY_LIMIT` — số tin tối đa mỗi người mỗi ngày, mặc định 100

Nói bằng mic dùng tính năng nhận giọng nói có sẵn của Chrome/Edge; âm thanh do dịch vụ của trình duyệt xử lý và mic chỉ bật được qua `http://localhost` hoặc `https://`.

Ngoài trang `/chat`, các trang khác (trừ lộ trình THPT) đều có nút chat nổi ở góc dưới bên phải. Khi mở trong bài học, mỗi tin gửi kèm nội dung đang hiện trên màn hình và câu hoặc từ vừa bấm (`studyContext`, không lưu lại), để AI giải thích đúng chỗ đang học. Phần tử nào có thể hỏi riêng thì gắn `data-study-item`, xem `src/lib/studyFocus.ts`. Mỗi bài có một đoạn chat riêng. Khép khung chat trong lúc chờ thì AI vẫn trả lời tiếp, xong sẽ báo tin chưa đọc trên nút chat.

---

## 7. RESTful API (`/api/v1/...`)

- **Auth & OAuth 2.0:**
  - `POST /api/v1/auth/register` — Đăng ký tài khoản + cấp JWT & Refresh Token
  - `POST /api/v1/auth/login` — Đăng nhập + cấp JWT & Refresh Token
  - `POST /api/v1/auth/refresh` — Cấp lại JWT bằng Refresh Token (rotation)
  - `POST /api/v1/auth/logout` — Thu hồi Refresh Token
  - `GET /api/v1/auth/me` — Thông tin user & scopes từ JWT
  - `GET /api/v1/auth/oauth/[provider]` & `/callback` — OAuth 2.0 Authorization Code (`google`, `github`)
  - `POST /api/v1/oauth/token` — Chuẩn OAuth 2.0 token endpoint (`grant_type=password | refresh_token`)
- **Bài học & Tiến độ:**
  - `GET /api/v1/tracks` — Lấy lộ trình Worker & THPT 8+ (yêu cầu JWT)
  - `GET /api/v1/tracks/[track]/units/[unitId]` — Lấy nội dung chi tiết bài học (yêu cầu JWT)
  - `GET /api/v1/progress`, `POST /api/v1/progress`, `PUT /api/v1/progress/[unitId]` — Lưu tiến độ & lịch sử trả lời (yêu cầu JWT)
- **Chat AI (yêu cầu JWT):**
  - `GET /api/v1/chat/conversations` — Danh sách đoạn chat và trạng thái bật/tắt
  - `GET /api/v1/chat/conversations/[id]?before=` — Tin nhắn của một đoạn chat, `DELETE` để xóa
  - `POST /api/v1/chat/messages` — Gửi tin, nhận câu trả lời và phần sửa lỗi
- **Thống kê truy cập & Thời gian học:**
  - `POST /api/v1/analytics/visit` — Ghi nhận lượt truy cập (`VisitLog`)
  - `POST /api/v1/analytics/session/heartbeat` — Cập nhật thời gian học thực tế (`StudySession`)
  - `GET /api/v1/analytics/summary?days=7` — Tổng hợp lưu lượng truy cập & thời gian sử dụng (chỉ admin)
