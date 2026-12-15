/**
 * Shared fill-in-the-blank helpers: which words to blank, and which wrong options to offer.
 *
 * The goals are that a question can't be solved without knowing the verse:
 *  - never blank a word that is still visible elsewhere in the same verse;
 *  - skip filler words ("that", "with", "said") that make weak blanks;
 *  - draw wrong options from OTHER verses, so they aren't sitting in the text on screen;
 *  - no duplicate options, and every option uses the answer's capitalisation so a capital letter
 *    never gives the answer away.
 */

export const STOPWORDS = new Set([
  'about', 'after', 'also', 'among', 'been', 'before', 'being', 'both', 'came', 'come', 'could',
  'does', 'down', 'each', 'even', 'every', 'from', 'gave', 'give', 'have', 'having', 'here', 'into',
  'just', 'like', 'made', 'make', 'many', 'more', 'most', 'much', 'must', 'never', 'none', 'only',
  'other', 'over', 'said', 'same', 'says', 'shall', 'should', 'some', 'such', 'than', 'that', 'their',
  'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'thus', 'unto', 'upon', 'very',
  'want', 'were', 'what', 'when', 'where', 'which', 'while', 'whom', 'whose', 'will', 'with', 'would',
  'your', 'yours', "don't", "didn't", "won't", "can't", "it's", "that's",
]);

/** Fillers used only when the round itself can't supply enough wrong options. */
export const FALLBACK_WORDS = [
  'faith', 'truth', 'glory', 'spirit', 'kingdom', 'mercy', 'grace', 'light', 'heaven', 'peace',
  'power', 'righteous', 'covenant', 'blessed', 'temple', 'prophet', 'servant', 'wisdom', 'heart',
  'nations', 'mountain', 'promise', 'holy', 'praise', 'strength', 'salvation', 'judgment', 'gospel',
];

export const cleanWord = (w: string) => w.replace(/[^A-Za-z']/g, '').replace(/^'+|'+$/g, '');

const lower = (w: string) => w.toLowerCase();

/** Give `word` the same capitalisation style as `model` (Capitalised vs lowercase). */
export const matchCase = (word: string, model: string) => {
  // NIV prints the divine name as "LORD"; keep all-caps answers' options all-caps too.
  if (model.length > 1 && model === model.toUpperCase() && model !== model.toLowerCase()) {
    return word.toUpperCase();
  }
  const first = model.charAt(0);
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }
  return word.toLowerCase();
};

/**
 * Picks which word positions to blank. Prefers words that appear only once in the verse (so the
 * answer isn't visible elsewhere) and are not filler, weighted toward longer words but randomised
 * so a verse isn't always blanked the same way. Blanks are never adjacent, never the first or last
 * word, and the result is always at least one index that has letters in it.
 */
export function pickBlankIndexes(words: string[], count: number, rand: () => number = Math.random): number[] {
  // Words joined by hyphens or dashes ("mother-in-law", "people--that") would lose their join in
  // the answer, so they are not blanked unless nothing else is possible.
  const picked = pickIndexes(words, count, rand, true);
  return picked.length > 0 ? picked : pickIndexes(words, count, rand, false);
}

function pickIndexes(words: string[], count: number, rand: () => number, skipJoined: boolean): number[] {
  const cleaned = words.map((w) => (skipJoined && /[-–—]/.test(w) ? '' : cleanWord(w)));
  const freq = new Map<string, number>();
  cleaned.forEach((c) => { if (c) freq.set(lower(c), (freq.get(lower(c)) ?? 0) + 1); });

  const inner = cleaned
    .map((clean, index) => ({ clean, index }))
    .filter(({ clean, index }) => clean && index > 0 && index < words.length - 1);

  const tiers = [
    inner.filter(({ clean }) => clean.length >= 4 && !STOPWORDS.has(lower(clean)) && freq.get(lower(clean)) === 1),
    inner.filter(({ clean }) => clean.length >= 4 && !STOPWORDS.has(lower(clean))),
    inner.filter(({ clean }) => clean.length >= 3),
    cleaned.map((clean, index) => ({ clean, index })).filter(({ clean }) => clean),
  ];

  const picked: number[] = [];
  for (const tier of tiers) {
    const ranked = tier
      .map((item) => ({ ...item, weight: item.clean.length + rand() * 5 }))
      .sort((a, b) => b.weight - a.weight);
    for (const { index } of ranked) {
      if (picked.length >= count) break;
      if (picked.includes(index)) continue;
      if (picked.some((p) => Math.abs(p - index) <= 1)) continue;
      picked.push(index);
    }
    if (picked.length >= count) break;
    // Only fall to a weaker tier if we found nothing at all; a verse with one good blank is
    // better played with one blank than padded with filler.
    if (picked.length > 0) break;
  }
  return picked.sort((a, b) => a - b);
}

const isCapitalised = (w: string) => /^[A-Z]/.test(w);

/**
 * Collects candidate wrong-option words from a set of verse texts, de-duplicated. A word that only
 * ever appears capitalised mid-sentence is a name ("Javan", "Cush") and is kept capitalised so it is
 * only offered against other names; everything else is stored lowercase.
 */
export function buildWordPool(texts: string[]): string[] {
  const common = new Set<string>();
  const names = new Set<string>();
  const counts = new Map<string, number>();
  for (const text of texts) {
    text.split(/\s+/).forEach((raw, i, all) => {
      if (/[-–—]/.test(raw)) return; // joined words lose their join once cleaned
      const c = cleanWord(raw);
      const key = lower(c);
      if (key.length < 4 || STOPWORDS.has(key)) return;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      const sentenceStart = i === 0 || /[.!?:"“]$/.test(all[i - 1] ?? '');
      if (isCapitalised(c) && !sentenceStart) names.add(key);
      else if (!isCapitalised(c)) common.add(key);
    });
  }
  const pool = [...common, ...[...names].filter((n) => !common.has(n)).map((n) => n.charAt(0).toUpperCase() + n.slice(1))];
  frequencies.set(pool, counts);
  return pool;
}

/** How often each pool word occurs in the text the pool was built from (keyed by lowercase word). */
const frequencies = new WeakMap<string[], Map<string, number>>();

const SUFFIXES = ['ing', 'ed', 'ly', 'eth', 'est', 'er', 's'];
/** A rough word-shape class, so "fought" is offered next to other past-tense words, not "hinged". */
const shape = (w: string) => {
  const l = lower(w).replace(/'s$/, 's');
  if (l.endsWith('ss')) return '';
  return SUFFIXES.find((s) => l.endsWith(s) && l.length > s.length + 2) ?? '';
};

const shuffle = <T,>(items: T[], rand: () => number) => {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};

/**
 * Wrong options for one blank. Excludes every word in the verse being played (so options aren't
 * sitting on screen) and the other answers, prefers words of a similar length to the answer, and
 * returns them in the answer's capitalisation. Always returns exactly `n` distinct words.
 */
export function pickDistractors(
  answer: string,
  verseText: string,
  pool: string[],
  n: number,
  rand: () => number = Math.random,
): string[] {
  const inVerse = new Set(verseText.split(/\s+/).map((w) => lower(cleanWord(w))).filter(Boolean));
  const ans = lower(answer);
  const usable = (w: string) => lower(w) !== ans && !inVerse.has(lower(w));

  // Names are offered against names, ordinary words against ordinary words. An answer that is
  // capitalised may be a name or just start a sentence, so it accepts both, names first.
  const answerIsCap = isCapitalised(answer) && answer !== answer.toUpperCase();
  const names = pool.filter((w) => isCapitalised(w) && usable(w));
  const commons = pool.filter((w) => !isCapitalised(w) && usable(w));
  // A capitalised answer is a name only if the pool knows it as one; otherwise it just starts a sentence.
  const answerIsName = answerIsCap && pool.includes(ans.charAt(0).toUpperCase() + ans.slice(1));
  const candidates = answerIsName && names.length >= n * 4 ? names : answerIsCap ? [...names, ...commons] : commons;
  const lowerOut = (w: string) => lower(w);
  const fallback = shuffle(FALLBACK_WORDS.filter(usable), rand);

  const counts = frequencies.get(pool);
  const logFreq = (w: string) => Math.log(1 + (counts?.get(lower(w)) ?? 1));
  const ansLog = logFreq(answer);
  const ansShape = shape(answer);
  const ansPossessive = /'s$/i.test(answer);
  // Closer in length, how common the word is, and word shape = a more believable wrong option.
  // A little randomness keeps the same answer from always getting the same company.
  const score = (w: string) =>
    -Math.abs(w.length - ans.length) * 0.6 -
    Math.abs(logFreq(w) - ansLog) * 1.2 +
    (shape(w) === ansShape ? 1.5 : -1.5) -
    (/'s$/i.test(w) !== ansPossessive ? 3 : 0) +
    rand() * 1.5;
  // Rank only the plausible length band when there is plenty to choose from (the pool can be 14k words).
  const band = candidates.filter((w) => Math.abs(w.length - ans.length) <= 2);
  const ranked = (band.length >= 40 ? band : candidates)
    .map((w) => ({ w, s: score(w) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.w);

  const out: string[] = [];
  for (const w of [...ranked, ...fallback]) {
    if (out.length >= n) break;
    if (!out.some((o) => lowerOut(o) === lowerOut(w))) out.push(w);
  }
  return out.map((w) => matchCase(w, answer));
}
