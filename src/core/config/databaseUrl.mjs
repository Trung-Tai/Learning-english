// File .mjs để cả web lẫn scripts/vercel-build.mjs dùng chung một cách chọn database.

// Vercel đặt tiền tố riêng cho biến của database đã kết nối, nên cần tìm ở cả tên có tiền tố.
const CANDIDATES = ["DATABASE_URL", "ENGPATH_DATABASE_URL", "ENGPATH_POSTGRES_URL"];

// Mỗi máy chủ Vercel giữ ít kết nối thôi, vì nhiều máy cùng chia nhau giới hạn của database.
const CONNECTIONS_PER_INSTANCE = 3;

/** @param {string} url */
export function isLocalUrl(url) {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Địa chỉ database để kết nối. Trên Vercel thì bỏ qua địa chỉ localhost, thường do chép nguyên
 * file .env lên, và dùng database đã kết nối với project.
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | undefined}
 */
export function resolveDatabaseUrl(env = process.env) {
  if (!env.VERCEL) return env.DATABASE_URL;

  const url = CANDIDATES.map((name) => env[name]?.trim()).find(
    (value) => value && /^postgres(ql)?:\/\//.test(value) && !isLocalUrl(value)
  );
  if (!url || url.includes("connection_limit=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}connection_limit=${CONNECTIONS_PER_INSTANCE}`;
}
