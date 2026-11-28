import { boards, postingUrl, safeUrl, type Board, type Job } from "@/lib/studio/model";
import { additionalBoard } from "@/lib/studio/additional-boards";

type GreenhouseJob = {
  id: number;
  title: string;
  absolute_url: string;
  content?: string;
  location?: { name: string };
};
type LeverJob = {
  id: string;
  text: string;
  hostedUrl: string;
  categories?: { location?: string };
  descriptionPlain?: string;
  lists?: { text?: string; content?: string }[];
};
function plainText(html: string) {
  return html
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 10000);
}
function fromGreenhouse(row: GreenhouseJob, board: Board): Job {
  return {
    id: board + "/" + row.id,
    role: row.title,
    company: boards[board].name,
    location: row.location?.name ?? "",
    url: postingUrl(row.absolute_url),
    description: plainText(row.content ?? ""),
  };
}
function fromLever(row: LeverJob, board: Board): Job {
  return {
    id: board + "/" + row.id,
    role: row.text,
    company: boards[board].name,
    location: row.categories?.location ?? "",
    url: safeUrl(row.hostedUrl),
    description: plainText(
      [
        row.descriptionPlain,
        ...(row.lists ?? []).map((l) => [l.text, l.content].join(" ")),
      ].join(" "),
    ),
  };
}
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const board = params.get("board") ?? "stripe";
  if (!Object.hasOwn(boards, board))
    return Response.json(
      { error: "Choose an available employer." },
      { status: 400 },
    );
  const id = params.get("id");
  if (id !== null && !/^[a-zA-Z0-9-]{1,80}$/.test(id))
    return Response.json(
      { error: "Invalid posting identifier." },
      { status: 400 },
    );
  const key = board as Board;
  const source = boards[key];
  if (source.type === "ashby" || source.type === "freelancer" || source.type === "rss") {
    try {
      return await additionalBoard(key, id);
    } catch {
      return Response.json({ error: "This source is temporarily unavailable. Retry or add the role manually." }, { status: 502 });
    }
  }
  const suffix = id ? "/" + id : "";
  const url =
    source.type === "greenhouse"
      ? "https://boards-api.greenhouse.io/v1/boards/" +
        source.slug +
        "/jobs" +
        suffix
      : "https://api.lever.co/v0/postings/" +
        source.slug +
        suffix +
        "?mode=json";
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8500),
      next: { revalidate: 300 },
      redirect: "error",
    });
    if (!res.ok)
      return Response.json(
        {
          error:
            res.status === 404
              ? "This posting is no longer available."
              : "The employer board is temporarily unavailable.",
        },
        { status: res.status === 404 ? 404 : 502 },
      );
    const data = await res.json();
    if (id)
      return Response.json({
        job:
          source.type === "greenhouse"
            ? fromGreenhouse(data, key)
            : fromLever(data, key),
      });
    const rows: Job[] =
      source.type === "greenhouse"
        ? data.jobs.map((j: GreenhouseJob) => fromGreenhouse(j, key))
        : data.map((j: LeverJob) => fromLever(j, key));
    // Filter in the browser so candidates never send their target or résumé to an employer.
    return Response.json({
      jobs: rows
        .filter((row) => row.url && row.role)
        .map((row) => ({ ...row, description: "" })),
    });
  } catch {
    return Response.json(
      {
        error:
          "The employer board could not be reached. Retry or add a posting manually.",
      },
      { status: 502 },
    );
  }
}
