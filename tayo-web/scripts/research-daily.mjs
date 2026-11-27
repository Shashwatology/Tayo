import { writeFile } from "node:fs/promises";
import { boards } from "../src/lib/studio/model.ts";

const base = new URL(process.env.TAYO_RESEARCH_BASE || "http://127.0.0.1:3322");
const keys = Object.keys(boards);
const sources = [];
const jobsByUrl = new Map();
let next = 0;

async function worker() {
  while (next < keys.length) {
    const board = keys[next++];
    const url = new URL("/api/studio/jobs", base);
    url.searchParams.set("board", board);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(35000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const { jobs } = await response.json();
      if (!Array.isArray(jobs)) throw new Error("Unexpected feed");
      for (const job of jobs) {
        if (job.role && typeof job.url === "string" && job.url.startsWith("https://")) {
          jobsByUrl.set(job.url, { source: board, title: job.role, company: job.company, location: job.location, url: job.url });
        }
      }
      sources.push({ source: board, count: jobs.length, status: "ok" });
    } catch (error) {
      sources.push({ source: board, count: 0, status: "unavailable", reason: error.message });
    }
  }
}

await Promise.all(Array.from({length: 4}, worker));
const result = {
  checkedAt: new Date().toISOString(),
  sources: sources.sort((a,b)=>a.source.localeCompare(b.source)),
  jobs: [...jobsByUrl.values()].sort((a,b)=>a.url.localeCompare(b.url)),
};
await writeFile(process.argv[2] || "tayo-openings.json", JSON.stringify(result), "utf8");
console.log(result.sources.filter(s=>s.status==="ok").length + "/" + keys.length + " sources responded; " + result.jobs.length + " unique source links.");
for (const source of result.sources.filter(s=>s.status!=="ok")) console.log(source.source + ": " + source.reason);
if (!result.jobs.length) process.exitCode = 1;
