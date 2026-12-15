import { listBooks, type BibleData } from './bible';
import { buildWordPool, matchCase, pickBlankIndexes, pickDistractors } from './blanks';

/**
 * Shared fill-in-the-blank question generation, used by every challenge mode. A question is a
 * verse with one word blanked out and four options (the answer plus three distractors). Callers
 * supply their own RNG: the daily challenge seeds it from the date (so everyone gets the same
 * set), survival passes Math.random (each run is personal).
 */

export interface GenQuestion {
  reference: string;
  /** Verse text with one word replaced by a blank. */
  prompt: string;
  options: string[];
  correctIndex: number;
  /** Index (into the verse's words) that was blanked — lets an editor re-choose the blank. */
  blankIndex: number;
}

/** Bare cleaned word at an index (letters/apostrophes only), for callers that pick their own word. */
export const cleanWordAt = (words: string[], index: number) => clean(words[index] ?? '');

/** Verse text with the word at `index` shown as a blank. */
export const promptWithBlank = (words: string[], index: number) => {
  const next = [...words];
  next[index] = '_____';
  return next.join(' ');
};

export interface Candidate {
  reference: string;
  words: string[];
}

const clean = (word: string) => word.replace(/[^A-Za-z']/g, '');

export function shuffle<T>(items: T[], rng: () => number): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** All verses long enough to make a fair fill-in question, in canonical order. */
export function collectCandidates(data: BibleData): Candidate[] {
  const out: Candidate[] = [];
  for (const book of listBooks(data)) {
    const chapters = data[book];
    for (const chapter of Object.keys(chapters)) {
      const verses = chapters[chapter];
      for (const verse of Object.keys(verses)) {
        const words = verses[verse].replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        if (words.length >= 8 && words.length <= 28) {
          out.push({ reference: `${book} ${chapter}:${verse}`, words });
        }
      }
    }
  }
  return out;
}

const poolCache = new WeakMap<BibleData, string[]>();

/** Wrong-option words drawn from the whole Bible, built once per loaded text. */
export function wordPoolFor(data: BibleData): string[] {
  let pool = poolCache.get(data);
  if (!pool) {
    const texts: string[] = [];
    for (const book of listBooks(data)) for (const ch of Object.values(data[book])) texts.push(...Object.values(ch));
    pool = buildWordPool(texts);
    poolCache.set(data, pool);
  }
  return pool;
}

/**
 * Builds a fill-in question. If `forcedIndex` is given (an author choosing the word), that word is
 * blanked; otherwise a good word is picked via `rng` (never one that appears twice in the verse,
 * never filler).
 *
 * The three wrong options come from OTHER verses (`pool`, see `wordPoolFor`), never from the verse on
 * screen, so the answer can't be found by spotting the one option that is missing from the text.
 */
export function buildQuestion(
  candidate: Candidate,
  rng: () => number,
  forcedIndex?: number,
  pool: string[] = [],
): GenQuestion | null {
  const { words } = candidate;

  let targetIndex: number;
  if (forcedIndex !== undefined) {
    if (!clean(words[forcedIndex] ?? '')) return null;
    targetIndex = forcedIndex;
  } else {
    const [picked] = pickBlankIndexes(words, 1, rng);
    if (picked === undefined || !clean(words[picked])) return null;
    targetIndex = picked;
  }

  const answer = clean(words[targetIndex]);
  const distractors = pickDistractors(answer, words.join(' '), pool, 3, rng);

  const promptWords = [...words];
  promptWords[targetIndex] = '_____';

  const options = shuffle([answer, ...distractors.map((d) => matchCase(d, answer))], rng);
  return {
    reference: candidate.reference,
    prompt: promptWords.join(' '),
    options,
    correctIndex: options.findIndex((o) => o.toLowerCase() === answer.toLowerCase()),
    blankIndex: targetIndex,
  };
}
