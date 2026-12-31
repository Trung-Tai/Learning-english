import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { oauthRegistry } from "@/core/container";
import { hasActiveSession } from "@/core/http/pageAuth";
import { safeNextPath } from "@/lib/safeNextPath";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await hasActiveSession()) redirect(next);
  const providers = oauthRegistry
    .listAvailable()
    .filter((p) => p.configured)
    .map((p) => p.name);
  return <LoginForm next={next} providers={providers} oauthFailed={params.error === "oauth"} />;
}
