import { notFound } from "next/navigation";
import { DayLesson } from "@/components/learn/DayLesson";
import { lessonService } from "@/core/container";
import { NotFoundError } from "@/core/errors/AppError";
import { requirePageSession } from "@/core/http/pageAuth";

export const dynamic = "force-dynamic";

export default async function LearnDayPage({
  params,
}: {
  params: Promise<{ track: string; day: string }>;
}) {
  const { track, day } = await params;
  if ((track !== "worker_fast_track" && track !== "thpt_8plus") || !/^[1-9]\d{0,3}$/.test(day)) {
    notFound();
  }
  await requirePageSession(`/learn/${track}/day/${day}`);

  const lesson = await lessonService.getStudyDay(track, Number(day)).catch((error: unknown) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  // key: sang ngày khác thì bắt đầu lại từ bước 1, không giữ đáp án của ngày cũ.
  return <DayLesson key={`${track}-${day}`} lesson={lesson} />;
}
