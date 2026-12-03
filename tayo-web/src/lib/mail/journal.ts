/**
 * What Tayo remembers about an account in order to send it mail: who to write to and what has already gone out.
 * Everything here is plain logic over an AccountBook, so it runs the same against Firestore and in tests.
 */
export type Person = { uid: string; email: string; name: string };

export type AccountEntry = {
  email: string;
  name: string;
  createdAt: number;
  welcomeAt?: number;
  welcomeTries?: number;
  welcomeTriedAt?: number;
  resumeAt?: number;
  /** When the one résumé reminder falls due. Absent once that question is settled. */
  remindAt?: number;
  remindedAt?: number;
  remindTries?: number;
  sheetAt?: number;
  sheetDay?: string;
  sheetsToday?: number;
};

export type Change<T> = { entry?: AccountEntry; result: T };

export interface AccountBook {
  /** Runs `change` on the stored entry as one atomic step. Returning no `entry` leaves it untouched. */
  update<T>(
    uid: string,
    change: (entry: AccountEntry | null) => Change<T>,
  ): Promise<T>;
  /** Accounts whose reminder time has passed, oldest first. */
  due(now: number, limit: number): Promise<string[]>;
}

export const limits = {
  tries: 3,
  retryAfter: 60_000,
  reminderRetryAfter: 10 * 60_000,
  sheetEvery: 60_000,
  sheetsPerDay: 12,
  batch: 25,
  reminderConcurrency: 5,
};

const minute = 60_000;
const day = (now: number) => new Date(now).toISOString().slice(0, 10);

function settled(entry: AccountEntry): AccountEntry {
  const next = { ...entry };
  delete next.remindAt;
  return next;
}

/** Records a sign-in. Says whether a welcome letter should go out now; at most one caller is told yes at a time. */
export function signedIn(
  book: AccountBook,
  who: Person,
  now: number,
  reminderAfterMinutes: number,
  mailEnabled = true,
) {
  return book.update<{ first: boolean; welcome: boolean }>(who.uid, (entry) => {
    if (!entry)
      return {
        entry: {
          email: who.email,
          name: who.name,
          createdAt: now,
          remindAt: now + reminderAfterMinutes * minute,
          ...(mailEnabled ? { welcomeTries: 1, welcomeTriedAt: now } : {}),
        },
        result: { first: true, welcome: mailEnabled },
      };
    const known = { ...entry, email: who.email, name: who.name };
    const retry =
      mailEnabled &&
      entry.welcomeAt === undefined &&
      (entry.welcomeTries ?? 0) < limits.tries &&
      (entry.welcomeTriedAt === undefined ||
        now - entry.welcomeTriedAt >= limits.retryAfter);
    return {
      entry: retry
        ? {
            ...known,
            welcomeTries: (entry.welcomeTries ?? 0) + 1,
            welcomeTriedAt: now,
          }
        : known,
      result: { first: false, welcome: retry },
    };
  });
}

export function welcomed(book: AccountBook, uid: string, now: number) {
  return book.update(uid, (entry) =>
    entry ? { entry: { ...entry, welcomeAt: now }, result: true } : { result: false },
  );
}

/** Records that the account has a résumé in its studio, which also cancels the reminder. True the first time. */
export function resumeAdded(book: AccountBook, who: Person, now: number) {
  return book.update(who.uid, (entry) => {
    if (!entry)
      return {
        entry: { email: who.email, name: who.name, createdAt: now, resumeAt: now },
        result: true,
      };
    if (entry.resumeAt && entry.remindAt === undefined) return { result: false };
    return {
      entry: settled({ ...entry, resumeAt: entry.resumeAt ?? now }),
      result: !entry.resumeAt,
    };
  });
}

type Claim =
  | { send: true; email: string; name: string }
  | { send: false };

/** Takes the reminder for one account, so two schedulers running at once cannot both send it. */
export function claimReminder(book: AccountBook, uid: string, now: number) {
  return book.update<Claim>(uid, (entry) => {
    if (!entry || entry.remindAt === undefined || entry.remindAt > now)
      return { result: { send: false } };
    if (
      entry.resumeAt ||
      entry.remindedAt ||
      (entry.remindTries ?? 0) >= limits.tries
    )
      return { entry: settled(entry), result: { send: false } };
    return {
      entry: {
        ...entry,
        remindTries: (entry.remindTries ?? 0) + 1,
        // If the send fails or the process dies, the next attempt waits for this.
        remindAt: now + limits.reminderRetryAfter,
      },
      result: { send: true, email: entry.email, name: entry.name },
    };
  });
}

export function reminded(book: AccountBook, uid: string, now: number) {
  return book.update(uid, (entry) =>
    entry
      ? { entry: settled({ ...entry, remindedAt: now }), result: true }
      : { result: false },
  );
}

export type ReminderRun = { due: number; sent: number; failed: number; skipped: number };

/** Sends the résumé reminder to every account that is due. Each account gets it once. */
export async function remindDue(
  book: AccountBook,
  send: (to: { email: string; name: string }) => Promise<void>,
  now: number,
): Promise<ReminderRun> {
  const due = await book.due(now, limits.batch);
  const run: ReminderRun = { due: due.length, sent: 0, failed: 0, skipped: 0 };
  async function deliver(uid: string) {
    const claim = await claimReminder(book, uid, now);
    if (!claim.send) {
      run.skipped++;
      return;
    }
    try {
      await send({ email: claim.email, name: claim.name });
      await reminded(book, uid, now);
      run.sent++;
    } catch {
      run.failed++;
    }
  }
  for (let start = 0; start < due.length; start += limits.reminderConcurrency) {
    const batch = due.slice(start, start + limits.reminderConcurrency);
    await Promise.all(batch.map(deliver));
  }
  return run;
}

/** Whether a sheet may be mailed to this account now. A sheet is built from a résumé, so it also settles the reminder. */
export function sheetAllowed(book: AccountBook, who: Person, now: number) {
  return book.update(who.uid, (entry) => {
    const base: AccountEntry = entry ?? {
      email: who.email,
      name: who.name,
      createdAt: now,
    };
    const today = day(now);
    const sent = base.sheetDay === today ? (base.sheetsToday ?? 0) : 0;
    const withResume = settled({ ...base, resumeAt: base.resumeAt ?? now });
    if (
      (base.sheetAt !== undefined && now - base.sheetAt < limits.sheetEvery) ||
      sent >= limits.sheetsPerDay
    )
      return { entry: withResume, result: false };
    return {
      entry: { ...withResume, sheetAt: now, sheetDay: today, sheetsToday: sent + 1 },
      result: true,
    };
  });
}

/** An in-process book for tests and for trying the flow on one machine. It forgets everything when the process ends. */
export function memoryBook(): AccountBook & { entries: Map<string, AccountEntry> } {
  const entries = new Map<string, AccountEntry>();
  return {
    entries,
    async update(uid, change) {
      const { entry, result } = change(entries.get(uid) ?? null);
      if (entry) entries.set(uid, { ...entry });
      return result;
    },
    async due(now, limit) {
      return [...entries]
        .filter(([, entry]) => entry.remindAt !== undefined && entry.remindAt <= now)
        .sort((a, b) => a[1].remindAt! - b[1].remindAt!)
        .slice(0, limit)
        .map(([uid]) => uid);
    },
  };
}
