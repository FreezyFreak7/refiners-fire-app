import PipScene from '../ui/PipScene';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useEnterKey } from '../../utils/useEnterKey';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Flame,
  X,
  Layers,
  Plus,
  Search,
  Sprout,
} from 'lucide-react';
import { loadBible, type BibleData } from '../../utils/bible';
import { buildWordPool, cleanWord, pickBlankIndexes, pickDistractors } from '../../utils/blanks';
import { sectionsFor, type LibrarySection } from '../../data/libraries';
import { Card, FeedbackSheet, Kbd, Page, PageTitle, P, ProgressPill, fredoka } from '../ui/Pippin';
import { recordPathRun } from '../../utils/pathProgress';

interface MemoryGameProps {
  onBack: () => void;
  isMember: boolean;
  initialSetId?: 'old_testament' | 'gospels' | 'new_testament' | 'alpha_omega';
  /** Opened from a path step: go straight to the level picker for this book and mode. */
  initialBook?: string;
  initialMode?: 'blanks' | 'builder' | 'reference';
}

type VerseRecord = {
  ref: string;
  text: string;
};

type CustomCollection = {
  id: string;
  title: string;
  verses: VerseRecord[];
};

type VerseLookupResult = { ref: string; text: string };
type GameMode = 'blanks' | 'builder' | 'reference';
type AppState = 'library' | 'sectionSelect' | 'bookSelect' | 'menu' | 'difficulty' | 'playing' | 'finished';

type BlanksQuestion = {
  kind: 'blanks';
  verse: VerseRecord;
  promptWords: string[];
  answers: string[];
  /** Wrong options per blank (same order as `answers`), already in each answer's capitalisation. */
  options: string[][];
};

type BuilderQuestion = {
  kind: 'builder';
  verse: VerseRecord;
  chunks: string[];
};

type ReferenceQuestion = {
  kind: 'reference';
  verse: VerseRecord;
  prompt: string;
  correct: string;
  options: string[];
};

type Question = BlanksQuestion | BuilderQuestion | ReferenceQuestion;

type BuilderState = {
  target: string[];
  scrambled: string[];
  selected: string[];
};

const createCollectionId = () => `collection_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

type BookSlices = {
  all: string[];
  oldTestament: string[];
  newTestament: string[];
  gospels: string[];
};

// Canonical book order so each library can draw at random from the right slice of Scripture.
// Derived once the Bible has loaded, rather than at import time — the text is fetched on demand
// instead of being compiled into the bundle.
const sliceBooks = (data: BibleData): BookSlices => {
  const all = Object.keys(data);
  return {
    all,
    oldTestament: all.slice(0, 39),
    newTestament: all.slice(39),
    gospels: ['Matthew', 'Mark', 'Luke', 'John'].filter((book) => book in data),
  };
};

const EMPTY_SLICES: BookSlices = { all: [], oldTestament: [], newTestament: [], gospels: [] };

type Difficulty = 'easy' | 'normal' | 'sealed';

type DifficultySettings = {
  label: string;
  blurb: string;
  accent: string;
  blanks: number;
  options: number;
  refOptions: number;
  wordsPerChunk: number;
  minWords: number;
  maxWords: number;
};

const difficultyConfig: Record<Difficulty, DifficultySettings> = {
  easy: {
    label: 'Easy',
    blurb: 'Shorter verses, fewer blanks, more help.',
    accent: 'green',
    blanks: 1,
    options: 4,
    refOptions: 3,
    wordsPerChunk: 4,
    minWords: 6,
    maxWords: 18,
  },
  normal: {
    label: 'Normal',
    blurb: 'A balanced run for steady practice.',
    accent: 'orange',
    blanks: 2,
    options: 5,
    refOptions: 4,
    wordsPerChunk: 3,
    minWords: 8,
    maxWords: 30,
  },
  sealed: {
    label: 'Sealed',
    blurb: 'Longer verses, maximum blanks, no mercy.',
    accent: 'red',
    blanks: 4,
    options: 6,
    refOptions: 6,
    wordsPerChunk: 2,
    minWords: 14,
    maxWords: 70,
  },
};

const modeLabels: Record<GameMode, string> = {
  blanks: 'Fill Blanks',
  builder: 'Builder',
  reference: 'Reference',
};

const countWords = (text: string) => text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).length;

// Draw `count` random single verses from the given books, preferring verses inside the
// requested word-length window so the difficulty actually changes how hard the round feels.
const sampleRandomVerses = (bibleData: BibleData, books: string[], count: number, minWords: number, maxWords: number): VerseRecord[] => {
  const results: VerseRecord[] = [];
  const seen = new Set<string>();
  const pool = books.filter((book) => bibleData[book]);
  if (!pool.length) return results;

  const tryPick = (enforceWindow: boolean) => {
    const book = pool[Math.floor(Math.random() * pool.length)];
    const chapters = bibleData[book];
    const chapterKeys = Object.keys(chapters);
    const chapter = chapterKeys[Math.floor(Math.random() * chapterKeys.length)];
    const verseKeys = Object.keys(chapters[chapter]);
    const verse = verseKeys[Math.floor(Math.random() * verseKeys.length)];
    const ref = `${book} ${chapter}:${verse}`;
    if (seen.has(ref)) return;
    const text = chapters[chapter][verse].replace(/\s+/g, ' ').trim();
    if (!text) return;
    const words = countWords(text);
    if (enforceWindow && (words < minWords || words > maxWords)) return;
    if (words < 4) return; // too short for any game mode
    seen.add(ref);
    results.push({ ref, text });
  };

  let attempts = 0;
  while (results.length < count && attempts < count * 80) {
    attempts += 1;
    tryPick(true);
  }
  // Relax the length window if the strict pass came up short, so a round never starts empty.
  attempts = 0;
  while (results.length < count && attempts < count * 80) {
    attempts += 1;
    tryPick(false);
  }
  return results;
};

const shuffleArray = <T,>(items: T[]) => {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};

const generateVersePreview = (text: string) => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= 110) return normalized;
  return `${normalized.slice(0, 107).trimEnd()}...`;
};

const parseVerseRefParts = (ref: string) => {
  const match = ref.match(/^(.+?)\s+(\d+):(\d+)(?:-(\d+))?$/);
  if (!match) return null;
  const [, book, chapter, verseStart, verseEnd] = match;
  return { book, chapter, verseStart: Number(verseStart), verseEnd: Number(verseEnd ?? verseStart) };
};

const lookupVerseText = (bibleData: BibleData, ref: string): VerseLookupResult | null => {
  const parts = parseVerseRefParts(ref);
  if (!parts) return null;
  const chapterData = bibleData[parts.book]?.[String(parts.chapter)];
  if (!chapterData) return null;
  const verses: string[] = [];
  for (let verse = parts.verseStart; verse <= parts.verseEnd; verse += 1) {
    const verseText = chapterData[String(verse)];
    if (!verseText) return null;
    verses.push(verseText.trim());
  }
  return { ref, text: verses.join(' ') };
};

const buildVerseRecords = (bibleData: BibleData, refs: string[]): VerseRecord[] =>
  refs
    .map((ref) => lookupVerseText(bibleData, ref))
    .filter((verse): verse is VerseLookupResult => verse !== null)
    .map((verse) => ({ ref: verse.ref, text: verse.text }));

const normalizeVerseRef = (raw: string) => {
  const compactInput = raw.trim().replace(/\s+/g, ' ');
  const input = compactInput.replace(/^([123]?[A-Za-z]+)(\d+:\d+)/, '$1 $2');
  if (!input) return '';
  const m = input.match(/^(.*?)\s+(\d+\s*:\s*\d+.*)$/);
  if (!m) return input;
  const rawBook = m[1].replace(/\./g, '').replace(/\s+/g, ' ').trim();
  const rest = m[2].replace(/\s+/g, '').trim();
  const bookKey = rawBook.toLowerCase().replace(/\s+/g, '').replace(/&/g, 'and');
  const bookMap: Record<string, string> = {
    gen: 'Genesis', genesis: 'Genesis', ex: 'Exodus', exodus: 'Exodus', lev: 'Leviticus', leviticus: 'Leviticus',
    num: 'Numbers', numbers: 'Numbers', deut: 'Deuteronomy', deuteronomy: 'Deuteronomy', josh: 'Joshua', joshua: 'Joshua',
    judg: 'Judges', judges: 'Judges', ruth: 'Ruth', '1sam': '1 Samuel', '2sam': '2 Samuel', '1kgs': '1 Kings', '2kgs': '2 Kings',
    ps: 'Psalms', psa: 'Psalms', psalm: 'Psalms', psalms: 'Psalms', prov: 'Proverbs', proverbs: 'Proverbs',
    isa: 'Isaiah', isaiah: 'Isaiah', jer: 'Jeremiah', jeremiah: 'Jeremiah', ezek: 'Ezekiel', ezekiel: 'Ezekiel',
    dan: 'Daniel', daniel: 'Daniel', joel: 'Joel', mic: 'Micah', micah: 'Micah', hab: 'Habakkuk', habakkuk: 'Habakkuk',
    zech: 'Zechariah', zechariah: 'Zechariah', mal: 'Malachi', malachi: 'Malachi', matt: 'Matthew', matthew: 'Matthew', mt: 'Matthew',
    mark: 'Mark', mrk: 'Mark', mk: 'Mark', luke: 'Luke', luk: 'Luke', lk: 'Luke', john: 'John', joh: 'John', jn: 'John',
    acts: 'Acts', rom: 'Romans', romans: 'Romans', '1cor': '1 Corinthians', '2cor': '2 Corinthians', gal: 'Galatians',
    eph: 'Ephesians', phil: 'Philippians', col: 'Colossians', heb: 'Hebrews', james: 'James', jas: 'James',
    '1pet': '1 Peter', '2pet': '2 Peter', '1jn': '1 John', '1john': '1 John', '2jn': '2 John', '3jn': '3 John',
    rev: 'Revelation', revelation: 'Revelation', rv: 'Revelation', '1thess': '1 Thessalonians', '2thess': '2 Thessalonians',
    '2tim': '2 Timothy', '1tim': '1 Timothy', joshuaa: 'Joshua'
  };
  const normalizedBook = bookMap[bookKey] || rawBook;
  return `${normalizedBook} ${rest}`;
};

// Most wrong options any level shows (Sealed shows 6 buttons = answer + 5).
const MAX_DISTRACTORS = 5;

const createBlankedQuestion = (verse: VerseRecord, targetBlanks: number, wordPool: string[]): BlanksQuestion => {
  const words = verse.text.replace(/\s+/g, ' ').trim().split(' ');
  const orderedIndexes = pickBlankIndexes(words, Math.max(1, targetBlanks));
  const answers = orderedIndexes.map((index) => cleanWord(words[index] ?? '')).filter(Boolean);

  // Keep any punctuation glued to a blanked word ("world." -> "_____ 1."), so the filled-in
  // verse still reads correctly.
  const promptWords = [...words];
  orderedIndexes.forEach((index, answerIndex) => {
    const word = words[index] ?? '';
    const clean = cleanWord(word);
    const at = clean ? word.indexOf(clean) : -1;
    promptWords[index] = at >= 0
      ? `${word.slice(0, at)}_____ ${answerIndex + 1}${word.slice(at + clean.length)}`
      : `_____ ${answerIndex + 1}`;
  });

  const options = answers.map((answer) => pickDistractors(answer, verse.text, wordPool, MAX_DISTRACTORS));
  return { kind: 'blanks', verse, promptWords, answers, options };
};

const createBuilderQuestion = (verse: VerseRecord, wordsPerChunk: number): BuilderQuestion => {
  const size = Math.max(1, wordsPerChunk);
  const chunks = verse.text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .reduce<string[]>((acc, word, index) => {
      const bucket = Math.floor(index / size);
      acc[bucket] = acc[bucket] ? `${acc[bucket]} ${word}` : word;
      return acc;
    }, [])
    .filter(Boolean);
  return { kind: 'builder', verse, chunks };
};

const createReferenceQuestion =(verse: VerseRecord, versePool: VerseRecord[], optionCount: number): ReferenceQuestion => {
  const distractorCount = Math.max(1, optionCount - 1);
  const distractors = shuffleArray(versePool.filter((item) => item.ref !== verse.ref).map((item) => item.ref)).slice(0, distractorCount);
  while (distractors.length < distractorCount) distractors.push(`John ${distractors.length + 1}:1`);
  return {
    kind: 'reference',
    verse,
    prompt: generateVersePreview(verse.text),
    correct: verse.ref,
    options: shuffleArray([verse.ref, ...distractors.slice(0, distractorCount)]),
  };
};

const GameifiedMemoryGame: React.FC<MemoryGameProps> = ({ onBack, isMember, initialSetId = 'old_testament', initialBook, initialMode }) => {
  const [customCollections, setCustomCollections] = useState<CustomCollection[]>([]);
  const [activeCustomCollectionId, setActiveCustomCollectionId] = useState<string | null>(null);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [customRef, setCustomRef] = useState('');
  const [customError, setCustomError] = useState('');
  const [selectedVerse, setSelectedVerse] = useState<VerseRecord | null>(null);
  const [showAllVerses, setShowAllVerses] = useState(false);
  const customRefInputRef = useRef<HTMLInputElement | null>(null);

  // Sectioned libraries open on their section list; the rest go straight to mode selection.
  const pathSection = initialBook ? (sectionsFor(initialSetId) || []).find((s) => s.books.includes(initialBook)) ?? null : null;
  const fromPath = !!(pathSection && initialBook && initialMode);
  const [appState, setAppState] = useState<AppState>(fromPath ? 'difficulty' : sectionsFor(initialSetId) ? 'sectionSelect' : 'menu');
  const [activeSetId, setActiveSetId] = useState<string>(initialSetId);

  // The chosen slice of Scripture: a section, and optionally one book inside it. `null` book means
  // the whole section. Both null for libraries with no sections (e.g. Alpha & Omega).
  const [selectedSection, setSelectedSection] = useState<LibrarySection | null>(fromPath ? pathSection : null);
  const [selectedBook, setSelectedBook] = useState<string | null>(fromPath ? initialBook ?? null : null);
  const [activeMode, setActiveMode] = useState<GameMode | null>(null);
  const [pendingMode, setPendingMode] = useState<GameMode | null>(fromPath ? initialMode ?? null : null);
  const [activeDifficulty, setActiveDifficulty] = useState<Difficulty>('normal');
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  const [currentLevel, setCurrentLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missedCurrent, setMissedCurrent] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  // The option the player just tapped, so a wrong pick can be shown in red next to the right one.
  const [picked, setPicked] = useState<string | null>(null);
  const [blankGuesses, setBlankGuesses] = useState<string[]>([]);
  const [builderState, setBuilderState] = useState<BuilderState>({ target: [], scrambled: [], selected: [] });

  // The Bible is fetched once from public/ rather than bundled, so it arrives asynchronously.
  const [bibleData, setBibleData] = useState<BibleData | null>(null);
  const [bibleError, setBibleError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadBible()
      .then((data) => {
        if (!cancelled) setBibleData(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setBibleError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const books = useMemo(() => (bibleData ? sliceBooks(bibleData) : EMPTY_SLICES), [bibleData]);

  useEffect(() => {
    // Stored collections keep only refs, so verse text is rehydrated from the Bible once it lands.
    if (!bibleData) return;

    try {
      const raw = localStorage.getItem('rf_memory_collections');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const collections = parsed.map((item) => ({
        id: typeof item?.id === 'string' ? item.id : createCollectionId(),
        title: typeof item?.title === 'string' && item.title.trim() ? item.title.trim() : 'My Collection',
        verses: Array.isArray(item?.verses)
          ? item.verses
              .map((verse: any) => {
                const ref = typeof verse?.ref === 'string' ? verse.ref : '';
                const lookup = ref ? lookupVerseText(bibleData, ref) : null;
                const text = typeof verse?.text === 'string' && verse.text.trim() ? verse.text.trim() : lookup?.text ?? '';
                return ref && text ? { ref, text } : null;
              })
              .filter((verse: VerseRecord | null): verse is VerseRecord => verse !== null)
          : [],
      }));
      setCustomCollections(collections);
      setActiveCustomCollectionId(collections[0]?.id ?? null);
    } catch {
      // no-op
    }
  }, [bibleData]);

  useEffect(() => {
    try {
      localStorage.setItem('rf_memory_collections', JSON.stringify(customCollections));
    } catch {
      // no-op
    }
  }, [customCollections]);

  const sets = useMemo(() => [
    ...customCollections.map((collection) => ({
      id: collection.id,
      title: collection.title,
      subtitle: isMember ? 'Saved collection' : 'Preview collection',
      translation: 'NIV 1984',
      verses: collection.verses,
      isCustom: true,
      random: false,
      books: [] as string[],
    })),
    {
      id: 'old_testament',
      title: 'Old Testament Library',
      subtitle: 'Random draw from Genesis to Malachi',
      translation: 'NIV 1984',
      verses: [] as VerseRecord[],
      isCustom: false,
      random: true,
      books: books.oldTestament,
    },
    {
      id: 'gospels',
      title: 'The Gospels Library',
      subtitle: 'Random draw from Matthew, Mark, Luke & John',
      translation: 'NIV 1984',
      verses: [] as VerseRecord[],
      isCustom: false,
      random: true,
      books: books.gospels,
    },
    {
      id: 'new_testament',
      title: 'New Testament Library',
      subtitle: 'Random draw from Matthew to Revelation',
      translation: 'NIV 1984',
      verses: [] as VerseRecord[],
      isCustom: false,
      random: true,
      books: books.newTestament,
    },
    {
      id: 'alpha_omega',
      title: 'Alpha and Omega Library',
      subtitle: 'Random draw from Genesis to Revelation',
      translation: 'NIV 1984',
      verses: [] as VerseRecord[],
      isCustom: false,
      random: true,
      books: books.all,
    },
  ], [customCollections, isMember, books]);

  const activeSet = sets.find((set) => set.id === activeSetId) ?? sets[0];
  const activeCustomCollection = customCollections.find((collection) => collection.id === activeCustomCollectionId) ?? null;

  const activeSections = sectionsFor(activeSetId);

  // What a round actually draws from: a single book, a section, or the whole library.
  const activeBooks = selectedBook
    ? [selectedBook]
    : selectedSection
      ? selectedSection.books
      : activeSet.books;

  // What to call it on the mode screen.
  const activeScopeTitle = selectedBook ?? selectedSection?.title ?? activeSet.title;
  const activeScopeRange = selectedBook
    ? `${selectedSection?.title ?? ''}`
    : selectedSection?.range ?? activeSet.subtitle;

  const openSection = (section: LibrarySection) => {
    setSelectedSection(section);
    // A one-book section has nothing to choose — go straight to the modes.
    if (section.books.length === 1) {
      setSelectedBook(section.books[0]);
      setAppState('menu');
    } else {
      setSelectedBook(null);
      setAppState('bookSelect');
    }
  };

  const createNamedCollection = () => {
    const title = newCollectionName.trim();
    if (!title) {
      setCustomError('Enter a collection name before saving.');
      return;
    }
    const collection = { id: createCollectionId(), title, verses: [] as VerseRecord[] };
    setCustomCollections((prev) => [collection, ...prev]);
    setActiveCustomCollectionId(collection.id);
    setActiveSetId(collection.id);
    setNewCollectionName('');
    setCustomError('');
    setTimeout(() => customRefInputRef.current?.focus(), 0);
  };

  const addCustomVerse = () => {
    if (!activeCustomCollection) {
      setCustomError('Create or select a collection first.');
      return;
    }
    const ref = normalizeVerseRef(customRef);
    if (!ref) return;
    if (!bibleData) {
      setCustomError('The Bible text is still loading. Try again in a moment.');
      return;
    }
    const lookup = lookupVerseText(bibleData, ref);
    if (!lookup) {
      setCustomError('Verse not found in the NIV 1984 data.');
      return;
    }
    const nextVerse = { ref: lookup.ref, text: lookup.text };
    setCustomCollections((prev) => prev.map((collection) =>
      collection.id === activeCustomCollection.id
        ? { ...collection, verses: [nextVerse, ...collection.verses.filter((verse) => verse.ref !== nextVerse.ref)] }
        : collection
    ));
    setCustomRef('');
    setCustomError('');
  };

  const initializeBuilder = (question: BuilderQuestion) => {
    setBuilderState({
      target: question.chunks,
      scrambled: shuffleArray([...question.chunks]),
      selected: [],
    });
  };

  const selectMode = (mode: GameMode) => {
    if (!activeSet) return;
    setPendingMode(mode);
    setAppState('difficulty');
  };

  const startGame = (mode: GameMode, difficulty: Difficulty) => {
    if (!activeSet) return;
    const cfg = difficultyConfig[difficulty];

    // Random libraries pull a fresh draw from Scripture each round, narrowed to the chosen book or
    // section; custom collections use their saved verses.
    const versePool = activeSet.random
      ? bibleData
        ? sampleRandomVerses(bibleData, activeBooks, 10, cfg.minWords, cfg.maxWords)
        : []
      : shuffleArray(activeSet.verses).slice(0, Math.min(activeSet.verses.length, 12));

    if (!versePool.length) return;

    // Wrong options come from the other verses in the round, so they're real Scripture words but
    // never ones visible in the verse being played.
    const wordPool = buildWordPool(versePool.map((v) => v.text));
    const questions: Question[] = versePool.map((verse) => {
      switch (mode) {
        case 'blanks':
          return createBlankedQuestion(verse, cfg.blanks, wordPool);
        case 'builder':
          return createBuilderQuestion(verse, cfg.wordsPerChunk);
        case 'reference':
          return createReferenceQuestion(verse, versePool, cfg.refOptions);
      }
    });
    setActiveMode(mode);
    setActiveDifficulty(difficulty);
    setActiveQuestions(questions);
    setCurrentLevel(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setBestStreak(0);
    setMissedCurrent(false);
    setFeedback(null);
    setPicked(null);
    setBlankGuesses([]);
    setAppState('playing');
    if (mode === 'builder' && questions[0]?.kind === 'builder') initializeBuilder(questions[0]);
  };

  const advanceLevel = () => {
    const nextIndex = currentLevel + 1;
    if (nextIndex >= activeQuestions.length) {
      if (selectedBook && activeMode) recordPathRun(`book:${selectedBook}`, activeMode === 'reference' ? 'guess_verse' : activeMode);
      setAppState('finished');
      return;
    }
    setCurrentLevel(nextIndex);
    setFeedback(null);
    setPicked(null);
    setBlankGuesses([]);
    setMissedCurrent(false);
    const nextQuestion = activeQuestions[nextIndex];
    if (nextQuestion?.kind === 'builder') initializeBuilder(nextQuestion);
  };

  // Points and streak for a whole verse/question. A verse with any miss scores nothing.
  const awardCorrect = () => {
    setScore((prev) => prev + 10 + streak * 2);
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    setBestStreak((prev) => Math.max(prev, nextStreak));
    setCorrectCount((prev) => prev + 1);
  };

  // What "Continue" does after a miss. Set when the miss happens, run once.
  const continueRef = useRef<(() => void) | null>(null);
  const runContinue = () => {
    const fn = continueRef.current;
    continueRef.current = null;
    fn?.();
  };

  const handleBlankChoice = (choice: string) => {
    if (feedback || currentQuestion?.kind !== 'blanks') return;

    const expected = currentQuestion.answers[blankGuesses.length];
    if (!expected) return;
    const nextGuesses = [...blankGuesses, expected];
    const verseDone = nextGuesses.length === currentQuestion.answers.length;
    setPicked(choice);

    if (choice.toLowerCase() === expected.toLowerCase()) {
      setBlankGuesses(nextGuesses);
      setPicked(null);
      if (verseDone) {
        setFeedback('correct');
        if (!missedCurrent) awardCorrect();
        window.setTimeout(advanceLevel, 1100);
      }
      return;
    }

    // Wrong: show the right word, fill it in, and move on. No free retry, and the verse scores 0.
    setFeedback('incorrect');
    setStreak(0);
    setMissedCurrent(true);
    // Stay on the right answer until the player presses Continue (or Enter).
    continueRef.current = () => {
      setBlankGuesses(nextGuesses);
      setPicked(null);
      if (verseDone) advanceLevel();
      else setFeedback(null);
    };
  };

  const handleAnswer = (isCorrect: boolean, choice?: string) => {
    if (feedback) return;
    if (choice !== undefined) setPicked(choice);
    if (isCorrect) {
      setFeedback('correct');
      awardCorrect();
      window.setTimeout(advanceLevel, 1100);
      return;
    }
    setFeedback('incorrect');
    setStreak(0);
    setMissedCurrent(true);
    // A miss stays up so the player can read the right answer; Continue (or Enter) moves on.
    continueRef.current = advanceLevel;
  };

  const handleBuilderClick = (chunk: string) => {
    if (feedback) return;
    const selected = [...builderState.selected, chunk];
    const scrambled = builderState.scrambled.filter((item, index) => !(item === chunk && index === builderState.scrambled.indexOf(chunk)));
    setBuilderState((prev) => ({ ...prev, selected, scrambled }));
  };

  const handleBuilderUndo = () => {
    if (!builderState.selected.length || feedback) return;
    const last = builderState.selected[builderState.selected.length - 1];
    setBuilderState((prev) => ({
      ...prev,
      selected: prev.selected.slice(0, -1),
      scrambled: [...prev.scrambled, last],
    }));
  };

  const handleBuilderMove = (index: number, direction: -1 | 1) => {
    if (feedback) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= builderState.selected.length) return;
    setBuilderState((prev) => {
      const selected = [...prev.selected];
      [selected[index], selected[nextIndex]] = [selected[nextIndex], selected[index]];
      return { ...prev, selected };
    });
  };

  const handleBuilderConfirm = () => {
    if (feedback || builderState.scrambled.length > 0 || builderState.selected.length === 0) return;
    const isCorrect = builderState.selected.join(' ') === builderState.target.join(' ');
    handleAnswer(isCorrect);
  };

  const currentQuestion = activeQuestions[currentLevel];
  const currentBlankOptions = useMemo(() => {
    if (currentQuestion?.kind !== 'blanks') return [] as string[];
    const expected = currentQuestion.answers[blankGuesses.length];
    if (!expected) return [] as string[];
    const wrong = (currentQuestion.options[blankGuesses.length] ?? [])
      .slice(0, Math.max(1, difficultyConfig[activeDifficulty].options - 1));
    return shuffleArray([expected, ...wrong]);
  }, [currentQuestion, blankGuesses, activeDifficulty]);
  // True once the current question is finished (so the progress bar can count it). A miss on an
  // early blank of a multi-blank verse doesn't finish the verse.
  const questionDone = feedback === 'correct' || (feedback === 'incorrect' && (
    currentQuestion?.kind !== 'blanks' || blankGuesses.length === currentQuestion.answers.length - 1));
  const topRowSets = sets;
  useEnterKey(feedback === 'incorrect', runContinue);
  // 1/2/3 pick a mode on the mode screen and a level on the level screen.
  useEffect(() => {
    if (appState !== 'menu' && appState !== 'difficulty') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n < 1 || n > 3) return;
      if (appState === 'menu') selectMode((['blanks', 'builder', 'reference'] as GameMode[])[n - 1]);
      else if (pendingMode) startGame(pendingMode, (['easy', 'normal', 'sealed'] as Difficulty[])[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEnterKey(appState === 'finished', () => (fromPath ? onBack() : setAppState('menu')));

  // Every library and every game mode needs the Bible text, so hold the screen until it lands
  // rather than letting Start silently do nothing.
  if (!bibleData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-ash-200">
        <button
          onClick={onBack}
          className="absolute left-4 top-4 rounded-xl border-2 border-b-4 border-iron-800 bg-white p-2 hover:bg-soot-700 md:left-[272px]"
          title="Back to the path"
        >
          <ArrowLeft size={16} />
        </button>

        {bibleError ? (
          <div className="max-w-sm rounded-2xl border border-[#e5604f] bg-[#fde4e0] p-4 text-center text-sm text-[#7a1f15]">
            {bibleError}
          </div>
        ) : (
          <>
            <Sprout size={32} className="animate-pulse" color="#3DBE6B" />
            <div className="font-display text-lg font-bold text-ash-400">
              Loading Scripture…
            </div>
          </>
        )}
      </div>
    );
  }

  const backChip = (() => {
    if (appState === 'library' || appState === 'sectionSelect') return { label: 'Back to the path', on: onBack };
    if (appState === 'bookSelect') return { label: activeSet?.title ?? 'Back', on: () => setAppState('sectionSelect') };
    if (appState === 'menu') {
      return {
        label: activeSections ? 'Back' : 'Back to the path',
        on: () => {
          // Step back up the chain rather than dumping the player at the main menu.
          if (!activeSections) return onBack();
          if (selectedSection && selectedSection.books.length > 1) return setAppState('bookSelect');
          setAppState('sectionSelect');
        },
      };
    }
    if (appState === 'difficulty') return { label: fromPath ? 'Back to the path' : 'Back to modes', on: () => (fromPath ? onBack() : setAppState('menu')) };
    return null;
  })();

  const fb = (c: boolean) => (c ? 'opt-correct' : 'opt-wrong');
  const gotItRight = feedback === 'correct';
  const header = (kicker: string, title: string, blurb?: string) => (
    <div className="mb-5">
      <PageTitle kicker={kicker} title={title}>{blurb}</PageTitle>
    </div>
  );
  const modeCard = (id: GameMode, name: string, sub: string, icon: React.ReactNode, key: string) => (
    <button key={id} type="button" onClick={() => selectMode(id)} className="opt flex items-center gap-4 px-4 py-4 text-left">
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 19 }}>{name}</span>
        <span className="block" style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>{sub}</span>
      </span>
      <Kbd>{key}</Kbd>
    </button>
  );

  const playing = appState === 'playing' && currentQuestion;
  const pageWidth = 'max-w-3xl';

  return (
    <>
      {playing ? (
        <main className={`mx-auto flex min-h-screen w-full flex-col px-4 pb-56 pt-5 md:px-8 md:pt-6 ${pageWidth}`}>
          <div className="flex items-center gap-4">
            <button type="button" onClick={onBack} aria-label="Leave this run" className="rounded-xl p-2 hover:bg-[#E8EDE6]" style={{ color: P.muted }}><X size={22} strokeWidth={2.6} /></button>
            <ProgressPill value={(currentLevel + (questionDone ? 1 : 0)) / Math.max(activeQuestions.length, 1)} className="flex-1" />
            <span className="inline-flex items-center gap-1 rounded-full px-3 py-0.5" title="Points" style={{ ...fredoka, fontWeight: 700, background: '#FFF1C7', color: '#5A3E00' }}><Award size={15} strokeWidth={2.6} />{score}</span>
            <span className="inline-flex items-center gap-1" title="Streak" style={{ ...fredoka, fontWeight: 700, color: streak > 0 ? '#F07A1A' : P.muted }}><Flame size={20} fill={streak > 0 ? '#FF9F2E' : 'none'} strokeWidth={streak > 0 ? 0 : 2.4} />{streak}</span>
          </div>

          {currentQuestion.kind === 'blanks' && (
            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border-2 px-3 py-0.5" style={{ background: P.skyTint, borderColor: P.skyBright, fontWeight: 800, fontSize: 13, color: P.skyInk }}>{currentQuestion.verse.ref}</span>
                <span style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.06em', color: P.muted }}>BLANK {Math.min(blankGuesses.length + 1, currentQuestion.answers.length)} OF {currentQuestion.answers.length}</span>
              </div>
              <div className="mt-4" style={{ fontWeight: 800, fontSize: 24, lineHeight: 1.65 }}>
                {currentQuestion.promptWords.map((word, index) => {
                  const blankIndex = currentQuestion.promptWords.slice(0, index + 1).filter((item) => item.startsWith('_____')).length - 1;
                  if (!word.startsWith('_____')) return <span key={index}>{word} </span>;
                  const guessedWord = blankIndex >= 0 ? blankGuesses[blankIndex] : undefined;
                  if (guessedWord) return <span key={index}><span className="rounded-lg px-1.5" style={{ background: P.leafTint, color: '#14532d' }}>{guessedWord}</span>{' '}</span>;
                  const current = blankIndex === blankGuesses.length;
                  return <span key={index}><span className="inline-block min-w-[3.5rem] rounded-lg border-b-4 px-1.5 text-transparent" style={{ borderColor: current ? P.sky : P.line, background: current ? '#EEF8FE' : '#F4FAF1' }}>{word}</span>{' '}</span>;
                })}
              </div>
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {currentBlankOptions.map((opt, i) => {
                  const right = !!feedback && opt.toLowerCase() === (currentQuestion.answers[blankGuesses.length] || '').toLowerCase();
                  const wrong = feedback === 'incorrect' && opt === picked && !right;
                  return (
                    <button key={`${opt}-${i}`} type="button" onClick={() => handleBlankChoice(opt)} disabled={feedback !== null} className={`opt px-3 py-3.5 text-center ${right ? fb(true) : wrong ? fb(false) : ''}`} style={{ fontWeight: 800, fontSize: 18 }}>{opt}</button>
                  );
                })}
              </div>
            </div>
          )}

          {currentQuestion.kind === 'reference' && (
            <div className="mt-8">
              <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.plum }}>NAME THE REFERENCE</div>
              <div className="mt-3" style={{ fontWeight: 800, fontSize: 24, lineHeight: 1.5 }}>“{currentQuestion.prompt}”</div>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {currentQuestion.options.map((opt, i) => {
                  const right = !!feedback && opt === currentQuestion.correct;
                  const wrong = feedback === 'incorrect' && opt === picked && !right;
                  return (
                    <button key={i} type="button" onClick={() => handleAnswer(opt === currentQuestion.correct, opt)} disabled={feedback !== null} className={`opt px-3 py-3.5 text-center ${right ? fb(true) : wrong ? fb(false) : ''}`} style={{ fontWeight: 800, fontSize: 18 }}>{opt}</button>
                  );
                })}
              </div>
            </div>
          )}

          {currentQuestion.kind === 'builder' && (
            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border-2 px-3 py-0.5" style={{ background: P.skyTint, borderColor: P.skyBright, fontWeight: 800, fontSize: 13, color: P.skyInk }}>{currentQuestion.verse.ref}</span>
                <span style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.06em', color: P.muted }}>PUT THE WORDS IN ORDER</span>
              </div>
              <div className="relative mt-4 flex min-h-[160px] flex-wrap content-start gap-2 rounded-[20px] border-2 border-dashed bg-white p-4" style={{ borderColor: '#CBD5C8' }}>
                {builderState.selected.map((chunk, i) => {
                  const tone = feedback === 'incorrect' ? (chunk === builderState.target[i] ? 'opt-correct' : 'opt-wrong') : '';
                  return (
                    <div key={`${chunk}-${i}`} className={`opt inline-flex items-center gap-1 px-1.5 py-1.5 ${tone}`} style={{ borderRadius: 14 }}>
                      <button type="button" onClick={() => handleBuilderMove(i, -1)} disabled={feedback !== null || i === 0} aria-label="Move earlier" className="rounded-md px-1.5 py-1 text-xs font-black disabled:opacity-25" style={{ color: P.muted }}>←</button>
                      <span className="px-1" style={{ fontWeight: 800, fontSize: 17 }}>{chunk}</span>
                      <button type="button" onClick={() => handleBuilderMove(i, 1)} disabled={feedback !== null || i === builderState.selected.length - 1} aria-label="Move later" className="rounded-md px-1.5 py-1 text-xs font-black disabled:opacity-25" style={{ color: P.muted }}>→</button>
                    </div>
                  );
                })}
                {builderState.selected.length === 0 && <span style={{ fontWeight: 700, fontSize: 15, color: '#8A988D' }}>Tap the words below to build the verse here</span>}
                {builderState.selected.length > 0 && !feedback && <button onClick={handleBuilderUndo} className="absolute bottom-3 right-4 text-sm font-extrabold underline" style={{ color: P.muted }}>Undo last</button>}
              </div>
              {feedback === 'incorrect' && (
                <div role="status" className="mt-4 rounded-2xl border-2 p-4" style={{ background: P.leafTint, borderColor: P.leaf }}>
                  <div style={{ fontWeight: 800, fontSize: 12, letterSpacing: '.08em', color: '#14532d' }}>CORRECT ORDER</div>
                  <div className="mt-1" style={{ fontWeight: 800, fontSize: 18 }}>{currentQuestion.verse.text}</div>
                </div>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {builderState.scrambled.map((chunk, i) => (
                  <button key={`${chunk}-${i}`} type="button" onClick={() => handleBuilderClick(chunk)} disabled={feedback !== null} className="opt px-4 py-2.5" style={{ fontWeight: 800, fontSize: 17 }}>{chunk}</button>
                ))}
              </div>
              <div className="mt-6 flex justify-center">
                <button type="button" onClick={handleBuilderConfirm} disabled={feedback !== null || builderState.scrambled.length > 0 || builderState.selected.length === 0} className="btn-primary px-10 py-3" style={{ ...fredoka, fontWeight: 700, fontSize: 18 }}>Check</button>
              </div>
            </div>
          )}

          {feedback && (
            <FeedbackSheet kind={gotItRight ? 'correct' : 'incorrect'} title={gotItRight ? (missedCurrent ? 'Done' : 'Correct') : 'Not quite'}>
              {feedback === 'incorrect' && (
                <>
                  {currentQuestion.kind === 'blanks' && <div className="mt-1" style={{ fontWeight: 800, fontSize: 16 }}>The word is “{currentQuestion.answers[blankGuesses.length]}”.</div>}
                  {currentQuestion.kind === 'reference' && <div className="mt-1" style={{ fontWeight: 800, fontSize: 16 }}>It’s {currentQuestion.correct}.</div>}
                  <button type="button" onClick={runContinue} className="btn-primary mt-3 inline-flex items-center gap-2 px-6 py-2.5" style={{ ...fredoka, fontWeight: 700, fontSize: 16 }}>Continue <Kbd>Enter</Kbd></button>
                </>
              )}
            </FeedbackSheet>
          )}
        </main>
      ) : appState === 'finished' ? (() => {
        const totalQuestions = activeQuestions.length;
        const accuracy = totalQuestions ? Math.round((correctCount / totalQuestions) * 100) : 0;
        return (
          <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10 text-center">
            <PipScene scene={accuracy === 100 ? 'trophy' : 'cheering'} />
            <h1 className="mt-3" style={{ ...fredoka, fontWeight: 700, fontSize: 36 }}>Run complete</h1>
            <p style={{ fontWeight: 700, fontSize: 16, color: P.muted }}>
              {correctCount} of {totalQuestions} verses correct. {accuracy === 100 ? 'A perfect run.' : 'Every run plants a little more.'}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-left">
              <Card tone="garden" className="p-4"><div style={{ fontWeight: 800, fontSize: 12, letterSpacing: '.08em', color: '#1C7A3F' }}>CORRECT</div><div style={{ ...fredoka, fontWeight: 700, fontSize: 32 }}>{correctCount}<span style={{ fontSize: 18, color: P.muted }}>/{totalQuestions}</span></div></Card>
              <Card className="p-4"><div style={{ fontWeight: 800, fontSize: 12, letterSpacing: '.08em', color: P.muted }}>ACCURACY</div><div style={{ ...fredoka, fontWeight: 700, fontSize: 32 }}>{accuracy}%</div></Card>
              <Card className="p-4"><div style={{ fontWeight: 800, fontSize: 12, letterSpacing: '.08em', color: P.muted }}>POINTS</div><div style={{ ...fredoka, fontWeight: 700, fontSize: 32 }}>{score}</div></Card>
              <Card className="p-4"><div style={{ fontWeight: 800, fontSize: 12, letterSpacing: '.08em', color: P.muted }}>BEST STREAK</div><div style={{ ...fredoka, fontWeight: 700, fontSize: 32 }}>{bestStreak}×</div></Card>
            </div>
            <p className="mt-4" style={{ fontWeight: 700, fontSize: 13, color: P.muted }}>10 points per correct answer, plus 2 for each answer in a row.</p>
            <button type="button" onClick={() => (fromPath ? onBack() : setAppState('menu'))} className="btn-primary mt-6 inline-flex items-center justify-center gap-2 py-3.5" style={{ ...fredoka, fontWeight: 700, fontSize: 18 }}>Continue <Kbd>Enter</Kbd></button>
          </main>
        );
      })() : (
        <Page onBack={backChip?.on} backLabel={backChip?.label} width={pageWidth}>
          {appState === 'library' && (
            <div>
              {header('Practice libraries', 'Choose a library', 'Mixed-draw sets, or your own collections.')}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {topRowSets.map((set) => {
                  const active = set.id === activeSetId;
                  return (
                    <button
                      key={set.id}
                      type="button"
                      onClick={() => {
                        setActiveSetId(set.id);
                        if (set.isCustom) setActiveCustomCollectionId(set.id);
                        // Switching library resets the slice, and sectioned ones start there.
                        setSelectedSection(null);
                        setSelectedBook(null);
                        setAppState(sectionsFor(set.id) ? 'sectionSelect' : 'menu');
                      }}
                      className={`opt flex flex-col gap-1 p-4 text-left ${active ? 'opt-correct' : ''}`}
                    >
                      <span style={{ fontWeight: 800, fontSize: 12, letterSpacing: '.08em', color: P.sky }}>{set.translation}</span>
                      <span style={{ ...fredoka, fontWeight: 600, fontSize: 19 }}>{set.title}</span>
                      <span style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>{set.subtitle}</span>
                      <span style={{ fontWeight: 800, fontSize: 12, color: P.muted }}>{set.random ? 'Random draw' : `${set.verses.length} passages`}</span>
                    </button>
                  );
                })}
              </div>

              <Card className="mt-6 p-4">
                <div style={{ ...fredoka, fontWeight: 700, fontSize: 18 }}>Create a collection</div>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
                  <input value={newCollectionName} onChange={(e) => setNewCollectionName(e.target.value)} placeholder="Collection name" className="w-full rounded-xl border-2 bg-white px-4 py-3 text-base font-bold text-ash-200 placeholder:text-ash-600" style={{ borderColor: P.line }} />
                  <button type="button" onClick={createNamedCollection} className="btn-secondary inline-flex items-center justify-center gap-2 px-5 py-3" style={fredoka}>
                    <Plus size={16} /> Save collection
                  </button>
                </div>
                {customError && <div className="mt-3 rounded-xl border-2 border-[#e5604f] bg-[#fde4e0] px-4 py-3 text-sm font-bold text-[#7a1f15]">{customError}</div>}
              </Card>
            </div>
          )}

          {/* Section select — the library broken into smaller, studiable parts. */}
          {appState === 'sectionSelect' && activeSections && (
            <div>
              {header(activeSet.translation ?? 'Library', activeSet.title, 'Choose a part to study.')}
              <div className="grid gap-3 sm:grid-cols-2">
                {activeSections.map((section) => (
                  <button key={section.id} type="button" onClick={() => openSection(section)} className="opt flex flex-col gap-1 p-4 text-left">
                    <span style={{ ...fredoka, fontWeight: 600, fontSize: 20 }}>{section.title}</span>
                    <span className="self-start rounded-full border-2 px-2.5 py-0.5" style={{ background: P.skyTint, borderColor: P.skyBright, fontWeight: 800, fontSize: 12, color: P.skyInk }}>{section.range}</span>
                    <span style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>{section.desc}</span>
                    <span style={{ fontWeight: 800, fontSize: 12, color: P.muted }}>{section.books.length === 1 ? '1 book' : `${section.books.length} books`}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Book select — within a section. "Whole section" keeps the wider draw available. */}
          {appState === 'bookSelect' && selectedSection && (
            <div>
              {header(selectedSection.range, selectedSection.title)}
              <button type="button" onClick={() => { setSelectedBook(null); setAppState('menu'); }} className="opt mb-3 flex w-full flex-col p-4 text-left" style={{ background: P.leafTint, borderColor: P.leaf }}>
                <span style={{ ...fredoka, fontWeight: 600, fontSize: 19, color: '#1C7A3F' }}>All of {selectedSection.title}</span>
                <span style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>Draw from every book in this part</span>
              </button>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {selectedSection.books.map((book) => (
                  <button key={book} type="button" onClick={() => { setSelectedBook(book); setAppState('menu'); }} className="opt px-4 py-3.5 text-left" style={{ fontWeight: 800, fontSize: 16 }}>{book}</button>
                ))}
              </div>
            </div>
          )}

          {appState === 'menu' && activeSet && (
            <div>
              {header(activeScopeRange, activeScopeTitle, activeSet.random ? 'Verses are drawn at random each round for fresh practice.' : `${activeSet.verses.length} passages loaded.`)}
              {!activeSet.random && (
                <button type="button" onClick={() => setShowAllVerses(true)} className="btn-secondary mb-5 inline-flex items-center gap-2 px-5 py-2.5" style={fredoka}>
                  <BookOpen size={16} /> View all verses
                </button>
              )}

              {activeSet.isCustom && activeCustomCollection && (
                <Card className="mb-5 p-4">
                  <div style={{ ...fredoka, fontWeight: 700, fontSize: 18 }}>Add to collection</div>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
                    <input ref={customRefInputRef} value={customRef} onChange={(e) => setCustomRef(e.target.value)} placeholder="Verse reference (e.g., Jn3:16)" className="w-full rounded-xl border-2 bg-white px-4 py-3 text-base font-bold text-ash-200 placeholder:text-ash-600" style={{ borderColor: P.line }} />
                    <button type="button" onClick={addCustomVerse} className="btn-secondary inline-flex items-center gap-2 px-5 py-3" style={fredoka}><Plus size={16} /> Add verse</button>
                  </div>
                </Card>
              )}

              <div className="flex flex-col gap-3">
                {modeCard('blanks', 'Fill the Blank', 'Pick the missing words of the verse', <BookOpen size={26} color={P.leafEdge} strokeWidth={2.4} />, '1')}
                {modeCard('builder', 'Verse Builder', 'Put the words back in order', <Layers size={26} color={P.sky} strokeWidth={2.4} />, '2')}
                {modeCard('reference', 'Name the Reference', 'Say where the verse is from', <Search size={26} color={P.plum} strokeWidth={2.4} />, '3')}
              </div>
            </div>
          )}

          {appState === 'difficulty' && pendingMode && activeSet && (
            <div>
              {header(modeLabels[pendingMode], 'Choose your level', 'Higher levels pull longer verses and hide more of the text.')}
              <div className="flex flex-col gap-3">
                {(['easy', 'normal', 'sealed'] as Difficulty[]).map((level, i) => {
                  const cfg = difficultyConfig[level];
                  const color = cfg.accent === 'green' ? P.leafEdge : cfg.accent === 'red' ? P.apple : '#F07A1A';
                  return (
                    <button key={level} type="button" onClick={() => startGame(pendingMode, level)} className="opt flex items-center gap-4 px-4 py-4 text-left">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ ...fredoka, fontWeight: 700, fontSize: 20, background: '#F4FAF1', border: `3px solid ${color}`, color }}>{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 20 }}>{cfg.label}</span>
                        <span className="block" style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>{cfg.blurb}</span>
                      </span>
                      <Kbd>{String(i + 1)}</Kbd>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Page>
      )}

      {selectedVerse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-black/40" onClick={() => setSelectedVerse(null)} aria-label="Close verse modal" />
          <div className="relative w-full max-w-3xl rounded-[24px] border-2 border-b-[6px] border-iron-800 bg-white">
            <div className="flex items-center justify-between border-b border-iron-800 p-4">
              <div>
                <div className="text-sm font-bold text-ash-200">VERSE</div>
                <div className="mt-1 text-lg font-black text-ash-200">{selectedVerse.ref}</div>
              </div>
              <button type="button" onClick={() => setSelectedVerse(null)} className="rounded-lg px-3 py-1 text-xs font-bold text-ash-300 hover:bg-soot-700">CLOSE</button>
            </div>
            <div className="p-4 space-y-4">
              <div className="rounded-xl border border-iron-800 bg-white p-4 text-sm leading-7 text-ash-200">{selectedVerse.text}</div>
              <div className="rounded-xl border border-iron-800 bg-white p-4">
                <div className="font-display text-base font-bold text-ash-200">Preview</div>
                <div className="mt-2 text-sm text-ash-300">{generateVersePreview(selectedVerse.text)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAllVerses && activeSet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-black/40" onClick={() => setShowAllVerses(false)} aria-label="Close loaded verses modal" />
          <div className="relative w-full max-w-4xl rounded-[24px] border-2 border-b-[6px] border-iron-800 bg-white">
            <div className="flex items-center justify-between border-b border-iron-800 p-4">
              <div>
                <div className="font-display text-xl font-bold text-ash-200">Loaded verses</div>
                <div className="mt-1 text-lg font-black text-ash-200">{activeSet.title}</div>
                <div className="text-sm font-bold text-ash-400">{activeSet.verses.length} passages loaded</div>
              </div>
              <button type="button" onClick={() => setShowAllVerses(false)} className="rounded-lg px-3 py-1 text-xs font-bold text-ash-300 hover:bg-soot-700">CLOSE</button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeSet.verses.map((verse) => (
                  <button key={verse.ref} type="button" onClick={() => { setShowAllVerses(false); setSelectedVerse(verse); }} className="rounded-xl border border-iron-800 bg-white px-4 py-3 text-left transition-colors hover:bg-soot-700 hover:border-forge-500">
                    <div className="text-sm font-black text-ash-200">{verse.ref}</div>
                    <div className="mt-1 text-xs leading-snug text-ash-500">{generateVersePreview(verse.text)}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default GameifiedMemoryGame;
