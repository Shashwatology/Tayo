import type { Metadata } from "next";
import Studio from "@/components/studio/Studio";
import "./studio.css";
export const metadata: Metadata = {
  title: "Candidate studio · Tayo",
  description:
    "Build a career map, track employer openings and prepare for interviews with evidence from your résumé.",
};
export default function StudioPage() {
  return <Studio />;
}
