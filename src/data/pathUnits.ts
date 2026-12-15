import { acts } from './acts';
import { chapters } from './chapters';
import { sectionsFor } from './libraries';

/**
 * The units on the path home, across the whole Bible. Old Testament and Gospels-to-letters units
 * come from the library sections in `libraries.ts` (one step per book); Revelation keeps its
 * hand-written passages as a single unit.
 */

export type PathLibrary = 'old_testament' | 'new_testament';

export type PathStepSource =
  | { kind: 'chapter'; chapterId: string }
  | { kind: 'book'; libraryId: PathLibrary; book: string };

export interface PathStep {
  /** Key for finished-state in localStorage. `book:Genesis` for books, the chapter id for Revelation. */
  id: string;
  title: string;
  /** Pill text next to the title, and the "Practise …" heading. */
  ref: string;
  desc: string;
  source: PathStepSource;
}

export interface PathUnit {
  id: string;
  testament: 'Old Testament' | 'New Testament';
  title: string;
  range: string;
  desc: string;
  steps: PathStep[];
}

/** Chapters per book in public/bible/niv1984.json (counted from the file). */
const CHAPTER_COUNT: Record<string, number> = {
  Genesis: 50, Exodus: 40, Leviticus: 27, Numbers: 36, Deuteronomy: 34, Joshua: 24, Judges: 21, Ruth: 4,
  '1 Samuel': 31, '2 Samuel': 24, '1 Kings': 22, '2 Kings': 25, '1 Chronicles': 29, '2 Chronicles': 36,
  Ezra: 10, Nehemiah: 13, Esther: 10, Job: 42, Psalms: 150, Proverbs: 31, Ecclesiastes: 12, 'Song of Songs': 8,
  Isaiah: 66, Jeremiah: 52, Lamentations: 5, Ezekiel: 48, Daniel: 12, Hosea: 14, Joel: 3, Amos: 9, Obadiah: 1,
  Jonah: 4, Micah: 7, Nahum: 3, Habakkuk: 3, Zephaniah: 3, Haggai: 2, Zechariah: 14, Malachi: 4,
  Matthew: 28, Mark: 16, Luke: 24, John: 21, Acts: 28, Romans: 16, '1 Corinthians': 16, '2 Corinthians': 13,
  Galatians: 6, Ephesians: 6, Philippians: 4, Colossians: 4, '1 Thessalonians': 5, '2 Thessalonians': 3,
  '1 Timothy': 6, '2 Timothy': 4, Titus: 3, Philemon: 1, Hebrews: 13, James: 5, '1 Peter': 5, '2 Peter': 3,
  '1 John': 5, '2 John': 1, '3 John': 1, Jude: 1, Revelation: 22,
};

const bookStep = (libraryId: PathLibrary, book: string): PathStep => {
  const n = CHAPTER_COUNT[book];
  return {
    id: `book:${book}`,
    title: book,
    ref: `${n} ${n === 1 ? 'chapter' : 'chapters'}`,
    desc: 'Ten verses from across the book',
    source: { kind: 'book', libraryId, book },
  };
};

const fromSection = (libraryId: PathLibrary, testament: PathUnit['testament'], sectionId: string): PathUnit => {
  const s = (sectionsFor(libraryId) || []).find((x) => x.id === sectionId);
  if (!s) throw new Error(`Missing library section ${libraryId}/${sectionId}`);
  return { id: `${libraryId}:${s.id}`, testament, title: s.title, range: s.range, desc: s.desc, steps: s.books.map((b) => bookStep(libraryId, b)) };
};

const gospelsAndActs: PathUnit = {
  id: 'new_testament:gospels_acts',
  testament: 'New Testament',
  title: 'The Gospels and Acts',
  range: 'Matthew – Acts',
  desc: 'The life of Jesus and the first witnesses',
  steps: ['Matthew', 'Mark', 'Luke', 'John', 'Acts'].map((b) => bookStep('new_testament', b)),
};

const revelation: PathUnit = {
  id: 'revelation',
  testament: 'New Testament',
  title: 'Revelation',
  range: 'Rev 1–22',
  desc: `${(chapters as any[]).length} passages in ${(acts as any[]).length} parts, from the seven churches to the new creation`,
  steps: (chapters as any[]).map((c) => ({
    id: c.id, title: c.title, ref: c.ref, desc: c.desc, source: { kind: 'chapter', chapterId: c.id } as PathStepSource,
  })),
};

export const PATH_UNITS: PathUnit[] = [
  fromSection('old_testament', 'Old Testament', 'law'),
  fromSection('old_testament', 'Old Testament', 'history'),
  fromSection('old_testament', 'Old Testament', 'wisdom'),
  fromSection('old_testament', 'Old Testament', 'major_prophets'),
  fromSection('old_testament', 'Old Testament', 'minor_prophets'),
  gospelsAndActs,
  fromSection('new_testament', 'New Testament', 'pauls_letters'),
  fromSection('new_testament', 'New Testament', 'general_letters'),
  revelation,
];
