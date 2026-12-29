import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { hasActiveSession } from "@/core/http/pageAuth";
import { safeNextPath } from "@/lib/safeNextPath";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNextPath((await searchParams).next);
  if (await hasActiveSession()) redirect(next);
  return <RegisterForm next={next} />;
}
