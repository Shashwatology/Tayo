import { googleAccount, isHostedVercel, type DeploymentEnv, type IdentityClaims } from "./gate.ts";

export type StudioRole = "owner" | "developer" | "student";

export function studioRole(account: IdentityClaims & { uid: string }, env: DeploymentEnv): StudioRole {
  if (!googleAccount(account) || account.email_verified !== true) return "student";
  const { uid } = account;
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

export function claudeNeedsPlus(env: DeploymentEnv) {
  return isHostedVercel(env) || env.TAYO_CLAUDE_REQUIRE_PLUS === "true";
}
