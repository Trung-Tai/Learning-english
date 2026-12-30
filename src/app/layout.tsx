import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { TelemetryTracker } from "@/components/analytics/TelemetryTracker";
import { TutorDock } from "@/components/chat/TutorDock";
import { Navbar } from "@/components/layout/Navbar";
import { AppProvider } from "@/components/providers/AppContext";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam",
});

export const metadata: Metadata = {
  title: "EngPath — Học Tiếng Anh Đi Làm Cấp Tốc & Ôn Thi THPT 8+",
  description:
    "Nền tảng học tiếng Anh thực dụng cho người đi làm mất gốc và luyện thi THPT Quốc gia 8+ theo chuẩn GDPT 2018.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="min-h-screen antialiased">
        <AppProvider>
          <TelemetryTracker />
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
          <TutorDock />
        </AppProvider>
      </body>
    </html>
  );
}
