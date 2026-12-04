import { accountFailure, studioAccount } from "@/lib/account/server";
import { boards, postingUrl, safeUrl, type Board, type Job } from "@/lib/studio/model";
import {
  additionalBoard,
  additionalList,
  type Listed,
} from "@/lib/studio/additional-boards";
import { AskError, readAsk } from "@/lib/studio/fit";
import { rankBoard, readBoard, readBody } from "@/lib/studio/research";

type GreenhouseJob = {
  id: number;
  title: string;
  absolute_url: string;
  content?: string;
  location?: { name: string };
  /** Sent only with the posting text. */
  departments?: { name?: string }[];
};
type LeverJob = {
  id: string;
  text: string;
  hostedUrl: string;
  categories?: { location?: string; department?: string; team?: string };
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
/** A title as one line: some boards send a stray tab or a doubled space. */
const titleLine = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
function fromGreenhouse(row: GreenhouseJob, board: Board): Job {
  return {
    id: board + "/" + row.id,
    role: titleLine(row.title),
    company: boards[board].name,
    location: row.location?.name ?? "",
    url: postingUrl(row.absolute_url),
    description: plainText(row.content ?? ""),
  };
}
function fromLever(row: LeverJob, board: Board): Job {
  return {
    id: board + "/" + row.id,
    role: titleLine(row.text),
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
const noStore = { "Cache-Control": "no-store" };
const unavailable =
  "This source is temporarily unavailable. Retry or add the role manually.";
const unreachable =
  "The employer board could not be reached. Retry or add a posting manually.";
/** Marketplaces, feeds and Ashby boards are read by additional-boards.ts. */
const isAdditional = (key: Board) =>
  ["ashby", "freelancer", "rss"].includes(boards[key].type);
const names = (values: unknown[]) =>
  [
    ...new Set(
      values.filter(
        (value): value is string => typeof value === "string" && !!value.trim(),
      ),
    ),
  ].join(" · ");

/** One board's openings, and whether the text of each posting came with them. */
type Listing = { rows: Listed[]; text: boolean };

/**
 * Every opening one source lists now, each with the department or team it is filed under.
 * The same list is asked for whoever is looking: nothing about a person is sent on to an employer.
 * `withText` also asks a Greenhouse board for the text of each posting. Its plain list leaves that
 * out, and for a large employer it is several megabytes, so it is asked for only when there are
 * skills to look for in it. If that download is slow or fails, the plain list is read instead, so a
 * slow employer costs the posting text and not the whole board.
 * A Response is a refusal to pass on. Throws when the source cannot be reached.
 */
async function listBoard(
  key: Board,
  withText: boolean,
): Promise<Listing | Response> {
  const source = boards[key];
  if (isAdditional(key)) {
    const rows = await additionalList(key);
    return rows
      ? { rows, text: true }
      : Response.json({ error: unavailable }, { status: 404 });
  }
  const greenhouse = source.type === "greenhouse";
  /** The board's answer, or null when the board refuses. Throws when it is late or cannot be reached. */
  const read = async (text: boolean, wait: number) => {
    const res = await fetch(
      greenhouse
        ? "https://boards-api.greenhouse.io/v1/boards/" +
            source.slug +
            "/jobs" +
            (text ? "?content=true" : "")
        : "https://api.lever.co/v0/postings/" + source.slug + "?mode=json",
      {
        signal: AbortSignal.timeout(wait),
        next: { revalidate: 300 },
        redirect: "error",
      },
    );
    return res.ok ? { data: await res.json(), text: text || !greenhouse } : null;
  };
  const got =
    (greenhouse && withText
      ? await read(true, 7000).catch(() => null)
      : null) ?? (await read(false, 8500));
  if (!got)
    return Response.json(
      { error: "The employer board is temporarily unavailable." },
      { status: 502 },
    );
  const rows: Listed[] = greenhouse
    ? (got.data.jobs as GreenhouseJob[]).map((row) => ({
        job: fromGreenhouse(row, key),
        department: names((row.departments ?? []).map((item) => item?.name)),
      }))
    : (got.data as LeverJob[]).map((row) => ({
        job: fromLever(row, key),
        department: names([row.categories?.department, row.categories?.team]),
      }));
  return { rows: rows.filter(({ job }) => job.url && job.role), text: got.text };
}

/** One board's openings without their posting text, or one posting in full to be saved. Takes nothing about the person. */
export async function GET(request: Request) {
  try { await studioAccount(request); } catch (error) { return accountFailure(error); }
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
  if (id === null) {
    try {
      const listed = await listBoard(key, false);
      if (listed instanceof Response) return listed;
      return Response.json({
        jobs: listed.rows.map(({ job }) => ({ ...job, description: "" })),
      });
    } catch {
      return Response.json(
        { error: isAdditional(key) ? unavailable : unreachable },
        { status: 502 },
      );
    }
  }
  if (isAdditional(key)) {
    try {
      return await additionalBoard(key, id);
    } catch {
      return Response.json({ error: unavailable }, { status: 502 });
    }
  }
  const url =
    source.type === "greenhouse"
      ? "https://boards-api.greenhouse.io/v1/boards/" +
        source.slug +
        "/jobs/" +
        id
      : "https://api.lever.co/v0/postings/" +
        source.slug +
        "/" +
        id +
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
    const job: Job =
      source.type === "greenhouse"
        ? fromGreenhouse(data, key)
        : fromLever(data, key);
    return Response.json({ job });
  } catch {
    return Response.json({ error: unreachable }, { status: 502 });
  }
}

/**
 * One board's openings, ordered for one person: closest first, each with the reason.
 * The browser sends the employer, a target role and the names of the skills and fields found in the
 * résumé. The résumé text never arrives here.
 */
export async function POST(request: Request) {
  try { await studioAccount(request); } catch (error) { return accountFailure(error); }
  let ask: ReturnType<typeof readAsk>;
  let key: Board;
  try {
    const body = await readBody(request);
    ask = readAsk(body);
    key = readBoard(body);
  } catch (error) {
    const known = error instanceof AskError;
    return Response.json(
      { error: known ? error.message : "This request could not be read." },
      { status: known ? error.status : 400, headers: noStore },
    );
  }
  try {
    // The posting text is only worth asking for when there are skills to look for in it.
    const looking = ask.skills.length > 0;
    const listed = await listBoard(key, looking);
    if (listed instanceof Response) return listed;
    return Response.json(
      {
        jobs: rankBoard(ask, listed.rows),
        // True when skills were to be looked for in the postings and their text could not be read this time.
        titlesOnly: looking && !listed.text,
      },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: isAdditional(key) ? unavailable : unreachable },
      { status: 502, headers: noStore },
    );
  }
}
