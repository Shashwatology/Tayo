import { boards, safeUrl } from "@/lib/studio/model";

/**
 * A small, cacheable summary of six of the employer boards Career Studio
 * reads, for the landing page. It takes no input from the visitor: nothing
 * about their résumé or target role is sent anywhere.
 *
 * Studio reads many more sources than these. The landing page keeps to six,
 * all Greenhouse or Lever, so one visit costs six requests and the panel
 * stays short.
 */
const landingBoards = [
  "groww",
  "meesho",
  "zscaler",
  "stripe",
  "grafana",
  "spotify",
] as const satisfies readonly (keyof typeof boards)[];
type Board = (typeof landingBoards)[number];
type Role = { role: string; company: string; location: string; url: string };
type GreenhouseRow = {
  title?: string;
  absolute_url?: string;
  location?: { name?: string };
};
type LeverRow = {
  text?: string;
  hostedUrl?: string;
  categories?: { location?: string };
};

const sourceName = { greenhouse: "Greenhouse", lever: "Lever" } as const;
const earlyCareer =
  /\b(intern|internship|graduate|new grad|university|campus|apprentice|trainee|junior|fresher|entry[- ]level)\b/i;
const senior = /\b(senior|sr|staff|principal|lead|manager|director|head|vp)\b/i;

async function readBoard(id: Board): Promise<Role[]> {
  const source = boards[id];
  const url =
    source.type === "greenhouse"
      ? "https://boards-api.greenhouse.io/v1/boards/" + source.slug + "/jobs"
      : "https://api.lever.co/v0/postings/" + source.slug + "?mode=json";
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8500),
    next: { revalidate: 300 },
    redirect: "error",
  });
  if (!res.ok) throw new Error("Board answered " + res.status);
  const data: unknown = await res.json();
  const rows: Role[] =
    source.type === "greenhouse"
      ? ((data as { jobs?: GreenhouseRow[] }).jobs ?? []).map((row) => ({
          role: row.title ?? "",
          company: source.name,
          location: row.location?.name ?? "",
          url: safeUrl(row.absolute_url ?? ""),
        }))
      : (Array.isArray(data) ? (data as LeverRow[]) : []).map((row) => ({
          role: row.text ?? "",
          company: source.name,
          location: row.categories?.location ?? "",
          url: safeUrl(row.hostedUrl ?? ""),
        }));
  return rows.filter((row) => row.url && row.role);
}

export async function GET() {
  const ids: readonly Board[] = landingBoards;
  const settled = await Promise.allSettled(ids.map(readBoard));
  const summary = ids.map((id, index) => {
    const result = settled[index];
    return {
      id,
      name: boards[id].name,
      source: sourceName[boards[id].type],
      count: result.status === "fulfilled" ? result.value.length : null,
    };
  });
  if (summary.every((board) => board.count === null))
    return Response.json(
      { error: "The employer boards could not be reached." },
      { status: 502 },
    );

  // A short, varied sample: early-career titles first, at most two per employer.
  const roles: Role[] = [];
  for (const preferEarly of [true, false]) {
    settled.forEach((result) => {
      if (result.status !== "fulfilled") return;
      let taken = roles.filter(
        (role) => role.company === result.value[0]?.company,
      ).length;
      for (const row of result.value) {
        if (roles.length >= 5 || taken >= 2) break;
        const early = earlyCareer.test(row.role) && !senior.test(row.role);
        if (early !== preferEarly) continue;
        if (roles.some((role) => role.url === row.url)) continue;
        roles.push(row);
        taken++;
      }
    });
  }

  return Response.json(
    {
      fetchedAt: new Date().toISOString(),
      total: summary.reduce((sum, board) => sum + (board.count ?? 0), 0),
      boards: summary,
      roles,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
