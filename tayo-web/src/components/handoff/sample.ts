/** Fictional candidate and authored project examples used throughout the handoff. */
export const sampleResume = {
  name: "Aman Kumar",
  role: "Data operations intern",
  location: "Pune, India",
  email: "aman.kumar@example.com",
  education: "B.E. in Computer Science",
  years: "2023–2027",
  roughLine: "Helped with reporting.",
  sourceNote:
    "I combined three campus ticket exports in Python and checked the totals.",
  summary:
    "Final-year computer science student seeking a data operations internship. I work with small, messy exports and write checks that help a reader trace a report back to its source.",
  projects: [
    {
      title: "Campus ticket report",
      subtitle: "Campus help desk · Weekly reporting",
      bullets: [
        "Combined CSV exports from three campus help desks into one weekly report using Python.",
        "Kept the originating desk and ticket ID on every row so readers could trace a ticket back to its export.",
      ],
      source: "/handoff/evidence/weekly-report.py.txt",
    },
    {
      title: "Report reconciliation",
      subtitle: "Campus help desk · Quality checks",
      bullets: [
        "Compared each desk’s source row count with its count in the combined report.",
        "Checked ticket IDs within each desk to catch missing or repeated records even when row totals matched.",
      ],
      source: "/handoff/evidence/check-report.py.txt",
    },
  ],
  skills: ["Python", "CSV processing", "Data reconciliation"],
} as const;
