/** Chỉ chấp nhận đường dẫn nội bộ, để ?next=... không đưa người dùng sang trang ngoài sau khi đăng nhập. */
export function safeNextPath(next: string | string[] | undefined): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  try {
    const base = "http://internal.invalid";
    const url = new URL(next, base);
    const path = `${url.pathname}${url.search}`;
    if (url.origin !== base || path.startsWith("//")) return "/";
    return path;
  } catch {
    return "/";
  }
}
