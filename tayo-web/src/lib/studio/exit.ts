export function noticeBuyout(days: string, rate: string) {
  if (!days.trim() || !rate.trim()) return null;
  const count = Number(days),
    daily = Number(rate);
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    count > 730 ||
    !Number.isFinite(daily) ||
    daily < 0 ||
    daily > 10000000
  )
    return null;
  return Math.round(count * daily * 100) / 100;
}
export function resignation(
  name: string,
  employer: string,
  manager: string,
  lastDay: string,
) {
  const day = lastDay ? new Date(lastDay + "T12:00:00") : null;
  const date =
    day && Number.isFinite(day.getTime())
      ? new Intl.DateTimeFormat("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(day)
      : "";
  return [
    "Subject: Resignation",
    "",
    `Dear ${manager.trim() || "[Manager]"},`,
    "",
    `I am writing to resign from my position at ${employer.trim() || "[current employer]"}.`,
    date
      ? `My proposed last working day is ${date}. Please confirm the date and any notice arrangements.`
      : "Please confirm my last working day and the applicable notice arrangements.",
    "",
    "I will coordinate a handover of my responsibilities. Please let me know which documents or exit steps you need from me.",
    "",
    "Thank you,",
    name.trim() || "[Your name]",
  ].join("\n");
}
export const exitChecklist = [
  {
    category: "Background verification",
    items: [
      "Check that employment dates and job titles agree across your CV and supporting documents.",
      "Ask the hiring team which documents it requires and how to send them securely.",
      "Confirm the final working date, handover owner and relieving-letter process with your current employer.",
    ],
  },
  {
    category: "Portfolio",
    items: [
      "Select two projects relevant to the new role and state your personal contribution.",
      "Confirm permission to share each artifact and remove client or employer confidential information.",
      "Check portfolio links and support each stated outcome with an artifact or a verifiable result.",
    ],
  },
];
