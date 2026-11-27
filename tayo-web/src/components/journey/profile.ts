import { useSyncExternalStore } from "react";
import { ownerProfile, type SheetProfile } from "./data";

/**
 * What is printed on the travelling sheet. It lives in memory for this tab only:
 * nothing here is written to storage or sent to Tayo.
 */
let current: SheetProfile = ownerProfile;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSheetProfile(next: SheetProfile | null) {
  current = next ?? ownerProfile;
  listeners.forEach((listener) => listener());
}

export function useSheetProfile() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => ownerProfile,
  );
}
