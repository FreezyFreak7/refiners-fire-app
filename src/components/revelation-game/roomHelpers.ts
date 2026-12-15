import type { Quiz, QuizQuestion } from '../../utils/quiz';
import { expandedGameData as gameData } from '../../data/expandedGameDataSource';
import { shuffleArray } from '../../utils/helpers';
import { buildBuilder, scrambleChunks, type RoomQuestion } from '../../utils/roomQuestions';

/**
 * Pure helpers for the Revelation game and its live rooms: difficulty and speed settings, the Revelation
 * question pool, and conversion of a member's quiz into room questions. No React and no state, moved out of
 * index.tsx unchanged.
 */

export type Difficulty = 'easy' | 'normal' | 'sealed';

export const revelationDifficultyConfig: Record<Difficulty, { label: string; blurb: string; accent: string; options: number }> = {
  easy: { label: 'Easy', blurb: 'Fewer answer choices to weigh.', accent: 'green', options: 3 },
  normal: { label: 'Normal', blurb: 'A balanced set of choices.', accent: 'orange', options: 4 },
  sealed: { label: 'Sealed', blurb: 'Every decoy is in play.', accent: 'red', options: 6 },
};

export type SpeedKey = 'slow' | 'fast' | 'lightning';

// Online-mode answer timer. Faster answers earn a bigger speed bonus on top of the base.
export const SPEED_SETTINGS: Record<SpeedKey, { label: string; blurb: string; seconds: number }> = {
  slow: { label: 'Slow', blurb: '20s per question', seconds: 20 },
  fast: { label: 'Fast', blurb: '12s per question', seconds: 12 },
  lightning: { label: 'Lightning', blurb: '6s per question', seconds: 6 },
};

export const MP_BASE_POINTS = 50;
export const MP_SPEED_BONUS = 50;
export const MP_MAX_VERSES = 50;

/**
 * Only questions tied to an explicit chapter:verse reference are used. Anything without one is
 * interpretive rather than something Scripture states outright (e.g. "seven symbolizes
 * completeness"), and this game only asks what the text actually says.
 */
export const isVerseQuestion = (q: { verse?: unknown }) =>
  typeof q?.verse === 'string' && /^\d+:\d+/.test(q.verse);

export const verseBlanks = (key: string) => (gameData[key]?.blanks || []).filter(isVerseQuestion);

// Every verse reference used anywhere in the Revelation set ("1:8", "21:4", ...), for Reference decoys.
export const ALL_REV_REFS: string[] = [...new Set(Object.keys(gameData).flatMap((key) => verseBlanks(key).map((q: any) => q.verse as string)))];

// Every answer word across Revelation, for padding blank options on levels that want more choices
// than a question was authored with (Sealed asks for 6; the data has 4).
export const ALL_REV_ANSWERS: string[] = [...new Set(Object.keys(gameData).flatMap((key) => verseBlanks(key).flatMap((q: any) => [q.blank, ...(q.options || [])] as string[])))];

export const chapterOf = (ref: string) => ref.split(':')[0];

/** Wrong references that look plausible: real Revelation refs, half from the same chapter if possible. */
export const referenceDecoys = (correct: string, count: number): string[] => {
  const others = ALL_REV_REFS.filter((r) => r !== correct);
  const sameChapter = shuffleArray(others.filter((r) => chapterOf(r) === chapterOf(correct)));
  const elsewhere = shuffleArray(others.filter((r) => chapterOf(r) !== chapterOf(correct)));
  const half = Math.ceil(count / 2);
  const picked = [...sameChapter.slice(0, half), ...elsewhere].slice(0, count);
  return picked.length >= count ? picked : [...picked, ...sameChapter.slice(half)].slice(0, count);
};

/** Authored wrong options first, then other Revelation answers not visible in this verse. */
export const blankDistractors = (q: any, count: number): string[] => {
  const visible = `${q.textBefore || ''} ${q.textAfter || ''}`.toLowerCase();
  const authored = (q.options || []).filter((opt: string) => opt !== q.blank);
  const extra = shuffleArray(ALL_REV_ANSWERS.filter((w) =>
    w !== q.blank && !authored.includes(w) && !visible.includes(w.toLowerCase())));
  return [...shuffleArray(authored), ...extra].slice(0, count);
};

export const joinVerse = (...parts: string[]) => parts.join(' ').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();

// How many verse questions the selected Revelation chapter has — used to cap the verse slider.
export const chapterVerseCount = (chapterId: string) => verseBlanks(chapterId).length;

// Build the shared question list for an online round from the selected chapter only. Options are pre-shuffled here so
// every player renders the identical set in the identical order (the host writes this to the
// session and all clients read it back). Emits the same `choice` shape as every other source so
// the room has a single renderer, with the verse reference shown above each question.
export const buildMpQuestionPool = (chapterId: string, count: number, mode: 'blanks' | 'builder' = 'blanks'): RoomQuestion[] => {
  // Only the selected chapter's verses: never pad with other chapters, even if that means
  // fewer questions than the slider asked for.
  const target = Math.max(1, Math.min(count, verseBlanks(chapterId).length));
  const combined = shuffleArray(verseBlanks(chapterId)).slice(0, target);
  if (mode === 'builder') {
    const built = combined
      .map((q: any) => buildBuilder(`${q.textBefore || ''} ${q.blank} ${q.textAfter || ''}`, `Rev ${q.verse}`))
      .filter((q): q is RoomQuestion => q !== null);
    if (built.length) return shuffleArray(built);
  }
  return shuffleArray(
    combined.map((q: any) => {
      const prompt = `${q.textBefore || ''} _____ ${q.textAfter || ''}`.replace(/\s+/g, ' ').trim();
      return {
        kind: 'choice' as const,
        prompt,
        verse: `Rev ${q.verse}`,
        options: shuffleArray([q.blank, ...((q.options || []).filter((opt: any) => opt !== q.blank))]),
        blank: q.blank,
        explanation: '',
      };
    })
  );
};

/**
 * Converts a player's custom quiz into the room's question shape. Both verse blanks and quiz
 * questions carry `blank` = the correct answer string, so mpSubmitAnswer, the timer and the speed
 * bonus all work on either without branching. `kind` only drives how the question renders.
 *
 * The questions are copied into the session doc at start: players can't read the host's private
 * quiz, and embedding them guarantees everyone sees the identical set in the identical order.
 */
/**
 * The room only supports pick-an-option answering, so type-the-word (free text), verse-builder
 * (reorder) and multi-blank fill-ins can't be played live — only these convert.
 */
export const roomPlayable = (q: QuizQuestion) =>
  q.kind === 'mc' || q.kind === 'tf' || q.kind === 'builder' || (q.kind === 'blanks' && q.blankIndexes.length === 1);

/** How many of a quiz's questions can actually be hosted in a room. */
export const roomPlayableCount = (quiz: Quiz) => quiz.questions.filter(roomPlayable).length;

export const quizToRoomQuestions = (quiz: Quiz) =>
  shuffleArray(quiz.questions).flatMap((q: QuizQuestion) => {
    if (!roomPlayable(q)) return [];

    const base = {
      kind: 'choice',
      prompt: q.prompt,
      verse: q.reference || '',
      explanation: q.explanation || '',
    };
    if (q.kind === 'mc') {
      return [{ ...base, options: shuffleArray(q.options.filter((o) => o.trim())), blank: q.options[q.correctIndex] }];
    }
    if (q.kind === 'blanks') {
      return [{ ...base, options: shuffleArray(q.options), blank: q.answers[0] }];
    }
    if (q.kind === 'builder') {
      return [{ kind: 'builder', prompt: q.prompt || 'Put the verse in order.', verse: q.reference || '', explanation: q.explanation || '', chunks: scrambleChunks(q.chunks), blank: q.chunks.join(' ') }];
    }
    if (q.kind === 'tf') {
      return [{ ...base, options: ['True', 'False'], blank: q.isTrue ? 'True' : 'False' }];
    }
    return [];
  });

