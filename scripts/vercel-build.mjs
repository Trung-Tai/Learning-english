// Vercel tự chạy script này thay cho `npm run build` (xem "vercel-build" trong package.json).
// Bản chính thức cần có database và khóa ký phiên đăng nhập, nên thiếu thì dừng ngay với thông báo rõ ràng.
import { spawnSync } from "node:child_process";

const isProduction = process.env.VERCEL_ENV === "production";

const run = (command, env = process.env) => {
  const { status } = spawnSync(command, { stdio: "inherit", shell: true, env });
  if (status !== 0) process.exit(status ?? 1);
};

if (isProduction) {
  const missing = ["DATABASE_URL", "JWT_SECRET"].filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    console.error(`\nThiếu biến môi trường: ${missing.join(", ")}.`);
    console.error("Thêm ở Vercel > Settings > Environment Variables rồi Redeploy. Xem mục Vercel trong README.\n");
    process.exit(1);
  }
}

run("npx prisma generate");
if (isProduction) {
  // Tạo bảng và cột mới. Prisma tự dừng nếu thay đổi làm mất dữ liệu.
  // Neon có thêm địa chỉ kết nối thẳng, hợp với việc đổi cấu trúc bảng hơn địa chỉ qua pooler.
  const directUrl = process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL;
  run("npx prisma db push --skip-generate", { ...process.env, DATABASE_URL: directUrl });
}
run("npx next build");
