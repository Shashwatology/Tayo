// Chrome serializes this function into the active tab. Keep its helpers inside.
export function fillContactFields(contact) {
  const rules = {
    firstName: /^(firstname|givenname|legalnamefirstname|namegivenname)$/,
    lastName:
      /^(lastname|surname|familyname|legalnamelastname|namefamilyname)$/,
    fullName: /^(name|fullname|candidatename)$/,
    email: /^(email|emailaddress|applicantemail|emailinput)$/,
    phone:
      /^(phone|phonenumber|mobile|mobilephone|mobilephonenumber|tel|appphone)$/,
    address: /^(address|addresslineone|addressline1|streetaddress|streetaddressline1|mailingaddress)$/,
    address2: /^(addresslinetwo|addressline2|streetaddressline2|apartment|apartmentorsuite)$/,
    city: /^(city|town|cityortown|addresslevel2)$/,
    region: /^(state|province|stateorprovince|stateprovince|addresslevel1)$/,
    postalCode: /^(postalcode|zipcode|zip|postcode|zippostalcode)$/,
    country: /^(country|countryname)$/,
    linkedin:
      /^(linkedin|linkedinurl|linkedinprofile|linkedinprofileurl|urlslinkedin)$/,
  };
  const values = {
    ...contact,
    fullName: [contact.firstName, contact.lastName].filter(Boolean).join(" "),
  };
  const nativeSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set;
  let filled = 0;
  for (const input of document.querySelectorAll("input")) {
    if (
      !["text", "email", "tel", "url"].includes(input.type) ||
      input.value ||
      input.disabled ||
      input.readOnly ||
      input.closest("[hidden],[aria-hidden=true]") ||
      !input.getClientRects().length ||
      getComputedStyle(input).visibility !== "visible"
    )
      continue;
    const labels = [
      ...Array.from(input.labels ?? [], (label) => label.innerText),
      input.getAttribute("aria-label"),
      ...(input.getAttribute("aria-labelledby") ?? "")
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent),
    ].filter(Boolean);
    const attributes = [
      input.name,
      input.id,
      input.dataset.automationId,
    ].filter(Boolean);
    if (
      [
        ...labels,
        ...attributes,
        input.autocomplete,
        input.closest("fieldset")?.querySelector(":scope > legend")
          ?.textContent,
      ]
        .filter(Boolean)
        .some((t) =>
          /reference|referee|emergency|manager|supervisor|referr(?:er|al)|recruiter|parent|guardian|previous|confirm|employer|university|school|organisation|organization|billing|shipping|demographic|nationality/i.test(
            t,
          ),
        )
    )
      continue;
    const hints = labels.length ? labels : [...attributes, input.autocomplete];
    const normalized = hints.filter(Boolean).map((t) =>
      t
        .toLowerCase()
        .replace(/\brequired\b/g, "")
        .replace(/[^a-z0-9]/g, ""),
    );
    const key = Object.keys(rules).find((k) =>
      normalized.some((h) => rules[k].test(h)),
    );
    if (!key || !values[key]) continue;
    nativeSetter.call(input, values[key]);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    filled++;
  }
  return filled;
}
