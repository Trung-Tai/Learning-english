import { notFound } from "next/navigation";
import { UnitWorkspace } from "@/components/learn/UnitWorkspace";
import { lessonService } from "@/core/container";
import { requirePageSession } from "@/core/http/pageAuth";
import type { UnitPayload } from "@/core/interfaces/lesson";
import type { TrackId } from "@/core/interfaces/types";

export const dynamic = "force-dynamic";

export default async function LearnUnitPage({
  params,
}: {
  params: Promise<{ track: string; unitId: string }>;
}) {
  const { track, unitId } = await params;
  if (track !== "worker_fast_track" && track !== "thpt_8plus") {
    notFound();
  }
  await requirePageSession(`/learn/${track}/${encodeURIComponent(unitId)}`);

  try {
    const unit = (await lessonService.getUnit(track as TrackId, unitId)) as unknown as UnitPayload;
    return <UnitWorkspace unit={unit} />;
  } catch {
    notFound();
  }
}
