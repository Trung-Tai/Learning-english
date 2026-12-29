import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { hasActiveSession } from "@/core/http/pageAuth";
import { safeNextPath } from "@/lib/safeNextPath";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNextPath((await searchParams).next);
  if (await hasActiveSession()) redirect(next);
  return <LoginForm next={next} />;
}
