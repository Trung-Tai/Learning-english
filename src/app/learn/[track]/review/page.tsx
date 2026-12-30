import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewSession } from "@/components/learn/ReviewSession";
import { requirePageSession } from "@/core/http/pageAuth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ôn từ đã thuộc — EngPath" };

export default async function ReviewPage({ params }: { params: Promise<{ track: string }> }) {
  const { track } = await params;
  if (track !== "worker_fast_track" && track !== "thpt_8plus") notFound();
  await requirePageSession(`/learn/${track}/review`);
  return <ReviewSession track={track} />;
}
