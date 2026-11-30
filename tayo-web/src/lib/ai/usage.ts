import "server-only";
import { adminStore } from "@/lib/account/server";
import {
  claim,
  dailyLimits,
  memoryUsage,
  within,
  type Usage,
  type UsageBook,
} from "./quota";

/**
 * Server-only collection: one document per account, holding a UTC day and how many Claude requests
 * the account started on it. The Firestore rules do not open it, so no browser can read or reset it.
 */
export const collection = "aiUsage";

function readUsage(data: Record<string, unknown> | undefined): Usage | null {
  if (!data || typeof data.day !== "string" || typeof data.count !== "number")
    return null;
  return { day: data.day, count: data.count };
}

async function firestoreUsage(): Promise<UsageBook> {
  const store = await adminStore();
  const accounts = store.collection(collection);
  return {
    update(uid, change) {
      const ref = accounts.doc(uid);
      // Read and write in one transaction: Firestore makes a second request for the same account
      // wait for the first, so two that arrive together cannot both take the last place.
      return store.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        const { usage, result } = change(readUsage(snapshot.data()));
        if (usage) transaction.set(ref, usage);
        return result;
      });
    },
  };
}

const shared = globalThis as typeof globalThis & {
  tayoMemoryUsage?: UsageBook;
};

/**
 * Where the counts live. Firestore, unless TAYO_ACCOUNT_BOOK=memory asks for the in-process book, the
 * same switch the mail records use. It exists for trying the flow on one machine and for tests.
 * Serverless instances do not share memory, so a Vercel deployment ignores that setting.
 */
export async function usageBook(): Promise<UsageBook> {
  if (process.env.TAYO_ACCOUNT_BOOK === "memory" && !process.env.VERCEL)
    return (shared.tayoMemoryUsage ??= memoryUsage());
  return firestoreUsage();
}

/**
 * Counts one request for the account against today's limit. It rejects when the count cannot be read
 * and written in time, and the caller must then refuse the request. The wait is bounded so that a
 * store that hangs gives the person an answer in seconds instead of holding the request until the
 * platform cuts it off. A write that lands after the wait still counts: the account can lose a place
 * that way, but can never gain one.
 */
export function takeRequest(uid: string, limit: number, now: number) {
  return within(
    dailyLimits.waitMs,
    usageBook().then((book) => claim(book, uid, limit, now)),
  );
}
