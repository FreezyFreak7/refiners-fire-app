import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { APP_ID } from './appConfig';

/**
 * Per-user progression stats: the lifetime "verses refined" counter, the daily streak, and
 * per-mode bests. These power the retention loop (come back to keep your streak) and later the
 * overcomer ranks and achievements.
 *
 * Stored at `users/{uid}/stats/main`, under the owner-only profile subtree, so no new rules are
 * needed. Because it's private and personal (not a competitive leaderboard), client-trust is fine
 * — a user can only affect their own numbers.
 */
export interface UserStats {
  /** Lifetime correct answers across every mode. Only ever increases. */
  versesRefined: number;
  /** Consecutive UTC days on which the user played at least once. */
  currentStreak: number;
  bestStreak: number;
  /** UTC day key (yyyy-mm-dd) of the most recent activity, or null if never played. */
  lastPlayedDay: string | null;
  /** Best-ever daily challenge score and best Furnace run. */
  dailyBest: number;
  furnaceBest: number;
  /** Streak freezes in hand. One is spent automatically to cover exactly one missed day. */
  freezes: number;
}

export const EMPTY_STATS: UserStats = {
  versesRefined: 0,
  currentStreak: 0,
  bestStreak: 0,
  lastPlayedDay: null,
  dailyBest: 0,
  furnaceBest: 0,
  freezes: 0,
};

/** Reaching one of these streak lengths earns a freeze (up to MAX_FREEZES held at once). */
export const FREEZE_MILESTONES = [7, 30, 100];
export const MAX_FREEZES = 2;

const statsDoc = (uid: string) => doc(db, 'artifacts', APP_ID, 'users', uid, 'stats', 'main');

/** UTC calendar day, e.g. "2026-07-15". Matches the daily challenge's day key. */
export function utcDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function previousDay(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return utcDayKey(d);
}

/** True when `lastDay` is exactly two days before `today`, i.e. one whole day was missed. */
const missedExactlyOneDay = (lastDay: string | null, today: string) =>
  !!lastDay && lastDay === previousDay(previousDay(today));

export interface StreakStep {
  streak: number;
  freezes: number;
  /** A freeze was spent to cover a missed day. */
  usedFreeze: boolean;
  /** A milestone was reached and a freeze was added. */
  earnedFreeze: boolean;
}

/**
 * The streak after playing on `today`:
 *   - same day as last time        -> unchanged (a second game today doesn't extend the streak);
 *   - the day after                -> +1;
 *   - exactly one missed day       -> +1 if a freeze is in hand (it is spent), else reset to 1;
 *   - a longer gap (or first ever) -> reset to 1.
 * Reaching 7, 30 or 100 days earns a freeze, up to MAX_FREEZES held.
 */
export function stepStreak(lastDay: string | null, today: string, current: number, freezes = 0): StreakStep {
  if (lastDay === today) return { streak: Math.max(current, 1), freezes, usedFreeze: false, earnedFreeze: false };

  let streak = 1;
  let left = freezes;
  let usedFreeze = false;
  if (lastDay === previousDay(today)) streak = current + 1;
  else if (missedExactlyOneDay(lastDay, today) && freezes > 0) { streak = current + 1; left = freezes - 1; usedFreeze = true; }

  const earnedFreeze = FREEZE_MILESTONES.includes(streak) && left < MAX_FREEZES;
  if (earnedFreeze) left += 1;
  return { streak, freezes: left, usedFreeze, earnedFreeze };
}

/** The streak count only (see `stepStreak`). */
export function computeStreak(lastDay: string | null, today: string, current: number, freezes = 0): number {
  return stepStreak(lastDay, today, current, freezes).streak;
}

/**
 * The streak as it stands right now. The stored `currentStreak` is only updated when the player
 * plays, so after a missed day it is stale. A streak is alive if the last play was today or
 * yesterday (UTC), or the day before that while a freeze is in hand to cover the gap.
 */
export function liveStreak(stats: Pick<UserStats, 'currentStreak' | 'lastPlayedDay'> & { freezes?: number } | null, today: string = utcDayKey()): number {
  if (!stats?.lastPlayedDay) return 0;
  if (stats.lastPlayedDay === today || stats.lastPlayedDay === previousDay(today)) return stats.currentStreak;
  return (stats.freezes ?? 0) > 0 && missedExactlyOneDay(stats.lastPlayedDay, today) ? stats.currentStreak : 0;
}

export function subscribeUserStats(
  uid: string,
  onChange: (stats: UserStats) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    statsDoc(uid),
    (snap) => {
      const data = snap.exists() ? snap.data() : {};
      onChange({
        versesRefined: data.versesRefined ?? 0,
        currentStreak: data.currentStreak ?? 0,
        bestStreak: data.bestStreak ?? 0,
        lastPlayedDay: data.lastPlayedDay ?? null,
        dailyBest: data.dailyBest ?? 0,
        furnaceBest: data.furnaceBest ?? 0,
        freezes: data.freezes ?? 0,
      });
    },
    (err) => onError(err as Error),
  );
}

export interface ActivityResult {
  streak: number;
  versesRefined: number;
  /** True when this was the first activity of a new day (i.e. the streak advanced or reset). */
  isNewDay: boolean;
  freezes: number;
  usedFreeze: boolean;
  earnedFreeze: boolean;
}

/**
 * Records the outcome of one completed run, atomically:
 *   - adds `versesCorrect` to the lifetime counter,
 *   - advances/holds/resets the streak based on the last-played day,
 *   - raises the relevant per-mode best.
 *
 * A transaction keeps this correct if two modes finish in quick succession.
 */
export async function recordActivity(
  uid: string,
  opts: { versesCorrect: number; mode: 'daily' | 'furnace' | 'word' | 'review'; score: number },
): Promise<ActivityResult> {
  const ref = statsDoc(uid);
  const today = utcDayKey();

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const s = snap.exists() ? snap.data() : {};

    const lastDay = (s.lastPlayedDay as string | undefined) ?? null;
    const isNewDay = lastDay !== today;
    const step = stepStreak(lastDay, today, (s.currentStreak as number) ?? 0, (s.freezes as number) ?? 0);
    const streak = step.streak;
    const versesRefined = ((s.versesRefined as number) ?? 0) + Math.max(0, opts.versesCorrect);

    const patch: Record<string, unknown> = {
      versesRefined,
      currentStreak: streak,
      bestStreak: Math.max((s.bestStreak as number) ?? 0, streak),
      lastPlayedDay: today,
      freezes: step.freezes,
    };
    if (opts.mode === 'daily') patch.dailyBest = Math.max((s.dailyBest as number) ?? 0, opts.score);
    if (opts.mode === 'furnace') patch.furnaceBest = Math.max((s.furnaceBest as number) ?? 0, opts.score);

    tx.set(ref, patch, { merge: true });
    return { streak, versesRefined, isNewDay, freezes: step.freezes, usedFreeze: step.usedFreeze, earnedFreeze: step.earnedFreeze };
  });
}
