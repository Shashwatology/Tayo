"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-context";

/**
 * The research pages read and change one account's work, and the service behind them answers only a
 * signed-in account. A visitor with no session is taken to sign-in instead of being shown a page of
 * failed requests. Returns true once the account is known, so a page can wait before it asks the
 * service for anything.
 */
export function useResearchSession() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/login");
  }, [isAuthenticated, isLoading, router]);
  return isAuthenticated;
}
