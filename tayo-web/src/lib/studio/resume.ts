/**
 * Reads a résumé's text into its parts: who it is, how to reach them, each job and project with its
 * bullets, education and the skills list.
 *
 * It works from headings and layout, line by line, so it is a careful guess and not a certainty.
 * Nothing here is shown as fact without the person being able to correct it, and nothing is invented:
 * every field is text that is in the résumé.
 *
 * What depends on it: which lines may be quoted as evidence (a contact line or a list of skills is
 * not an achievement), the résumé designer's starting fields, and the career paths.
 */
import { findSkills } from "./skills.ts";

export type Section =
  | "top"
  | "summary"
  | "skills"
  | "experience"
  | "projects"
  | "education"
  | "other";
export type Kind =
  | "name"
  | "contact"
  | "headline"
  | "heading"
  | "summary"
  | "skills"
  | "role"
  | "bullet"
  | "education"
  | "other"
  /** A repository's address or what GitHub showed about it, added by the evidence check. Never read for skills. */
  | "source";
export type ResumeLine = { text: string; kind: Kind; section: Section };
export type ResumeRole = {
  title: string;
  employer: string;
  dates: string;
  bullets: string[];
};
export type ParsedResume = {
  name: string;
  headline: string;
  /** The contact details as written, joined into one line. */
  contact: string;
  /** A town or city from the contact line, when one is there. */
  location: string;
  summary: string[];
  /** The skills lines as written. */
  skills: string[];
  roles: ResumeRole[];
  /** `title` holds the project's name. */
  projects: ResumeRole[];
  education: string[];
  lines: ResumeLine[];
  /** Years of work the dated jobs add up to, or the figure the résumé states. Null when neither can be read. */
  years: number | null;
};

const headings: [Section, RegExp][] = [
  ["summary", /^(?:professional |career |executive |personal )?(?:summary|profile|objective|about(?: me)?|overview)$/i],
  ["skills", /^(?:technical |core |key |professional |relevant )?(?:skills?(?: (?:and|&) (?:tools|technologies|expertise|interests|abilities))?|competenc(?:y|ies)|tech(?:nical)? stack|technologies|tools(?: (?:and|&) technologies)?|areas of expertise|expertise)$/i],
  ["experience", /^(?:work |professional |relevant |industry |research |teaching |employment )?(?:experience|employment(?: history)?|work history|career history|internships?|positions? held)$/i],
  ["projects", /^(?:selected |personal |academic |key |notable |side |open[ -]source )?(?:projects?|open[ -]source(?: contributions?)?|portfolio|case studies)$/i],
  ["education", /^(?:education(?:al)?(?: (?:background|qualifications?|and training))?|academics?|academic (?:background|qualifications?)|qualifications?)$/i],
  ["other", /^(?:certifications?|licen[cs]es?(?: (?:and|&) certifications?)?|courses?|coursework|awards?(?: (?:and|&) (?:honou?rs|achievements?))?|honou?rs|achievements?|accomplishments?|publications?|patents?|languages?|interests?|hobbies|volunteer(?:ing)?(?: experience)?|leadership(?: (?:and|&) activities)?|extra[ -]?curriculars?(?: activities)?|activities|references?|positions? of responsibility|talks?|conferences?)$/i],
];
// "Skills: Python, SQL" and "Education: B.Tech, 2019" carry their content on the heading's own line.
const labelled: [Kind, RegExp][] = [
  ["skills", /^(?:(?:technical |core |key )?skills?|tech(?:nical)? stack|tools|languages|frameworks|libraries|databases|technologies|cloud|platforms|devops|other)\s*[:\-–—]\s*\S/i],
  ["education", /^education\s*[:\-–—]\s*\S/i],
  ["summary", /^(?:summary|profile|objective|about(?: me)?)\s*[:\-–—]\s*\S/i],
];

const bullet = /^\s*(?:[•●▪■◦‣⁃·*>–—-]|\d{1,2}[.)])\s+/;
// The evidence check appends three lines: the person's own statement, the repository's address, and
// what GitHub showed. The last two name a repository ("facebook/react"), which is not a skill.
const sourceAddress = /^Project source: https:\/\/github\.com\//i;
const sourceCheck = /^(?:\d[\d,]* commits? by @|Own statement, not confirmed by Tayo:)/;
const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const phone = /(?:\+?\d[\d\s().-]{7,}\d)/;
const link = /\b(?:https?:\/\/|www\.|linkedin\.com|github\.com|gitlab\.com|behance\.net|dribbble\.com)\S*/i;
const month = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const point = "(?:(?:" + month + "\\.?,?\\s+)?(?:19|20)\\d{2}|\\d{1,2}[/.](?:19|20)\\d{2})";
const until = "(?:present|current|now|today|ongoing|till date|to date|date)";
/** "Jan 2021 – Present", "2019-2022", "06/2020 to 03/2023", or a year standing alone. */
const dateRange = new RegExp(
  "\\(?\\b(" + point + ")\\s*(?:[–—-]|to|until|till)\\s*(" + point + "|" + until + ")\\b\\)?|\\(?\\b((?:" + month + "\\.?,?\\s+)?(?:19|20)\\d{2})\\b\\)?",
  "i",
);
const titleWord =
  /\b(?:engineer|developer|programmer|architect|analyst|scientist|manager|lead|head|director|officer|executive|associate|consultant|specialist|designer|intern|trainee|fellow|researcher|assistant|administrator|coordinator|founder|co-founder|president|teacher|lecturer|professor|instructor|tutor|writer|editor|accountant|auditor|advisor|adviser|recruiter|representative|strategist|marketer|owner|partner|technician|operator|supervisor|tester|freelancer|apprentice|volunteer|sde|swe|member of technical staff)\b/i;

function headingOf(text: string): Section | null {
  const bare = text
    .replace(/^[#*_=\s-]+|[:#*_=\s-]+$/g, "")
    .replace(/\s+/g, " ");
  if (!bare || bare.length > 45) return null;
  return headings.find(([, pattern]) => pattern.test(bare))?.[0] ?? null;
}

function nameLike(text: string) {
  if (text.length > 50 || /[\d@:/|•·,]/.test(text) || headingOf(text)) return false;
  if (/\b(?:r[ée]sum[ée]|curriculum vitae|cv)\b/i.test(text)) return false;
  const words = text.split(/\s+/);
  return (
    words.length >= 2 &&
    words.length <= 5 &&
    words.every((word) => /^[A-ZÀ-Ý][A-Za-zÀ-ÿ.'’-]*$/.test(word))
  );
}

/** A line that is a list of skills and not a sentence: many short items, most of them recognised. */
function skillList(text: string) {
  const items = text
    .replace(/^[^:]{0,30}:\s*/, "")
    .split(/\s*(?:[,;|•·/]|\band\b)\s*/)
    .filter(Boolean);
  if (items.length < 4) return false;
  const short = items.filter((item) => item.split(/\s+/).length <= 3).length;
  return short / items.length >= 0.8 && findSkills(text).length >= 3;
}

const monthNumber = (word: string) =>
  ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
    word.slice(0, 3).toLowerCase(),
  );
/** A point in time as a count of months, from "Jan 2021", "06/2020" or "2019". `late` reads a bare year as its end. */
function months(text: string, late: boolean, now: Date): number | null {
  if (new RegExp("^" + until + "$", "i").test(text.trim()))
    return now.getFullYear() * 12 + now.getMonth() + 1;
  const numeric = /^(\d{1,2})[/.]((?:19|20)\d{2})$/.exec(text.trim());
  if (numeric) return Number(numeric[2]) * 12 + Math.min(12, Math.max(1, Number(numeric[1])));
  const year = /(?:19|20)\d{2}/.exec(text);
  if (!year) return null;
  const named = new RegExp(month, "i").exec(text);
  const index = named ? monthNumber(named[0]) + 1 : late ? 12 : 1;
  return Number(year[0]) * 12 + index;
}

/** Splits a job's heading line into its title, employer and dates. */
function readRole(text: string): ResumeRole {
  const found = dateRange.exec(text);
  const dates = found ? found[0].replace(/^\(|\)$/g, "").trim() : "";
  const rest = (found ? text.replace(found[0], " ") : text)
    .replace(/\s+/g, " ")
    .replace(/^[\s,|·•–—-]+|[\s,|·•–—-]+$/g, "");
  const parts = rest
    .split(/\s+(?:[|·•–—@]|-{1,2}|at)\s+|,\s+|\t+|\s{3,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  const at = parts.findIndex((part) => titleWord.test(part));
  const title = at >= 0 ? parts[at] : (parts[0] ?? "");
  const others = parts.filter((_, index) => index !== (at >= 0 ? at : 0));
  return { title, employer: others[0] ?? "", dates, bullets: [] };
}

function yearsOf(roles: ResumeRole[], stated: number | null, now: Date) {
  const spans: [number, number][] = [];
  for (const role of roles) {
    const found = dateRange.exec(role.dates);
    if (!found || !found[1]) continue;
    const from = months(found[1], false, now);
    const to = months(found[2], true, now);
    if (from !== null && to !== null && to >= from) spans.push([from, to]);
  }
  if (!spans.length) return stated;
  spans.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [start, end] = spans[0];
  for (const [from, to] of spans.slice(1)) {
    if (from <= end) end = Math.max(end, to);
    else {
      total += end - start;
      [start, end] = [from, to];
    }
  }
  total += end - start;
  const counted = Math.round((total / 12) * 2) / 2;
  return Math.max(counted, stated ?? 0) || stated;
}

export function parseResume(source: string, now: Date = new Date()): ParsedResume {
  const parsed: ParsedResume = {
    name: "",
    headline: "",
    contact: "",
    location: "",
    summary: [],
    skills: [],
    roles: [],
    projects: [],
    education: [],
    lines: [],
    years: null,
  };
  const contacts: string[] = [];
  let section: Section = "top";
  let sawHeading = false;
  // The job or project whose bullets are being read, and whether its heading may still take a second line.
  let current: ResumeRole | null = null;
  let headerOpen = false;
  // A bullet that a PDF broke across lines continues on the next line.
  let lastBullet: { role: ResumeRole | null; index: number } | null = null;
  const note = (text: string, kind: Kind) =>
    parsed.lines.push({ text, kind, section });

  const raw = source.split(/\r?\n/);
  for (let index = 0; index < raw.length; index++) {
    const bulleted = bullet.test(raw[index]);
    const text = raw[index].replace(bullet, "").replace(/\s+/g, " ").trim();
    if (!text) {
      headerOpen = false;
      continue;
    }

    if (sourceAddress.test(text) || sourceCheck.test(text)) {
      note(text, "source");
      continue;
    }
    if (sourceAddress.test((raw[index + 1] ?? "").trim())) {
      // The statement above a repository's address is a project, wherever in the résumé it was added.
      parsed.projects.push({ title: "", employer: "", dates: "", bullets: [text] });
      parsed.lines.push({ text, kind: "bullet", section: "projects" });
      headerOpen = false;
      lastBullet = null;
      continue;
    }
    const heading = bulleted ? null : headingOf(text);
    if (heading) {
      section = heading;
      sawHeading = true;
      current = null;
      headerOpen = false;
      lastBullet = null;
      note(text, "heading");
      continue;
    }
    const label = labelled.find(([, pattern]) => pattern.test(text))?.[0];
    if (label && section !== "experience" && section !== "projects") {
      if (label === "skills") parsed.skills.push(text);
      else if (label === "education") parsed.education.push(text.replace(/^[^:\-–—]+[:\-–—]\s*/, ""));
      else parsed.summary.push(text.replace(/^[^:\-–—]+[:\-–—]\s*/, ""));
      note(text, label);
      continue;
    }

    if (section === "top") {
      if (!parsed.name && !parsed.lines.length && nameLike(text)) {
        parsed.name = text;
        note(text, "name");
        continue;
      }
      if (email.test(text) || link.test(text) || (phone.test(text) && text.length < 90)) {
        contacts.push(text);
        // "Backend engineer · Pune · name@example.com" also carries a headline and a place.
        const pieces = text.split(/\s*[|·•]\s*|\s{2,}/).filter(Boolean);
        const plain = pieces.filter(
          (piece) => !email.test(piece) && !link.test(piece) && !/\d{4,}/.test(piece),
        );
        if (!parsed.headline && plain[0] && titleWord.test(plain[0])) parsed.headline = plain[0];
        const place = plain.find((piece) => piece !== parsed.headline && piece.length <= 40);
        if (!parsed.location && place) parsed.location = place;
        note(text, "contact");
        continue;
      }
      if (skillList(text)) {
        parsed.skills.push(text);
        note(text, "skills");
        continue;
      }
      if (!bulleted && !parsed.headline && text.length <= 90 && !/[.!?]$/.test(text) && parsed.lines.length <= 3) {
        parsed.headline = text;
        note(text, "headline");
        continue;
      }
      // Before any heading, a sentence is either a summary or, in a résumé with no headings at all, evidence.
      note(text, bulleted ? "bullet" : "summary");
      continue;
    }

    if (section === "summary") {
      parsed.summary.push(text);
      note(text, "summary");
      continue;
    }
    if (section === "skills") {
      parsed.skills.push(text);
      note(text, "skills");
      continue;
    }
    if (section === "education") {
      parsed.education.push(text);
      note(text, "education");
      continue;
    }
    if (section === "other") {
      note(text, "other");
      continue;
    }

    // Experience and projects: headings of jobs or projects, and the bullets under them.
    const list = section === "experience" ? parsed.roles : parsed.projects;
    const dated = dateRange.test(text) && /(?:19|20)\d{2}/.test(text);
    const sentence = /[.!?]$/.test(text) || text.length > 130;
    const headerLike =
      !bulleted &&
      !sentence &&
      (dated || titleWord.test(text) || /\s[|·•–—@]\s|\sat\s/.test(text) || section === "projects" || !current);
    if (headerLike) {
      const role = readRole(text);
      if (current && headerOpen && !current.bullets.length) {
        // A heading on two lines: "Senior Engineer, Acme" then "Jan 2021 – Present · Pune".
        if (!current.dates) current.dates = role.dates;
        const more = [role.title, role.employer].filter(
          (part) => part && part !== current!.title,
        );
        if (!current.employer && more[0] && !dateRange.test(more[0])) current.employer = more[0];
        if (!titleWord.test(current.title) && titleWord.test(role.title)) {
          current.employer = current.employer || current.title;
          current.title = role.title;
        }
        headerOpen = false;
      } else {
        current = role;
        list.push(role);
        headerOpen = true;
      }
      lastBullet = null;
      note(text, "role");
      continue;
    }
    headerOpen = false;
    const continues =
      !bulleted &&
      lastBullet !== null &&
      (/^[a-z(]/.test(text) || !/[.!?;:]$/.test(lastBullet.role!.bullets[lastBullet.index]));
    if (continues && lastBullet) {
      const role = lastBullet.role!;
      role.bullets[lastBullet.index] += " " + text;
      const previous = parsed.lines.at(-1);
      if (previous) previous.text += " " + text;
      continue;
    }
    if (!current) {
      current = { title: "", employer: "", dates: "", bullets: [] };
      list.push(current);
    }
    current.bullets.push(text);
    lastBullet = { role: current, index: current.bullets.length - 1 };
    note(text, "bullet");
  }

  if (!sawHeading) {
    // No headings anywhere: every sentence that is not the name, the contact line or a list of skills is evidence.
    for (const line of parsed.lines)
      if (line.kind === "summary" || (line.kind === "headline" && /[.!?]$/.test(line.text))) line.kind = "bullet";
  }
  parsed.contact = contacts.join(" · ");
  const stated = /(\d{1,2})(?:\.\d)?\s*\+?\s*(?:years|yrs)\b/i.exec(
    [parsed.headline, ...parsed.summary].join(" "),
  );
  parsed.years = yearsOf(parsed.roles, stated ? Number(stated[1]) : null, now);
  return parsed;
}

/** The lines that may be quoted as evidence of work done: bullets under jobs and projects, never the name, the contact line or a list of skills. */
export function evidenceLines(parsed: ParsedResume): string[] {
  return [
    ...new Set(
      parsed.lines
        .filter((line) => line.kind === "bullet" && line.text.length > 10)
        .map((line) => line.text),
    ),
  ];
}

/** A measured result: a number, a percentage, a multiple or an amount of money. */
export function hasFigure(text: string) {
  return /\d+(?:\.\d+)?\s?(?:%|x\b|k\b|m\b|bn\b|ms\b|s\b|hrs?\b|hours?\b|days?\b|weeks?\b|lakh|crore|million|billion|users?\b|customers?\b|requests?\b|transactions?\b)|[₹$€£]\s?\d|\b\d{2,}\b/i.test(
    text,
  );
}
