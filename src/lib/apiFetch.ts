let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  // Refresh token chỉ dùng được một lần, nên các request cùng lúc phải dùng chung một lần gia hạn.
  refreshing ??= fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include" })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Gọi API kèm cookie đăng nhập; nếu access token vừa hết hạn thì gia hạn rồi gọi lại một lần. */
export async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const options: RequestInit = { ...init, credentials: "include" };
  const res = await fetch(url, options);
  if (res.status !== 401) return res;
  await refreshSession();
  // Gọi lại cả khi gia hạn thất bại: có thể một tab khác vừa gia hạn xong và đã đặt cookie mới.
  return fetch(url, options);
}
