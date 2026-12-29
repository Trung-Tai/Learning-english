import { lessonService } from "@/core/container";
import { HomeDashboard } from "@/components/home/HomeDashboard";
import { requirePageSession } from "@/core/http/pageAuth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await requirePageSession("/");

  const tracks = await lessonService.getTracksOverview();
  const workerRoadmap = tracks.find((t) => t.track === "worker_fast_track")?.roadmap ?? {};
  const thptRoadmap = tracks.find((t) => t.track === "thpt_8plus")?.roadmap ?? {};

  return <HomeDashboard workerRoadmap={workerRoadmap} thptRoadmap={thptRoadmap} />;
}
