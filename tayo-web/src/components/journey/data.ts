import type { LucideIcon } from "lucide-react";
import {
  CalendarClock,
  FileText,
  ListChecks,
  Mail,
  Search,
} from "lucide-react";

/**
 * Status labels describe what the code does today, not the roadmap.
 * "live"    – works in Career Studio now.
 * "partial" – part of the job works in Studio now, the rest is being built.
 * "build"   – not in the product yet.
 */
export type AgentStatus = "live" | "partial" | "build";

export const statusLabel: Record<AgentStatus, string> = {
  live: "Live in Studio",
  partial: "Live in part",
  build: "In build",
};

export type Agent = {
  id: "research" | "resume" | "outreach" | "scheduler" | "prep";
  name: string;
  /** One line for the flowchart card. */
  short: string;
  /** Shown under the flowchart while this agent is lit in the story. */
  working: string;
  does: string;
  reads: string;
  tools: string[];
  status: AgentStatus;
  today: string;
  next: string;
  approval: string;
  icon: LucideIcon;
};

export const agents: Agent[] = [
  {
    id: "research",
    name: "Research agent",
    short: "Finds open roles that match your skills.",
    working: "Research agent · finds a role that fits the work you have done",
    does: "Reads employer job boards, puts the openings closest to your target role and your résumé’s skills first, and says why. You choose which to keep.",
    reads:
      "Public postings on employer boards. Every role links back to the original listing.",
    tools: ["Greenhouse", "Lever"],
    status: "live",
    today:
      "47 employer boards through Greenhouse, Lever and Ashby, plus Freelancer projects and We Work Remotely. Studio lists the openings closest to your target role and to the skills found in your résumé first, one employer at a time or across all 47, and says why. For that, Tayo’s server receives the target role and the names of those skills. The résumé text stays in your browser. A daily run records what each feed returned.",
    next: "Sites with no open feed, such as LinkedIn and Fiverr. Today you paste those links in yourself.",
    approval: "It never applies for you.",
    icon: Search,
  },
  {
    id: "resume",
    name: "Résumé agent",
    short: "Rebuilds the page around work you can show.",
    working: "Résumé agent · lifts your strongest proof to the top",
    does: "Pulls your real projects, ties each skill to the line that proves it and lays out a new résumé for one role.",
    reads:
      "Your PDF, read on this device, and your public GitHub repositories.",
    tools: ["GitHub", "Your PDF"],
    status: "partial",
    today:
      "On-device PDF reading, skill evidence, and a role-specific résumé you edit and save as an A4 PDF in Studio. Studio can attach a public GitHub repository and asks GitHub whether your account has commits in it. What it cannot confirm is saved as your own statement. Where Claude is switched on and you are signed in, you can ask it to tailor the summary and bullets to one role. The GitHub lookup runs live on this page.",
    next: "Pulling GitHub projects into the draft without retyping, and a choice of page designs.",
    approval: "You edit the draft and download it yourself.",
    icon: FileText,
  },
  {
    id: "outreach",
    name: "Outreach agent",
    short: "Drafts the email. You approve before it sends.",
    working: "Outreach agent · drafts the email, then waits for your yes",
    does: "Writes a short, specific email for the role from your own evidence, then waits for you.",
    reads: "The role, your strongest project and the draft you edit.",
    tools: ["Gmail"],
    status: "partial",
    today:
      "Studio writes a referral draft from your résumé and the posting, to copy or to open in your own mail app. Where Google sign-in is enabled, Studio sends the email from your own Gmail when you press Approve and send. Where Claude is switched on and you are signed in, you can ask it to write the draft from your résumé and the job description.",
    next: "Finding the right contact and timed follow-ups.",
    approval: "Every email needs your click. There is no auto-send.",
    icon: Mail,
  },
  {
    id: "scheduler",
    name: "Scheduler agent",
    short: "Spots the interview and puts it on your calendar.",
    working: "Scheduler agent · holds the interview time on your calendar",
    does: "Watches for replies, moves the application to the right stage and keeps the interview time.",
    reads:
      "Recent subject lines in your inbox, with your permission, and your calendar.",
    tools: ["Gmail", "Calendar"],
    status: "partial",
    today:
      "Studio gives you a calendar file or a Google Calendar link for an interview without sign-in. With Google sign-in it can read recent subject lines to suggest a stage and add a private interview event to your Google Calendar.",
    next: "Proposing time slots, reminders and rescheduling.",
    approval: "You confirm the stage and the calendar entry.",
    icon: CalendarClock,
  },
  {
    id: "prep",
    name: "Interview prep agent",
    short: "Turns the role into questions to practise.",
    working: "Interview prep agent · turns the role into questions to practise",
    does: "Builds a study file for the role: likely rounds, practice questions and the stories from your résumé worth telling.",
    reads: "The posting, your résumé lines and your own notes.",
    tools: ["Study file"],
    status: "live",
    today:
      "A role-specific interview guide you can download or print from Studio. Where Claude is switched on and you are signed in, you can ask it to write one instead, which sends your résumé text and the job description to Anthropic.",
    next: "Mock interviews with feedback.",
    // One short promise: it is shown on the card in the story as well.
    approval: "The guide is built on your device, unless you ask Claude to write it.",
    icon: ListChecks,
  },
];

export const leadAgent = {
  name: "Tayo lead agent",
  short: "Reads the sheet and hands out the work.",
  status: "build" as AgentStatus,
  today:
    "In Studio the agent desk groups the tools and you choose which one to run.",
  next: "One run that passes the work from agent to agent.",
};

/** Text printed on the travelling sheet. Decorative; the page copy carries the meaning. */
export type SheetProfile = {
  /** "owner" shows the scanned first page of the real résumé; "github" is a visitor's lookup. */
  source: "owner" | "github";
  name: string;
  headline: string;
  /** Label and line pairs for the first page when there is no scan of a real one. */
  before: [string, string][];
  role: string;
  evidenceLabel: string;
  evidence: string;
  repoLabel: string;
  repo: { name: string; meta: string };
  proofLabel: string;
  proof: string;
  /** Subject line of the email the Outreach agent drafts. */
  subject: string;
  /** Practice questions from the Interview prep agent. */
  questions: [string, string];
};

/**
 * Every line here is taken from Shashwat Upadhyay's résumé of 28 October 2026.
 * Nothing is added or improved: the agents in the story only reorder it.
 * The role is a sample, not a real application.
 */
export const ownerProfile: SheetProfile = {
  source: "owner",
  name: "Shashwat Upadhyay",
  headline: "AI researcher · B.S. Data Science, IIT Madras",
  before: [],
  role: "ML research intern",
  evidenceLabel: "Evidence for this role",
  evidence:
    "Designed YOLOv8 detection and segmentation pipelines for a 12k+ sample imaging corpus. Detection accuracy 81% → 92%.",
  repoLabel: "From GitHub",
  repo: { name: "SentinelAI", meta: "SSH threat detection" },
  proofLabel: "Published",
  proof: "IoMT wearable for remote patient monitoring. Best Paper, DASDA 2025.",
  subject: "ML research intern · YOLOv8 pipelines, 81% → 92%",
  questions: [
    "How did you get from 81% to 92%?",
    "What did the first version get wrong?",
  ],
};

/**
 * Where those three proofs sit on the scanned page, as fractions of it
 * (left, top, right, bottom). Measured from the PDF, in the order they are picked.
 */
export const ownerPicks: [number, number, number, number][] = [
  [0.0771, 0.5252, 0.9464, 0.55],
  [0.0595, 0.6913, 0.72, 0.7031],
  [0.0849, 0.2319, 0.8798, 0.2568],
];
