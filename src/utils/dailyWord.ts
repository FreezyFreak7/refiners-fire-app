import { listBooks, type BibleData } from './bible';

/**
 * The daily Word puzzle: guess a five-letter word that appears in the Bible text, six tries, the
 * same word for everyone on a given UTC day. Everything is derived from niv1984.json, so there is
 * no hand-written list to run out of.
 *
 * - Guesses are accepted if the word appears anywhere in the text (names included).
 * - Answers are only common everyday words: ones that appear lowercase in at least MIN_LOWERCASE
 *   verses, which leaves out names and rare words.
 */

export const WORD_LEN = 5;
export const MAX_GUESSES = 6;
const MIN_LOWERCASE = 15;
/** Puzzle #1 is this UTC day. */
const EPOCH = '2026-12-15';

export type TileState = 'correct' | 'present' | 'absent';

export interface WordLists {
  /** Every five-letter word in the text, lowercase. */
  valid: Set<string>;
  /** Sorted, so every client picks the same word for the same day. */
  answers: string[];
}

const TOKEN = /[A-Za-z]+/g;

let cached: { data: BibleData; lists: WordLists } | null = null;

export function buildWordLists(data: BibleData): WordLists {
  if (cached?.data === data) return cached.lists;
  const valid = new Set<string>();
  const lowerCount = new Map<string, number>();
  for (const book of listBooks(data)) {
    for (const chapter of Object.values(data[book])) {
      for (const text of Object.values(chapter)) {
        const seenInVerse = new Set<string>();
        for (const token of text.match(TOKEN) || []) {
          if (token.length !== WORD_LEN) continue;
          const w = token.toLowerCase();
          valid.add(w);
          if (token === w && !seenInVerse.has(w)) {
            seenInVerse.add(w);
            lowerCount.set(w, (lowerCount.get(w) || 0) + 1);
          }
        }
      }
    }
  }
  const answers = [...lowerCount.entries()].filter(([, n]) => n >= MIN_LOWERCASE).map(([w]) => w).sort();
  const lists = { valid, answers };
  cached = { data, lists };
  return lists;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Puzzle number for a UTC day key (the epoch day is #1). */
export function puzzleNumber(day: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${EPOCH}T00:00:00Z`)) / 86400000) + 1;
}

export function answerFor(day: string, lists: WordLists): string {
  return lists.answers[hashString(`pippin-word:${day}`) % lists.answers.length];
}

/** A short verse that contains the answer, shown after the game. Seeded, so it is the same for everyone. */
export function verseFor(day: string, answer: string, data: BibleData): { reference: string; text: string } | null {
  const hits: { reference: string; text: string }[] = [];
  for (const book of listBooks(data)) {
    for (const [ch, verses] of Object.entries(data[book])) {
      for (const [v, text] of Object.entries(verses)) {
        if (text.length <= 170 && ((text.match(TOKEN) || []) as string[]).includes(answer)) hits.push({ reference: `${book} ${ch}:${v}`, text });
      }
    }
  }
  if (!hits.length) return null;
  return hits[hashString(`pippin-verse:${day}`) % hits.length];
}

/** Standard two-pass scoring, so repeated letters are marked correctly. */
export function scoreGuess(guess: string, answer: string): TileState[] {
  const out: TileState[] = Array(WORD_LEN).fill('absent');
  const left: Record<string, number> = {};
  for (let i = 0; i < WORD_LEN; i += 1) {
    if (guess[i] === answer[i]) out[i] = 'correct';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < WORD_LEN; i += 1) {
    if (out[i] === 'correct') continue;
    if (left[guess[i]] > 0) { out[i] = 'present'; left[guess[i]] -= 1; }
  }
  return out;
}

const EMOJI: Record<TileState, string> = { correct: '🟩', present: '🟨', absent: '⬜' };
export const gridText = (rows: TileState[][]) => rows.map((r) => r.map((t) => EMOJI[t]).join('')).join('\n');

/** Where the page keeps today's progress; `recorded` flips to true once the puzzle is finished. */
export const WORD_STORAGE_KEY = 'pippin.word.v1';

export function wordDoneToday(day: string = new Date().toISOString().slice(0, 10)): boolean {
  try {
    const s = JSON.parse(localStorage.getItem(WORD_STORAGE_KEY) || 'null') as { day?: string; recorded?: boolean } | null;
    return !!s && s.day === day && !!s.recorded;
  } catch {
    return false;
  }
}
