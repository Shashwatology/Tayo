import "server-only";
import { adminStore } from "@/lib/account/server";
import { memoryBook, type AccountBook, type AccountEntry } from "./journal";

/** Server-only collection: one document per account, holding its address, name and what has been sent. */
export const collection = "accounts";

const numbers = [
  "createdAt",
  "welcomeAt",
  "welcomeTries",
  "welcomeTriedAt",
  "resumeAt",
  "remindAt",
  "remindedAt",
  "remindTries",
  "sheetAt",
  "sheetsToday",
] as const;

function readEntry(data: Record<string, unknown> | undefined): AccountEntry | null {
  if (!data || typeof data.email !== "string") return null;
  const entry: AccountEntry = {
    email: data.email,
    name: typeof data.name === "string" ? data.name : "",
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
  };
  for (const key of numbers)
    if (typeof data[key] === "number") entry[key] = data[key] as number;
  if (typeof data.sheetDay === "string") entry.sheetDay = data.sheetDay;
  return entry;
}

async function firestoreBook(): Promise<AccountBook> {
  const store = await adminStore();
  const accounts = store.collection(collection);
  return {
    update(uid, change) {
      const ref = accounts.doc(uid);
      return store.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        const { entry, result } = change(readEntry(snapshot.data()));
        // A full replace: a field left out of `entry` is removed from the document.
        if (entry)
          transaction.set(
            ref,
            Object.fromEntries(
              Object.entries(entry).filter(([, value]) => value !== undefined),
            ),
          );
        return result;
      });
    },
    async due(now, limit) {
      const found = await accounts
        .where("remindAt", "<=", now)
        .orderBy("remindAt")
        .limit(limit)
        .select()
        .get();
      return found.docs.map((doc) => doc.id);
    },
  };
}

const shared = globalThis as typeof globalThis & { tayoMemoryBook?: AccountBook };

/**
 * Where account entries live. Firestore, unless TAYO_ACCOUNT_BOOK=memory asks for the in-process book,
 * which exists for trying the flow on one machine and for tests. Serverless instances do not share
 * memory, so a Vercel deployment ignores that setting.
 */
export async function accountBook(): Promise<AccountBook> {
  if (process.env.TAYO_ACCOUNT_BOOK === "memory" && !process.env.VERCEL)
    return (shared.tayoMemoryBook ??= memoryBook());
  return firestoreBook();
}
