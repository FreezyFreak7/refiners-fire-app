import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useEnterKey } from '../../utils/useEnterKey';
import { Heart, Sprout } from 'lucide-react';
import { Card, FeedbackSheet, Kbd, Page, P, fredoka } from '../ui/Pippin';
import Leaderboard from './Leaderboard';
import { loadBible } from '../../utils/bible';
import { FURNACE_LIVES, SurvivalDeck, timeForStreak } from '../../utils/survival';
import type { GenQuestion } from '../../utils/questionGen';
import type { UserProfile } from '../../utils/userProfile';
import { usePostResult } from './usePostResult';
import ClaimUsername from './ClaimUsername';

interface FurnaceGameProps {
  user: { uid: string } | null;
  isMember: boolean;
  profile: UserProfile | null;
  onBack: () => void;
  onOpenAuth: () => void;
}

const BOARD_ID = 'furnace';
const TICK_MS = 100;
type Phase = 'loading' | 'intro' | 'playing' | 'reveal' | 'over';

const FurnaceGame: React.FC<FurnaceGameProps> = ({ user, isMember, profile, onBack, onOpenAuth }) => {
  const deckRef = useRef<SurvivalDeck | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [phase, setPhase] = useState<Phase>('loading');
  const [question, setQuestion] = useState<GenQuestion | null>(null);
  const [lives, setLives] = useState(FURNACE_LIVES);
  // Verses survived this run. Only ever increases (a miss costs a life, not progress), so it is
  // both the live score and the final score.
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [msLeft, setMsLeft] = useState(0);
  const [questionTime, setQuestionTime] = useState(0);
  const deadline = useRef(0);

  // One answer per question; a ref so StrictMode's double-invoked updaters can't double-score.
  const answeredRef = useRef(false);

  const [result, setResult] = useState<{ score: number; versesCorrect: number } | null>(null);
  const { submitState, rank, newStreak, boardRefresh, reset: resetPost } = usePostResult({
    user, isMember, profile, boardId: BOARD_ID, mode: 'furnace', result,
  });

  useEffect(() => {
    let cancelled = false;
    loadBible()
      .then((data) => {
        if (cancelled) return;
        deckRef.current = new SurvivalDeck(data);
        setPhase('intro');
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const askNext = useCallback((atStreak: number) => {
    if (!deckRef.current) return;
    setQuestion(deckRef.current.next());
    answeredRef.current = false;
    setPicked(null);
    const time = timeForStreak(atStreak);
    setQuestionTime(time);
    setMsLeft(time);
    setPhase('playing');
  }, []);

  // Verses survived this run = correct answers, so the lifetime counter grows by the score.
  const finish = (finalScore: number) => {
    setPhase('over');
    setResult({ score: finalScore, versesCorrect: finalScore });
  };

  // Reveal + resolve one answer. `choice === null` means the clock ran out (a miss).
  const answer = useCallback(
    (choice: number | null) => {
      if (answeredRef.current || !question) return;
      answeredRef.current = true;
      setPicked(choice);
      const correct = choice !== null && choice === question.correctIndex;
      if (correct) setStreak((s) => s + 1);
      else setLives((l) => l - 1);
      setPhase('reveal');
    },
    [question],
  );

  // Timer for the current question.
  useEffect(() => {
    if (phase !== 'playing') return;
    deadline.current = performance.now() + questionTime;
    const id = window.setInterval(() => {
      const remaining = deadline.current - performance.now();
      if (remaining <= 0) {
        window.clearInterval(id);
        answer(null);
      } else {
        setMsLeft(remaining);
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [phase, question, questionTime, answer]);

  const proceed = () => {
    const wasCorrect = picked !== null && question?.correctIndex === picked;
    if (!wasCorrect && lives <= 0) {
      finish(streak);
    } else {
      askNext(streak); // streak already updated in state
    }
  };

  useEnterKey(phase === 'reveal', proceed);

  // 1 to 4 pick an answer while the clock runs.
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) answer(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, answer]);

  if (loadError) {
    return (
      <Shell onBack={onBack}>
        <div className="rounded-md border border-[#e5604f] bg-[#fde4e0] p-4 text-sm text-[#7a1f15]">
          {loadError}
        </div>
      </Shell>
    );
  }

  if (phase === 'loading') {
    return (
      <Shell onBack={onBack}>
        <div className="flex flex-col items-center justify-center gap-4 py-20">
          <Sprout size={30} className="animate-pulse" color="#F07A1A" />
          <div className="struck text-3xl text-ash-200">Gathering questions</div>
        </div>
      </Shell>
    );
  }

  if (phase === 'intro') {
    return (
      <Shell onBack={onBack}>
        <Card tone="leaf" className="px-6 py-8">
          <div className="flex items-center gap-2" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em' }}><Sprout size={16} strokeWidth={2.6} /> SURVIVAL</div>
          <div className="mt-2" style={{ ...fredoka, fontWeight: 700, fontSize: 40, lineHeight: 1.08 }}>Sprout Sprint</div>
          <p className="mt-3" style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.5 }}>
            Answer as many as you can. You have {FURNACE_LIVES} lives, and the clock tightens the longer you last. How far can you sprint?
          </p>
          {!isMember && <p className="mt-3" style={{ fontWeight: 800, fontSize: 14 }}>Playing as a guest. Sign in to post your run to the leaderboard.</p>}
          <button
            type="button"
            onClick={() => { setLives(FURNACE_LIVES); setStreak(0); askNext(0); }}
            className="mt-6 inline-flex items-center gap-2 rounded-[14px] border-2 bg-white px-8 py-3.5"
            style={{ ...fredoka, borderColor: P.leafEdge, borderBottomWidth: 5, fontWeight: 700, fontSize: 18 }}
          >
            Start sprinting
          </button>
        </Card>

        <div className="mt-5">
          <Leaderboard boardId={BOARD_ID} title="World leaderboard · Sprout Sprint" highlightUid={user?.uid} emptyText="No runs posted yet. Be the first on the board." />
        </div>
      </Shell>
    );
  }

  if (phase === 'over') {
    return (
      <Shell onBack={onBack}>
        <Card className="px-6 py-8 text-center">
          <Sprout size={40} className="mx-auto" color="#F07A1A" strokeWidth={2.4} />
          <div className="mt-2" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.muted }}>YOU GOT</div>
          <div style={{ ...fredoka, fontWeight: 700, fontSize: 64, lineHeight: 1.1 }}>{streak}</div>
          <div style={{ fontWeight: 700, fontSize: 15, color: P.muted }}>{streak === 1 ? 'verse' : 'verses'} in a row</div>

          {newStreak !== null && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5" style={{ background: '#FFF1C7', border: '2px solid #FFC93C' }}>
              <span style={{ ...fredoka, fontWeight: 700, fontSize: 15, color: '#5A3E00' }}>{newStreak}-day streak</span>
            </div>
          )}

          {isMember && user && !profile?.username ? (
            <ClaimUsername uid={user.uid} />
          ) : isMember ? (
            <div className="mt-4" style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>
              {submitState === 'saving' && 'Posting your run…'}
              {submitState === 'saved' && rank !== null && <span style={{ ...fredoka, fontWeight: 700, fontSize: 18, color: P.leafEdge }}>World rank #{rank}</span>}
              {submitState === 'error' && <span style={{ color: '#7a1f15' }}>Could not post your run. The leaderboard rules may not be deployed yet.</span>}
            </div>
          ) : (
            <button type="button" onClick={onOpenAuth} className="btn-primary mt-5 inline-flex items-center gap-2 px-6 py-3" style={{ ...fredoka, fontWeight: 700, fontSize: 16 }}>
              Sign in to post your run
            </button>
          )}

          <button
            type="button"
            onClick={() => { resetPost(); setResult(null); setLives(FURNACE_LIVES); setStreak(0); askNext(0); }}
            className="btn-secondary mx-auto mt-5 block w-full max-w-xs py-3"
            style={{ ...fredoka, fontSize: 16 }}
          >
            Try again
          </button>
        </Card>

        <div className="mt-5">
          <Leaderboard boardId={BOARD_ID} title="World leaderboard · Sprout Sprint" highlightUid={user?.uid} emptyText="No runs posted yet. Be the first on the board." refreshKey={boardRefresh} />
        </div>
      </Shell>
    );
  }

  // playing / reveal
  const answered = phase === 'reveal';
  const pct = questionTime > 0 ? Math.max(0, Math.min(100, (msLeft / questionTime) * 100)) : 0;
  const urgent = msLeft < 3500;
  const gotIt = answered && picked === question!.correctIndex;

  const optClass = (i: number) => {
    if (!answered) return '';
    if (i === question!.correctIndex) return 'opt-correct';
    if (i === picked) return 'opt-wrong';
    return '';
  };

  return (
    <Shell onBack={onBack}>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1" aria-label={`${lives} lives left`}>
          {Array.from({ length: FURNACE_LIVES }).map((_, i) => (
            <Heart key={i} size={24} strokeWidth={2.4} fill={i < lives ? '#F5564A' : 'none'} color={i < lives ? '#C93A30' : '#CBD5C8'} />
          ))}
        </div>
        <div className="h-4 flex-1 overflow-hidden rounded-full" style={{ background: '#E8EDE6' }} aria-hidden="true">
          <div className="h-full rounded-full transition-[width] duration-100 ease-linear" style={{ width: answered ? '0%' : `${pct}%`, background: urgent ? '#E5604F' : P.leaf }} />
        </div>
        <div className="rounded-full px-3 py-0.5" style={{ ...fredoka, fontWeight: 700, background: P.leafTint, color: '#1C7A3F' }}>{streak} in a row</div>
      </div>

      <div className="mt-8" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.sky }}>{question!.reference.toUpperCase()}</div>
      <h1 className="mt-2" style={{ fontWeight: 800, fontSize: 24, lineHeight: 1.4 }}>{question!.prompt}</h1>

      <div className="mt-6 flex flex-col gap-3 pb-44">
        {question!.options.map((option, i) => (
          <button key={i} type="button" onClick={() => !answered && answer(i)} disabled={answered} className={`opt flex items-center gap-3 px-4 py-3.5 text-left ${optClass(i)}`} style={{ fontWeight: 800, fontSize: 17 }}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm" style={{ borderColor: 'rgba(0,0,0,.18)' }}>{i + 1}</span>
            <span>{option}</span>
          </button>
        ))}
      </div>

      {answered && (
        <FeedbackSheet kind={gotIt ? 'correct' : 'incorrect'} title={gotIt ? 'Correct' : picked === null ? "Time's up" : 'Not quite'}>
          {!gotIt && <div className="mt-1" style={{ fontWeight: 800, fontSize: 16 }}>Answer: {question!.options[question!.correctIndex]}</div>}
          <button type="button" onClick={proceed} className="btn-primary mt-3 inline-flex items-center gap-2 px-6 py-2.5" style={{ ...fredoka, fontWeight: 700, fontSize: 16 }}>
            {gotIt ? 'Continue' : lives <= 0 ? 'See results' : `Continue · ${lives} ${lives === 1 ? 'life' : 'lives'} left`} <Kbd>Enter</Kbd>
          </button>
        </FeedbackSheet>
      )}
    </Shell>
  );
};

const Shell: React.FC<{ onBack: () => void; children: React.ReactNode }> = ({ onBack, children }) => (
  <Page onBack={onBack} backLabel="Back to the path">{children}</Page>
);

export default FurnaceGame;
