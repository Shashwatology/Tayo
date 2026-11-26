type Transfer = { uid: string; value: unknown; expires: number };
let transfer: Transfer | null = null;
let timeout: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export function discardGuestTransfer() {
  clearTimeout(timeout);
  transfer = null;
  listeners.forEach(listener => listener());
}

export function offerGuestTransfer(uid: string, value: unknown, lifetime = 120000) {
  clearTimeout(timeout);
  transfer = { uid, value, expires: Date.now() + lifetime };
  timeout = setTimeout(discardGuestTransfer, lifetime);
  listeners.forEach(listener => listener());
}

export function readGuestTransfer(uid: string) {
  return transfer && transfer.uid === uid && Date.now() < transfer.expires ? transfer : null;
}

export function onGuestTransfer(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
