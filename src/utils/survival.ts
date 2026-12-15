import type { BibleData } from './bible';
import { buildQuestion, collectCandidates, shuffle, wordPoolFor, type Candidate, type GenQuestion } from './questionGen';

/**
 * The Furnace: endless survival. Unlike the daily challenge, each run is personal, so questions
 * are drawn at random (not seeded) — the leaderboard compares how *far* you endure, not identical
 * question sets.
 */

export const FURNACE_LIVES = 3;

const START_TIME_MS = 15000;
const MIN_TIME_MS = 6000;
// Every few correct answers the clock tightens, so the fire gets hotter the longer you last.
const STEP_MS = 500;
const STEP_EVERY = 3;

/** Time allowed for the question at a given streak — shrinks with progress, floored so it stays fair. */
export function timeForStreak(streak: number): number {
  const reductions = Math.floor(streak / STEP_EVERY);
  return Math.max(MIN_TIME_MS, START_TIME_MS - reductions * STEP_MS);
}

/**
 * An endless supply of questions from a shuffled deck. When the deck runs out it reshuffles, so a
 * long run keeps going without repeating a verse until every eligible verse has been seen once.
 */
export class SurvivalDeck {
  // Verses are shuffled up front but turned into questions one at a time, so a run does not pay for
  // building thousands of questions it will never reach.
  private deck: Candidate[] = [];
  private pointer = 0;
  private readonly data: BibleData;
  private readonly rng: () => number;
  private readonly pool: string[];

  constructor(data: BibleData, rng: () => number = Math.random) {
    this.data = data;
    this.rng = rng;
    this.pool = wordPoolFor(data);
    this.reshuffle();
  }

  private reshuffle() {
    this.deck = shuffle(collectCandidates(this.data), this.rng);
    this.pointer = 0;
  }

  next(): GenQuestion {
    for (let guard = 0; guard < 1000; guard += 1) {
      if (this.pointer >= this.deck.length) this.reshuffle();
      const q = buildQuestion(this.deck[this.pointer++], this.rng, undefined, this.pool);
      if (q && q.correctIndex >= 0) return q;
    }
    throw new Error('Could not build a question from the Bible text.');
  }
}
