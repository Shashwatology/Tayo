/**
 * The three letters Tayo sends. Each comes as plain text and as HTML with inline styles and table layout,
 * which is what mail clients render reliably. Nothing here promises an interview or an offer.
 */
export type Letter = { subject: string; text: string; html: string };

export type SheetNumbers = {
  /** The role the sheet was matched against, or "" when the person named none. */
  target: string;
  /** When the boards were read, in milliseconds. */
  readAt: number;
  boardsRead: number;
  boardsMissed: number;
  /** Employers with at least one matching opening. */
  companies: number;
  /** Openings read across all boards. */
  openings: number;
  matching: number;
  /** Up to five of the closest matches. */
  top: { company: string; role: string; location: string; url: string }[];
};

const ink = "#1b201e";
const paper = "#f8f7f2";
const card = "#fffefa";
const line = "#d9d9cf";
const muted = "#575e59";
const coral = "#e2603a";
const serif = "Georgia, 'Times New Roman', serif";
const sans = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
const count = (value: number) => Math.max(0, Math.round(value)).toLocaleString("en-IN");
const plural = (value: number, one: string, many: string) =>
  count(value) + " " + (value === 1 ? one : many);

/** The name to greet with: the first word of the account's name, or nothing we would have to guess. */
export function firstName(name: string) {
  const word = oneLine(name).split(" ")[0] ?? "";
  return /^[\p{L}\p{M}'’.-]{1,40}$/u.test(word) ? word : "";
}
const greeting = (name: string) => (firstName(name) ? "Hi " + firstName(name) + "," : "Hi,");

function safeLink(value: string) {
  try {
    const url = new URL(value);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return (url.protocol === "https:" || (url.protocol === "http:" && local)) &&
      !url.username &&
      !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
const studioLink = (origin: string) => safeLink(origin + "/studio?tab=map");

export function istTime(when: number) {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(when)) + " IST"
  );
}

type Step = { title: string; detail: string };
type Layout = {
  preview: string;
  heading: string;
  opening: string[];
  steps?: Step[];
  rows?: { label: string; href: string; note: string }[];
  rowsTitle?: string;
  closing: string[];
  action?: { label: string; href: string };
  origin: string;
};

const promise = "Tayo does not promise interviews or offers.";
const reason = "You are getting this because you signed in to Tayo with this Google account.";

function text(layout: Layout) {
  return [
    ...layout.opening,
    ...(layout.steps
      ? [layout.steps.map((step, i) => `${i + 1}. ${step.title} ${step.detail}`).join("\n")]
      : []),
    ...(layout.rows?.length
      ? [
          [layout.rowsTitle, ...layout.rows.map((row, i) =>
            `${i + 1}. ${row.label}${row.note ? " · " + row.note : ""}${row.href ? "\n   " + row.href : ""}`,
          )].filter(Boolean).join("\n"),
        ]
      : []),
    ...(layout.action?.href ? [layout.action.label + ": " + layout.action.href] : []),
    ...layout.closing,
    promise,
    "Tayo" + (safeLink(layout.origin) ? "\n" + safeLink(layout.origin) : ""),
    reason,
  ].join("\n\n");
}

function html(layout: Layout) {
  const paragraph = (value: string, color = ink) =>
    `<p style="margin:0 0 16px;font:400 16px/1.6 ${sans};color:${color};">${escapeHtml(value)}</p>`;
  const steps = layout.steps
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;">${layout.steps
        .map(
          (step, i) =>
            `<tr><td width="40" valign="top" style="padding:0 0 14px;"><div style="width:28px;height:28px;border-radius:7px;background:${ink};color:${card};font:600 14px/28px ${sans};text-align:center;">${i + 1}</div></td>` +
            `<td valign="top" style="padding:2px 0 14px;font:400 15px/1.55 ${sans};color:${ink};"><strong style="font-weight:650;">${escapeHtml(step.title)}</strong> <span style="color:${muted};">${escapeHtml(step.detail)}</span></td></tr>`,
        )
        .join("")}</table>`
    : "";
  const rows = layout.rows?.length
    ? `<p style="margin:8px 0 8px;font:600 12px/1.4 ${sans};letter-spacing:.06em;text-transform:uppercase;color:${muted};">${escapeHtml(layout.rowsTitle ?? "")}</p>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid ${line};">${layout.rows
        .map((row) => {
          const label = escapeHtml(row.label);
          const href = safeLink(row.href);
          return `<tr><td style="padding:11px 0;border-bottom:1px solid ${line};font:400 15px/1.45 ${sans};color:${ink};">${
            href ? `<a href="${escapeHtml(href)}" style="color:${ink};font-weight:650;text-decoration:underline;">${label}</a>` : `<strong style="font-weight:650;">${label}</strong>`
          }${row.note ? `<br><span style="color:${muted};font-size:14px;">${escapeHtml(row.note)}</span>` : ""}</td></tr>`;
        })
        .join("")}</table>`
    : "";
  const action = layout.action?.href
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 24px;"><tr><td style="border-radius:10px;background:${ink};">` +
      `<a href="${escapeHtml(layout.action.href)}" style="display:inline-block;padding:13px 22px;font:600 15px/1 ${sans};color:${card};text-decoration:none;">${escapeHtml(layout.action.label)} <span style="color:${coral};">&rarr;</span></a></td></tr></table>`
    : "";
  const home = safeLink(layout.origin);
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(layout.heading)}</title></head>` +
    `<body style="margin:0;padding:0;background:${paper};">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${paper};">${escapeHtml(layout.preview)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${paper};"><tr><td align="center" style="padding:32px 16px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">` +
    `<tr><td style="padding:0 4px 18px;font:400 26px/1 ${serif};color:${ink};">Tayo<span style="color:${coral};">.</span></td></tr>` +
    `<tr><td style="padding:32px 30px 14px;background:${card};border:1px solid ${line};border-radius:14px;">` +
    `<h1 style="margin:0 0 20px;font:400 30px/1.15 ${serif};letter-spacing:-.01em;color:${ink};">${escapeHtml(layout.heading)}</h1>` +
    layout.opening.map((value) => paragraph(value)).join("") +
    steps +
    rows +
    action +
    layout.closing.map((value) => paragraph(value, muted)).join("") +
    `</td></tr>` +
    `<tr><td style="padding:18px 6px 0;font:400 13px/1.6 ${sans};color:${muted};">${escapeHtml(promise)}<br>${escapeHtml(reason)}` +
    (home ? `<br><a href="${escapeHtml(home)}" style="color:${muted};">${escapeHtml(new URL(home).host)}</a>` : "") +
    `</td></tr></table></td></tr></table></body></html>`
  );
}

const letter = (subject: string, layout: Layout): Letter => ({
  subject: oneLine(subject),
  text: text(layout),
  html: html(layout),
});

function wait(minutes: number) {
  if (minutes < 1) return "soon";
  if (minutes === 60) return "in an hour";
  if (minutes % 60 === 0 && minutes > 60) return `in ${minutes / 60} hours`;
  return `in ${plural(minutes, "minute", "minutes")}`;
}

export function welcomeLetter(p: { name: string; origin: string; reminderMinutes: number }): Letter {
  const first = firstName(p.name);
  return letter(first ? `Welcome to Tayo, ${first}` : "Welcome to Tayo", {
    preview: "Your studio is open. Add your résumé and Tayo emails you a company sheet.",
    heading: "Your studio is open.",
    opening: [
      greeting(p.name),
      "You are signed in. Here is what your studio does once it has your résumé:",
    ],
    steps: [
      {
        title: "Reads your résumé in your browser.",
        detail: "The text stays on your device unless you save a cloud copy or ask Claude to write with it.",
      },
      {
        title: "Builds your company sheet.",
        detail: "An Excel file of employers with open roles that match your target, emailed to this address.",
      },
      {
        title: "Drafts with you.",
        detail: "Cover letters, referral notes and an interview guide, all yours to edit. Nothing goes to an employer unless you send it.",
      },
    ],
    action: { label: "Add your résumé", href: studioLink(p.origin) },
    closing: [
      `If your studio still has no résumé ${wait(p.reminderMinutes)}, Tayo sends one reminder. That is the only nudge.`,
    ],
    origin: p.origin,
  });
}

export function reminderLetter(p: { name: string; origin: string }): Letter {
  return letter("Your Tayo studio is waiting for a résumé", {
    preview: "It takes about a minute, and Tayo then emails you a company sheet.",
    heading: "One step left: your résumé.",
    opening: [
      greeting(p.name),
      "You signed in to Tayo, but your studio does not have a résumé yet. It takes about a minute:",
    ],
    steps: [
      { title: "Open your studio", detail: "and go to Career map." },
      { title: "Choose a file", detail: "(PDF, TXT or MD), or paste the text." },
      { title: "Press Build career map.", detail: "Tayo reads the employers’ public job boards and emails you a sheet of the ones with open roles that match your target." },
    ],
    action: { label: "Add your résumé", href: studioLink(p.origin) },
    closing: ["This is the only reminder Tayo sends about this."],
    origin: p.origin,
  });
}

export function sheetLetter(
  p: { name: string; origin: string; fileName: string } & SheetNumbers,
): Letter {
  const target = oneLine(p.target).slice(0, 150);
  const forWhat = target || "your résumé";
  const subject =
    p.matching > 0
      ? `Your company sheet: ${plural(p.companies, "employer has", "employers have")} roles that match ${forWhat}`
      : "Your company sheet is ready";
  const missed = p.boardsMissed > 0
    ? ` ${plural(p.boardsMissed, "board", "boards")} could not be reached and ${p.boardsMissed === 1 ? "is" : "are"} marked in the sheet.`
    : "";
  return letter(subject, {
    preview: `${plural(p.matching, "open role matches", "open roles match")} ${forWhat}. The Excel file is attached.`,
    heading: "Your company sheet is attached.",
    opening: [
      greeting(p.name),
      `Tayo read ${plural(p.boardsRead, "employer job board", "employer job boards")} on ${istTime(p.readAt)} and found ${plural(p.openings, "open role", "open roles")}.${missed}`,
      p.matching > 0
        ? `${plural(p.matching, "of them matches", "of them match")} ${forWhat}, at ${plural(p.companies, "employer", "employers")}. The file is attached as ${oneLine(p.fileName)}.`
        : `None of them matched ${forWhat} this time. The attached file, ${oneLine(p.fileName)}, still lists every employer and how many roles each has open. A broader target role usually finds more.`,
    ],
    rowsTitle: "Closest matches",
    rows: p.top.slice(0, 5).map((row) => ({
      label: oneLine(row.role).slice(0, 160),
      href: row.url,
      note: [row.company, row.location].map(oneLine).filter(Boolean).join(" · ").slice(0, 200),
    })),
    action: { label: "Open your studio", href: studioLink(p.origin) },
    closing: [
      "In the file, Companies ranks employers by matching roles, and Matching roles has one row per opening with its link and two columns for your own notes.",
      "Openings change daily, so open the posting before you apply. Tayo has not applied to anything and has not contacted anyone.",
    ],
    origin: p.origin,
  });
}
