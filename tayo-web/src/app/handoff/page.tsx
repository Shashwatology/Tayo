import type { Metadata } from "next";
import Handoff from "@/components/handoff/Handoff";

export const metadata: Metadata = {
  title: "Tayo — Your first résumé starts in class",
  description:
    "Follow a student's first résumé from campus project to hiring desk, then build your own source-backed application in Tayo Studio.",
  openGraph: {
    title: "Tayo — The handoff",
    description: "A first résumé, from campus project to hiring desk.",
    images: ["/handoff/assets/opening.webp"],
  },
};

/** The handoff story. It was the homepage until the landing journey took `/`. */
export default function HandoffPage() {
  return <Handoff />;
}
