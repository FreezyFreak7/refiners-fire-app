import { ProgressPill, FeedbackSheet } from '../ui/Pippin';
import React, { useState, useEffect, useRef } from 'react';
import { Flame, Award, BookOpen, Layers, Home, Scroll, Mail, Megaphone, Droplet, Scale, Sun, Sword, Search, Users, Radio, Trophy, ArrowRight, ArrowLeft, Key, ChevronRight, Sprout } from 'lucide-react';
import { doc, setDoc, onSnapshot, updateDoc, getDoc, deleteField } from 'firebase/firestore';

import { db } from '../../utils/firebase';
import { APP_ID } from '../../utils/appConfig';
import { subscribeQuizzes, validateQuiz, type Quiz, type QuizQuestion } from '../../utils/quiz';
import { expandedGameData as gameData } from '../../data/expandedGameDataSource';
import { acts } from '../../data/acts';
import { chapters } from '../../data/chapters';
import { CLASS_QUIZZES } from '../../data/classQuizzes';
import { shuffleArray } from '../../utils/helpers';
import { useEnterKey } from '../../utils/useEnterKey';
import { loadBible, type BibleData } from '../../utils/bible';
import { recordPathRun } from '../../utils/pathProgress';
import {
  answersMatch,
  diffWords,
  orderChunks,
  booksForSource,
  buildClassQuizPool,
  buildLibraryPool,
  buildBuilder,
  scrambleChunks,
  MULTI_BLANK_SEPARATOR,
  roomQuestionMs,
  ROOM_SOURCE_LABELS,
  type LibraryMode,
  type RoomQuestion,
  type RoomSource,
} from '../../utils/roomQuestions';

type Difficulty = 'easy' | 'normal' | 'sealed';

const revelationDifficultyConfig: Record<Difficulty, { label: string; blurb: string; accent: string; options: number }> = {
  easy: { label: 'Easy', blurb: 'Fewer answer choices to weigh.', accent: 'green', options: 3 },
  normal: { label: 'Normal', blurb: 'A balanced set of choices.', accent: 'orange', options: 4 },
  sealed: { label: 'Sealed', blurb: 'Every decoy is in play.', accent: 'red', options: 6 },
};

type SpeedKey = 'slow' | 'fast' | 'lightning';

// Online-mode answer timer. Faster answers earn a bigger speed bonus on top of the base.
const SPEED_SETTINGS: Record<SpeedKey, { label: string; blurb: string; seconds: number }> = {
  slow: { label: 'Slow', blurb: '20s per question', seconds: 20 },
  fast: { label: 'Fast', blurb: '12s per question', seconds: 12 },
  lightning: { label: 'Lightning', blurb: '6s per question', seconds: 6 },
};

const MP_BASE_POINTS = 50;
const MP_SPEED_BONUS = 50;
const MP_MAX_VERSES = 50;

/**
 * Only questions tied to an explicit chapter:verse reference are used. Anything without one is
 * interpretive rather than something Scripture states outright (e.g. "seven symbolizes
 * completeness"), and this game only asks what the text actually says.
 */
const isVerseQuestion = (q: { verse?: unknown }) =>
  typeof q?.verse === 'string' && /^\d+:\d+/.test(q.verse);

const verseBlanks = (key: string) => (gameData[key]?.blanks || []).filter(isVerseQuestion);

// Every verse reference used anywhere in the Revelation set ("1:8", "21:4", ...), for Reference decoys.
const ALL_REV_REFS: string[] = [...new Set(Object.keys(gameData).flatMap((key) => verseBlanks(key).map((q: any) => q.verse as string)))];

// Every answer word across Revelation, for padding blank options on levels that want more choices
// than a question was authored with (Sealed asks for 6; the data has 4).
const ALL_REV_ANSWERS: string[] = [...new Set(Object.keys(gameData).flatMap((key) => verseBlanks(key).flatMap((q: any) => [q.blank, ...(q.options || [])] as string[])))];

const chapterOf = (ref: string) => ref.split(':')[0];

/** Wrong references that look plausible: real Revelation refs, half from the same chapter if possible. */
const referenceDecoys = (correct: string, count: number): string[] => {
  const others = ALL_REV_REFS.filter((r) => r !== correct);
  const sameChapter = shuffleArray(others.filter((r) => chapterOf(r) === chapterOf(correct)));
  const elsewhere = shuffleArray(others.filter((r) => chapterOf(r) !== chapterOf(correct)));
  const half = Math.ceil(count / 2);
  const picked = [...sameChapter.slice(0, half), ...elsewhere].slice(0, count);
  return picked.length >= count ? picked : [...picked, ...sameChapter.slice(half)].slice(0, count);
};

/** Authored wrong options first, then other Revelation answers not visible in this verse. */
const blankDistractors = (q: any, count: number): string[] => {
  const visible = `${q.textBefore || ''} ${q.textAfter || ''}`.toLowerCase();
  const authored = (q.options || []).filter((opt: string) => opt !== q.blank);
  const extra = shuffleArray(ALL_REV_ANSWERS.filter((w) =>
    w !== q.blank && !authored.includes(w) && !visible.includes(w.toLowerCase())));
  return [...shuffleArray(authored), ...extra].slice(0, count);
};

const joinVerse = (...parts: string[]) => parts.join(' ').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();

// How many verse questions the selected Revelation chapter has — used to cap the verse slider.
const chapterVerseCount = (chapterId: string) => verseBlanks(chapterId).length;

// Build the shared question list for an online round from the selected chapter only. Options are pre-shuffled here so
// every player renders the identical set in the identical order (the host writes this to the
// session and all clients read it back). Emits the same `choice` shape as every other source so
// the room has a single renderer, with the verse reference shown above each question.
const buildMpQuestionPool = (chapterId: string, count: number, mode: 'blanks' | 'builder' = 'blanks'): RoomQuestion[] => {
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
const roomPlayable = (q: QuizQuestion) =>
  q.kind === 'mc' || q.kind === 'tf' || q.kind === 'builder' || (q.kind === 'blanks' && q.blankIndexes.length === 1);

/** How many of a quiz's questions can actually be hosted in a room. */
const roomPlayableCount = (quiz: Quiz) => quiz.questions.filter(roomPlayable).length;

const quizToRoomQuestions = (quiz: Quiz) =>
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

const modeLabels: Record<string, string> = {
  blanks: 'Fill the Blank',
  builder: 'Verse Builder',
  guess_verse: 'Name the Reference',
};

const actIconMap: Record<string, React.ComponentType<any>> = {
  Mail,
  Scroll,
  Megaphone,
  Sword,
  Droplet,
  Scale,
  Sun,
  Key,
};

interface RevelationGameProps {
  onBack: () => void;
  /** The member's username, used to prefill the live-room name. */
  username?: string;
  user: any;
  authLoading: boolean;
  isMember: boolean;
  initialAppState?: 'actSelect' | 'lobby';
  /** Opened from the path home: skip the act and chapter lists and go straight to the level picker. */
  initialChapterId?: string;
  initialMode?: 'blanks' | 'builder' | 'guess_verse';
  /** From a shared ?room=CODE link: opens the join form with the code already filled in. */
  initialRoomCode?: string;
}

const RevelationGame = ({ onBack, username, user, authLoading, isMember, initialAppState = 'actSelect', initialRoomCode = '', initialChapterId, initialMode }: RevelationGameProps) => {
  const [appId] = useState(APP_ID);
  const isMaster = !!isMember;
  const lobbyReturnToMainMenu = initialAppState === 'lobby';
  const startChapter = initialChapterId ? chapters.find((c: any) => c.id === initialChapterId) : undefined;
  const fromPath = !!(startChapter && initialMode);

  // --- STATE MANAGEMENT ---
  const [appState, setAppState] = useState<
    'actSelect' | 'chapterSelect' | 'menu' | 'difficulty' | 'playing' | 'finished' | 'lobby' | 'multiplayer_room'
  >(fromPath ? 'difficulty' : initialAppState);
  const [selectedAct, setSelectedAct] = useState<any>(fromPath ? acts.find((a: any) => a.id === startChapter.actId) || null : null);
  const [selectedChapter, setSelectedChapter] = useState<any>(fromPath ? startChapter : null);
  const [gameMode, setGameMode] = useState<'blanks' | 'builder' | 'guess_verse' | null>(null);
  const [pendingMode, setPendingMode] = useState<'blanks' | 'builder' | 'guess_verse' | null>(fromPath ? initialMode || null : null);
  const [gameDifficulty, setGameDifficulty] = useState<Difficulty>('normal');
  
  // Single Player State
  const [currentLevel, setCurrentLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missedCurrent, setMissedCurrent] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<any[]>([]);
  const [builderData, setBuilderData] = useState<{ target: any[]; scrambled: any[]; selected: any[] }>({
    target: [],
    scrambled: [],
    selected: [],
  });

  // Multiplayer State
  // Prefilled from the member's username, so they don't retype it every time.
  const [playerName, setPlayerName] = useState(username ?? '');
  // Inline error for the lobby and host setup, in place of browser alert() popups.
  const [mpError, setMpError] = useState<string | null>(null);
  // Create/join talk to Firestore and can take a second on a cold start; show that it's working.
  const [mpBusy, setMpBusy] = useState<'create' | 'join' | null>(null);
  // The profile can arrive after this screen mounts; fill the name in then if it's still empty.
  const [prefilledFrom, setPrefilledFrom] = useState(username ?? '');
  if (username && username !== prefilledFrom) {
    setPrefilledFrom(username);
    if (!playerName) setPlayerName(username);
  }
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [linkCopied, setLinkCopied] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [roomData, setRoomData] = useState<any>(null);
  const [mpFeedback, setMpFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [mpTimeLeft, setMpTimeLeft] = useState(0);
  const [mpLastGain, setMpLastGain] = useState(0);
  const [mpVerseCount, setMpVerseCount] = useState(10);
  const mpAnsweredRef = useRef(false);
  // Host-only: guards the one-shot 2s delay before flipping a finished question to its scoreboard.
  const scoreboardArmedRef = useRef(false);
  const scoreboardTimerRef = useRef<number | null>(null);
  // The lobby is a two-step choose-your-path: pick Host or Join, then enter your details.
  const [lobbyChoice, setLobbyChoice] = useState<'menu' | 'host' | 'join'>(initialRoomCode ? 'join' : 'menu');

  // The Bible text (fetched from public/, ~4MB) — only the host needs it, to build a library round.
  // Loaded lazily once the player is in the live-study flow so single-player Revelation never pays for it.
  const [bibleData, setBibleData] = useState<BibleData | null>(null);
  useEffect(() => {
    if (appState !== 'lobby' && appState !== 'multiplayer_room') return;
    if (bibleData) return;
    let cancelled = false;
    loadBible()
      .then((data) => { if (!cancelled) setBibleData(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [appState, bibleData]);

  // The host's own quizzes, so they can run one as the room's round.
  const [myQuizzes, setMyQuizzes] = useState<Quiz[]>([]);
  useEffect(() => {
    if (!isMember || !user?.uid) return;
    const unsub = subscribeQuizzes(user.uid, setMyQuizzes, () => {});
    return () => unsub();
  }, [isMember, user?.uid]);

  // Only quizzes that are actually playable can be hosted.
  // Only quizzes with at least one room-playable question — so picking one never dead-ends.
  const hostableQuizzes = myQuizzes.filter((q) => validateQuiz(q) === null && roomPlayableCount(q) > 0);

  const mpSpeedKey: SpeedKey = (roomData?.speed as SpeedKey) || 'fast';
  const mpDurationMs = SPEED_SETTINGS[mpSpeedKey].seconds * 1000;
  // This question's timer: builders get longer than a tap-to-answer question.
  const mpQuestionMs = roomQuestionMs(roomData?.questions?.[roomData?.questionIndex ?? 0], mpDurationMs);
  // Live-room verse builder: indexes into the current question's chunks, in the order tapped.
  const [mpPlaced, setMpPlaced] = useState<number[]>([]);
  // Live-room multi-blank verse: for each blank, the word-bank index placed there (null = empty).
  const [mpSlots, setMpSlots] = useState<(number | null)[]>([]);
  // Live-room write-the-answer question: what this player has typed so far.
  const [mpTyped, setMpTyped] = useState('');
  // After a miss (or a timeout) the player stays on the correct answer until they press Continue / Enter.
  const [mpHold, setMpHold] = useState(false);
  // The option this player picked on a choice question, so a miss can be marked.
  const [mpPicked, setMpPicked] = useState<string | null>(null);
  const [spPicked, setSpPicked] = useState<string | null>(null);

  const totalPossibleScore = activeQuestions.length
    ? activeQuestions.length * 10 + activeQuestions.length * (activeQuestions.length - 1)
    : 0;

  const spSheet = feedback ? (
    <FeedbackSheet kind={feedback} title={feedback === 'correct' ? 'Nice work!' : 'Not quite'}>
      {feedback === 'incorrect' && (
        <div className="mt-1 text-sm text-ash-300">The right answer is shown above. Read it, then continue.</div>
      )}
      {feedback === 'incorrect' && (
        <button type="button" onClick={() => continueAfterMiss()} className="btn-primary mt-3 rounded-2xl px-6 py-3 text-sm font-black">
          Continue <span className="ml-1 text-[10px] opacity-70">↵ Enter</span>
        </button>
      )}
    </FeedbackSheet>
  ) : null;

  // --- MULTIPLAYER LOGIC ---
  // No 0/O or 1/I/L, so a code read aloud or off a screen can't be mistyped.
  const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const generateRoomCode = () =>
    Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');

  const freshPlayer = (name: string) => ({ name, score: 0, status: 'joined', lastAnswered: -1, lastGain: 0 });

  const createSession = async () => {
    if (mpBusy) return;
    if (!user) return setMpError('Still connecting. Try again in a moment.');
    if (!playerName.trim()) return setMpError('Enter your name first.');
    setMpError(null);
    setMpBusy('create');
    try { await openRoom(); } catch { setMpError('Could not open a room. Check your connection and try again.'); } finally { setMpBusy(null); }
  };

  const openRoom = async () => {

    // Never overwrite a room someone else is using: retry until we land on an unused code.
    let code = '';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = generateRoomCode();
      const snap = await getDoc(doc(db, 'artifacts', appId, 'public', 'data', 'sessions', candidate));
      if (!snap.exists() || snap.data()?.hostId === user.uid) { code = candidate; break; }
    }
    if (!code) return setMpError('Could not open a room. Try again.');

    setRoomCode(code);
    setIsHost(true);
    await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'sessions', code), {
      hostId: user.uid,
      status: 'waiting',
      source: 'revelation',
      libraryMode: 'blanks',
      chapterId: 'rev1',
      questionIndex: 0,
      phase: 'question',
      speed: 'fast',
      verseCount: 10,
      createdAt: Date.now(),
      players: { [user.uid]: freshPlayer(playerName.trim()) },
    });
    setAppState('multiplayer_room');
  };

  const joinSession = async () => {
    if (mpBusy) return;
    if (!user) return setMpError('Still connecting. Try again in a moment.');
    if (!playerName.trim() || roomCode.length !== 4) return setMpError('Enter your name and the 4-letter code.');
    setMpError(null);
    setMpBusy('join');
    try { await enterRoom(); } catch { setMpError('Could not join. Check your connection and try again.'); } finally { setMpBusy(null); }
  };

  const enterRoom = async () => {
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    const sessionSnap = await getDoc(sessionRef);
    if (!sessionSnap.exists()) return setMpError(`No room with code ${roomCode}. Check it with your host.`);

    const data = sessionSnap.data();
    setIsHost(data.hostId === user.uid);
    // Write only this player's own entry, so two people joining at once can't overwrite each
    // other. Rejoining keeps your score; only the name is refreshed.
    const existing = data.players?.[user.uid];
    await updateDoc(sessionRef, {
      [`players.${user.uid}`]: existing ? { ...existing, name: playerName.trim() } : freshPlayer(playerName.trim()),
    });
    setAppState('multiplayer_room');
  };

  // A link straight into this room's lobby: players land on the join form with the code filled in.
  const shareRoomLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    if (navigator.share) {
      try { await navigator.share({ title: 'Join my live study', text: `Join my live study (code ${roomCode})`, url }); return; } catch (e: any) { if (e?.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch { window.prompt('Copy this link:', url); }
  };

  // Leaving removes your seat, so the host isn't left waiting on an answer that will never come.
  const leaveRoom = async () => {
    if (user && roomCode) {
      const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
      updateDoc(sessionRef, { [`players.${user.uid}`]: deleteField() }).catch(() => {});
    }
    setRoomData(null);
    setActiveQuestions([]);
    setRoomCode('');
    setIsHost(false);
    if (lobbyReturnToMainMenu) onBack(); else setAppState('actSelect');
  };

  useEffect(() => {
    if (appState === 'multiplayer_room' && roomCode && db) {
      const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
      const unsub = onSnapshot(sessionRef, (doc) => {
        if (doc.exists()) setRoomData(doc.data());
      });
      return () => unsub();
    }
  }, [appState, roomCode, appId]);

  useEffect(() => {
    if (appState !== 'multiplayer_room') return;
    // The host writes the shared question list to the session; every client renders that exact
    // set (same order, same options) so questionIndex lines up for everyone.
    if (roomData?.status === 'playing' && Array.isArray(roomData?.questions)) {
      if (activeQuestions.length === 0) setActiveQuestions(roomData.questions);
    } else if (roomData?.status === 'waiting') {
      if (activeQuestions.length !== 0) setActiveQuestions([]);
    }
  }, [roomData?.status, roomData?.questions, appState, activeQuestions.length]);

  useEffect(() => {
    if (appState === 'multiplayer_room' && roomData?.questionIndex !== undefined) {
      if (currentLevel !== roomData.questionIndex) {
        setCurrentLevel(roomData.questionIndex);
        setMpFeedback(null);
      }
    }
  }, [roomData?.questionIndex, currentLevel, appState]);

  // Per-question countdown for online play: resets on each new question, locks the round at zero,
  // and drives the speed bonus via the remaining time. Paused while the scoreboard is showing. When
  // a player's time runs out they are marked answered (with no points) so the round can still
  // complete for everyone even if someone never picks.
  useEffect(() => {
    if (appState !== 'multiplayer_room' || roomData?.status !== 'playing' || roomData?.phase === 'scoreboard') return;
    const idx = roomData?.questionIndex ?? 0;
    mpAnsweredRef.current = false;
    scoreboardArmedRef.current = false;
    if (scoreboardTimerRef.current) { window.clearTimeout(scoreboardTimerRef.current); scoreboardTimerRef.current = null; }
    setMpFeedback(null);
    setMpLastGain(0);
    setMpPlaced([]);
    setMpTyped('');
    setMpHold(false);
    setMpPicked(null);
    const q = roomData?.questions?.[idx];
    setMpSlots(q?.kind === 'multi' ? q.answers.map(() => null) : []);
    setMpTimeLeft(mpQuestionMs);
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      const left = Math.max(0, mpQuestionMs - (Date.now() - startedAt));
      setMpTimeLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        if (!mpAnsweredRef.current) {
          mpAnsweredRef.current = true;
          setMpFeedback('incorrect');
          setMpHold(true);
          const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
          updateDoc(sessionRef, {
            [`players.${user.uid}.lastAnswered`]: idx,
            [`players.${user.uid}.lastGain`]: 0,
          }).catch(() => {});
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [roomData?.questionIndex, roomData?.status, roomData?.phase, appState, mpQuestionMs, appId, roomCode, user?.uid]);

  // Host drives the pacing: once every player has answered the current question, wait 2 seconds
  // (so the last answerer sees the reveal) and then flip the whole room to the scoreboard. Armed
  // once per question; the per-question effect above re-arms it and clears the pending timer on the
  // next question. The timer id lives in a ref (not the effect's cleanup) because this effect
  // re-runs on every score snapshot — a cleanup would cancel the pending timer before it ever fires.
  useEffect(() => {
    if (!isHost || appState !== 'multiplayer_room' || roomData?.status !== 'playing' || roomData?.phase === 'scoreboard') return;
    const players = Object.values(roomData?.players || {}) as any[];
    if (!players.length) return;
    const idx = roomData?.questionIndex ?? 0;
    const allAnswered = players.every((p) => (p?.lastAnswered ?? -1) >= idx);
    if (!allAnswered || scoreboardArmedRef.current) return;
    scoreboardArmedRef.current = true;
    scoreboardTimerRef.current = window.setTimeout(() => {
      const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
      updateDoc(sessionRef, { phase: 'scoreboard' }).catch(() => {});
    }, 2000);
  }, [isHost, appState, roomData?.status, roomData?.phase, roomData?.questionIndex, roomData?.players, appId, roomCode]);

  const mpStartGame = async () => {
    if (!roomData) return;
    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    const source: RoomSource = roomData.source || 'revelation';
    const count = roomData.verseCount || mpVerseCount;  // buildMpQuestionPool caps this at the chapter's size

    let questions: RoomQuestion[] = [];
    if (source === 'quiz') {
      const quiz = hostableQuizzes.find((q) => q.id === roomData.quizId);
      if (!quiz) return setMpError('Pick a quiz to play first.');
      questions = quizToRoomQuestions(quiz);
    } else if (source === 'class') {
      const classQuiz = CLASS_QUIZZES.find((q) => q.id === roomData.classQuizId) || CLASS_QUIZZES[0];
      if (!classQuiz) return setMpError('Pick a class quiz first.');
      questions = buildClassQuizPool(classQuiz);
    } else if (source === 'revelation') {
      questions = buildMpQuestionPool(roomData.chapterId || 'rev1', count, roomData.libraryMode === 'builder' ? 'builder' : 'blanks');
    } else {
      if (!bibleData) return setMpError('Scripture is still loading. Try again in a moment.');
      const libraryBooks = booksForSource(bibleData, source);
      // Host may narrow the library to a single book; ignore a stale pick from another library.
      const books = roomData.book && libraryBooks.includes(roomData.book) ? [roomData.book] : libraryBooks;
      questions = buildLibraryPool(bibleData, books, (roomData.libraryMode as LibraryMode) || 'blanks', count);
    }
    if (!questions.length) return setMpError('That round has no questions.');
    setMpError(null);

    await updateDoc(sessionRef, { status: 'playing', questionIndex: 0, phase: 'question', totalQuestions: questions.length, questions });
  };

  // What the room plays: a Bible library, one of the host's quizzes, or Revelation's authored set.
  const mpSelectSource = async (source: RoomSource) => {
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    const patch: Record<string, unknown> = { source, book: '' };
    // Default the dependent pick so "Start" is never a dead end.
    if (source === 'quiz' && !roomData?.quizId && hostableQuizzes[0]) {
      patch.quizId = hostableQuizzes[0].id;
      patch.quizName = hostableQuizzes[0].name;
    }
    if (source === 'class' && !roomData?.classQuizId && CLASS_QUIZZES[0]) {
      patch.classQuizId = CLASS_QUIZZES[0].id;
    }
    if (source !== 'quiz' && source !== 'revelation' && source !== 'class' && !roomData?.libraryMode) {
      patch.libraryMode = 'blanks';
    }
    await updateDoc(sessionRef, patch);
  };

  const mpSelectBook = async (book: string) => {
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { book });
  };

  const mpSelectLibraryMode = async (mode: LibraryMode) => {
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { libraryMode: mode });
  };

  const mpSelectQuiz = async (quizId: string) => {
    const quiz = hostableQuizzes.find((q) => q.id === quizId);
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { quizId, quizName: quiz?.name ?? '' });
  };

  const mpSelectClassQuiz = async (classQuizId: string) => {
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { classQuizId });
  };

  const mpSelectVerseCount = async (count: number) => {
    const clamped = Math.max(1, Math.min(MP_MAX_VERSES, count));
    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { verseCount: clamped });
  };

  // End-of-game return: send the whole group back to the waiting room (same room code),
  // reset scores and progress so the host can set up and start another round.
  const mpReturnToRoom = async () => {
    if (!roomData) return;
    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    const resetPlayers: Record<string, any> = {};
    Object.entries(roomData.players || {}).forEach(([pid, p]: any) => {
      resetPlayers[pid] = { ...p, score: 0, lastAnswered: -1, lastGain: 0 };
    });
    setActiveQuestions([]);
    await updateDoc(sessionRef, { status: 'waiting', questionIndex: 0, phase: 'question', questions: [], players: resetPlayers });
  };

  const mpSubmitAnswer = async (answer: any) => {
    if (!roomData || mpFeedback || mpAnsweredRef.current) return;
    mpAnsweredRef.current = true;
    const currentQ = activeQuestions[roomData.questionIndex];
    if (typeof answer === 'string' && currentQ.kind === 'choice') setMpPicked(answer);
    const isCorrect = currentQ.kind === 'typed' ? answersMatch(String(answer), currentQ.blank) : answer === currentQ.blank;
    setMpFeedback(isCorrect ? 'correct' : 'incorrect');
    if (!isCorrect) setMpHold(true);

    // Faster answers keep more of the speed bonus; correct-but-slow still earns the base.
    const fraction = mpQuestionMs > 0 ? Math.max(0, Math.min(1, mpTimeLeft / mpQuestionMs)) : 0;
    const gained = isCorrect ? MP_BASE_POINTS + Math.round(MP_SPEED_BONUS * fraction) : 0;
    setMpLastGain(gained);

    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    const currentScore = roomData.players[user.uid]?.score || 0;
    await updateDoc(sessionRef, {
      [`players.${user.uid}.score`]: currentScore + gained,
      [`players.${user.uid}.lastGain`]: gained,
      [`players.${user.uid}.lastAnswered`]: roomData.questionIndex,
    });
  };

  const mpSelectSpeed = async (speed: SpeedKey) => {
    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { speed });
  };

  // Host-only, from the scoreboard: advance to the next question (or finish after the last one).
  const mpNextQuestion = async () => {
    if (!roomData) return;
    const nextIdx = roomData.questionIndex + 1;
    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    if (nextIdx >= activeQuestions.length) await updateDoc(sessionRef, { status: 'finished' });
    else await updateDoc(sessionRef, { questionIndex: nextIdx, phase: 'question' });
  };

  // Host-only fallback: if a player drops or stalls, skip the wait and reveal the scoreboard now.
  const mpRevealScoreboard = async () => {
    const sessionRef = doc(db, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { phase: 'scoreboard' });
  };

  // Enter = the main button on screen: Continue after a miss, Next Question on the scoreboard (host),
  // Back to Room on the final standings (host).
  const liveEnterActive = appState === 'multiplayer_room' && (
    (roomData?.status === 'playing' && (mpHold || (isHost && roomData?.phase === 'scoreboard'))) ||
    (roomData?.status === 'finished' && isHost)
  );
  useEnterKey(liveEnterActive, () => {
    if (roomData?.status === 'finished') { mpReturnToRoom(); return; }
    if (mpHold) { setMpHold(false); return; }
    if (isHost && roomData?.phase === 'scoreboard') mpNextQuestion();
  });
  const leaveSolo = () => { if (fromPath) onBack(); else setAppState('chapterSelect'); };
  useEnterKey(appState === 'finished', leaveSolo);

  // A finished solo run marks its passage done on the path home.
  useEffect(() => {
    if (appState === 'finished' && selectedChapter && gameMode) recordPathRun(selectedChapter.id, gameMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appState]);
  useEnterKey(appState === 'playing' && feedback === 'incorrect', () => continueAfterMiss());

  const mpSelectChapter = async (chapId: any) => {
    const sessionRef = doc(db as any, 'artifacts', appId, 'public', 'data', 'sessions', roomCode);
    await updateDoc(sessionRef, { chapterId: chapId });
  }

  // --- SINGLE PLAYER LOGIC ---
  const selectAct = (act: any) => {
    setSelectedAct(act);
    setAppState('chapterSelect');
  };

  const selectChapter = (chapterId: any) => {
    const chapter = chapters.find((c: any) => c.id === chapterId);
    setSelectedChapter(chapter);
    setAppState('menu');
  };

  const selectMode = (mode: any) => {
    if (!selectedChapter) return;
    setPendingMode(mode);
    setAppState('difficulty');
  };

  const startGame = (mode: any, difficulty: Difficulty) => {
    if (!selectedChapter) return;
    const optionCount = revelationDifficultyConfig[difficulty].options;
    setGameMode(mode);
    setGameDifficulty(difficulty);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setBestStreak(0);
    setMissedCurrent(false);

    setCurrentLevel(0);
    setAppState('playing');
    setFeedback(null);

    const churchData = gameData[selectedChapter.id] || { blanks: [], builder: [] };

    // Only verse-anchored questions; see isVerseQuestion.
    const chapterBlanks = (churchData.blanks || []).filter(isVerseQuestion);
    const safeBlanks = chapterBlanks.length ? chapterBlanks : [{ verse: "?", textBefore: "No data", blank: "...", textAfter: ".", options: ["..."] }];
    const safeBuilder = churchData.builder && churchData.builder.length ? churchData.builder : [{ verse: "?", chunks: ["No", "data"] }];

    if (mode === 'blanks') setActiveQuestions(shuffleArray(safeBlanks.map((q: any) => {
      const distractors = blankDistractors(q, Math.max(1, optionCount - 1));
      return { ...q, options: shuffleArray([q.blank, ...distractors]) };
    })));
    else if (mode === 'builder') { setActiveQuestions([...safeBuilder]); initializeBuilderLevel(0, safeBuilder); }
    else if (mode === 'guess_verse') setActiveQuestions(shuffleArray(safeBlanks.map((q: any) => {
      const decoys = referenceDecoys(q.verse, Math.max(1, optionCount - 1));
      return { text: joinVerse(q.textBefore || '', q.blank, q.textAfter || ''), correct: q.verse, options: shuffleArray([q.verse, ...decoys]) };
    })));
  };

  const initializeBuilderLevel = (index: any, source: any) => {
    if (!source || !source[index]) return;
    setBuilderData({ target: source[index].chunks, scrambled: shuffleArray([...source[index].chunks]), selected: [] });
  };

  const handleSinglePlayerAnswer = (isCorrect: any) => {
    if (feedback) return;
    if (isCorrect) {
      const nextStreak = streak + 1;
      setFeedback('correct'); setScore(score + 10 + (streak * 2)); setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      if (!missedCurrent) setCorrectCount((prev) => prev + 1);
      setTimeout(() => {
        if (currentLevel < activeQuestions.length - 1) { setCurrentLevel(currentLevel + 1); setFeedback(null); setMissedCurrent(false); if(gameMode==='builder') initializeBuilderLevel(currentLevel+1, activeQuestions); }
        else setAppState('finished');
      }, 1500);
    } else {
      setFeedback('incorrect'); setStreak(0); setMissedCurrent(true);
      // A miss shows the answer and waits: Continue (or Enter) moves on. No free retry; the question scores 0.
    }
  };

  const continueAfterMiss = () => {
    if (feedback !== 'incorrect') return;
    if (currentLevel < activeQuestions.length - 1) {
      setCurrentLevel(currentLevel + 1); setFeedback(null); setMissedCurrent(false);
      if (gameMode === 'builder') initializeBuilderLevel(currentLevel + 1, activeQuestions);
    } else setAppState('finished');
  };

  // Moves the tapped chunk (by position, so repeated chunks are handled one at a time) into the line.
  // Nothing is submitted until the player taps Confirm, so the reorder arrows are usable.
  const handleBuilderClick = (index: number) => {
    if (feedback) return;
    const chunk = builderData.scrambled[index];
    if (chunk === undefined) return;
    setBuilderData({
      ...builderData,
      selected: [...builderData.selected, chunk],
      scrambled: builderData.scrambled.filter((_, i) => i !== index),
    });
  };

  const handleBuilderConfirm = () => {
    if (feedback || builderData.scrambled.length > 0 || builderData.selected.length === 0) return;
    handleSinglePlayerAnswer(builderData.selected.join(' ') === builderData.target.join(' '));
  };

  const handleBuilderUndo = () => {
    if (feedback || builderData.selected.length === 0) return;
    const lastChunk = builderData.selected[builderData.selected.length - 1];
    setBuilderData({ 
      ...builderData, 
      selected: builderData.selected.slice(0, -1), 
      scrambled: [...builderData.scrambled, lastChunk] 
    });
  };

  const handleBuilderMove = (index: number, direction: -1 | 1) => {
    if (feedback) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= builderData.selected.length) return;
    const selected = [...builderData.selected];
    [selected[index], selected[nextIndex]] = [selected[nextIndex], selected[index]];
    setBuilderData({ ...builderData, selected });
  };

  const renderLobby = () => (
    <div className="w-full max-w-lg  text-center ">
      <div className="plate p-8 space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-iron-800 bg-forge-500/10 text-ember-400"><Users size={32} /></div>
        <div className="space-y-2">
          <div className="text-xs text-ember-400">Live Group Study</div>
          <h2 className="font-display text-3xl font-bold text-ash-200">Play together in real time</h2>
        </div>

        {/* Step 1 — decide whether you're hosting or joining, before asking for anything. */}
        {lobbyChoice === 'menu' && (
          <>
            <p className="text-sm text-ash-500">Start a new room for your group, or join one with a code.</p>
            <div className="grid gap-4">
              <button onClick={() => setLobbyChoice('host')} className="btn-primary flex items-center justify-center gap-2 p-5 font-display text-lg font-bold"><Radio size={18} /> Host a Game</button>
              <button onClick={() => setLobbyChoice('join')} className="flex items-center justify-center gap-2 btn-secondary p-5 font-display text-lg"><ArrowRight size={18} /> Join a Game</button>
            </div>
          </>
        )}

        {/* Step 2a — host: just a name, then create. */}
        {lobbyChoice === 'host' && (
          <>
            <p className="text-sm text-ash-500">Enter your name to open a room. You'll get a code to share with your group.</p>
            <input type="text" placeholder="Your Name" value={playerName} autoFocus onChange={e => setPlayerName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && playerName) createSession(); }} className="w-full rounded-2xl border-2 border-iron-800 bg-white p-4 text-center text-lg font-bold text-ash-200 outline-none transition-colors focus:border-ember-500" />
            <button onClick={createSession} disabled={!playerName || mpBusy !== null} className="btn-primary w-full p-4 font-display text-lg font-bold disabled:opacity-50">{mpBusy === 'create' ? 'Creating…' : 'Create Room'}</button>
          </>
        )}

        {/* Step 2b — join: name and the room code, then join. */}
        {lobbyChoice === 'join' && (
          <>
            <p className="text-sm text-ash-500">Enter your name and the 4-letter code from your host.</p>
            <input type="text" placeholder="Your Name" value={playerName} autoFocus onChange={e => setPlayerName(e.target.value)} className="w-full rounded-2xl border-2 border-iron-800 bg-white p-4 text-center text-lg font-bold text-ash-200 outline-none transition-colors focus:border-ember-500" />
            <input type="text" placeholder="CODE" value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter' && playerName && roomCode.length === 4) joinSession(); }} className="w-full rounded-2xl border-2 border-iron-800 bg-white p-4 text-center tracking-widest text-lg font-bold text-ash-200 outline-none focus:border-ember-500" maxLength={4} />
            <button onClick={joinSession} disabled={!playerName || roomCode.length !== 4 || mpBusy !== null} className="btn-secondary w-full p-4 font-display text-lg disabled:opacity-50">{mpBusy === 'join' ? 'Joining…' : 'Join Room'}</button>
          </>
        )}

        {mpError && lobbyChoice !== 'menu' && <div role="alert" className="rounded-xl border border-[#e5604f] bg-[#fde4e0] p-3 text-sm text-[#7a1f15]">{mpError}</div>}
        <button
          onClick={() => {
            setMpError(null);
            if (lobbyChoice !== 'menu') { setLobbyChoice('menu'); return; }
            if (lobbyReturnToMainMenu) onBack(); else setAppState('actSelect');
          }}
          className="text-sm text-ash-600 transition-colors hover:text-ash-200"
        >
          {lobbyChoice === 'menu' ? 'Cancel' : 'Back'}
        </button>
      </div>
    </div>
  );

  const renderMultiplayerRoom = () => {
    if (!roomData) return <div className="text-ash-200">Loading Room...</div>;
    if (roomData.status === 'waiting') {
      return (
        <div className="w-full max-w-2xl text-center">
          <div className="space-y-6">
            <div className="inline-block rounded-[20px] border-2 border-b-[6px] px-10 py-4" style={{ background: '#E9F8EE', borderColor: '#3DBE6B' }}><div className="text-xs font-extrabold tracking-[.1em] text-forge-400">ROOM CODE</div><div className="font-display text-6xl font-bold leading-tight tracking-widest text-ash-200">{roomCode}</div></div>
            <div><button onClick={shareRoomLink} className="btn-secondary px-6 py-2.5 font-display text-base">{linkCopied ? 'Link copied!' : 'Share invite link'}</button></div>
            <div className="space-y-2"><h3 className="font-display text-lg font-bold text-ash-200">Players joined</h3><div className="flex flex-wrap gap-2 justify-center">{(Object.values(roomData.players || {}) as any[]).map((p: any, i: any) => (<span key={i} className="rounded-full border-2 border-b-4 border-iron-800 bg-white px-4 py-1 font-display text-base font-semibold text-ash-200">{p.name}</span>))}</div></div>
            {isHost ? (() => {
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
                      <button key={key} type="button" onClick={() => mpSelectSource(key)} className={`opt p-3 text-sm font-extrabold ${active ? 'opt-correct' : ''}`}>{ROOM_SOURCE_LABELS[key]}</button>
                    );
                  })}
                </div>
              </div>

              {source === 'quiz' && (
                <div className="plate p-4 text-left">
                  <label className="mb-3 block font-display text-lg font-bold text-ash-200">Select Quiz</label>
                  <select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => mpSelectQuiz(e.target.value)} value={roomData.quizId || ''}>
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
                    <select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => mpSelectClassQuiz(e.target.value)} value={picked.id}>
                      {CLASS_QUIZZES.map((q) => <option key={q.id} value={q.id}>{q.name} ({q.questions.length})</option>)}
                    </select>
                    <div className="mt-3 text-sm font-bold text-ash-400">{picked.questions.length - builders} fill in the blanks and {builders} verse builders, in passage order. Verse builders get extra time.</div>
                  </div>
                );
              })()}

              {source === 'revelation' && (
                <div className="plate p-4 text-left"><label className="mb-3 block font-display text-lg font-bold text-ash-200">Select Chapter</label><select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => mpSelectChapter(e.target.value)} value={roomData.chapterId || 'rev1'}>{chapters.map((c: any) => <option key={c.id} value={c.id}>{c.title} ({c.ref})</option>)}</select></div>
              )}

              {isLibrary && libraryBooks.length > 1 && (
                <div className="plate p-4 text-left">
                  <label className="mb-3 block font-display text-lg font-bold text-ash-200">Book</label>
                  <select className="w-full rounded-xl border-2 border-iron-800 bg-white p-3 text-base font-bold text-ash-200 outline-none focus:border-ember-500" onChange={(e) => mpSelectBook(e.target.value)} value={pickedBook}>
                    <option value="">All books in {ROOM_SOURCE_LABELS[source]}</option>
                    {libraryBooks.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
              )}

              {(isLibrary || source === 'revelation') && (
                <div className="plate p-4 text-left">
                  <label className="mb-3 block font-display text-lg font-bold text-ash-200">Game Mode</label>
                  <div className={`grid gap-2 ${source === 'revelation' ? 'grid-cols-2' : 'grid-cols-3'}`}>
                    {([['blanks', 'Fill Blanks'], ['builder', 'Verse Builder'], ['reference', 'Reference']] as const).filter(([key]) => !(source === 'revelation' && key === 'reference')).map(([key, label]) => {
                      const active = (roomData.libraryMode || 'blanks') === key;
                      return (
                        <button key={key} type="button" onClick={() => mpSelectLibraryMode(key)} className={`opt p-3 text-base font-extrabold ${active ? 'opt-correct' : ''}`}>{label}</button>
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
                      <button key={key} type="button" onClick={() => mpSelectSpeed(key)} className={`opt flex flex-col items-center gap-1 p-3 ${active ? 'opt-correct' : ''}`}>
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
                  onMouseUp={() => mpSelectVerseCount(sliderValue)}
                  onTouchEnd={() => mpSelectVerseCount(sliderValue)}
                  onKeyUp={() => mpSelectVerseCount(sliderValue)}
                  className="w-full accent-forge-500"
                />
                <div className="mt-1 flex justify-between text-[10px] text-ash-600"><span>1</span><span>{sliderMax}</span></div>
              </div>
              {mpError && <div role="alert" className="rounded-xl border border-[#e5604f] bg-[#fde4e0] p-3 text-sm text-[#7a1f15]">{mpError}</div>}
              <button onClick={mpStartGame} className="btn-primary w-full py-3.5 font-display text-xl font-bold">Start game</button></div>);
            })() : (<div className="space-y-3"><div className="flex items-center justify-center gap-2 font-display text-lg font-semibold text-forge-400 animate-pulse"><Radio size={18} /> Waiting for the host…</div><div className="text-sm font-bold text-ash-400">Speed: {SPEED_SETTINGS[(roomData.speed as SpeedKey) || 'fast'].label} · {(() => {
              const s: RoomSource = roomData.source || 'revelation';
              if (s === 'quiz') return roomData.quizName || 'Custom quiz';
              if (s === 'class') return (CLASS_QUIZZES.find((q) => q.id === roomData.classQuizId) || CLASS_QUIZZES[0])?.name || 'Class quiz';
              if (s === 'revelation') return `Revelation · ${roomData.verseCount || 10} verses`;
              return `${ROOM_SOURCE_LABELS[s]}${roomData.book ? ` (${roomData.book})` : ''} · ${roomData.libraryMode === 'reference' ? 'Reference' : roomData.libraryMode === 'builder' ? 'Verse Builder' : 'Fill Blanks'}`;
            })()}</div></div>)}
          </div>
        </div>
      );
    }
    if (roomData.status === 'playing') {
      const idx = roomData.questionIndex;
      const phase: 'question' | 'scoreboard' = roomData.phase || 'question';
      const total = activeQuestions.length;
      const isLast = idx >= total - 1;
      const players = Object.entries(roomData.players || {}) as any[];
      const sorted = [...players].sort((a, b) => (b?.[1]?.score || 0) - (a?.[1]?.score || 0));

      // Between every question the whole room sees the standings; the host advances from here.
      if (phase === 'scoreboard' && !mpHold) {
        return (
          <div className="w-full max-w-md text-center">
            <div className="space-y-6">
              <div className="space-y-1">
                <div className="text-xs font-extrabold tracking-[.1em] text-ember-400">SCOREBOARD</div>
                <h2 className="font-display text-4xl font-bold text-ash-200">Round {idx + 1} of {total}</h2>
              </div>
              <div className="space-y-2">
                {sorted.map(([pid, p]: any, i: any) => (
                  <div key={pid} className={`flex justify-between items-center rounded-2xl border-2 border-b-4 px-4 py-3 ${pid === user.uid ? 'border-forge-500 bg-[#E9F8EE]' : i === 0 ? 'border-[#FFC93C] bg-[#FFF1C7]' : 'border-iron-800 bg-white'}`}>
                    <div className="flex items-center gap-3"><span className="font-display text-lg font-bold text-ash-400">{i + 1}</span><span className="font-display text-lg font-semibold text-ash-200">{p.name}</span></div>
                    <div className="flex items-center gap-2">
                      {(p.lastGain || 0) > 0 && <span className="text-[11px] font-black text-[#14532d]">+{p.lastGain}</span>}
                      <span className="font-display text-lg font-bold text-ash-200">{p.score || 0}</span>
                    </div>
                  </div>
                ))}
              </div>
              {isHost ? (
                <button onClick={mpNextQuestion} className="btn-primary flex w-full items-center justify-center gap-2 py-3.5 font-display text-xl font-bold">{isLast ? 'See final results' : 'Next question'} <ArrowRight size={18} /></button>
              ) : (
                <div className="flex items-center justify-center gap-2 font-display text-lg font-semibold text-forge-400 animate-pulse"><Radio size={18} /> Waiting for the host…</div>
              )}
            </div>
          </div>
        );
      }

      const currentQ = activeQuestions[idx];
      if (!currentQ) return <div className="text-ash-200">Loading Question...</div>;
      const answeredCount = players.filter(([, p]: any) => (p?.lastAnswered ?? -1) >= idx).length;
      return (
        <div className="w-full max-w-3xl pb-4 text-center">
          <div className="mb-4 flex items-center justify-between"><span className="rounded-full border-2 border-[#8DD3F2] bg-[#CFEDFB] px-3 py-0.5 text-sm font-extrabold text-[#0F6F9E]">Question {idx + 1} of {total}</span><span className="text-sm font-extrabold text-ash-400">{answeredCount}/{players.length} answered</span></div>
          {(() => {
            const pct = mpQuestionMs > 0 ? Math.max(0, Math.min(100, (mpTimeLeft / mpQuestionMs) * 100)) : 0;
            const seconds = Math.ceil(mpTimeLeft / 1000);
            const urgent = pct <= 30;
            return (
              <div className="mb-6">
                <div className="mb-1 flex items-center justify-between text-sm font-extrabold">
                  <span className="text-ash-400">{SPEED_SETTINGS[mpSpeedKey].label}</span>
                  <span className={mpFeedback ? 'text-ash-600' : urgent ? 'text-[#7a1f15]' : 'text-ember-400'}>{mpFeedback ? 'Answered' : `${seconds}s`}</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#E8EDE6]">
                  <div className={`h-full rounded-full transition-[width] duration-100 ease-linear ${urgent ? 'bg-red-500' : 'bg-forge-500'}`} style={{ width: `${mpFeedback ? 0 : pct}%` }} />
                </div>
              </div>
            );
          })()}
          <div className="mb-10">
            {currentQ.verse && <div className="mb-3 text-sm font-extrabold tracking-wide text-ember-400">{currentQ.verse}</div>}
            {currentQ.kind === 'multi' ? (
              <div className="text-2xl font-extrabold text-ash-200 leading-loose">
                {String(currentQ.prompt).split('_____').map((part: string, i: number, arr: string[]) => {
                  if (i === arr.length - 1) return <span key={i}>{part}</span>;
                  const placed = mpSlots[i];
                  const word = placed === null || placed === undefined ? '' : currentQ.options[placed];
                  const right = currentQ.answers[i];
                  const answered = mpFeedback !== null;
                  const ok = answered && word === right;
                  return (
                    <span key={i}>
                      {part}
                      <button type="button" disabled={answered || !word} onClick={() => setMpSlots(mpSlots.map((v, j) => (j === i ? null : v)))} className={`mx-1 inline-block min-w-[5.5rem] rounded-lg border-b-2 px-2 align-baseline font-sans text-lg font-bold ${answered ? (ok ? 'border-[#3dbe6b] bg-[#e9f8ee] text-[#14532d]' : 'border-[#e5604f] bg-[#fde4e0] text-[#7a1f15]') : word ? 'border-forge-500 bg-forge-500/10 text-ember-400' : 'border-ash-600 bg-soot-850 text-ash-600'}`}>
                        {answered && !ok ? <><span className="line-through opacity-60">{word || '—'}</span> <span className="text-[#14532d]">{right}</span></> : word || <span className="text-sm">{i + 1}</span>}
                      </button>
                    </span>
                  );
                })}
              </div>
            ) : (
              <div className="text-2xl font-extrabold leading-snug text-ash-200">{currentQ.prompt}</div>
            )}
          </div>
          {mpFeedback && (
            <FeedbackSheet kind={mpFeedback} title={mpFeedback === 'correct' ? `Correct! +${mpLastGain}` : 'Not quite'}>
              {mpHold && (
                <button type="button" onClick={() => setMpHold(false)} className="btn-primary mt-3 rounded-2xl px-6 py-3 text-sm font-black">Continue <span className="ml-1 text-[10px] opacity-70">↵ Enter</span></button>
              )}
            </FeedbackSheet>
          )}
          {mpFeedback && currentQ.explanation && <div className="mb-6 text-sm text-ash-400">{currentQ.explanation}</div>}
          {currentQ.kind === 'multi' ? (() => {
            const filled = mpSlots.length > 0 && mpSlots.every((v) => v !== null);
            if (mpFeedback !== null) return <div className="mb-6" />;
            return (
              <div className="mb-6 space-y-4">
                <div className="text-sm font-bold text-ash-400">Tap words to fill the blanks in order. Tap a blank to clear it.</div>
                <div className="flex flex-wrap justify-center gap-2">
                  {(currentQ.options || []).map((opt: string, oi: number) => mpSlots.includes(oi) ? null : (
                    <button key={oi} type="button" onClick={() => { const at = mpSlots.indexOf(null); if (at >= 0) setMpSlots(mpSlots.map((v, j) => (j === at ? oi : v))); }} className="opt px-4 py-2.5 text-lg font-extrabold">{opt}</button>
                  ))}
                </div>
                <div className="flex justify-center gap-3">
                  <button type="button" onClick={() => setMpSlots(mpSlots.map(() => null))} disabled={mpSlots.every((v) => v === null)} className="btn-secondary px-5 py-3 font-display text-base disabled:opacity-40">Clear</button>
                  <button type="button" onClick={() => mpSubmitAnswer(mpSlots.map((v) => (v === null ? '' : currentQ.options[v])).join(MULTI_BLANK_SEPARATOR))} disabled={!filled} className="btn-primary px-8 py-3 font-display text-base font-bold disabled:cursor-not-allowed disabled:opacity-40">Confirm</button>
                </div>
              </div>
            );
          })() : currentQ.kind === 'typed' ? (() => {
            return (
              <div className="mb-6 space-y-4">
                {mpFeedback === null ? (
                  <>
                    <textarea
                      value={mpTyped}
                      autoFocus
                      rows={3}
                      onChange={(e) => setMpTyped(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (mpTyped.trim()) mpSubmitAnswer(mpTyped); } }}
                      placeholder="Type the full answer…"
                      className="w-full rounded-2xl border-2 border-iron-800 bg-white p-4 text-left font-bold text-lg text-ash-200 outline-none focus:border-ember-500"
                    />
                    <div className="text-sm font-bold text-ash-400">Capitals, punctuation and spacing don’t matter. Press Enter to submit.</div>
                    <button type="button" onClick={() => mpSubmitAnswer(mpTyped)} disabled={!mpTyped.trim()} className="btn-primary px-8 py-3 font-display text-base font-bold disabled:cursor-not-allowed disabled:opacity-40">Submit</button>
                  </>
                ) : mpFeedback === 'incorrect' ? (
                  <div className="space-y-3 text-left">
                    {(() => {
                      const d = diffWords(mpTyped, currentQ.blank);
                      return (<>
                        {mpTyped.trim() && <div className="rounded-2xl border border-[#e5604f] bg-[#fde4e0] p-4"><div className="mb-1 text-[11px] font-black text-[#7a1f15]">You wrote <span className="normal-case tracking-normal text-ash-600">(red = not in the answer)</span></div><div className="font-bold text-lg text-ash-300">{d.typed.map((t, n) => <span key={n} className={t.ok ? '' : 'rounded bg-[#fde4e0] px-1 text-[#7a1f15] line-through'}>{t.w}{' '}</span>)}</div></div>}
                        <div className="rounded-2xl border border-[#3dbe6b] bg-[#e9f8ee] p-4"><div className="mb-1 text-[11px] font-black text-[#14532d]">Correct answer {mpTyped.trim() && <span className="normal-case tracking-normal text-ash-600">(highlighted = what you missed)</span>}</div><div className="font-bold text-lg text-ash-200">{d.answer.map((t, n) => <span key={n} className={t.ok || !mpTyped.trim() ? '' : 'rounded bg-amber-400/25 px-1 text-[#8a5a00]'}>{t.w}{' '}</span>)}</div></div>
                      </>);
                    })()}
                  </div>
                ) : null}
              </div>
            );
          })() : currentQ.kind === 'builder' ? (() => {
            const chunks: string[] = currentQ.chunks || [];
            const done = mpPlaced.length === chunks.length;
            const order = mpFeedback === 'incorrect' ? orderChunks(chunks, currentQ.blank) : null;
            return (
              <div className="mb-6 space-y-4">
                <div className="min-h-[96px] flex flex-wrap content-start justify-center gap-2 rounded-[20px] border-2 border-dashed border-iron-800 bg-white p-3">
                  {mpPlaced.length === 0 && <span className="self-center text-sm text-ash-600">Tap the pieces in order</span>}
                  {mpPlaced.map((ci, i) => (
                    <button key={ci} type="button" disabled={mpFeedback !== null} onClick={() => setMpPlaced(mpPlaced.filter((_, j) => j !== i))} className={`opt px-3 py-2 text-lg font-extrabold ${order ? (chunks[ci] === order[i] ? 'opt-correct' : 'opt-wrong') : ''}`}>{chunks[ci]}</button>
                  ))}
                </div>
                {mpFeedback === null && (
                  <div className="flex flex-wrap justify-center gap-2">
                    {chunks.map((c, ci) => mpPlaced.includes(ci) ? null : (
                      <button key={ci} type="button" onClick={() => setMpPlaced([...mpPlaced, ci])} className="opt px-4 py-2.5 text-lg font-extrabold">{c}</button>
                    ))}
                  </div>
                )}
                {mpFeedback === null && (
                  <div className="flex justify-center gap-3">
                    <button type="button" onClick={() => setMpPlaced([])} disabled={mpPlaced.length === 0} className="btn-secondary px-5 py-3 font-display text-base disabled:opacity-40">Clear</button>
                    <button type="button" onClick={() => mpSubmitAnswer(mpPlaced.map((ci) => chunks[ci]).join(' '))} disabled={!done} className="btn-primary px-8 py-3 font-display text-base font-bold disabled:cursor-not-allowed disabled:opacity-40">Confirm</button>
                  </div>
                )}
                {mpFeedback === 'incorrect' && (
                  <div className="rounded-2xl border border-[#3dbe6b] bg-[#e9f8ee] p-4">
                    <div className="mb-1 text-[11px] font-black text-[#14532d]">Correct order</div>
                    <div className="font-bold text-lg text-ash-200">{currentQ.blank}</div>
                  </div>
                )}
              </div>
            );
          })() : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">{(currentQ.options || []).map((opt: any, i: any) => (<button key={i} onClick={() => mpSubmitAnswer(opt)} disabled={mpFeedback !== null} className={`opt p-4 text-lg font-extrabold ${mpFeedback !== null && opt === currentQ.blank ? 'opt-correct' : mpFeedback === 'incorrect' && opt === mpPicked ? 'opt-wrong line-through' : ''}`}>{opt}</button>))}</div>
          )}
          {mpHold ? (
            <div className="pb-36 text-sm font-bold text-ash-400">Take your time reading the answer</div>
          ) : mpFeedback ? (
            <div className="pb-36 text-sm font-bold text-ash-400">Scoreboard when everyone's in…</div>
          ) : (
            <div className="h-4" />
          )}
          {isHost && (
            <button onClick={mpRevealScoreboard} className="mt-4 text-sm font-bold text-ash-400 underline transition-colors hover:text-ash-300">Skip to scoreboard</button>
          )}
        </div>
      );
    }
    if (roomData.status === 'finished') {
      const sortedPlayers = (Object.entries(roomData.players || {}) as any[]).sort((a: any, b: any) => (b?.[1]?.score || 0) - (a?.[1]?.score || 0));
      return (
        <div className="w-full max-w-md text-center">
          <div className="space-y-6">
            <Trophy className="mx-auto h-16 w-16 animate-bounce text-[#E0A21A]" strokeWidth={2.2} /><h2 className="font-display text-4xl font-bold text-ash-200">Final standings</h2>
            <div className="space-y-2">{sortedPlayers.map(([pid, p]: any, i: any) => (<div key={pid} className={`flex items-center justify-between rounded-2xl border-2 border-b-4 px-4 py-3 ${i===0 ? 'border-[#FFC93C] bg-[#FFF1C7]' : 'border-iron-800 bg-white'}`}><div className="flex items-center gap-3"><span className="font-display text-lg font-bold text-ash-400">{i+1}</span><span className="font-display text-lg font-semibold text-ash-200">{p.name}</span></div><span className="font-display text-lg font-bold text-ash-200">{p.score}</span></div>))}</div>
            {isHost
              ? <button onClick={mpReturnToRoom} className="btn-primary w-full py-3.5 font-display text-xl font-bold">Back to room</button>
              : <div className="flex items-center justify-center gap-2 font-display text-base font-semibold text-forge-400 animate-pulse"><Radio size={16} /> Waiting for the host to start another round…</div>}
            <button onClick={leaveRoom} className="text-base font-extrabold text-ash-400 transition-colors hover:text-ash-200">Leave group</button>
          </div>
        </div>
      );
    }

    return null;
  };

  if (authLoading) return <div className="min-h-screen flex items-center justify-center text-ash-200">Loading...</div>;

  return (
    <div className="min-h-screen text-ash-200 font-sans flex flex-col items-center selection:bg-forge-500 selection:text-ash-200">
      {/* Slim top bar: the shell supplies the brand and nav. */}
      <div className="flex w-full max-w-4xl items-center justify-between px-4 pt-4 md:px-8 md:pt-6">
        <button onClick={onBack} className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 font-display text-[15px]" title="Back to the path"><ArrowLeft size={16} strokeWidth={2.6} /> {appState === 'playing' || appState === 'multiplayer_room' ? 'Leave' : 'Back to the path'}</button>
        {appState === 'playing' && (<div className="flex items-center gap-3 font-display text-base font-bold"><span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1C7] px-3 py-0.5 text-[#5A3E00]" title="Points"><Award size={15} strokeWidth={2.6} /> {score}</span><span className={`inline-flex items-center gap-1 ${streak > 0 ? 'text-[#F07A1A]' : 'text-ash-400'}`} title="Streak"><Flame size={20} fill={streak > 0 ? '#FF9F2E' : 'none'} strokeWidth={streak > 0 ? 0 : 2.4} /> {streak}</span></div>)}
      </div>

      <div className="w-full max-w-4xl flex-1 flex flex-col items-center pt-6 pb-10 px-4 md:px-8">
        {appState === 'actSelect' && (
          <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            <div className="text-center space-y-4 mb-8">
              {isMaster && <div className="inline-flex items-center gap-2 px-3 py-1 bg-forge-500/10 text-ember-400 rounded-full text-xs font-bold border border-iron-800 mb-2"><Key size={12}/> MASTER ACCESS GRANTED</div>}
              <h2 className="font-display text-3xl font-bold text-ash-200">The Revelation library</h2>
            </div>

            <div className="w-full">
              <div className="plate p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {acts.filter((act: any) => !act.hidden || isMaster).map((act: any) => (
                    <button
                      key={act.id}
                      onClick={() => selectAct(act)}
                      className={`opt group relative p-5 text-center flex flex-col items-center gap-3 `}
                    >
                      <div className="p-4 rounded-2xl border border-iron-800 bg-forge-500/10 text-ember-400 group-hover:scale-110 transition-transform">
                        {(() => {
                          const Icon = actIconMap[act.icon];
                          return Icon ? <Icon size={28} /> : null;
                        })()}
                      </div>
                      <div>
                        <h3 className="text-xl font-black mb-1 text-ash-200 group-hover:text-forge-400">{act.title}</h3>
                        <p className="text-xs text-ash-600 mb-2">{act.range}</p>
                        <p className="text-sm text-ash-300 leading-tight">{act.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {appState === 'lobby' && renderLobby()}
        {appState === 'multiplayer_room' && renderMultiplayerRoom()}

        {/* Single Player Views */}
        {appState === 'chapterSelect' && (
          <div className="w-full space-y-8 animate-in fade-in slide-in-from-right-8 duration-500 pb-10">
             <button onClick={() => setAppState('actSelect')} className="btn-secondary inline-flex items-center gap-2 mb-4 px-4 py-2 font-display text-sm"><ChevronRight className="rotate-180 text-ember-400" size={16}/> Back to Library</button>
             <div className="text-center space-y-3 mb-8">
               <h2 className="font-display text-3xl font-bold text-ash-200">{selectedAct?.title}</h2>
             </div>

             <div className="w-full">
               <div className="plate p-5">
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                   {chapters.filter((c: any) => c.actId === selectedAct?.id).map((chapter: any) => (
                     <button
                       key={chapter.id}
                       onClick={() => selectChapter(chapter.id)}
                       className="opt group relative p-5 text-left"
                     >
                       <div className="flex justify-between items-start mb-4">
                         <span className="text-xs px-2 py-1 rounded bg-forge-500/10 text-ember-400 border border-iron-800">{chapter.ref}</span>
                         <Sprout size={18} className="text-forge-500"/>
                       </div>
                       <h3 className="text-xl font-black mb-1 text-ash-200 group-hover:text-forge-400">{chapter.title}</h3>
                       <p className="text-sm text-ash-300">{chapter.desc}</p>
                     </button>
                   ))}
                 </div>
               </div>
             </div>
          </div>
        )}

        {appState === 'menu' && (
          <div className="w-full space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
            <button onClick={() => setAppState('chapterSelect')} className="btn-secondary inline-flex items-center gap-2 mb-4 px-4 py-2 font-display text-sm"><ChevronRight className="rotate-180 text-ember-400" size={16}/> Back to Map</button>
            <div className="text-center space-y-2 mb-8">
              <h2 className="font-display text-3xl font-bold text-ash-200">{selectedChapter?.title}</h2>
              <p className="text-ember-400 text-xs">{selectedChapter?.desc}</p>
              <p className="text-ash-600 text-sm mt-2">{selectedChapter?.ref}</p>
            </div>
            <div className="w-full">
              <div className="plate p-5">
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => selectMode('blanks')} className="opt col-span-2 sm:col-span-1 p-4 text-left"><BookOpen className="text-ember-400 mb-2" size={24} /><h3 className="font-black text-ash-200">Fill Blanks</h3></button>
                  <button onClick={() => selectMode('builder')} className="opt col-span-2 sm:col-span-1 p-4 text-left"><Layers className="text-ember-400 mb-2" size={24} /><h3 className="font-black text-ash-200">Builder</h3></button>
                  <button onClick={() => selectMode('guess_verse')} className="opt col-span-2 sm:col-span-1 p-4 text-left"><Search className="text-purple-400 mb-2" size={24} /><h3 className="font-black text-ash-200">Reference</h3></button>
                </div>
              </div>
            </div>
          </div>
        )}

        {appState === 'difficulty' && pendingMode && (
          <div className="w-full space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
            <button onClick={() => { if (fromPath) onBack(); else setAppState('menu'); }} className="btn-secondary inline-flex items-center gap-2 mb-4 px-4 py-2 font-display text-sm"><ChevronRight className="rotate-180 text-ember-400" size={16}/> {fromPath ? 'Back to the path' : 'Back to Modes'}</button>
            <div className="text-center space-y-2 mb-8">
              <p className="text-ember-400 text-xs">{modeLabels[pendingMode]}</p>
              <h2 className="font-display text-3xl font-bold text-ash-200">Choose Your Level</h2>
              <p className="text-ash-600 text-sm mt-2">Set the challenge before you begin this run.</p>
            </div>
            <div className="w-full">
              <div className="plate p-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['easy', 'normal', 'sealed'] as Difficulty[]).map((level) => {
                    const cfg = revelationDifficultyConfig[level];
                    const ring =
                      cfg.accent === 'green' ? 'hover:border-[#3dbe6b] text-[#14532d]'
                      : cfg.accent === 'red' ? 'hover:border-[#e5604f] text-[#7a1f15]'
                      : 'hover:border-forge-500 text-ember-400';
                    return (
                      <button key={level} onClick={() => startGame(pendingMode, level)} className={`opt group relative flex flex-col gap-2 p-5 text-left ${ring}`}>
                        <div className="text-[10px] font-black opacity-80">Level</div>
                        <h3 className="text-2xl font-black text-ash-200">{cfg.label}</h3>
                        <p className="text-xs text-ash-500 leading-snug">{cfg.blurb}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {appState === 'playing' && (
           <div className={`w-full flex flex-col items-center animate-in fade-in duration-500 ${feedback ? 'pb-44' : ''}`}>
              {spSheet}
              <ProgressPill className="mb-8 w-full max-w-xs" value={(currentLevel + (feedback ? 1 : 0)) / Math.max(activeQuestions.length, 1)} />
              {gameMode === 'blanks' && (
                <div className="w-full max-w-3xl">
                  <div className="plate p-6 sm:p-8 relative overflow-hidden text-center">
                    <div className="mb-8"><span className="text-ember-400 text-xs bg-forge-500/10 px-3 py-1 rounded-full border border-iron-800">Rev {activeQuestions[currentLevel].verse}</span></div>
                    <div className="text-xl sm:text-2xl font-bold text-ash-200 leading-relaxed mb-10">{activeQuestions[currentLevel].textBefore} <span className={`inline-block mx-2 px-3 py-1 rounded-lg border-b-2 font-bold ${feedback === 'correct' ? 'bg-[#e9f8ee] border-[#3dbe6b] text-[#14532d]' : feedback === 'incorrect' ? 'bg-[#fde4e0] border-[#e5604f] text-[#7a1f15]' : 'bg-white border-forge-500 text-transparent min-w-[80px]'}`}>{feedback === 'correct' || feedback === 'incorrect' ? activeQuestions[currentLevel].blank : '_____'}</span> {activeQuestions[currentLevel].textAfter}</div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{(activeQuestions[currentLevel].options || []).map((opt: any, i: any) => (<button key={i} onClick={() => { setSpPicked(opt); handleSinglePlayerAnswer(opt === activeQuestions[currentLevel].blank); }} disabled={feedback !== null} className={`opt p-4 text-lg font-semibold ${feedback !== null && opt === activeQuestions[currentLevel].blank ? 'opt-correct' : feedback === 'incorrect' && opt === spPicked ? 'opt-wrong line-through' : ''}`}>{opt}</button>))}</div>
                  </div>
                </div>
              )}
              {gameMode === 'guess_verse' && (
                <div className="plate w-full max-w-3xl p-6 sm:p-8 relative overflow-hidden text-center">
                  <div className="mb-8"><span className="text-purple-400 text-xs bg-purple-950/30 px-3 py-1 rounded-full border border-purple-900/50">Identify Reference</span></div>
                  <div className="text-xl sm:text-2xl font-bold text-ash-200 leading-relaxed mb-10">"{activeQuestions[currentLevel].text}"</div>
                  
                  <div className="grid grid-cols-2 gap-3">{(activeQuestions[currentLevel].options || []).map((opt: string, i: number) => (<button key={i} onClick={() => { setSpPicked(opt); handleSinglePlayerAnswer(opt === activeQuestions[currentLevel].correct); }} disabled={feedback !== null} className={`opt p-4 text-lg font-bold ${feedback && opt === activeQuestions[currentLevel].correct ? 'opt-correct' : feedback === 'incorrect' && opt === spPicked ? 'opt-wrong line-through' : ''}`}>Rev {opt}</button>))}</div>
                </div>
              )}
              {gameMode === 'builder' && (
                <div className="w-full max-w-3xl flex flex-col items-center">
                  <div className="w-full bg-white min-h-[160px] p-6 rounded-2xl border-2 border-dashed border-iron-800 mb-6 flex flex-wrap content-start gap-2 relative transition-all">
                    {builderData.selected.map((chunk, i) => (<div key={i} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-2 animate-in zoom-in duration-200 ${feedback === 'incorrect' ? (chunk === builderData.target[i] ? 'border-[#3dbe6b] bg-[#e9f8ee] text-[#14532d]' : 'border-[#e5604f] bg-[#fde4e0] text-[#7a1f15]') : 'border-iron-800 bg-forge-500/10 text-ember-400'}`}><button type="button" onClick={() => handleBuilderMove(i, -1)} disabled={feedback !== null || i === 0} className="rounded-md border border-iron-800 bg-white px-2 py-1 text-[10px] font-black text-ember-400 disabled:cursor-not-allowed disabled:opacity-30">←</button><span className="px-1 py-1 font-medium">{chunk}</span><button type="button" onClick={() => handleBuilderMove(i, 1)} disabled={feedback !== null || i === builderData.selected.length - 1} className="rounded-md border border-iron-800 bg-white px-2 py-1 text-[10px] font-black text-ember-400 disabled:cursor-not-allowed disabled:opacity-30">→</button></div>))}
                    {builderData.selected.length > 0 && !feedback && (<button onClick={handleBuilderUndo} className="absolute bottom-4 right-4 text-xs text-ash-500 hover:text-ash-200 underline">Undo Last</button>)}
                  </div>
                  
                  {feedback === 'incorrect' && (
                    <div role="status" className="mb-6 w-full rounded-2xl border border-[#3dbe6b] bg-[#e9f8ee] p-4 text-left">
                      <div className="mb-1 text-[11px] font-black text-[#14532d]">Correct order</div>
                      <div className="font-bold text-lg text-ash-200">{builderData.target.join(' ')}</div>
                    </div>
                  )}
                  <div className="mb-3 text-xs font-black text-ash-600">Tap words below, then reorder the placed line</div>
                  <div className="mb-4">
                    <button onClick={handleBuilderConfirm} disabled={feedback !== null || builderData.scrambled.length > 0 || builderData.selected.length === 0} className="btn-primary px-8 py-3 font-display text-base font-bold disabled:cursor-not-allowed disabled:opacity-40">Confirm</button>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">{builderData.scrambled.map((chunk, i) => (<button key={i} onClick={() => handleBuilderClick(i)} disabled={feedback !== null} className="opt px-4 py-2.5 font-extrabold text-lg">{chunk}</button>))}</div>
                </div>
              )}
           </div>
        )}

        {appState === 'finished' && (
          <div className="w-full max-w-xl text-center animate-in zoom-in duration-300">
            <div className="plate p-8 space-y-6">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-iron-800 bg-forge-500/10">
                <Award className="h-10 w-10 text-ember-400" />
              </div>
              <div className="space-y-2">
                <div className="text-xs text-ember-400">Run Complete</div>
                <h2 className="font-display text-3xl font-bold text-ash-200">Final Score</h2>
                <p className="text-sm text-ash-500">You got <span className="font-black text-ember-400">{correctCount}</span> of <span className="font-black text-ash-200">{activeQuestions.length}</span> questions correct.</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl border border-iron-800 bg-forge-500/10 p-5">
                  <div className="text-[11px] text-ember-400">Correct</div>
                  <div className="mt-2 text-4xl font-black text-ash-200">{correctCount}<span className="text-xl text-ash-600">/{activeQuestions.length}</span></div>
                </div>
                <div className="rounded-2xl border border-iron-800 bg-white p-5">
                  <div className="text-[11px] text-ash-500">Accuracy</div>
                  <div className="mt-2 text-4xl font-black text-ash-200">{activeQuestions.length ? Math.round((correctCount / activeQuestions.length) * 100) : 0}%</div>
                </div>
              </div>
              <div className="rounded-2xl border border-iron-800 bg-white px-5 py-4">
                <div className="flex items-center justify-between">
                  <div className="text-left">
                    <div className="text-[11px] text-ash-500">Points</div>
                    <div className="text-3xl font-black text-ash-200">{score}<span className="text-lg text-ash-600">/{totalPossibleScore}</span></div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-ash-500">Best Streak</div>
                    <div className="text-3xl font-black text-ash-200">{bestStreak}x</div>
                  </div>
                </div>
                <div className="mt-3 border-t border-iron-800 pt-3 text-xs text-ash-600">
                  10 points per correct answer, plus a streak bonus (+2 for each answer in a row). The max for this run is {totalPossibleScore}.
                </div>
              </div>
              <button onClick={leaveSolo} className="btn-primary w-full px-5 py-3.5 font-display text-lg font-bold">Continue</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RevelationGame;