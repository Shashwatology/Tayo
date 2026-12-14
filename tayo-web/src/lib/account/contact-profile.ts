export const contactFields = [
  ["firstName", "First name", "given-name", 100],
  ["lastName", "Last name", "family-name", 100],
  ["email", "Email", "email", 254],
  ["phone", "Phone", "tel", 40],
  ["address", "Street address", "address-line1", 240],
  ["address2", "Apartment or unit", "address-line2", 240],
  ["city", "City", "address-level2", 100],
  ["region", "State or province", "address-level1", 100],
  ["postalCode", "Postal code", "postal-code", 30],
  ["country", "Country", "country-name", 100],
] as const;

export type ContactProfile = Partial<Record<(typeof contactFields)[number][0], string>>;
const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export function contactFromAccount(user: { displayName: string | null; email: string | null; emailVerified: boolean; phoneNumber: string | null } | null): ContactProfile {
  if (!user) return {};
  const [firstName = "", ...lastName] = clean(user.displayName, 200).split(" ");
  return {
    firstName: clean(firstName, 100),
    lastName: clean(lastName.join(" "), 100),
    email: user.emailVerified ? clean(user.email, 254) : "",
    phone: clean(user.phoneNumber, 40),
  };
}

function primary<T extends { metadata?: { primary?: boolean } }>(values?: T[]) {
  return values?.find(item => item.metadata?.primary) ?? values?.[0];
}

type Metadata = { metadata?: { primary?: boolean } };
type PeopleContact = {
  phoneNumbers?: (Metadata & { value?: string; canonicalForm?: string })[];
  addresses?: (Metadata & { streetAddress?: string; extendedAddress?: string; city?: string; region?: string; postalCode?: string; country?: string })[];
};

export function contactFromPeople(profile: PeopleContact): ContactProfile {
  const phone = primary(profile.phoneNumbers);
  const address = primary(profile.addresses);
  return {
    phone: clean(phone?.canonicalForm || phone?.value, 40),
    address: clean(address?.streetAddress, 240),
    address2: clean(address?.extendedAddress, 240),
    city: clean(address?.city, 100),
    region: clean(address?.region, 100),
    postalCode: clean(address?.postalCode, 30),
    country: clean(address?.country, 100),
  };
}

export function importEmptyContactFields(draft: ContactProfile, incoming: ContactProfile): ContactProfile {
  const next = { ...draft };
  for (const [key] of contactFields) if (!next[key]?.trim() && incoming[key]) next[key] = incoming[key];
  return next;
}
