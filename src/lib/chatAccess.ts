/** Chat AI chỉ dành cho người từ 18 tuổi, nên không hiện trong các trang của lộ trình THPT. */
export const isChatHidden = (pathname: string) => pathname.startsWith("/learn/thpt_8plus");
