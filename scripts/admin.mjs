// Quản lý quyền admin cho tài khoản ĐÃ đăng ký (không tạo tài khoản, không đụng tới mật khẩu).
//
//   npm run admin grant  <email>   Cấp quyền admin
//   npm run admin revoke <email>   Thu hồi quyền admin
//   npm run admin list             Liệt kê các admin hiện có
//
// Script đọc DATABASE_URL từ biến môi trường hoặc file .env, nên chỉ người có quyền
// truy cập database mới chạy được.

import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile();
} catch {
  // Không có file .env: dùng biến môi trường sẵn có.
}

const USAGE = `Cách dùng:
  npm run admin grant  <email>   Cấp quyền admin cho tài khoản đã đăng ký
  npm run admin revoke <email>   Thu hồi quyền admin
  npm run admin list             Liệt kê các admin hiện có`;

const [command, emailArg] = process.argv.slice(2);
const prisma = new PrismaClient();

async function findUser(email) {
  return prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
}

async function setRole(email, role) {
  const user = await findUser(email);
  if (!user) {
    console.error(`Không tìm thấy tài khoản '${email}'. Hãy đăng ký tài khoản này trên web (/register) trước.`);
    return 1;
  }
  if (user.role === role) {
    console.log(`${user.email} đã là ${role} từ trước, không cần thay đổi.`);
    return 0;
  }
  await prisma.user.update({ where: { id: user.id }, data: { role } });
  console.log(
    role === "ADMIN"
      ? `Đã cấp quyền admin cho ${user.email}. Tải lại trang web là thấy mục Thống kê truy cập.`
      : `Đã thu hồi quyền admin của ${user.email}.`
  );
  return 0;
}

async function listAdmins() {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { email: true, name: true, createdAt: true },
  });
  if (admins.length === 0) {
    console.log("Chưa có tài khoản admin nào.");
    return 0;
  }
  console.log(`Có ${admins.length} tài khoản admin:`);
  for (const a of admins) {
    console.log(` - ${a.email} (${a.name}, tạo ngày ${a.createdAt.toISOString().slice(0, 10)})`);
  }
  return 0;
}

async function main() {
  if (command === "list") return listAdmins();
  if (command === "grant" || command === "revoke") {
    const email = emailArg?.trim();
    if (!email || !email.includes("@")) {
      console.error(`Thiếu email hợp lệ.\n\n${USAGE}`);
      return 1;
    }
    return setRole(email, command === "grant" ? "ADMIN" : "USER");
  }
  console.error(USAGE);
  return 1;
}

main()
  .catch((error) => {
    console.error("Không thực hiện được. Kiểm tra DATABASE_URL và kết nối PostgreSQL.");
    console.error(error instanceof Error ? error.message : error);
    return 1;
  })
  .then(async (code) => {
    await prisma.$disconnect();
    process.exit(code);
  });
