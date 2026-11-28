import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// The pages meant to be found. The studio is a workspace and InterviewShield asks not to be indexed.
const pages = ["/", "/handoff", "/sample-resume", "/plans"];

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  return pages.map((path) => ({ url: origin + path, changeFrequency: "weekly" }));
}
