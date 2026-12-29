import { requirePageSession } from "@/core/http/pageAuth";

export const dynamic = "force-dynamic";

export default async function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession("/analytics");
  return children;
}
