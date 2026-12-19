/**
 * Which Revelation passages the player has finished, kept on this device only (localStorage).
 * A passage counts as done after one completed solo run in any mode. Nothing here is a lock:
 * every passage stays playable, "done" only changes what the path home shows.
 */
import { finishTask } from './journey';

export type PathMode = 'blanks' | 'builder' | 'guess_verse';

export interface ChapterProgress {
  runs: number;
  /** Modes finished at least once. */
  modes: PathMode[];
  lastAt: number;
  /** Review box 0-3: how many times in a row the passage was remembered. Missing = 0. */
  box?: number;
  /** When the passage is next due for review (ms). Missing = a day after `lastAt`. */
  dueAt?: number;
}

export type PathProgress = Record<string, ChapterProgress>;

const KEY = 'pippin.pathProgress.v1';

export function loadPathProgress(): PathProgress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PathProgress) : {};
  } catch {
    return {};
  }
}

/** Days until a passage is due again, by review box: first finish, then 1, 3, 7, 21. */
export const REVIEW_DAYS = [1, 3, 7, 21];
const DAY_MS = 24 * 60 * 60 * 1000;

export function recordPathRun(chapterId: string, mode: PathMode): void {
  finishTask('practice');
  try {
    const all = loadPathProgress();
    const prev = all[chapterId];
    const modes = new Set<PathMode>(prev?.modes || []);
    modes.add(mode);
    const now = Date.now();
    // A fresh finish only starts the review clock; it does not push an existing schedule further out.
    const box = prev?.box ?? 0;
    all[chapterId] = { runs: (prev?.runs || 0) + 1, modes: [...modes], lastAt: now, box, dueAt: prev?.dueAt ?? now + REVIEW_DAYS[0] * DAY_MS };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Private mode or full storage: progress just won't be remembered.
  }
}

const UNIT_KEY = 'pippin.pathUnit.v1';
export const loadPathUnit = (): string | null => {
  try { return localStorage.getItem(UNIT_KEY); } catch { return null; }
};
export const savePathUnit = (id: string): void => {
  try { localStorage.setItem(UNIT_KEY, id); } catch { /* ignore */ }
};

/** Finished passages that are due for review now, most overdue first. */
export function dueReviewIds(now: number = Date.now(), all: PathProgress = loadPathProgress()): string[] {
  return Object.entries(all)
    .filter(([, p]) => (p.runs || 0) > 0)
    .map(([id, p]) => ({ id, due: p.dueAt ?? p.lastAt + REVIEW_DAYS[0] * DAY_MS }))
    .filter((x) => x.due <= now)
    .sort((a, b) => a.due - b.due)
    .map((x) => x.id);
}

/** After a review: remembered moves a passage up a box (longer gap), missed sends it back to tomorrow. */
export function recordReviewResult(chapterId: string, remembered: boolean): void {
  try {
    const all = loadPathProgress();
    const prev = all[chapterId];
    if (!prev) return;
    const box = remembered ? Math.min((prev.box ?? 0) + 1, REVIEW_DAYS.length - 1) : 0;
    all[chapterId] = { ...prev, box, dueAt: Date.now() + REVIEW_DAYS[box] * DAY_MS };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable: the schedule just isn't kept.
  }
}
