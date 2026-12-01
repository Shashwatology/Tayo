import { signInConfigured } from "@/lib/account/gate";
import { accountFailure, requireAccount } from "@/lib/account/server";
import { titleReader } from "@/lib/studio/boards";
import { AskError, readAsk } from "@/lib/studio/fit";
import { readBody, readFilters, searchBoards } from "@/lib/studio/research";

// Reading every employer board takes up to twenty seconds the first time. After that the reading is kept for five minutes.
export const maxDuration = 30;

const noStore = { "Cache-Control": "no-store" };
const readTitles = titleReader();

/**
 * The closest openings across every employer board, for the Research screen.
 * The browser sends a target role, the names of the skills and fields found in the résumé, and what is
 * typed in the title and location boxes. The résumé text never arrives here, and nothing about the
 * person is sent on to an employer: every board is asked for the same list whoever is looking.
 */
export async function POST(request: Request) {
  const started = Date.now();
  // As for the company sheet: where this site has sign-in, reading every board is for a signed-in person.
  if (signInConfigured()) {
    try {
      await requireAccount(request);
    } catch (error) {
      return accountFailure(error);
    }
  }
  let ask: ReturnType<typeof readAsk>;
  let filters: ReturnType<typeof readFilters>;
  try {
    const body = await readBody(request);
    ask = readAsk(body);
    filters = readFilters(body);
  } catch (error) {
    const known = error instanceof AskError;
    return Response.json(
      { error: known ? error.message : "This request could not be read." },
      { status: known ? error.status : 400, headers: noStore },
    );
  }
  const { readAt, readings } = await readTitles();
  if (!readings.some((reading) => reading.openings)) {
    console.error("Research search not run: no employer board answered");
    return Response.json(
      { error: "The employer job boards could not be reached. Try again in a minute." },
      { status: 502, headers: noStore },
    );
  }
  const found = searchBoards(ask, filters, readings);
  // Counts only: never a target, a skill or what was typed.
  console.info("Research search", {
    boardsRead: found.boardsRead,
    openings: found.openings,
    matching: found.matching,
    listed: found.jobs.length,
    ms: Date.now() - started,
  });
  return Response.json({ ...found, readAt }, { headers: noStore });
}
