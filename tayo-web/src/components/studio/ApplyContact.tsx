"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { friendlyAccountError } from "@/lib/account/client";
import { contactFields, importEmptyContactFields, type ContactProfile } from "@/lib/account/contact-profile";
import { importGoogleContact } from "@/lib/account/google";

export function ApplyContact({ contact, setContact, signedIn }: {
  contact: ContactProfile;
  setContact: Dispatch<SetStateAction<ContactProfile>>;
  signedIn: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function importContact() {
    setBusy(true);
    setMessage("");
    try {
      const result = await importGoogleContact();
      setContact(draft => importEmptyContactFields(draft, result));
      setMessage(Object.values(result).some(Boolean)
        ? "Available Google details were added to empty fields. Review them before applying."
        : "Google returned no phone or address for this profile.");
    } catch (error) {
      setMessage(friendlyAccountError(error));
    } finally {
      setBusy(false);
    }
  }
  return <>
    <p>Review these details before copying them to the Chrome extension. Tayo keeps this draft on this page for your visit.</p>
    <div className="stu-pair">
      {contactFields.map(([key, label, autoComplete, maxLength]) => <label key={key}>
        {label}
        <input name={key} autoComplete={autoComplete} maxLength={maxLength}
          type={key === "email" || key === "phone" ? autoComplete : "text"}
          value={contact[key] || ""} onChange={event => {
            const value = event.target.value;
            setContact(draft => ({ ...draft, [key]: value }));
          }} />
      </label>)}
    </div>
    <div className="stu-actions">
      {signedIn && <button type="button" className="stu-outline" disabled={busy} onClick={() => void importContact()}>
        {busy ? "Importing…" : "Import phone and address from Google"}
      </button>}
      <button type="button" className="stu-outline" disabled={!Object.values(contact).some(value => value.trim())}
        onClick={() => void navigator.clipboard.writeText(JSON.stringify(contact))
          .then(() => setMessage("Copied. Paste into Import from Tayo in the Chrome extension."))
          .catch(() => setMessage("Clipboard unavailable. Enter these details in the extension."))}>
        Copy for Chrome extension
      </button>
    </div>
    <p role="status">{message}</p>
  </>;
}
