/**
 * Compares a résumé with a job posting: which of the posting's requirements the résumé shows, which
 * lines of the résumé are the best evidence, and what Tayo could not read.
 *
 * Two rules keep the comparison honest. The posting is read literally, while the résumé is given
 * credit for what its skills imply (see skills.ts). And only lines that describe work done may be
 * quoted as evidence: never the name, the contact line, the summary or a list of skills.
 */
import { findSkills, shownSkills, withoutSkills } from "./skills.ts";
import {
  evidenceLines,
  hasFigure,
  parseResume,
  type ParsedResume,
} from "./resume.ts";

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The same résumé is compared with many postings in a row, so its reading is kept.
const readings = new Map<
  string,
  {
    parsed: ParsedResume;
    /** The résumé's own lines that can show a skill, without the name, the contact line or employers' names. */
    body: string[];
    /** The skills the résumé names. */
    named: string[];
    /** Those and the ones they imply. */
    shown: Set<string>;
    proof: string[];
  }
>();
export function reading(source: string) {
  let kept = readings.get(source);
  if (!kept) {
    const parsed = parseResume(source);
    // What the person shows comes from the body of the résumé. A GitHub address in the contact line is not a
    // skill, and neither is an employer's name: of a job's heading only the title counts ("Kirana Cloud" is not Cloud).
    const body = [
      parsed.headline,
      ...parsed.lines
        .filter((line) => ["summary", "skills", "bullet", "education", "other"].includes(line.kind))
        .map((line) => line.text),
      ...[...parsed.roles, ...parsed.projects].map((role) => role.title),
    ].filter(Boolean);
    const text = body.join("\n");
    kept = {
      parsed,
      body,
      named: findSkills(text),
      shown: shownSkills(text),
      proof: evidenceLines(parsed),
    };
    if (readings.size >= 4) readings.delete(readings.keys().next().value as string);
    readings.set(source, kept);
  }
  return kept;
}

/** A posting's text without the employer's own name, which can read as a skill ("Quillstream Analytics"). */
export function postingText(posting: string, company = "") {
  const name = company.trim();
  return name.length < 3
    ? posting
    : posting.replace(new RegExp(escaped(name), "gi"), " ");
}

export function sourceLines(source: string) {
  return [
    ...new Set(
      source
        .split(/\n|(?<=[.!?])\s+(?=[A-Z])/)
        .map((line) => line.trim())
        .filter((line) => line.length > 10),
    ),
  ];
}

/** Each skill the résumé names, with the line that shows it. A line of work done is preferred to the skills list. */
export function evidence(source: string) {
  const { body, named, proof } = reading(source);
  // FastAPI is Python at work, so a line of work that used FastAPI is the better citation for Python.
  const shows = (line: string, name: string) => shownSkills(line).has(name);
  return named.flatMap((name) => {
    const excerpt =
      proof.find((line) => shows(line, name)) ??
      body.find((line) => shows(line, name));
    return excerpt ? [{ name, excerpt }] : [];
  });
}

// Capitalised words that are part of a job title or a sentence, not the name of a tool.
const ordinary = new Set(
  "a an and or the of for in on at to with from by as is are be will you we our your their this that these those it its who what which while when where if not no yes plus nice must should can may etc more other others similar equivalent related strong solid good great excellent deep proven demonstrated hands experience experienced knowledge understanding familiarity ability skills skill requirements responsibilities qualifications preferred required bonus about role team teams company work working build building design designing develop developing own owning lead leading senior junior staff principal associate intern trainee manager engineer engineering developer designer analyst scientist architect director head officer executive specialist consultant product software data business technical remote hybrid onsite full part time contract permanent india english degree bachelor bachelors master masters phd btech mtech b.tech m.tech b.e b.sc m.sc mba computer science years year months month day days production systems services platform platforms tools tooling technologies stack environment environments".split(
    " ",
  ),
);
const cue =
  /\b(?:experience (?:with|in|of|using)|knowledge of|proficien(?:t|cy) (?:in|with)|familiar(?:ity)? with|expertise in|skilled in|hands-on (?:with|experience)|working knowledge of|background in|exposure to|comfortable with|using|such as|including|stack|tools|technologies)\b/i;

/**
 * Terms in a posting that look like named tools or technologies but are not in Tayo's vocabulary.
 * They are reported so that a score is not read as full coverage; they never count towards it.
 * `skip` holds words to leave out, such as the role's own title and the place.
 */
export function unknownTerms(posting: string, skip = ""): string[] {
  const left = new Set(
    skip.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean),
  );
  const found: string[] = [];
  const add = (term: string) => {
    const word = term.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9+#]+$/g, "");
    const key = word.toLowerCase();
    if (
      word.length < 2 ||
      word.length > 30 ||
      !/[a-z]/i.test(word) ||
      ordinary.has(key) ||
      left.has(key) ||
      findSkills(word).length ||
      found.some((seen) => seen.toLowerCase() === key)
    )
      return;
    found.push(word);
  };
  for (const line of posting.split(/\n|(?<=[.!?])\s+/)) {
    const text = line.replace(/^\s*(?:[•●▪■◦*>–—-]|\d{1,2}[.)])\s+/, "").trim();
    if (!text) continue;
    const named = findSkills(text).length;
    if (!cue.test(text) && named < 2) continue;
    // What Tayo knows is taken out first, so "CI/CD" does not leave "CI" and "CD" behind.
    const rest = withoutSkills(text);
    const first = /^\S+/.exec(text)?.[0] ?? "";
    // In a list of tools, a single word Tayo does not know is a tool it does not know.
    if (named >= 2)
      for (const item of rest.split(/\s*(?:[,;/()]|\band\b|\bor\b)\s*/))
        if (/^[A-Za-z][A-Za-z0-9+#.-]*$/.test(item) && item !== first) add(item);
    // Elsewhere in the line: a capitalised word that does not start the sentence.
    for (const word of rest.split(/\s+/))
      if (word !== first && /^[A-Z][A-Za-z0-9]*(?:[.+#-][A-Za-z0-9]+)*[.,;:)]?$/.test(word)) add(word);
  }
  return found.slice(0, 10);
}

/** The terms in one job's posting that Tayo does not know, leaving out the employer's name, the title's own words and the place. */
export function unknownIn(job: {
  role: string;
  company: string;
  description: string;
  location: string;
}) {
  return unknownTerms(
    postingText(job.role + " " + job.description, job.company),
    job.role + " " + job.location,
  );
}

export function match(source: string, posting: string, company = "") {
  const text = postingText(posting, company);
  const required = findSkills(text);
  const { shown } = reading(source);
  const found = required.filter((skill) => shown.has(skill));
  return {
    found,
    gaps: required.filter((skill) => !shown.has(skill)),
    total: required.length,
    coverage: required.length
      ? Math.round((found.length * 100) / required.length)
      : null,
  };
}

/**
 * The lines of work in the résumé that best answer the posting: those that show the most of what it
 * asks for, with a measured result counting for more. At most five, strongest first.
 */
export function rankedEvidence(source: string, posting: string, company = "") {
  const required = new Set(findSkills(postingText(posting, company)));
  return reading(source)
    .proof.map((line, index) => ({
      line,
      index,
      hits: [...shownSkills(line)].filter((skill) => required.has(skill)).length,
    }))
    .filter((item) => item.hits > 0)
    .map((item) => ({ ...item, score: item.hits * 2 + (hasFigure(item.line) ? 1.5 : 0) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 5)
    .map((item) => item.line);
}

/**
 * The levels a job title can name. When the posting gives no number of years, Tayo says which number
 * it reads into the word and what the résumé's dated jobs add up to. "Staff" and "principal" count
 * only before a craft: a staff accountant or a school principal is not this level.
 */
const craft =
  "(?:[a-z/&+.-]+\\s+){0,3}(?:engineer|developer|scientist|designer|architect|researcher|analyst|consultant|programmer|manager)";
const levels = [
  {
    title: new RegExp("\\b(staff|principal|distinguished)\\s+" + craft + "\\b", "i"),
    reads: "staff or principal as eight years or more",
    years: 8,
  },
  { title: /\b(senior|sr\.?|lead)\b(?!\s+gen)/i, reads: "", years: 5 },
];
const entryLevel =
  /\b(?:intern(?:ship)?|trainee|apprentice(?:ship)?|fresher|junior|jr\.?|entry[- ]level|graduate\s+(?:engineer|developer|analyst|consultant|program(?:me)?|scheme|software|data))\b/i;

// What a posting says about visas and the right to work.
const visaSponsor =
  /\bvisa\s+sponsorship\b|\bsponsor(?:s|ing)?\s+(?:(?:a|an|your|the|any|work|employment|h-?1b)\s+){0,3}(?:visas?|work\s+permits?|work\s+authori[sz]ation)\b|\b(?:visas?|work\s+permits?)\s+(?:can|will|may)\s+be\s+sponsored\b/i;
const refusal =
  /\b(?:no|not|unable|cannot|can(?:'|’)?t|won(?:'|’)?t|without|doesn(?:'|’)?t|don(?:'|’)?t|neither|nor|ineligible)\b/i;
const rightToWork =
  /\b(?:right\s+to\s+work|(?:legally\s+)?(?:authori[sz]ed|eligible|entitled|permitted|allowed)\s+to\s+work|work\s+authori[sz]ation|valid\s+work\s+(?:permit|visa))\b/i;
const placeAfter =
  /^\s+(?:in|within)\s+((?:the\s+)?[A-Z][A-Za-z]*(?:\.[A-Z])*\.?(?:\s+(?:of\s+)?[A-Z][A-Za-z]*){0,3})/;
/** A line of the résumé that says where its owner may work. A card network is not a visa. */
const ownPermit =
  /\b(?:work\s+authori[sz]ation|right\s+to\s+work|(?:authori[sz]ed|eligible|permitted)\s+to\s+work|work\s+permit|visa\s+(?:status|holder)\b|visa\s*:|(?:require|need)s?\s+(?:a\s+)?visa\b|no\s+visa\s+(?:needed|required)|citizen(?:ship)?\b|nationality\b|permanent\s+resident|green\s+card)/i;

/** Whether what is said about sponsoring is a no: a refusing word just before it, in the same clause, or just after. */
function refused(sentence: string, at: number, length: number) {
  const before = sentence
    .slice(0, at)
    .split(/[,;:—–]|\b(?:but|however|and)\b/i)
    .at(-1)!
    .split(/\s+/)
    .slice(-8)
    .join(" ");
  const after = sentence
    .slice(at + length)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .join(" ");
  return refusal.test(before) || refusal.test(after);
}

function permitNotes(source: string, description: string): string[] {
  let no = false;
  let yes = false;
  let where: string | null = null;
  for (const sentence of description.split(/(?<=[.!?])\s+|\n+/)) {
    const sponsor = visaSponsor.exec(sentence) ?? /\bsponsorship\b/i.exec(sentence);
    if (sponsor) {
      if (refused(sentence, sponsor.index, sponsor[0].length)) no = true;
      // Sponsorship with no mention of a visa may be of an event or a team: only a refusal is read as about visas.
      else if (visaSponsor.test(sentence)) yes = true;
    }
    const right = rightToWork.exec(sentence);
    if (right && where === null) {
      const place = placeAfter.exec(sentence.slice(right.index + right[0].length));
      where = place ? "in " + place[1] : "where the job is";
    }
  }
  const notes: string[] = [];
  if (no && where !== null)
    notes.push(
      `The posting says the employer does not sponsor visas and asks that you already have the right to work ${where}.`,
    );
  else if (no) notes.push("The posting says the employer does not sponsor visas.");
  else if (where !== null)
    notes.push(`The posting asks that you already have the right to work ${where}.`);
  if (notes.length) {
    const own = source
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s•*·-]+/, "").trim())
      .find((line) => ownPermit.test(line));
    if (own) notes[0] += ` Your résumé says: “${own.length > 140 ? own.slice(0, 139) + "…" : own}”.`;
  }
  if (yes && !no) notes.push("The posting says visa sponsorship is available.");
  return notes;
}

/**
 * What the posting asks for that is not a skill. Years and place are noted only when both sides state
 * them. A level in the title is weighed against the dated years when the posting names no number.
 * What the posting says about visas and the right to work is passed on as it is, with the résumé's
 * own line on the matter when it has one.
 */
export function fitNotes(
  source: string,
  job: { role: string; description: string; location: string },
): string[] {
  const notes: string[] = [];
  const { parsed } = reading(source);
  const asked = /(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*)?(?:years|yrs)\b/i.exec(
    job.description,
  );
  if (asked && parsed.years !== null && parsed.years < Number(asked[1]))
    notes.push(
      `The posting asks for ${asked[1]}+ years. The dated jobs in your résumé add up to about ${parsed.years}.`,
    );
  if (!asked && parsed.years !== null) {
    const level = levels
      .map((item) => ({ item, found: item.title.exec(job.role) }))
      .find((each) => each.found);
    if (level?.found) {
      const word = level.found[1].toLowerCase().replace(/^sr\.?$/, "senior");
      if (parsed.years < level.item.years)
        notes.push(
          `The title says ${word} and the posting gives no number of years. Tayo reads ${level.item.reads || word + " as five years or more"}; the dated jobs in your résumé add up to about ${parsed.years}.`,
        );
    } else if (entryLevel.test(job.role) && parsed.years >= 5)
      notes.push(
        `The title is an entry-level one. The dated jobs in your résumé add up to about ${parsed.years} years.`,
      );
  }
  const place = job.location.trim();
  if (place && parsed.location && !/remote|anywhere/i.test(place)) {
    const here = parsed.location.toLowerCase().split(/[^a-z]+/).filter((word) => word.length > 2);
    const there = place.toLowerCase();
    if (here.length && !here.some((word) => there.includes(word)))
      notes.push(`The role is in ${place}. Your résumé gives ${parsed.location}.`);
  }
  notes.push(...permitNotes(source, job.description));
  return notes;
}

/**
 * The résumé designer's starting fields, read from the résumé itself. With a job, the bullets that
 * show what the posting asks for are placed first within each job; nothing is added that the résumé
 * does not say.
 */
export function resumeDraft(
  work: { source: string; name: string; target: string },
  job?: { role: string; company: string; description: string },
) {
  const { parsed, proof } = reading(work.source);
  const wanted = job
    ? new Set(findSkills(postingText(job.role + " " + job.description, job.company)))
    : new Set<string>();
  const relevance = (line: string) =>
    [...shownSkills(line)].filter((skill) => wanted.has(skill)).length * 2 +
    (hasFigure(line) ? 1 : 0);
  const block = (entries: ParsedResume["roles"]) =>
    entries
      .filter((entry) => entry.title || entry.bullets.length)
      .map((entry) => {
        const heading = [
          [entry.title, entry.employer].filter(Boolean).join(", "),
          entry.dates,
        ]
          .filter(Boolean)
          .join(" · ");
        const bullets = entry.bullets
          .map((line, index) => ({ line, index, score: relevance(line) }))
          .sort((a, b) => (wanted.size ? b.score - a.score : 0) || a.index - b.index)
          .map((item) => "• " + item.line);
        return [heading, ...bullets].filter(Boolean).join("\n");
      });
  const sections = [...block(parsed.roles), ...block(parsed.projects)];
  const experience = sections.length
    ? sections.join("\n\n")
    : proof.length
      ? proof.map((line) => "• " + line).join("\n")
      : work.source;
  const named = evidence(work.source).map((skill) => skill.name);
  const skills = parsed.skills.length
    ? parsed.skills.map((line) => line.replace(/^(?:technical |core |key )?skills?\s*[:\-–—]\s*/i, "")).join("; ")
    : [...named.filter((skill) => wanted.has(skill)), ...named.filter((skill) => !wanted.has(skill))].join(" · ");
  const contact = parsed.contact
    .split(/\s*[|·•]\s*/)
    .filter((piece) => piece && piece !== parsed.headline)
    .join(" · ");
  return {
    name: work.name || parsed.name,
    headline: parsed.headline || work.target || job?.role || "",
    contact,
    summary: parsed.summary.join(" "),
    experience,
    education: parsed.education.join("\n"),
    skills,
  };
}
