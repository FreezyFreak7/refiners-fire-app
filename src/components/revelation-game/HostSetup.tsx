import React from 'react';
import type { BibleData } from '../../utils/bible';
import type { Quiz } from '../../utils/quiz';
import { chapters } from '../../data/chapters';
import { CLASS_QUIZZES } from '../../data/classQuizzes';
import { booksForSource, ROOM_SOURCE_LABELS, type LibraryMode, type RoomSource } from '../../utils/roomQuestions';
import { MP_BASE_POINTS, MP_SPEED_BONUS, MP_MAX_VERSES, SPEED_SETTINGS, chapterVerseCount, roomPlayableCount, type SpeedKey } from './roomHelpers';

interface HostSetupProps {
  roomData: any;
  bibleData: BibleData | null;
  hostableQuizzes: Quiz[];
  mpVerseCount: number;
  setMpVerseCount: (n: number) => void;
  mpError: string | null;
  onSource: (source: RoomSource) => void;
  onQuiz: (quizId: string) => void;
  onClassQuiz: (id: string) => void;
  onChapter: (chapterId: any) => void;
  onBook: (book: string) => void;
  onLibraryMode: (mode: LibraryMode) => void;
  onSpeed: (speed: SpeedKey) => void;
  onVerseCount: (count: number) => void;
  onStart: () => void;
}

/**
 * The host's setup panel in the waiting room: what to play, game mode, answer speed and how many
 * verses. Moved out of index.tsx unchanged; it only reads the room and calls the handlers it is given.
 */
const HostSetup = ({ roomData, bibleData, hostableQuizzes, mpVerseCount, setMpVerseCount, mpError, onSource, onQuiz, onClassQuiz, onChapter, onBook, onLibraryMode, onSpeed, onVerseCount, onStart }: HostSetupProps) => {
    const source: RoomSource = roomData.source || 'revelation';
    const isLibrary = source !== 'revelation' && source !== 'quiz' && source !== 'class';
    const libraryBooks = isLibrary && bibleData ? booksForSource(bibleData, source) : [];
    const pickedBook: string = isLibrary && roomData.book && libraryBooks.includes(roomData.book) ? roomData.book : '';
    const pickedBookVerses = pickedBook && bibleData
      ? Object.values(bibleData[pickedBook]).reduce((n: number, ch: any) => n + Object.keys(ch).length, 0)
      : Infinity;
    const sliderMax = source === 'revelation'
      ? Math.max(1, Math.min(MP_MAX_VERSES, chapterVerseCount(roomData.chapterId || 'rev1')))
      : Math.max(1, Math.min(MP_MAX_VERSES, pickedBookVerses));
    const sliderValue = Math.min(mpVerseCount, sliderMax);
    const contentOptions: RoomSource[] = ['revelation', 'old_testament', 'new_testament', 'gospels', 'alpha_omega', ...(CLASS_QUIZZES.length ? (['class'] as RoomSource[]) : []), ...(hostableQuizzes.length ? (['quiz'] as RoomSource[]) : [])];
    return (<div className="space-y-4">
    {/* What the room plays: any Bible library, one of the host's quizzes, or Revelation. */}
    <div className="plate p-4 text-left">
      <label className="mb-3 block font-display text-lg font-bold text-ash-200">Content</label>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {contentOptions.map((key) => {
          const active = source === key;
          return (
            <button key={key} type="button" onClick={() => onSource(key)} className={`opt p-3 text-sm font-extrabold ${active ? 'opt-correct' : ''}`}>{ROOM_SOURCE_LABELS[key]}</button>
          );
        })}
      </div>
    </div>

    {source === 'quiz' && (
      <div className="plate p-4 text-left">
        <label className="mb-3 block font-display text-lg font-bold text-ash-200">Select Quiz</label>
        <select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => onQuiz(e.target.value)} value={roomData.quizId || ''}>
          {hostableQuizzes.map((q) => <option key={q.id} value={q.id}>{q.name} ({roomPlayableCount(q)})</option>)}
        </select>
        {(() => {
          const picked = hostableQuizzes.find((q) => q.id === roomData.quizId);
          const skipped = picked ? picked.questions.length - roomPlayableCount(picked) : 0;
          return (
            <div className="mt-3 text-sm font-bold text-ash-400">
              Shared with everyone in the room.
              {skipped > 0 && ` ${skipped} question${skipped === 1 ? '' : 's'} (type-the-word or multi-blank) can't play in a live room yet and will be skipped.`}
            </div>
          );
        })()}
      </div>
    )}

    {source === 'class' && (() => {
      const picked = CLASS_QUIZZES.find((q) => q.id === roomData.classQuizId) || CLASS_QUIZZES[0];
      const builders = picked.questions.filter((q) => q.kind === 'builder').length;
      return (
        <div className="plate p-4 text-left">
          <label className="mb-3 block font-display text-lg font-bold text-ash-200">Select Class Quiz</label>
          <select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => onClassQuiz(e.target.value)} value={picked.id}>
            {CLASS_QUIZZES.map((q) => <option key={q.id} value={q.id}>{q.name} ({q.questions.length})</option>)}
          </select>
          <div className="mt-3 text-sm font-bold text-ash-400">{picked.questions.length - builders} fill in the blanks and {builders} verse builders, in passage order. Verse builders get extra time.</div>
        </div>
      );
    })()}

    {source === 'revelation' && (
      <div className="plate p-4 text-left"><label className="mb-3 block font-display text-lg font-bold text-ash-200">Select Chapter</label><select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => onChapter(e.target.value)} value={roomData.chapterId || 'rev1'}>{chapters.map((c: any) => <option key={c.id} value={c.id}>{c.title} ({c.ref})</option>)}</select></div>
    )}

    {isLibrary && libraryBooks.length > 1 && (
      <div className="plate p-4 text-left">
        <label className="mb-3 block font-display text-lg font-bold text-ash-200">Book</label>
        <select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => onBook(e.target.value)} value={pickedBook}>
          <option value="">All books in {ROOM_SOURCE_LABELS[source]}</option>
          {libraryBooks.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>
    )}

    {(isLibrary || source === 'revelation') && (
      <div className="plate p-4 text-left">
        <label className="mb-3 block font-display text-lg font-bold text-ash-200">Game Mode</label>
        <div className={`grid gap-2 ${source === 'revelation' ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {([['blanks', 'Fill the Blank'], ['builder', 'Verse Builder'], ['reference', 'Name the Reference']] as const).filter(([key]) => !(source === 'revelation' && key === 'reference')).map(([key, label]) => {
            const active = (roomData.libraryMode || 'blanks') === key;
            return (
              <button key={key} type="button" onClick={() => onLibraryMode(key)} className={`opt p-3 text-base font-extrabold ${active ? 'opt-correct' : ''}`}>{label}</button>
            );
          })}
        </div>
        <div className="mt-3 text-sm font-bold text-ash-400">{(roomData.libraryMode || 'blanks') === 'reference' ? 'Read a verse and name its reference.' : roomData.libraryMode === 'builder' ? 'Tap the pieces back into the right order.' : 'Fill the missing word in each verse.'}{source === 'revelation' ? '' : ` Verses are drawn at random${pickedBook ? ` from ${pickedBook}` : ''}.`}{isLibrary && !bibleData && ' Loading Scripture…'}</div>
      </div>
    )}
    <div className="plate p-4 text-left">
      <label className="mb-3 block font-display text-lg font-bold text-ash-200">Answer Speed</label>
      <div className="grid grid-cols-3 gap-2">
        {(['slow', 'fast', 'lightning'] as SpeedKey[]).map((key) => {
          const active = (roomData.speed || 'fast') === key;
          return (
            <button key={key} type="button" onClick={() => onSpeed(key)} className={`opt flex flex-col items-center gap-1 p-3 ${active ? 'opt-correct' : ''}`}>
              <span className="font-display text-base font-semibold">{SPEED_SETTINGS[key].label}</span>
              <span className="text-xs font-bold text-ash-400">{SPEED_SETTINGS[key].blurb}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 text-sm font-bold text-ash-400">Answer faster to earn more points — up to {MP_BASE_POINTS + MP_SPEED_BONUS} per question.</div>
    </div>
    <div className={`plate p-4 text-left ${source === 'quiz' || source === 'class' ? 'hidden' : ''}`}>
      <div className="mb-2 flex items-center justify-between">
        <label className="font-display text-lg font-bold text-ash-200">Verses to play</label>
        <span className="rounded-full bg-[#E9F8EE] px-3 py-0.5 font-display text-base font-bold text-forge-400">{sliderValue}</span>
      </div>
      <input
        type="range"
        min={1}
        max={sliderMax}
        value={sliderValue}
        onChange={(e) => setMpVerseCount(Number(e.target.value))}
        onMouseUp={() => onVerseCount(sliderValue)}
        onTouchEnd={() => onVerseCount(sliderValue)}
        onKeyUp={() => onVerseCount(sliderValue)}
        className="w-full accent-forge-500"
      />
      <div className="mt-1 flex justify-between text-[10px] text-ash-600"><span>1</span><span>{sliderMax}</span></div>
    </div>
    {mpError && <div role="alert" className="rounded-xl border border-[#e5604f] bg-[#fde4e0] p-3 text-sm text-[#7a1f15]">{mpError}</div>}
    <button onClick={onStart} className="btn-primary w-full py-3.5 font-display text-xl font-bold">Start game</button></div>);
};

export default HostSetup;
