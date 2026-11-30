/**
 * The lines of work Tayo knows, what a résumé shows of each, and what to practise for a given role.
 *
 * A field is recognised from whole words in a job title ("ux" is not found in "Linux") and from the
 * skills a résumé names. Practice is chosen from the role: a senior payments role is asked about
 * payments and system design, not handed the same drill as every other software job.
 */
import { shownSkills, skillField, type Field } from "./skills.ts";
import { hasFigure } from "./resume.ts";
import { match, postingText, reading } from "./matching.ts";

type Track = {
  name: string;
  /** Whole words in a job title that place it in this field. */
  terms: RegExp;
  fields: readonly Field[];
  round: string;
  prompts: readonly string[];
  exercise: string;
  resource: string;
};

const tracks: readonly Track[] = [
  {
    name: "Software engineering",
    terms:
      /\b(?:engineer\w*|developer|programmer|software|backend|back-end|frontend|front-end|full[- ]?stack|devops|sre|architect|sde|swe|qa|tester|web development)\b/i,
    fields: ["software"],
    round: "Technical design and DSA",
    prompts: [
      "Walk through the data flow of a project you built. Where does it fail under load?",
      "Given a stream of events, return the first duplicate. Explain your data structure, complexity and tests.",
      "Compare a breadth-first and depth-first traversal. Which would you use for a shortest unweighted path?",
    ],
    exercise:
      "Implement a hash-map or graph problem. Include an empty case, duplicates, time and space complexity.",
    resource: "https://leetcode.com/explore/",
  },
  {
    name: "Data and analytics",
    terms:
      /\b(?:data|analytics?|analyst|business intelligence|bi|machine learning|ml|ai|scientist|statistic\w*|quant\w*)\b/i,
    fields: ["data"],
    round: "SQL and analytical reasoning",
    prompts: [
      "Two dashboards disagree on active users. How would you reconcile them?",
      "Write a window-function query for each customer’s most recent transaction.",
      "Design an experiment with a primary metric, a guardrail and a stopping rule.",
    ],
    exercise:
      "Create a query for retention by cohort. Test missing events and duplicate rows.",
    resource: "https://www.postgresql.org/docs/current/tutorial.html",
  },
  {
    name: "Product and design",
    terms:
      /\b(?:product(?! engineer)|designers?|design (?:lead|manager|director)|ux|ui|user experience|creative director|art director|illustrator)\b/i,
    fields: ["design", "product"],
    round: "Portfolio and product reasoning",
    prompts: [
      "Take one portfolio decision from discovery to release. Which alternatives did you rule out?",
      "How would you test whether first-time users understand an onboarding step?",
      "How would you prioritise two improvements with conflicting stakeholder requests?",
    ],
    exercise:
      "Annotate a real artifact with the user need, trade-off, evidence and follow-up test.",
    resource: "https://design-system.service.gov.uk/",
  },
  {
    name: "Consulting and finance",
    terms:
      /\b(?:consult\w*|advisory|audit\w*|financ\w*|account(?:ant|ants|ing)|risk|tax\w*|treasury|investment|equity research|credit|underwrit\w*|actuar\w*)\b/i,
    fields: ["finance"],
    round: "Case and commercial judgement",
    prompts: [
      "A client’s revenue grew while margins fell. How would you structure the investigation?",
      "Which controls would you test before relying on a financial report?",
      "Summarise your recommendation to a client and name the largest uncertainty.",
    ],
    exercise:
      "Build a two-scenario case model. State assumptions and show sensitivity to one input.",
    resource:
      "https://www.accaglobal.com/gb/en/student/exam-support-resources.html",
  },
  {
    name: "Growth and sales",
    terms:
      /\b(?:sales|marketing|marketer|growth|account executive|business development|seo|content|brand|social media|partnerships?|copywriter|communications)\b/i,
    fields: ["growth"],
    round: "Customer and funnel review",
    prompts: [
      "How would you qualify an opportunity before a first conversation?",
      "A campaign loses conversions after signup. Which hypothesis would you test first?",
      "Describe an outreach experiment and the outcome you observed.",
    ],
    exercise:
      "Map one customer journey and design an experiment with an explicit decision rule.",
    resource: "https://academy.hubspot.com/",
  },
  {
    name: "Operations and delivery",
    terms:
      /\b(?:operations|project (?:manager|coordinator|lead)|program(?:me)? manager|delivery manager|logistics|procurement|supply chain|scrum master|pmo|human resources|hr|recruit\w*|talent|customer (?:support|service|success))\b/i,
    fields: ["operations"],
    round: "Operating scenario",
    prompts: [
      "A delivery milestone slips by two weeks. What do you investigate first?",
      "How would you agree a service-level target with two teams?",
      "Which leading indicators would show a process change is working?",
    ],
    exercise: "Map dependencies and owners on a project you have delivered.",
    resource: "https://www.pmi.org/learning/library",
  },
];
const generalTrack = {
  name: "Role-specific practice",
  round: "Role and experience review",
  prompts: [
    "Which part of your experience is closest to this role?",
    "Describe a decision you owned, the evidence you used and what changed.",
    "What would you want to learn in your first month?",
  ],
  exercise:
    "Choose a responsibility in the posting and develop a worked example using your own experience.",
  resource:
    "https://www.careeronestop.org/JobSearch/Interview/interview-and-negotiate.aspx",
};
// A title can hold words from two fields ("Data Engineer", "Financial Analyst"). The more telling
// word wins, so the fields are tried in this order and plain "engineer" comes last.
const tried = [
  "Consulting and finance",
  "Product and design",
  "Growth and sales",
  "Operations and delivery",
  "Data and analytics",
  "Software engineering",
].map((name) => tracks.find((track) => track.name === name)!);

export function trackFor(role: string) {
  return tried.find((track) => track.terms.test(role)) ?? generalTrack;
}
export const trackNames: readonly string[] = tracks.map((track) => track.name);
/** The title words that mark one of the listed fields, looked up by the field's name. */
export function trackTerms(name: string): RegExp | undefined {
  return tracks.find((track) => track.name === name)?.terms;
}

// Within software, what to practise depends on the kind of work the résumé shows.
// Each kind lists its tools in groups (a framework, a store, the rest). The task names one from each
// group the résumé shows, so it reads "FastAPI, PostgreSQL, Redis" and not three frameworks.
const kinds: {
  groups: readonly (readonly string[])[];
  task: (named: string[]) => string;
  resource: string;
}[] = [
  {
    groups: [
      ["FastAPI", "Django", "Flask", "Node.js", "Express", "NestJS", "Spring Boot", ".NET", "Ruby on Rails", "Laravel"],
      ["PostgreSQL", "MySQL", "MongoDB", "SQL Server", "SQLite"],
      ["Redis", "Kafka", "Message queues", "gRPC", "Microservices", "APIs", "Backend"],
    ],
    task: (named) =>
      `Build a small service with ${named.slice(0, 3).join(", ")}: one write that is safe to retry, one read that uses an index, and a test for each way it can fail.`,
    resource: "https://12factor.net/",
  },
  {
    groups: [
      ["Next.js", "React", "Vue", "Angular", "Svelte"],
      ["TypeScript", "JavaScript"],
      ["Tailwind CSS", "CSS", "Web accessibility", "HTML", "Frontend"],
    ],
    task: (named) =>
      `Rebuild one screen you have shipped with ${named.slice(0, 3).join(", ")}: its loading, empty and error states, keyboard use, and a test for each state.`,
    resource: "https://web.dev/learn",
  },
  {
    groups: [
      ["Flutter", "React Native", "Android", "iOS"],
      ["Kotlin", "Swift", "Dart"],
      ["Mobile development"],
    ],
    task: (named) =>
      `Build one screen with ${named.slice(0, 3).join(", ")} that works offline: what is stored on the device, how it syncs, and what the person sees when the sync fails.`,
    resource: "https://developer.android.com/courses",
  },
  {
    groups: [
      ["Kubernetes", "Docker"],
      ["Terraform", "CI/CD", "Ansible"],
      ["AWS", "GCP", "Azure", "Observability", "Site reliability", "Linux", "DevOps"],
    ],
    task: (named) =>
      `Take a small service from a commit to production with ${named.slice(0, 3).join(", ")}: the pipeline, one alert worth waking for, and a rollback you have tried.`,
    resource: "https://kubernetes.io/docs/tutorials/",
  },
];

/**
 * The lines of work a résumé shows, strongest first, each with the line that best supports it.
 * A field appears when a job title or the headline belongs to it, or when the résumé names at least
 * three of its skills. The supporting line is always a line of work done.
 */
export function directions(source: string) {
  // Only the skills the résumé names count towards a path: SQL implied by PostgreSQL does not make a data career.
  const { parsed, proof, named } = reading(source);
  const titles = [parsed.headline, ...parsed.roles.map((role) => role.title)].filter(Boolean);
  return tracks
    .map((track) => {
      const skills = named.filter((skill) => {
        const field = skillField(skill);
        return !!field && track.fields.includes(field);
      });
      const held = titles.filter((title) => trackFor(title) === track).length;
      const lines = proof
        .map((line, index) => ({
          line,
          index,
          score:
            skills.filter((skill) => shownSkills(line).has(skill)).length * 2 +
            (hasFigure(line) ? 1 : 0),
        }))
        .filter((item) => item.score >= 2)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map((item) => item.line);
      const kind =
        track.name === "Software engineering"
          ? kinds
              .map((entry) => ({
                entry,
                count: entry.groups.flat().filter((skill) => named.includes(skill)).length,
                // One tool from each group, in the groups' order.
                mine: entry.groups.flatMap((group) => group.filter((skill) => named.includes(skill)).slice(0, 1)),
              }))
              .sort((a, b) => b.count - a.count)[0]
          : undefined;
      const fitted = kind && kind.count >= 2 ? kind : undefined;
      return {
        track,
        lines,
        skills,
        /** What to practise for this path, fitted to the skills the résumé shows where Tayo can. */
        task: fitted ? fitted.entry.task(fitted.mine) : track.exercise,
        resource: fitted ? fitted.entry.resource : track.resource,
        score: held * 3 + Math.min(skills.length, 6),
        held,
      };
    })
    .filter((path) => (path.held > 0 || path.skills.length >= 3) && (path.lines.length > 0 || path.held > 0))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

// What a role is about, read from the posting. Each brings questions and a plan in its own terms.
const domains: {
  name: string;
  terms: RegExp;
  prompts: readonly string[];
  exercise: string;
  plan: readonly [string, string, string];
}[] = [
  {
    name: "payments",
    terms: /\b(?:payments?|ledgers?|upi|settlements?|reconciliation|card networks?|wallets?|billing|invoic\w+|lending)\b/i,
    prompts: [
      "A customer is charged twice after a timeout. How do you make the payment request safe to retry?",
      "Two ledgers disagree at the end of the day. How do you find the break and stop it happening again?",
    ],
    exercise:
      "Design a ledger for transfers between accounts: the tables, how a retry is made harmless, and how you would reconcile it against a bank file.",
    plan: [
      "30: Learn the money flows end to end (authorisation, settlement, reconciliation) and read the last three incident reviews.",
      "60: Ship one scoped change to a payment path behind a flag, with a rollback plan and a reconciliation check.",
      "90: Own one number, such as payment success rate or reconciliation breaks, and propose the next priority from it.",
    ],
  },
  {
    name: "data pipelines",
    terms: /\b(?:pipelines?|etl|elt|warehouse|lakehouse|streaming|batch|kafka|spark|airflow|dbt|snowflake)\b/i,
    prompts: [
      "A daily pipeline finished but the numbers are wrong. How do you find where the data went bad?",
      "The same event arrives twice and another arrives a day late. What does your pipeline do with each?",
    ],
    exercise:
      "Design a pipeline from raw events to one trusted table: how it is partitioned, how a rerun is made safe, and the checks that stop bad data reaching a dashboard.",
    plan: [
      "30: Map the sources, the owners of each table and the checks that exist today.",
      "60: Take one pipeline you can rerun safely from end to end, with a data-quality check you added.",
      "90: Own the freshness and correctness of one dataset people depend on, and propose what to fix next.",
    ],
  },
  {
    name: "machine learning",
    terms: /\b(?:machine learning|ml models?|model training|inference|llms?|recommend\w+|computer vision|nlp|fine-tun\w+)\b/i,
    prompts: [
      "Your model does well offline and worse in production. What do you check, in what order?",
      "How would you decide whether a model is good enough to ship, and who gets to say no?",
    ],
    exercise:
      "Take one model from data to a decision: the baseline, the metric that matters to the business, how you would notice it drifting, and what happens when it is wrong.",
    plan: [
      "30: Reproduce the current model’s numbers and learn how its data is made.",
      "60: Ship one measured improvement or one monitor that would have caught a past failure.",
      "90: Own a metric the business reads, and propose the next experiment from it.",
    ],
  },
  {
    name: "reliability",
    terms: /\b(?:reliability|on-call|incidents?|sre|infrastructure|kubernetes|terraform|observability|uptime|deployments?)\b/i,
    prompts: [
      "A deploy made things slower but nothing is down. How do you decide whether to roll back?",
      "Which three signals would you put on a new service’s first dashboard, and what would page someone?",
    ],
    exercise:
      "Write the runbook for one failure you have seen: how it is detected, the first five minutes, the rollback, and the change that would prevent it.",
    plan: [
      "30: Learn the deploy path and the on-call history, and shadow one incident or review.",
      "60: Remove one recurring cause of pages, or make one risky change safe to roll back.",
      "90: Own a service-level target and propose where the next reliability work should go.",
    ],
  },
  {
    name: "product interfaces",
    terms: /\b(?:frontend|front-end|react|ui components?|design systems?|accessib\w+|web apps?|mobile apps?)\b/i,
    prompts: [
      "A screen feels slow on a mid-range phone. How do you find out why, and what do you fix first?",
      "How do you make sure a new component can be used with a keyboard and a screen reader?",
    ],
    exercise:
      "Rebuild one screen with its loading, empty and error states, and write down how you would test each.",
    plan: [
      "30: Learn the component library, the release process and where users report problems.",
      "60: Ship one screen or flow end to end, with its states and tests.",
      "90: Own the quality of one user journey and propose the next improvement from what you measured.",
    ],
  },
  {
    name: "security",
    terms: /\b(?:security|threats?|vulnerab\w+|penetration|access control|zero trust|compliance|encryption)\b/i,
    prompts: [
      "You find a secret in a public repository. What do you do in the first hour?",
      "How would you threat-model a new feature that stores personal data?",
    ],
    exercise:
      "Threat-model one system you know: what is worth stealing, how someone would get to it, and the two controls you would add first.",
    plan: [
      "30: Learn what is most worth protecting and how access to it is granted today.",
      "60: Close one real gap, with a check that keeps it closed.",
      "90: Own one control end to end and propose the next risk to reduce.",
    ],
  },
];
const general: readonly [string, string, string] = [
  "30: Map the team, users, constraints and baseline metrics.",
  "60: Ship a scoped improvement and collect feedback.",
  "90: Measure impact and propose the next priority.",
];
/** How many different words of a subject a text uses. */
const mentions = (text: string, terms: RegExp) =>
  new Set(
    (text.match(new RegExp(terms.source, "gi")) ?? []).map((word) =>
      word.toLowerCase(),
    ),
  ).size;
const seniorTitle = /\b(?:senior|sr\.?|staff|principal|lead|architect|manager|head|director)\b/i;

/**
 * What to practise for one role: the round, the questions, a worked exercise and a first-ninety-days
 * plan. The posting decides what it is about; the résumé decides which of its requirements to
 * rehearse and which to study.
 */
export function prepPlan(
  source: string,
  job: { role: string; company: string; description: string },
) {
  const track = trackFor(job.role);
  const text = postingText(job.role + " " + job.description, job.company);
  const { found, gaps } = match(source, text);
  // The posting is about a subject when its title names it or its text returns to it.
  const domain = domains
    .map((entry) => ({
      entry,
      hits: mentions(text, entry.terms),
      titled: entry.terms.test(job.role),
    }))
    .filter((item) => item.titled || item.hits >= 2)
    .sort((a, b) => Number(b.titled) - Number(a.titled) || b.hits - a.hits)[0]?.entry;
  const software = track.name === "Software engineering";
  const senior = seniorTitle.test(job.role);
  const prompts: string[] = [...(domain?.prompts ?? [])];
  if (found.length)
    prompts.push(
      `The posting asks for ${found.slice(0, 3).join(", ")}. Take one piece of your own work that used ${found.length > 1 ? "them" : "it"}: what broke, how you found out, and what you changed.`,
    );
  if (gaps.length)
    prompts.push(
      `The posting asks for ${gaps.slice(0, 3).join(", ")}, which your résumé does not show. What is the closest thing you have done, and how would you close the distance in your first month?`,
    );
  // A senior software role is asked to design, not to recite an algorithm drill.
  const stock = software && senior ? [track.prompts[0], "Design a service this team would own. What are its limits, what fails first, and how would you know?"] : track.prompts;
  for (const prompt of stock) if (prompts.length < 5) prompts.push(prompt);
  return {
    track,
    domain: domain?.name ?? "",
    round: software && senior ? "System design and technical depth" : track.round,
    prompts,
    exercise: domain?.exercise ?? track.exercise,
    resource: track.resource,
    gaps,
    plan: domain?.plan ?? general,
  };
}
