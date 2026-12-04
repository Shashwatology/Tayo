import { fillContactFields } from "./fill.js";
const form = document.querySelector("#profile");
const remember = document.querySelector("#remember");
const status = document.querySelector("#status");
const submit = form.querySelector('button[type="submit"]');
const fields = ["firstName", "lastName", "email", "phone", "address", "address2", "city", "region", "postalCode", "country", "linkedin"];
const saved = (await chrome.storage.local.get("contact")).contact;
if (saved) {
  for (const key of fields)
    form.elements[key].value = typeof saved[key] === "string" ? saved[key] : "";
  remember.checked = true;
}
const importBox = document.querySelector("#import-contact");
importBox.addEventListener("input", () => {
  let values;
  try { values = JSON.parse(importBox.value); } catch {
    status.textContent = "Paste the contact details copied from Tayo.";
    return;
  }
  if (!values || typeof values !== "object" || Array.isArray(values)) return;
  let filled = 0;
  for (const key of fields) {
    const input = form.elements[key];
    if (typeof values[key] !== "string" || !values[key].trim() || input.value) continue;
    input.value = values[key].trim().slice(0, input.maxLength);
    filled++;
  }
  importBox.value = "";
  status.textContent = filled ? "Contact details imported. Review before filling." : "There were no new contact details for empty fields.";
});
remember.addEventListener("change", async () => {
  if (!remember.checked) {
    await chrome.storage.local.remove("contact");
    status.textContent = "Saved contact details cleared.";
  }
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const contact = Object.fromEntries(
    fields.map((key) => [key, form.elements[key].value.trim()]),
  );
  if (!Object.values(contact).some(Boolean)) {
    status.textContent = "Enter at least one contact field.";
    return;
  }
  submit.disabled = true;
  try {
    if (remember.checked) await chrome.storage.local.set({ contact });
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (
      !tab?.id ||
      !tab.url ||
      !/^https:\/\/(?:[a-z0-9-]+\.)*(?:greenhouse\.io|lever\.co|myworkdayjobs\.com|myworkdaysite\.com|ashbyhq\.com|smartrecruiters\.com|icims\.com|successfactors\.(?:com|eu)|taleo\.net)\//i.test(
        tab.url,
      )
    ) {
      status.textContent =
        "Open a supported employer application form, then click Fill this form.";
      return;
    }
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillContactFields,
      args: [contact],
    });
    const count = frame?.result ?? 0;
    status.textContent = count
      ? `Filled ${count} empty field${count === 1 ? "" : "s"}. Review before submitting.`
      : "No supported empty contact fields were found on this page.";
  } catch {
    status.textContent =
      "This page could not be filled. Check the form manually.";
  } finally {
    submit.disabled = false;
  }
});
