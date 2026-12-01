/**
 * An interview as a calendar entry that needs no account: a file any calendar opens, and a link that
 * opens Google Calendar's own "new event" page already filled in. Nothing is sent anywhere by Tayo.
 */
type Interview = { id: string; role: string; company: string };

const stamp = (date: Date) =>
  date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escaped = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/[\r\n]+/g, "\\n")
    .replace(/[,;]/g, (mark) => "\\" + mark);
const title = (job: Interview) => `${job.company} • ${job.role} interview`;

/** The start as typed into a "date and time" field, read in this device's time zone. Null when it is not a time. */
export function interviewStart(local: string): Date | null {
  const start = new Date(local);
  return Number.isFinite(start.getTime()) ? start : null;
}

/** A one-hour event as an .ics file. */
export function interviewFile(job: Interview, start: Date, now: Date = new Date()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tayo//Candidate Studio//EN",
    "BEGIN:VEVENT",
    "UID:" + escaped(job.id.replace(/[^\w-]/g, "_")) + "-interview@tayo",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(new Date(start.getTime() + 3600000)),
    "SUMMARY:" + escaped(title(job)),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Google Calendar's own page for a new one-hour event. The person saves it there, in their own account. */
export function googleCalendarLink(job: Interview, start: Date) {
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: title(job),
    dates: stamp(start) + "/" + stamp(new Date(start.getTime() + 3600000)),
  });
  return "https://calendar.google.com/calendar/render?" + query.toString();
}
