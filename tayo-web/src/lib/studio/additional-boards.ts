import { boards, safeUrl, type Board, type Job } from "./model";
import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";

type AshbyPosting = {
  title: string;
  jobUrl: string;
  location?: string;
  descriptionPlain?: string;
  isListed?: boolean;
  department?: string;
  team?: string;
};
/**
 * An opening as its source lists it, with the department, team or category the source files it under.
 * `employer` is given where the source lists work from many companies and the listing names its own.
 */
export type Listed = { job: Job; department: string; employer?: string };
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

// The feed is parsed with its entities left as they are, so they are turned back here: once for the feed
// itself, and for a description a second time after its tags are gone, because it is a page written into the feed.
const unescaped = (text: string) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&");
const feedLine = (value: unknown) =>
  typeof value === "string" ? unescaped(value).replace(/\s+/g, " ").trim().slice(0, 500) : "";
const feedText = (value: unknown) =>
  typeof value === "string"
    ? unescaped(unescaped(value).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 10000)
    : "";

/**
 * Every opening a marketplace, a feed or an Ashby board lists now, each with the text its list carries.
 * null when the source says it has no such board. Throws when the source cannot be read.
 */
export async function additionalList(board: Board): Promise<Listed[] | null> {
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
    type Item = { title: string; link: string; region?: string; description?: string; category?: string; skills?: string };
    const items: Item[] = [].concat(channel.item || []);
    return items.filter(row => typeof row.title === "string" && /^https:\/\/weworkremotely\.com\//.test(row.link)).map(row => ({
      job: {
        id: "wwr/" + createHash("sha256").update(row.link).digest("hex").slice(0, 24),
        role: feedLine(row.title), company: source.name, location: feedLine(row.region) || "Remote", url: row.link,
        description: feedText(row.description),
      },
      // The feed files each listing under a category and gives the employer's own list of skills.
      department: [feedLine(row.category), feedLine(row.skills)].filter(Boolean).join(" · "),
      // A listing's title starts with its employer's name: "GitLab: Customer Success Architect".
      employer: /^([^:]{2,60}):\s/.exec(feedLine(row.title))?.[1].trim(),
    }));
  }
  if (source.type === "freelancer") {
    const data = await read("https://www.freelancer.com/api/projects/0.1/projects/active/?limit=100&compact=true");
    if (!data || data.status !== "success") return null;
    return (data.result.projects as Project[]).map(row => ({ job: projectJob(row), department: "" }));
  }
  const data = await read("https://api.ashbyhq.com/posting-api/job-board/" + source.slug);
  if (!data) return null;
  return (data.jobs as AshbyPosting[]).filter(row => row.isListed !== false && safeUrl(row.jobUrl)).map(row => {
    const postingId = new URL(row.jobUrl).pathname.split("/").filter(Boolean).pop();
    return {
      job: { id: board + "/" + postingId, role: row.title, url: row.jobUrl, company: source.name,
        location: row.location || "", description: (row.descriptionPlain || "").slice(0, 10000) },
      department: [row.department, row.team].filter((name, at, all) => typeof name === "string" && name && all.indexOf(name) === at).join(" · "),
    };
  });
}

export async function additionalBoard(board: Board, id: string | null) {
  const source = boards[board];
  if (source.type === "freelancer" && id) {
    if (!/^\d+$/.test(id)) return Response.json({ error: "Invalid project." }, { status: 400 });
    const data = await read("https://www.freelancer.com/api/projects/0.1/projects/" + id + "/?full_description=true");
    if (!data || data.status !== "success") return Response.json({ error: "Project unavailable." }, { status: 404 });
    return Response.json({ job: projectJob(data.result as Project) });
  }
  const listed = await additionalList(board);
  if (!listed)
    return Response.json({ error: source.type === "freelancer" ? "Project unavailable." : "Board unavailable." }, { status: 404 });
  if (id) {
    const found = listed.find(({ job }) => job.id === board + "/" + id);
    return found
      ? Response.json({ job: found.job })
      : Response.json({ error: source.type === "rss" ? "Posting has left the feed." : "Posting has closed." }, { status: 404 });
  }
  return Response.json({ jobs: listed.map(({ job }) => ({ ...job, description: "" })) });
}
