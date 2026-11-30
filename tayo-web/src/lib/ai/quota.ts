/**
 * How many Claude requests one account may start in a day. Every request is paid for on the site's own
 * Anthropic key, so without a cap any signed-in account could loop requests without end.
 * Everything here is plain logic over a UsageBook, so it runs the same against Firestore and in tests.
 */
export type Usage = {
  /** The UTC date the count belongs to, as YYYY-MM-DD. */
  day: string;
  count: number;
};

export type Change<T> = { usage?: Usage; result: T };

export interface UsageBook {
  /** Runs `change` on the account's stored usage as one atomic step. Returning no `usage` leaves it untouched. */
  update<T>(
    uid: string,
    change: (usage: Usage | null) => Change<T>,
  ): Promise<T>;
}

export const dailyLimits = {
  /** Used when the deployment sets nothing, or something that cannot be read. */
  standard: 30,
  /** A larger setting is treated as this, so a slip such as 30000 for 30 stays bounded. */
  most: 500,
  /** How long a request waits for the count before it is refused. */
  waitMs: 10_000,
};

/**
 * The limit set in TAYO_AI_DAILY_LIMIT. Only a whole number counts: a blank, a word, a negative or a
 * decimal gives the standard 30, so a typing slip can never read as "no limit". 0 means Claude is off.
 */
export function dailyLimit(env: Record<string, string | undefined>) {
  const text = env.TAYO_AI_DAILY_LIMIT?.trim() ?? "";
  if (!/^\d+$/.test(text)) return dailyLimits.standard;
  return Math.min(Number(text), dailyLimits.most);
}

const dayMs = 86_400_000;

export const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

/** Whole seconds until the next UTC day starts, for the Retry-After header. Never less than one. */
export const secondsToNextDay = (now: number) =>
  Math.max(1, Math.ceil((dayMs - (now % dayMs)) / 1000));

export type Counted = {
  allowed: boolean;
  /** Requests counted for today, this one included when it was allowed. */
  used: number;
};

/** One request against today's count. A count left from an earlier day is not carried over. */
export function countRequest(
  usage: Usage | null,
  limit: number,
  now: number,
): Change<Counted> {
  const day = utcDay(now);
  // A stored count that is not a positive number is read as none, so a damaged entry cannot count
  // upwards from NaN and stay under the limit for ever.
  const used = usage?.day === day && usage.count > 0 ? usage.count : 0;
  if (used >= limit) return { result: { allowed: false, used } };
  return {
    usage: { day, count: used + 1 },
    result: { allowed: true, used: used + 1 },
  };
}

/** Takes one of the account's requests for today, or says none are left. Two requests arriving together cannot both take the last one. */
export function claim(
  book: UsageBook,
  uid: string,
  limit: number,
  now: number,
) {
  return book.update(uid, (usage) => countRequest(usage, limit, now));
}

/** Waits for `work`, but no longer than `ms`. What a late answer means is the caller's decision. */
export function within<T>(ms: number, work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const late = Object.assign(new Error("The count took too long."), {
      code: "timeout",
    });
    const timer = setTimeout(() => reject(late), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** An in-process book for tests and for trying the flow on one machine. It forgets everything when the process ends. */
export function memoryUsage(): UsageBook & { entries: Map<string, Usage> } {
  const entries = new Map<string, Usage>();
  return {
    entries,
    async update(uid, change) {
      const { usage, result } = change(entries.get(uid) ?? null);
      if (usage) entries.set(uid, { ...usage });
      return result;
    },
  };
}
