import type { Metadata } from "next";
import ShieldRoom from "./shield-room";
export const metadata: Metadata = {
  title: "InterviewShield | Tayo",
  description:
    "Run a consent-based interview session, ask follow-up questions and share a reviewable record.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Shield() {
  return <ShieldRoom />;
}
