"use client";

import { GoogleAuthProvider, reauthenticateWithPopup } from "firebase/auth";
import { accountAuth } from "./client";
import { contactFromPeople } from "./contact-profile";

async function authorize(...scopes: string[]) {
  const current = accountAuth().currentUser;
  if (!current) throw new Error("Sign in with Google to connect your workspace.");
  const provider = new GoogleAuthProvider();
  for (const scope of scopes) provider.addScope("https://www.googleapis.com/auth/" + scope);
  provider.setCustomParameters({ login_hint: current.email || "", prompt: "consent" });
  const result = await reauthenticateWithPopup(current, provider);
  const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
  if (!token || result.user.uid !== current.uid) throw new Error("Google could not authorize this action.");
  return token;
}

export async function importGoogleContact() {
  const token = await authorize("user.phonenumbers.read", "user.addresses.read");
  const endpoint = "https://people.googleapis.com/v1/people/me?personFields=phoneNumbers,addresses&sources=READ_SOURCE_TYPE_PROFILE";
  const response = await fetch(endpoint, {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error("Google could not provide your contact details. You can fill them in manually.");
  return contactFromPeople(await response.json());
}

async function googleFetch(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch("https://www.googleapis.com/" + path, {
    ...init, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    cache: "no-store", signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(response.status === 403
    ? "Google declined this permission. Check the connected app and Google API settings."
    : "Google could not confirm the request. Check Gmail or Calendar before trying again.");
  return response.json();
}

function encodeMail(text: string) {
  return btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join(""));
}

export type MailStage = "applied" | "assessment" | "interview" | "rejected" | "offer";

export function suggestion(subject: string): MailStage | undefined {
  if (/regret|unfortunately|unsuccessful|not selected|unable to proceed|not moving forward|rejection/i.test(subject)) return "rejected";
  if (/offer letter|offer of employment|job offer/i.test(subject)) return "offer";
  if (/assessment|coding (test|challenge)|take.home/i.test(subject)) return "assessment";
  if (/interview|schedule a call/i.test(subject)) return "interview";
  if (/application received|thank you for applying|received your application/i.test(subject)) return "applied";
}

export type MailSuggestion = { id: string; subject: string; sender: string; stage: MailStage };

export async function findUpdates(company: string): Promise<MailSuggestion[]> {
  const name = company.replace(/[^\p{L}\p{N} .&-]/gu, " ").trim().slice(0, 100);
  if (!name) throw new Error("Select a company first.");
  const token = await authorize("gmail.readonly");
  const query = new URLSearchParams({ q: `in:inbox newer_than:90d "${name}"`, maxResults: "12" });
  const list = await googleFetch("gmail/v1/users/me/messages?" + query, token);
  const candidates = await Promise.all((list.messages ?? []).map(async (entry: { id: string }) => {
    const mail = await googleFetch(`gmail/v1/users/me/messages/${encodeURIComponent(entry.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, token);
    const headers: {name: string; value: string}[] = mail.payload?.headers || [];
    const header = (name: string) => headers.find(item => item.name.toLowerCase() === name)?.value || "";
    const subject = header("subject");
    return { id: entry.id, subject, sender: header("from"), stage: suggestion(subject) };
  }));
  return candidates.filter((item): item is MailSuggestion => Boolean(item.stage));
}

export async function sendApprovedMail(to: string, subject: string, body: string) {
  if (!/^[^\s<>,;@]+@[^\s<>,;@]+\.[^\s<>,;@]+$/.test(to) || /[\r\n]/.test(subject)) throw new Error("Check the recipient and subject.");
  if (!subject.trim() || !body.trim() || body.length > 15000 || subject.length > 160) throw new Error("Add a subject and a message of up to 15,000 characters.");
  const token = await authorize("gmail.send");
  const encodedBody = encodeMail(body.replace(/\r?\n/g, "\r\n")).match(/.{1,76}/g)?.join("\r\n");
  const mime = [`To: ${to}`, `Subject: =?UTF-8?B?${encodeMail(subject)}?=`, "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", encodedBody].join("\r\n");
  await googleFetch("gmail/v1/users/me/messages/send", token, {
    method: "POST", body: JSON.stringify({ raw: encodeMail(mime).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") }),
  });
}

export async function addInterview(company: string, role: string, localDate: string) {
  const start = new Date(localDate);
  if (!Number.isFinite(start.valueOf()) || start.getTime() <= Date.now()) throw new Error("Choose a future interview time.");
  const token = await authorize("calendar.events.owned");
  const event = await googleFetch("calendar/v3/calendars/primary/events?sendUpdates=none", token, {
    method: "POST", body: JSON.stringify({
      summary: `${company} • ${role} interview`, visibility: "private",
      start: { dateTime: start.toISOString() }, end: { dateTime: new Date(start.valueOf() + 3600000).toISOString() },
    }),
  });
  return String(event.htmlLink || "");
}
