import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginView from "@/components/account/LoginView";
import { safeNext, signInConfigured, studioRequiresAccount } from "@/lib/account/gate";
import { sessionAccount } from "@/lib/account/session";
import { mailSettings } from "@/lib/mail/settings";

export const metadata: Metadata = { title: "Sign in | Tayo" };

export default async function LoginPage({searchParams}: {searchParams: Promise<{next?: string | string[]}>}) {
  const next = safeNext((await searchParams).next);
  if (await sessionAccount()) redirect(next);
  const gated = studioRequiresAccount();
  const configured = signInConfigured();
  return <LoginView next={next} gated={gated} configured={configured} mail={configured && mailSettings() !== null} />;
}
