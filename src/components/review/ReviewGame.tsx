import PipScene from '../ui/PipScene';
import { finishTask } from '../../utils/journey';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Flame, Snowflake, Sprout } from 'lucide-react';
import { loadBible } from '../../utils/bible';
import { buildQuestion, collectCandidates, shuffle, wordPoolFor, type Candidate, type GenQuestion } from '../../utils/questionGen';
import { PATH_UNITS } from '../../data/pathUnits';
import { chapters } from '../../data/chapters';
import { dueReviewIds, recordReviewResult } from '../../utils/pathProgress';
import type { ActivityResult } from '../../utils/userStats';
import { FeedbackSheet, Kbd, P, ProgressPill, fredoka } from '../ui/Pippin';
import { useEnterKey } from '../../utils/useEnterKey';

const RUN = 5;

type RQ = GenQuestion & { stepId: string };

/** Verses a step covers: a whole book, or a Revelation passage such as "Rev 2:1-7" or "Rev 4". */
function candidatesFor(stepId: string, all: Candidate[]): Candidate[] {
  if (stepId.startsWith('book:')) {
    const prefix = `${stepId.slice(5)} `;
    return all.filter((c) => c.reference.startsWith(prefix));
  }
  const ch = (chapters as { id: string; ref: string }[]).find((c) => c.id === stepId);
  const m = ch?.ref.match(/^Rev (\d+)(?::(\d+)(?:-(\d+))?)?$/);
  if (!m) return [];
  const chapter = Number(m[1]);
  const from = m[2] ? Number(m[2]) : 1;
  const to = m[3] ? Number(m[3]) : m[2] ? from : 999;
  return all.filter((c) => {
    const r = c.reference.match(/^Revelation (\d+):(\d+)$/);
    return !!r && Number(r[1]) === chapter && Number(r[2]) >= from && Number(r[2]) <= to;
  });
}

const titleOf = (id: string) => PATH_UNITS.flatMap((u) => u.steps).find((s) => s.id === id)?.title || id;

interface Props {
  onBack: () => void;
  onRecord: (correct: number) => Promise<ActivityResult | null>;
}

const ReviewGame: React.FC<Props> = ({ onBack, onRecord }) => {
  const [run, setRun] = useState<RQ[] | null>(null);
  const [stepIds, setStepIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<ActivityResult | null>(null);

  useEffect(() => {
    let live = true;
    loadBible().then((data) => {
      if (!live) return;
      const due = dueReviewIds().slice(0, RUN);
      const all = collectCandidates(data);
      const pool = wordPoolFor(data);
      const questions: RQ[] = [];
      // Spread the five cards across the due passages, one each in turn.
      const pools = due.map((id) => ({ id, left: shuffle(candidatesFor(id, all), Math.random) })).filter((p) => p.left.length);
      let guard = 0;
      while (questions.length < RUN && pools.length && guard < 50) {
        guard += 1;
        for (const p of pools) {
          if (questions.length >= RUN) break;
          const cand = p.left.pop();
          if (!cand) continue;
          const q = buildQuestion(cand, Math.random, undefined, pool);
          if (q) questions.push({ ...q, stepId: p.id });
        }
      }
      setStepIds([...new Set(questions.map((q) => q.stepId))]);
      setRun(questions);
    }).catch((e) => live && setError(String(e?.message || e)));
    return () => { live = false; };
  }, []);

  const q = run?.[idx];
  const answered = picked !== null;

  const pick = useCallback((i: number) => {
    if (!q || picked !== null) return;
    setPicked(i);
    setAnswers((a) => [...a, i === q.correctIndex]);
  }, [q, picked]);

  const next = useCallback(() => {
    if (!run) return;
    if (idx + 1 < run.length) { setIdx(idx + 1); setPicked(null); return; }
    // Each passage moves up a box only if every card from it was right.
    for (const id of stepIds) {
      const mine = run.map((r, i) => ({ r, ok: answers[i] })).filter((x) => x.r.stepId === id);
      recordReviewResult(id, mine.every((x) => x.ok));
    }
    finishTask('review');
    setDone(true);
    onRecord(answers.filter(Boolean).length).then(setResult).catch(console.error);
  }, [run, idx, stepIds, answers, onRecord]);

  useEnterKey(answered && !done, next);
  useEnterKey(done, onBack);

  useEffect(() => {
    if (done || !q) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) pick(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, q, pick]);

  const right = answers.filter(Boolean).length;
  const missedTitles = useMemo(() => {
    if (!run) return [];
    return stepIds.filter((id) => run.some((r, i) => r.stepId === id && answers[i] === false)).map(titleOf);
  }, [run, stepIds, answers]);

  const shell = (children: React.ReactNode) => <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pb-48 pt-6">{children}</div>;

  if (error) return shell(<p style={{ fontWeight: 800, color: P.apple }}>{error}</p>);
  if (!run) return shell(<p style={{ fontWeight: 700, color: P.muted }}>Gathering your verses…</p>);
  if (!run.length) {
    return shell(
      <div className="mt-16 text-center">
        <Sprout size={44} className="mx-auto" color={P.leafEdge} />
        <div className="mt-3" style={{ ...fredoka, fontWeight: 700, fontSize: 30 }}>Nothing is fading</div>
        <p className="mt-2" style={{ fontWeight: 700, fontSize: 16, color: P.muted }}>Finish a step on the path and it will come back here when it is time to refresh it.</p>
        <button type="button" onClick={onBack} className="btn-primary mt-6 rounded-2xl px-6 py-3 text-lg font-bold" style={fredoka}>Back to the path</button>
      </div>,
    );
  }

  return shell(
    <>
      <div className="flex items-center gap-4">
        <button type="button" onClick={onBack} aria-label="Back to the path" className="rounded-xl p-2 text-[#5B695F] hover:bg-[#E8EDE6]"><ArrowLeft size={22} /></button>
        <ProgressPill value={(idx + (answered || done ? 1 : 0)) / run.length} className="flex-1" />
        <span style={{ ...fredoka, fontWeight: 700, color: P.muted }}>{Math.min(idx + 1, run.length)}/{run.length}</span>
      </div>

      {done ? (
        <div className="mt-16 text-center">
          <PipScene scene="watering" />
          <div className="mt-3" style={{ ...fredoka, fontWeight: 700, fontSize: 40, color: P.ink }}>{right} of {run.length}</div>
          <p className="mt-2" style={{ fontWeight: 700, fontSize: 17, color: P.muted }}>
            {missedTitles.length === 0 ? 'Every verse is fresh again. They will come back later, a little further apart each time.' : `Back tomorrow: ${missedTitles.join(', ')}.`}
          </p>
          {result && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1" style={{ fontWeight: 800, fontSize: 15 }}>
              <span className="inline-flex items-center gap-1.5"><Flame size={18} fill="#FF9F2E" strokeWidth={0} /> {result.streak} day streak</span>
              {result.earnedFreeze && <span className="inline-flex items-center gap-1.5"><Snowflake size={17} /> You earned a streak freeze</span>}
              {result.usedFreeze && <span className="inline-flex items-center gap-1.5"><Snowflake size={17} /> A freeze kept your streak alive</span>}
            </div>
          )}
          <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3">
            <button type="button" onClick={onBack} className="btn-primary rounded-2xl py-3.5 text-lg font-bold" style={fredoka}>Back to the path <span className="ml-1 text-sm opacity-70">Enter</span></button>
          </div>
        </div>
      ) : (
        q && (
          <>
            <div className="mt-10" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.leafEdge }}>WAKE YOUR VERSES · {titleOf(q.stepId).toUpperCase()}</div>
            <div className="mt-2" style={{ fontWeight: 800, fontSize: 14, color: P.skyInk }}>{q.reference}</div>
            <h1 className="mt-1" style={{ fontFamily: 'Nunito, sans-serif', fontWeight: 800, fontSize: 24, lineHeight: 1.4, color: P.ink }}>{q.prompt}</h1>
            <div className="mt-6 flex flex-col gap-3">
              {q.options.map((o, i) => {
                const cls = !answered ? '' : i === q.correctIndex ? 'opt-correct' : i === picked ? 'opt-wrong' : '';
                return (
                  <button key={i} type="button" disabled={answered} onClick={() => pick(i)} className={`opt flex items-center gap-3 px-4 py-3.5 text-left ${cls}`} style={{ fontWeight: 800, fontSize: 18 }}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm" style={{ borderColor: 'rgba(0,0,0,.18)' }}>{i + 1}</span>
                    <span>{o}</span>
                  </button>
                );
              })}
            </div>
          </>
        )
      )}

      {answered && !done && q && (
        <FeedbackSheet kind={picked === q.correctIndex ? 'correct' : 'incorrect'} title={picked === q.correctIndex ? 'Still fresh' : `Not quite. It's ${q.options[q.correctIndex]}.`}>
          <button type="button" onClick={next} className="btn-primary mt-3 rounded-2xl px-6 py-2.5 text-base font-bold" style={fredoka}>
            {idx + 1 >= run.length ? 'See results' : 'Continue'} <Kbd>Enter</Kbd>
          </button>
        </FeedbackSheet>
      )}
    </>,
  );
};

export default ReviewGame;
