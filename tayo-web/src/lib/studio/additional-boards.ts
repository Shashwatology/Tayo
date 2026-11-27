import { boards, safeUrl, type Board, type Job } from "./model";
import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";

type AshbyPosting = {
  title: string;
  jobUrl: string;
  location?: string;
  descriptionPlain?: string;
  isListed?: boolean;
};
type Project = {
  id: number;
  title: string;
  seo_url: string;
  description?: string;
  preview_description?: string;
};

async function read(url: string) {
  const response = await fetch(url, {
    next: { revalidate: 300 }, signal: AbortSignal.timeout(10000),
    redirect: "error", headers: { Accept: "application/json", "User-Agent": "Tayo-Career-Studio/1.0" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Source unavailable");
  return response.json();
}

function projectJob(row: Project): Job {
  return {
    id: "freelancer/" + row.id, role: row.title, company: "Freelancer marketplace",
    location: "", description: (row.description || row.preview_description || "").slice(0, 10000),
    url: safeUrl("https://www.freelancer.com/projects/" + row.seo_url),
  };
}

export async function additionalBoard(board: Board, id: string | null) {
  const source = boards[board];
  if (source.type === "rss") {
    const res = await fetch("https://weworkremotely.com/remote-jobs.rss", {
      next: { revalidate: 900 }, signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": "Tayo-Career-Studio/1.0", Accept: "application/rss+xml, application/xml" },
    });
    if (!res.ok) throw new Error("We Work Remotely feed unavailable");
    const xml = await res.text();
    if (xml.length > 8000000) throw new Error("Feed exceeded expected size");
    const channel = new XMLParser({ processEntities: false, parseTagValue: false }).parse(xml)?.rss?.channel;
    if (!channel) throw new Error("Invalid feed");
    type Item = { title: string; link: string; region?: string; description?: string };
    const items: Item[] = [].concat(channel.item || []);
    const jobs: Job[] = items.filter(row => typeof row.title === "string" && /^https:\/\/weworkremotely\.com\//.test(row.link)).map(row => ({
      id: "wwr/" + createHash("sha256").update(row.link).digest("hex").slice(0, 24),
      role: row.title, company: source.name, location: row.region || "Remote", url: row.link,
      description: (row.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").slice(0, 10000),
    }));
    if (id) {
      const job = jobs.find(row => row.id === board + "/" + id);
      return job ? Response.json({ job }) : Response.json({ error: "Posting has left the feed." }, { status: 404 });
    }
    return Response.json({ jobs: jobs.map(row => ({ ...row, description: "" })) });
  }
  if (source.type === "freelancer") {
    if (id && !/^\d+$/.test(id)) return Response.json({ error: "Invalid project." }, { status: 400 });
    const path = id ? id + "/?full_description=true" : "active/?limit=100&compact=true";
    const data = await read("https://www.freelancer.com/api/projects/0.1/projects/" + path);
    if (!data || data.status !== "success") return Response.json({ error: "Project unavailable." }, { status: 404 });
    if (id) return Response.json({ job: projectJob(data.result as Project) });
    const jobs = (data.result.projects as Project[]).map(projectJob).map(row => ({ ...row, description: "" }));
    return Response.json({ jobs });
  }
  const data = await read("https://api.ashbyhq.com/posting-api/job-board/" + source.slug);
  if (!data) return Response.json({ error: "Board unavailable." }, { status: 404 });
  const jobs: Job[] = (data.jobs as AshbyPosting[]).filter(row => row.isListed !== false && safeUrl(row.jobUrl)).map(row => {
    const postingId = new URL(row.jobUrl).pathname.split("/").filter(Boolean).pop();
    return { id: board + "/" + postingId, role: row.title, url: row.jobUrl, company: source.name,
      location: row.location || "", description: (row.descriptionPlain || "").slice(0, 10000) };
  });
  if (id) {
    const job = jobs.find(row => row.id === board + "/" + id);
    return job ? Response.json({ job }) : Response.json({ error: "Posting has closed." }, { status: 404 });
  }
  return Response.json({ jobs: jobs.map(row => ({ ...row, description: "" })) });
}
