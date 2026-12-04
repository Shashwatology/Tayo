import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Studio from "@/components/studio/Studio";
import { loginPath, pathWithQuery, studioRequiresAccount } from "@/lib/account/gate";
import { sessionAccount } from "@/lib/account/session";
import { mailSettings, reminderMinutes } from "@/lib/mail/settings";
import { claudeAvailability } from "@/lib/ai/claude";
import { studioRole } from "@/lib/account/access";
import "./studio.css";
export const metadata: Metadata = {
  title: "Candidate studio · Tayo",
  description:
    "Build a career map, track employer openings and prepare for interviews with evidence from your résumé.",
};
type Query = Record<string, string | string[] | undefined>;
export default async function StudioPage({ searchParams }: { searchParams: Promise<Query> }) {
  // Decided per request, never at build time: the deployment's sign-in setup and the visitor's session.
  await connection();
  const mail = { on: mailSettings() !== null, minutes: reminderMinutes() };
  if (!studioRequiresAccount()) return <Studio account={null} mail={mail} />;
  const account = await sessionAccount();
  if (!account) redirect(loginPath(pathWithQuery("/studio", await searchParams)));
  const operator = studioRole(account.uid, process.env) !== "student";
  return <Studio account={account.uid} mail={mail} operator={operator} claudeProblem={await claudeAvailability(account.uid)} />;
}
