import { rankedEvidence, unknownIn } from "./matching.ts";
import { prepPlan } from "./tracks.ts";

export const stages = [
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
] as const;
export type Stage = (typeof stages)[number];
export const channels = [
  "Employer careers page",
  "LinkedIn",
  "Naukri",
  "Instahyre",
  "Foundit",
  "Wellfound",
  "Cutshort",
  "Referral",
  "Recruiter",
  "Other",
] as const;
export type PostingFacts = {
  channel?: (typeof channels)[number];
  ctcLpa?: number;
  noticeDays?: number;
  location: string;
};
export type Job = PostingFacts & {
  id: string;
  role: string;
  company: string;
  url: string;
  description: string;
};
export type Application = Job & {
  stage: Stage;
  savedAt: string;
  cvVersion: string;
  followUp: string;
  submitted?: boolean;
  callback?: boolean;
  recipient?: string;
  drafts?: Partial<Record<"cover" | "referral" | "follow-up", string>>;
  claudeDrafts?: ("cover" | "referral" | "follow-up")[];
};
export type Story = {
  id: string;
  title: string;
  situation: string;
  task: string;
  action: string;
  result: string;
};
export type Workspace = {
  source: string;
  sourceName: string;
  name: string;
  target: string;
  stories: Story[];
  applications: Application[];
};
export const emptyWorkspace: Workspace = {
  source: "",
  sourceName: "",
  name: "",
  target: "",
  stories: [],
  applications: [],
};
export const emptyStory = {
  title: "",
  situation: "",
  task: "",
  action: "",
  result: "",
};
export const boards = {
  groww: { name: "Groww", type: "greenhouse", slug: "groww" },
  meesho: { name: "Meesho", type: "lever", slug: "meesho" },
  zscaler: { name: "Zscaler", type: "greenhouse", slug: "zscaler" },
  stripe: { name: "Stripe", type: "greenhouse", slug: "stripe" },
  grafana: { name: "Grafana Labs", type: "greenhouse", slug: "grafanalabs" },
  spotify: { name: "Spotify", type: "lever", slug: "spotify" },
  affirm: { name: "Affirm", type: "greenhouse", slug: "affirm" },
  airbnb: { name: "Airbnb", type: "greenhouse", slug: "airbnb" },
  asana: { name: "Asana", type: "greenhouse", slug: "asana" },
  brex: { name: "Brex", type: "greenhouse", slug: "brex" },
  cloudflare: { name: "Cloudflare", type: "greenhouse", slug: "cloudflare" },
  cohere: { name: "Cohere", type: "ashby", slug: "cohere" },
  coinbase: { name: "Coinbase", type: "greenhouse", slug: "coinbase" },
  coursera: { name: "Coursera", type: "greenhouse", slug: "coursera" },
  datadog: { name: "Datadog", type: "greenhouse", slug: "datadog" },
  discord: { name: "Discord", type: "greenhouse", slug: "discord" },
  dropbox: { name: "Dropbox", type: "greenhouse", slug: "dropbox" },
  duolingo: { name: "Duolingo", type: "greenhouse", slug: "duolingo" },
  elastic: { name: "Elastic", type: "greenhouse", slug: "elastic" },
  elevenlabs: { name: "ElevenLabs", type: "ashby", slug: "elevenlabs" },
  figma: { name: "Figma", type: "greenhouse", slug: "figma" },
  gitlab: { name: "GitLab", type: "greenhouse", slug: "gitlab" },
  gusto: { name: "Gusto", type: "greenhouse", slug: "gusto" },
  instacart: { name: "Instacart", type: "greenhouse", slug: "instacart" },
  intercom: { name: "Intercom", type: "greenhouse", slug: "intercom" },
  linear: { name: "Linear", type: "ashby", slug: "linear" },
  mixpanel: { name: "Mixpanel", type: "greenhouse", slug: "mixpanel" },
  mongodb: { name: "MongoDB", type: "greenhouse", slug: "mongodb" },
  notion: { name: "Notion", type: "ashby", slug: "notion" },
  okta: { name: "Okta", type: "greenhouse", slug: "okta" },
  openai: { name: "OpenAI", type: "ashby", slug: "openai" },
  palantir: { name: "Palantir", type: "lever", slug: "palantir" },
  perplexity: { name: "Perplexity", type: "ashby", slug: "perplexity" },
  pinterest: { name: "Pinterest", type: "greenhouse", slug: "pinterest" },
  posthog: { name: "PostHog", type: "ashby", slug: "posthog" },
  purestorage: { name: "Pure Storage", type: "greenhouse", slug: "purestorage" },
  ramp: { name: "Ramp", type: "ashby", slug: "ramp" },
  reddit: { name: "Reddit", type: "greenhouse", slug: "reddit" },
  ripple: { name: "Ripple", type: "greenhouse", slug: "ripple" },
  robinhood: { name: "Robinhood", type: "greenhouse", slug: "robinhood" },
  samsara: { name: "Samsara", type: "greenhouse", slug: "samsara" },
  sentry: { name: "Sentry", type: "ashby", slug: "sentry" },
  squarespace: { name: "Squarespace", type: "greenhouse", slug: "squarespace" },
  twilio: { name: "Twilio", type: "greenhouse", slug: "twilio" },
  vanta: { name: "Vanta", type: "ashby", slug: "vanta" },
  verkada: { name: "Verkada", type: "greenhouse", slug: "verkada" },
  zoox: { name: "Zoox", type: "lever", slug: "zoox" },
  freelancer: { name: "Freelancer · projects", type: "freelancer", slug: "freelancer" },
  wwr: { name: "We Work Remotely", type: "rss", slug: "wwr" },
} as const;
export type Board = keyof typeof boards;
const callbackStages: Stage[] = ["Assessment", "Interview", "Offer"];
export function updateApplication(
  app: Application,
  fields: Partial<Application>,
): Application {
  const next = { ...app, ...fields };
  return {
    ...next,
    submitted:
      !!app.submitted || app.stage !== "Saved" || next.stage !== "Saved",
    callback:
      !!app.callback ||
      callbackStages.includes(app.stage) ||
      callbackStages.includes(next.stage),
  };
}
export function outcomes(
  applications: Application[],
  group: "cvVersion" | "channel",
) {
  const counts = new Map<string, { submitted: number; callbacks: number }>();
  for (const app of applications) {
    if (!app.submitted && app.stage === "Saved") continue;
    const name = app[group]?.trim() || "Unspecified";
    const row = counts.get(name) ?? { submitted: 0, callbacks: 0 };
    row.submitted++;
    if (app.callback || callbackStages.includes(app.stage)) row.callbacks++;
    counts.set(name, row);
  }
  return Array.from(counts, ([name, row]) => ({
    ...row,
    name,
    rate: Math.round((row.callbacks / row.submitted) * 100),
  })).sort((a, b) => b.submitted - a.submitted || a.name.localeCompare(b.name));
}
export function matchesTerms(
  app: PostingFacts,
  minCtc: string,
  notice: string,
  location: string,
) {
  return (
    (!minCtc || (app.ctcLpa !== undefined && app.ctcLpa >= Number(minCtc))) &&
    (!notice ||
      (app.noticeDays !== undefined && app.noticeDays >= Number(notice))) &&
    app.location.toLowerCase().includes(location.trim().toLowerCase())
  );
}

export function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
/** A posting link as an employer's board gives it. A plain http link is raised to https, never fetched. */
export function postingUrl(value: unknown) {
  return typeof value === "string"
    ? safeUrl(value.trim().replace(/^http:\/\//i, "https://"))
    : "";
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function hasStrings(
  value: Record<string, unknown>,
  keys: string[],
  max: number,
) {
  return keys.every(
    (k) => typeof value[k] === "string" && (value[k] as string).length <= max,
  );
}
export function validWorkspace(v: unknown): v is Workspace {
  if (
    !isRecord(v) ||
    !hasStrings(v, ["name", "target", "sourceName"], 500) ||
    !hasStrings(v, ["source"], 60000)
  )
    return false;
  if (
    !Array.isArray(v.stories) ||
    v.stories.length > 50 ||
    !Array.isArray(v.applications) ||
    v.applications.length > 200
  )
    return false;
  if (
    !v.stories.every(
      (s) =>
        isRecord(s) && hasStrings(s, ["id", ...Object.keys(emptyStory)], 3000),
    )
  )
    return false;
  return v.applications.every(
    (a) =>
      isRecord(a) &&
      hasStrings(
        a,
        [
          "id",
          "company",
          "role",
          "location",
          "savedAt",
          "cvVersion",
          "followUp",
        ],
        500,
      ) &&
      hasStrings(a, ["description"], 10000) &&
      hasStrings(a, ["url"], 2048) &&
      (a.channel === undefined ||
        channels.includes(a.channel as (typeof channels)[number])) &&
      (a.ctcLpa === undefined ||
        (typeof a.ctcLpa === "number" &&
          Number.isFinite(a.ctcLpa) &&
          a.ctcLpa >= 0 &&
          a.ctcLpa <= 10000)) &&
      (a.noticeDays === undefined ||
        (typeof a.noticeDays === "number" &&
          Number.isInteger(a.noticeDays) &&
          a.noticeDays >= 0 &&
          a.noticeDays <= 730)) &&
      (a.submitted === undefined || typeof a.submitted === "boolean") &&
      (a.callback === undefined || typeof a.callback === "boolean") &&
      (a.url === "" || !!safeUrl(a.url as string)) &&
      (a.recipient === undefined || hasStrings(a, ["recipient"], 254)) &&
      (a.drafts === undefined ||
        (isRecord(a.drafts) &&
          Object.keys(a.drafts).every((k) =>
            ["cover", "referral", "follow-up"].includes(k),
          ) &&
          hasStrings(a.drafts, Object.keys(a.drafts), 9000))) &&
      (a.claudeDrafts === undefined ||
        (Array.isArray(a.claudeDrafts) &&
          a.claudeDrafts.length <= 3 &&
          a.claudeDrafts.every((k) =>
            ["cover", "referral", "follow-up"].includes(k),
          ))) &&
      stages.includes(a.stage as Stage),
  );
}

// The matching engine lives in its own files. They are re-exported here so every screen has one place to import from.
export { findSkills, namedSkills, skillNames } from "./skills.ts";
export {
  evidence,
  fitNotes,
  match,
  rankedEvidence,
  resumeDraft,
  sourceLines,
  unknownIn,
  unknownTerms,
} from "./matching.ts";
export {
  directions,
  prepPlan,
  trackFor,
  trackNames,
  trackTerms,
} from "./tracks.ts";
export function letter(
  work: Workspace,
  job: Job,
  kind: "cover" | "referral" | "follow-up",
) {
  const quotes = rankedEvidence(
    work.source,
    job.role + " " + job.description,
    job.company,
  );
  const context = quotes[0]
    ? "\n\nA relevant example from my résumé:\n" + quotes[0]
    : "";
  const opening =
    kind === "follow-up"
      ? `I’m following up on my application for ${job.role} at ${job.company}. Could you share the next step or the expected timeline?`
      : kind === "referral"
        ? `I’m exploring the ${job.role} opening at ${job.company}. Would you be open to a short conversation about the team or to considering a referral?`
        : `I’m applying for the ${job.role} position at ${job.company}. I would welcome the opportunity to discuss the role with your team.`;
  return `Hello,\n\n${opening}${context}\n\nThank you for your time,\n${work.name || "[Your name]"}`;
}
const employers = [
  {
    pattern: /\bgroww\b/i,
    overview:
      "Groww offers investment products in India, including stocks and mutual funds.",
    source: "https://groww.in/about-us",
    prompt:
      "How would you simplify a first investment while still explaining its risks clearly?",
  },
  {
    pattern: /\bmeesho\b/i,
    overview: "Meesho connects suppliers and online shoppers in India.",
    source: "https://www.meesho.io/",
    prompt:
      "What would you measure to understand whether a delivery change helps both customers and suppliers?",
  },
  {
    pattern: /\bzscaler\b/i,
    overview:
      "Zscaler develops a cloud security platform for zero-trust access and data protection.",
    source: "https://www.zscaler.com/company/about-zscaler",
    prompt:
      "How would you introduce a least-privilege access policy while maintaining business continuity?",
  },
  {
    pattern: /\bstripe\b/i,
    overview:
      "Stripe provides payments, billing and financial infrastructure to businesses.",
    source: "https://stripe.com/newsroom",
    prompt:
      "How would you balance merchant growth, payment reliability and fraud controls?",
  },
  {
    pattern: /\bgrafana\b/i,
    overview:
      "Grafana Labs develops an open observability platform for connecting and interpreting system data.",
    source: "https://grafana.com/about/grafana-labs/",
    prompt:
      "What would help an operator distinguish a symptom from a root cause during an incident?",
  },
  {
    pattern: /\bspotify\b/i,
    overview:
      "Spotify operates a streaming platform for audio and other media, serving listeners, creators and advertisers.",
    source: "https://newsroom.spotify.com/company-info/",
    prompt:
      "Which metric would tell you whether a discovery feature benefits listeners and creators?",
  },
  {
    pattern: /\bpwc\b|pricewaterhousecoopers/i,
    overview:
      "PwC India serves clients across industries through professional services. Identify the practice and industry group named in your posting.",
    source: "https://www.pwc.in/about-us.html",
    prompt:
      "A client wants a recommendation before its data has been reconciled. How would you communicate the uncertainty?",
  },
  {
    pattern: /\bdeloitte\b/i,
    overview:
      "Deloitte India offers services across assurance, tax, technology, risk and strategy. Confirm the specific member firm and service line.",
    source: "https://www.deloitte.com/in/en/about.html",
    prompt:
      "How would you translate a technical finding into a decision a client can act on?",
  },
  {
    pattern: /\bkpmg\b/i,
    overview:
      "KPMG in India groups its professionals by industry and provides technology-enabled advisory services.",
    source: "https://kpmg.com/in/en/about.html",
    prompt:
      "How would the client’s industry change which risks you examine first?",
  },
  {
    pattern: /\bey\b|ernst\s*(?:&|and)\s*young/i,
    overview:
      "EY India lists assurance, consulting, tax and transaction-related services. Match your example to the service line in the posting.",
    source: "https://www.ey.com/en_in/about-us",
    prompt:
      "How would you validate a proposed client control and explain the result?",
  },
] as const;
export function employerBrief(company: string) {
  return employers.find((e) => e.pattern.test(company));
}
type Research = { interviewer: string; source: string; notes: string };
function researchLines(research?: Research) {
  return research?.interviewer || research?.notes || research?.source
    ? [
        "\nYour public research",
        research.interviewer,
        safeUrl(research.source),
        research.notes,
      ]
    : [];
}
function storyLines(stories: Story[]) {
  return stories.map((s) =>
    [
      s.title,
      "Situation — " + s.situation,
      "Task — " + s.task,
      "Action — " + s.action,
      "Result — " + s.result,
    ].join("\n"),
  );
}
export function guideNotes(work: Workspace, research?: Research) {
  return [
    ...researchLines(research),
    ...(work.stories.length
      ? ["\nSTAR story bank", ...storyLines(work.stories)]
      : []),
  ]
    .filter(Boolean)
    .join("\n");
}
export function prepGuide(work: Workspace, job: Job, research?: Research) {
  const plan = prepPlan(work.source, job);
  const employer = employerBrief(job.company);
  const posting = job.role + " " + job.description;
  const quotes = rankedEvidence(work.source, posting, job.company);
  const unknown = unknownIn(job);
  return [
    `Interview guide · ${job.role}`,
    job.company + (job.location ? " · " + job.location : ""),
    job.url,
    "\nRound to practise",
    plan.round,
    "\nResearch before the interview",
    ...(employer
      ? [
          employer.overview,
          employer.source,
          "Practice prompt: " + employer.prompt,
        ]
      : []),
    "Read the employer’s latest announcement and the job description. Write one question about team priorities and one about how success is measured.",
    ...researchLines(research),
    "\nPractice questions",
    ...plan.prompts.map((q, i) => i + 1 + ". " + q),
    "\nWorked exercise",
    plan.exercise,
    plan.resource,
    "\nEvidence from your résumé",
    ...(quotes.length
      ? quotes
      : ["Select a relevant example from your experience."]),
    "\nSTAR story bank",
    ...storyLines(work.stories),
    ...(work.stories.length
      ? []
      : ["Draft a story with a specific situation, task, action and result."]),
    "\nStudy priorities",
    ...(plan.gaps.length
      ? plan.gaps.map(
          (s) => "Practise " + s + " and create a small worked example.",
        )
      : ["Review the role, prepare one example and rehearse it aloud."]),
    ...(unknown.length
      ? [
          "Tayo does not know these terms from the posting, so read up on them yourself: " +
            unknown.join(", ") +
            ".",
        ]
      : []),
    "\n30 / 60 / 90 days",
    ...plan.plan,
    "\nConfirm the actual interview format with the recruiter. These questions are for rehearsal.",
  ]
    .filter(Boolean)
    .join("\n");
}
export function offerCash(
  fixed: number,
  variable: number,
  bonus: number,
  payout: number,
) {
  return (
    Math.max(0, fixed) +
    (Math.max(0, variable) * Math.max(0, Math.min(100, payout))) / 100 +
    Math.max(0, bonus)
  );
}
