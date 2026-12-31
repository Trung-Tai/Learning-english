// Vercel tự chạy script này thay cho `npm run build` (xem "vercel-build" trong package.json).
// Bản chính thức cần có database và khóa ký phiên đăng nhập, nên thiếu thì dừng ngay với thông báo rõ ràng.
import { spawnSync } from "node:child_process";
import { resolveDatabaseUrl } from "../src/core/config/databaseUrl.mjs";

const isProduction = process.env.VERCEL_ENV === "production";

const run = (command, env = process.env) => {
  const { status } = spawnSync(command, { stdio: "inherit", shell: true, env });
  if (status !== 0) process.exit(status ?? 1);
};

const databaseUrl = resolveDatabaseUrl();

const stop = (message) => {
  console.error(`\n${message}`);
  console.error("Sửa ở Vercel > Settings > Environment Variables rồi Redeploy. Xem mục Vercel trong README.\n");
  process.exit(1);
};

if (isProduction) {
  if (!databaseUrl) stop("Chưa có database dùng được: DATABASE_URL đang trống hoặc trỏ tới localhost.");
  if (!process.env.JWT_SECRET?.trim()) stop("Thiếu biến môi trường JWT_SECRET.");
}

run("npx prisma generate");
if (isProduction) {
  // Tạo bảng và cột mới. Prisma tự dừng nếu thay đổi làm mất dữ liệu.
  // Neon có thêm địa chỉ kết nối thẳng, hợp với việc đổi cấu trúc bảng hơn địa chỉ qua pooler.
  const directUrl = process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl;
  run("npx prisma db push --skip-generate", { ...process.env, DATABASE_URL: directUrl });
}
run("npx next build");
