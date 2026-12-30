import { HomeDashboard } from "@/components/home/HomeDashboard";
import { lessonService } from "@/core/container";
import { requirePageSession } from "@/core/http/pageAuth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await requirePageSession("/");

  const [worker, thpt] = await Promise.all([
    lessonService.getStudyPlan("worker_fast_track"),
    lessonService.getStudyPlan("thpt_8plus"),
  ]);
  return <HomeDashboard plans={{ worker_fast_track: worker, thpt_8plus: thpt }} />;
}
