import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Bài học được đọc từ file lúc chạy, nên phải mang theo khi deploy lên Vercel.
  outputFileTracingIncludes: { "/**": ["./data/**/*"] },
};

export default nextConfig;
