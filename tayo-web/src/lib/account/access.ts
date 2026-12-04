export type StudioRole = "owner" | "developer" | "student";
type Settings = Record<string, string | undefined>;

export function studioRole(uid: string, env: Settings): StudioRole {
  if (uid && uid === env.TAYO_OWNER_UID?.trim()) return "owner";
  if (uid && env.TAYO_DEVELOPER_UIDS?.split(",").some(value => value.trim() === uid)) return "developer";
  return "student";
}

export function hasActivePlus(record: {
  plan?: unknown;
  subscriptionStatus?: unknown;
  accessUntil?: unknown;
} | undefined, now = Date.now()) {
  return record?.plan === "plus" &&
    (record.subscriptionStatus === "active" || record.subscriptionStatus === "trialing") &&
    typeof record.accessUntil === "number" && record.accessUntil > now;
}

export function claudeNeedsPlus(env: Settings) {
  return env.VERCEL_ENV === "production" || env.TAYO_CLAUDE_REQUIRE_PLUS === "true";
}
