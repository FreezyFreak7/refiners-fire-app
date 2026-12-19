import PipScene from '../ui/PipScene';
import { finishTask, resetTime } from '../../utils/journey';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEnterKey } from '../../utils/useEnterKey';
import { Flame, Loader2, Share2, Trophy } from 'lucide-react';
import { shareResult } from '../../utils/shareResult';
import { Card, FeedbackSheet, Kbd, Page, P, ProgressPill, fredoka } from '../ui/Pippin';
import Leaderboard from './Leaderboard';
import { loadBible } from '../../utils/bible';
import {
  dailyKey,
  generateDailyQuestions,
  maxDailyScore,
  QUESTIONS_PER_DAY,
  scoreForAnswer,
  TIME_PER_QUESTION_MS,
  type DailyQuestion,
} from '../../utils/dailyChallenge';
import { dailyBoardId } from '../../utils/leaderboard';
import type { UserProfile } from '../../utils/userProfile';
import { usePostResult } from './usePostResult';
import ClaimUsername from './ClaimUsername';

interface DailyChallengeProps {
  user: { uid: string } | null;
  isMember: boolean;
  profile: UserProfile | null;
  onBack: () => void;
  onOpenAuth: () => void;
}

type Phase = 'loading' | 'intro' | 'playing' | 'reveal' | 'done';

const TICK_MS = 100;

const DailyChallenge: React.FC<DailyChallengeProps> = ({
  user,
  isMember,
  profile,
  onBack,
  onOpenAuth,
}) => {
  const dayKey = useMemo(() => dailyKey(), []);
  const boardId = useMemo(() => dailyBoardId(dayKey), [dayKey]);
  const [questions, setQuestions] = useState<DailyQuestion[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [phase, setPhase] = useState<Phase>('loading');
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [msLeft, setMsLeft] = useState(TIME_PER_QUESTION_MS);
  const deadline = useRef(0);

  // Guards one answer per question. A ref (not a setState updater) so scoring runs exactly once,
  // even under StrictMode, which calls updaters twice in development.
  const answeredRef = useRef(false);

  // The finished run; posting/recording waits on it and retries once the player signs in or
  // picks a username from the results screen.
  const [result, setResult] = useState<{ score: number; versesCorrect: number } | null>(null);
  const { submitState, rank, newStreak, boardRefresh } = usePostResult({
    user, isMember, profile, boardId, mode: 'daily', result,
  });

  useEffect(() => {
    let cancelled = false;
    loadBible()
      .then((data) => {
        if (cancelled) return;
        setQuestions(generateDailyQuestions(data, dayKey));
        setPhase('intro');
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [dayKey]);

  const [shareMsg, setShareMsg] = useState('');
  const shareScore = async () => {
    const streak = newStreak !== null ? `\n🔥 ${newStreak}-day streak` : '';
    const r = await shareResult(`pippin Daily ${dayKey}\n${correctCount}/${QUESTIONS_PER_DAY} right · ${score}/${maxDailyScore()}${streak}\n${window.location.origin}`);
    setShareMsg(r === 'copied' ? 'Copied. Paste it anywhere.' : r === 'failed' ? 'Could not share from here.' : '');
    if (r === 'copied') window.setTimeout(() => setShareMsg(''), 2500);
  };

  const question = questions?.[index] ?? null;

  // Reveal the answer, banking the speed-weighted score. Shared by a click and by the timer
  // running out (choice = null → scored as wrong).
  const reveal = useCallback(
    (choice: number | null) => {
      if (answeredRef.current) return;
      answeredRef.current = true;
      setPicked(choice);
      const remaining = Math.max(0, deadline.current - performance.now());
      const correct = choice !== null && question?.correctIndex === choice;
      setScore((s) => s + scoreForAnswer(correct, remaining));
      if (correct) setCorrectCount((c) => c + 1);
      setPhase('reveal');
    },
    [question],
  );

  // One interval per question drives both the visible clock and the timeout.
  useEffect(() => {
    if (phase !== 'playing') return;
    deadline.current = performance.now() + TIME_PER_QUESTION_MS;
    const id = window.setInterval(() => {
      const remaining = deadline.current - performance.now();
      if (remaining <= 0) {
        window.clearInterval(id);
        reveal(null);
      } else {
        setMsLeft(remaining);
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [phase, index, reveal]);

  const startQuestion = (i: number) => {
    setIndex(i);
    answeredRef.current = false;
    setPicked(null);
    setMsLeft(TIME_PER_QUESTION_MS);
    setPhase('playing');
  };

  const next = () => {
    if (!questions) return;
    if (index + 1 >= questions.length) {
      finish();
    } else {
      startQuestion(index + 1);
    }
  };

  const finish = () => {
    finishTask('race', dayKey);
    setPhase('done');
    setResult({ score, versesCorrect: correctCount });
  };

  useEnterKey(phase === 'reveal', next);

  // 1 to 4 pick an answer while the clock runs.
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) reveal(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, reveal]);

  if (loadError) {
    return (
      <Shell onBack={onBack}>
        <div className="rounded-md border border-[#e5604f] bg-[#fde4e0] p-4 text-sm text-[#7a1f15]">
          {loadError}
        </div>
      </Shell>
    );
  }

  if (phase === 'loading' || !questions) {
    return (
      <Shell onBack={onBack}>
        <div className="flex flex-col items-center justify-center gap-4 py-20">
          <Loader2 size={22} className="animate-spin text-forge-400" />
          <div className="struck animate-pulse text-3xl text-ash-200">Preparing today’s challenge</div>
        </div>
      </Shell>
    );
  }

  if (phase === 'intro') {
    return (
      <Shell onBack={onBack}>
        <Card tone="plum" className="px-6 py-8">
          <div className="flex items-center gap-2" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.1em', color: P.honey }}><Trophy size={16} strokeWidth={2.6} /> DAILY RACE · {dayKey}</div>
          <div className="mt-3" style={{ ...fredoka, fontWeight: 700, fontSize: 38, lineHeight: 1.08 }}>Can you take #1 today?</div>
          <p className="mt-3" style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.5, color: '#D8D0F5' }}>
            {QUESTIONS_PER_DAY} questions, {TIME_PER_QUESTION_MS / 1000} seconds each. The faster you answer correctly, the more points you earn. Everyone plays the same set today.
          </p>
          {!isMember && (
            <p className="mt-3" style={{ fontWeight: 700, fontSize: 14, color: P.honey }}>Playing as a guest. Sign in to post your score to the world board.</p>
          )}
          <button type="button" onClick={() => startQuestion(0)} className="mt-6 inline-flex items-center gap-2.5 rounded-[14px] px-8 py-3.5" style={{ ...fredoka, background: P.honey, borderBottom: `5px solid ${P.honeyEdge}`, fontWeight: 700, fontSize: 18, color: '#3A2A00' }}>
            Begin
          </button>
        </Card>

        <div className="mt-5">
          <Leaderboard boardId={boardId} title={`World leaderboard · ${dayKey}`} highlightUid={user?.uid} emptyText="Play a round to set today’s pace." />
        </div>
      </Shell>
    );
  }

  if (phase === 'done') {
    return (
      <Shell onBack={onBack}>
        <Card className="px-6 py-8 text-center">
          <PipScene scene={correctCount === QUESTIONS_PER_DAY ? 'trophy' : 'cheering'} />
          <div className="mt-2" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.muted }}>YOUR SCORE</div>
          <div style={{ ...fredoka, fontWeight: 700, fontSize: 56, lineHeight: 1.1 }}>{score}</div>
          <div style={{ fontWeight: 700, fontSize: 15, color: P.muted }}>out of {maxDailyScore()}</div>

          {newStreak !== null && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5" style={{ background: '#FFF1C7', border: '2px solid #FFC93C' }}>
              <Flame size={18} fill="#FF9F2E" strokeWidth={0} />
              <span style={{ ...fredoka, fontWeight: 700, fontSize: 15, color: '#5A3E00' }}>{newStreak}-day streak</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-center gap-3">
            <button type="button" onClick={shareScore} className="btn-secondary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-base font-bold" style={fredoka}><Share2 size={17} /> Share result</button>
            {shareMsg && <span style={{ fontWeight: 800, fontSize: 14 }}>{shareMsg}</span>}
          </div>

          <p className="mt-4 font-bold">Pip has ten fresh questions for you at {resetTime(dayKey)}.</p>
          <button type="button" onClick={onBack} className="btn-secondary mt-3 rounded-2xl px-5 py-2.5 font-bold" style={fredoka}>Back to today’s journey</button>
          {isMember && user && !profile?.username ? (
            <ClaimUsername uid={user.uid} />
          ) : isMember ? (
            <div className="mt-4" style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>
              {submitState === 'saving' && 'Posting your score…'}
              {submitState === 'saved' && rank !== null && <span style={{ ...fredoka, fontWeight: 700, fontSize: 18, color: P.leafEdge }}>World rank #{rank}</span>}
              {submitState === 'error' && <span style={{ color: '#7a1f15' }}>Could not post your score. The leaderboard rules may not be deployed yet.</span>}
            </div>
          ) : (
            <button type="button" onClick={onOpenAuth} className="btn-primary mt-5 inline-flex items-center gap-2 px-6 py-3" style={{ ...fredoka, fontWeight: 700, fontSize: 16 }}>
              Sign in to post your score
            </button>
          )}
        </Card>

        <div className="mt-5">
          <Leaderboard boardId={boardId} title={`World leaderboard · ${dayKey}`} highlightUid={user?.uid} emptyText="Your score can start today’s board." refreshKey={boardRefresh} />
        </div>
      </Shell>
    );
  }

  // playing / reveal
  const answered = phase === 'reveal';
  const pct = Math.max(0, Math.min(100, (msLeft / TIME_PER_QUESTION_MS) * 100));
  const urgent = msLeft < 4000;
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
        <ProgressPill value={(index + (answered ? 1 : 0)) / questions.length} className="flex-1" />
        <span style={{ ...fredoka, fontWeight: 700, color: P.muted }}>{index + 1}/{questions.length}</span>
        <span className="rounded-full px-3 py-0.5" style={{ ...fredoka, fontWeight: 700, background: '#FFF1C7', color: '#5A3E00' }}>{score}</span>
      </div>

      {/* Per-question clock: a thin pill that drains, red in the last four seconds. */}
      <div className="mt-3 h-2.5 overflow-hidden rounded-full" style={{ background: '#E8EDE6' }} aria-hidden="true">
        <div className="h-full rounded-full transition-[width] duration-100 ease-linear" style={{ width: answered ? '0%' : `${pct}%`, background: urgent ? '#E5604F' : P.honey }} />
      </div>

      <div className="mt-8" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.sky }}>{question!.reference.toUpperCase()}</div>
      <h1 className="mt-2" style={{ fontWeight: 800, fontSize: 24, lineHeight: 1.4 }}>{question!.prompt}</h1>

      <div className="mt-6 flex flex-col gap-3 pb-44">
        {question!.options.map((option, i) => (
          <button key={i} type="button" onClick={() => !answered && reveal(i)} disabled={answered} className={`opt flex items-center gap-3 px-4 py-3.5 text-left ${optClass(i)}`} style={{ fontWeight: 800, fontSize: 17 }}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm" style={{ borderColor: 'rgba(0,0,0,.18)' }}>{i + 1}</span>
            <span>{option}</span>
          </button>
        ))}
      </div>

      {answered && (
        <FeedbackSheet kind={gotIt ? 'correct' : 'incorrect'} title={gotIt ? 'Correct' : picked === null ? "Time's up" : 'Not quite'}>
          {!gotIt && <div className="mt-1" style={{ fontWeight: 800, fontSize: 16 }}>Answer: {question!.options[question!.correctIndex]}</div>}
          <button type="button" onClick={next} className="btn-primary mt-3 inline-flex items-center gap-2 px-6 py-2.5" style={{ ...fredoka, fontWeight: 700, fontSize: 16 }}>
            {index + 1 >= questions.length ? 'See results' : 'Continue'} <Kbd>Enter</Kbd>
          </button>
        </FeedbackSheet>
      )}
    </Shell>
  );
};

const Shell: React.FC<{ onBack: () => void; children: React.ReactNode }> = ({ onBack, children }) => (
  <Page onBack={onBack} backLabel="Back to the path">{children}</Page>
);

export default DailyChallenge;
