import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Lightbulb } from 'lucide-react';
import { BIBLE_TRIVIA, type TriviaQuestion } from '../../data/bibleTrivia';
import { UNIT_TRIVIA } from '../../data/unitTrivia';
import { PATH_UNITS } from '../../data/pathUnits';
import { FeedbackSheet, Kbd, P, ProgressPill, fredoka as fredokaStyle } from '../ui/Pippin';
import { useEnterKey } from '../../utils/useEnterKey';

const RUN = 10;

type Q = TriviaQuestion & { order: number[] };

/** Ten random questions per run, with the four answers shuffled. */
const poolFor = (unitId: string | null): TriviaQuestion[] =>
  unitId ? UNIT_TRIVIA[unitId] || [] : [...BIBLE_TRIVIA, ...Object.values(UNIT_TRIVIA).flat()];

const draw = (unitId: string | null): Q[] => {
  const pool = [...poolFor(unitId)];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, RUN).map((q) => {
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return { ...q, order };
  });
};

/** `unitId`: a PATH_UNITS id to play that unit's trivia, null for the whole Bible, undefined to show the picker. */
const TriviaGame: React.FC<{ onBack: () => void; unitId?: string | null }> = ({ onBack, unitId }) => {
  const [chosen, setChosen] = useState<string | null | undefined>(unitId);
  const [run, setRun] = useState<Q[]>(() => draw(unitId ?? null));
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null); // index into the shuffled options
  const [right, setRight] = useState(0);
  const [done, setDone] = useState(false);

  const picking = chosen === undefined;
  const start = (id: string | null) => { setChosen(id); setRun(draw(id)); setIdx(0); setPicked(null); setRight(0); setDone(false); };
  const unitTitle = chosen ? PATH_UNITS.find((u) => u.id === chosen)?.title : 'Whole Bible';

  const q = run[idx];
  const options = useMemo(() => q.order.map((i) => q.o[i]), [q]);
  const correct = q.order.indexOf(q.a);
  const answered = picked !== null;

  const pick = useCallback((i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === correct) setRight((n) => n + 1);
  }, [picked, correct]);

  const next = useCallback(() => {
    if (idx + 1 >= run.length) { setDone(true); return; }
    setIdx(idx + 1);
    setPicked(null);
  }, [idx, run.length]);

  const again = () => { setRun(draw(chosen ?? null)); setIdx(0); setPicked(null); setRight(0); setDone(false); };

  useEnterKey(!picking && answered && !done, next);
  useEnterKey(!picking && done, again);

  // On the picker, 1 is the whole Bible and 2 to 9 are the first eight units.
  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n === 1) start(null);
      else if (n >= 2 && n <= 9 && PATH_UNITS[n - 2]) start(PATH_UNITS[n - 2].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (done || picking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) pick(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, picking, pick]);

  const fredoka = fredokaStyle;

  if (picking) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pb-16 pt-6">
        <button type="button" onClick={onBack} className="btn-secondary mb-4 inline-flex items-center gap-1.5 self-start px-3.5 py-2 text-[15px]" style={fredoka}><ArrowLeft size={16} strokeWidth={2.6} /> Back to the path</button>
        <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.sky }}>BIBLE TRIVIA</div>
        <h1 style={{ ...fredoka, fontWeight: 700, fontSize: 32, lineHeight: 1.1 }}>Pick a set</h1>
        <p className="mt-1.5" style={{ fontWeight: 700, fontSize: 15, color: P.muted }}>Ten questions a run. Each unit has its own questions, from its own books.</p>
        <button type="button" onClick={() => start(null)} className="opt mt-5 flex items-center gap-4 px-4 py-4 text-left" style={{ background: P.leafTint, borderColor: P.leaf }}>
          <Lightbulb size={26} color={P.sky} strokeWidth={2.4} />
          <span className="min-w-0 flex-1"><span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 19 }}>Whole Bible</span><span className="block" style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>A mix from every unit</span></span>
          <Kbd>1</Kbd>
        </button>
        <div className="mt-3 flex flex-col gap-3">
          {PATH_UNITS.map((u, i) => (
            <button key={u.id} type="button" onClick={() => start(u.id)} className="opt flex items-center gap-4 px-4 py-3.5 text-left">
              <span className="min-w-0 flex-1"><span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 18 }}>{u.title}</span><span className="block" style={{ fontWeight: 700, fontSize: 14, color: P.muted }}>{u.testament} · {u.range}</span></span>
              {i < 8 && <Kbd>{String(i + 2)}</Kbd>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-5 pb-48 pt-6">
      <div className="flex items-center gap-4">
        <button type="button" onClick={onBack} aria-label="Back to the path" className="rounded-xl p-2 text-[#5B695F] hover:bg-[#E8EDE6]"><ArrowLeft size={22} /></button>
        <ProgressPill value={(idx + (answered || done ? 1 : 0)) / run.length} className="flex-1" />
        <span style={{ ...fredoka, fontWeight: 700, color: '#5B695F' }}>{Math.min(idx + 1, run.length)}/{run.length}</span>
      </div>

      {done ? (
        <div className="mt-16 text-center">
          <Lightbulb size={44} className="mx-auto" color="#E0A21A" />
          <div className="mt-3" style={{ ...fredoka, fontWeight: 700, fontSize: 40, color: '#2E3A31' }}>{right} of {run.length}</div>
          <p className="mt-2" style={{ fontWeight: 700, fontSize: 17, color: '#5B695F' }}>
            {right === run.length ? 'A perfect run.' : right >= 7 ? 'You know your Bible well.' : 'A good start. Every run teaches a few more.'}
          </p>
          <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3">
            <button type="button" onClick={again} className="btn-primary rounded-2xl py-3.5 text-lg font-bold" style={fredoka}>Play again <span className="ml-1 text-sm opacity-70">Enter</span></button>
            <button type="button" onClick={onBack} className="btn-secondary rounded-2xl py-3 text-base font-bold" style={fredoka}>Back to the path</button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-10" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: '#1E8FCB' }}>BIBLE TRIVIA · {unitTitle?.toUpperCase()}</div>
          <h1 className="mt-2" style={{ fontFamily: 'Nunito, sans-serif', fontWeight: 800, fontSize: 26, lineHeight: 1.3, color: '#2E3A31' }}>{q.q}</h1>
          <div className="mt-6 flex flex-col gap-3">
            {options.map((o, i) => {
              const cls = !answered ? '' : i === correct ? 'opt-correct' : i === picked ? 'opt-wrong' : '';
              return (
                <button key={i} type="button" disabled={answered} onClick={() => pick(i)} className={`opt flex items-center gap-3 px-4 py-3.5 text-left ${cls}`} style={{ fontWeight: 800, fontSize: 18 }}>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm" style={{ borderColor: 'rgba(0,0,0,.18)' }}>{i + 1}</span>
                  <span>{o}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {answered && !done && (
        <FeedbackSheet kind={picked === correct ? 'correct' : 'incorrect'} title={picked === correct ? 'Correct' : `Not quite. It's ${options[correct]}.`}>
          {q.fact && <div className="mt-1 text-base font-bold text-[#2E3A31]">{q.fact}</div>}
          {q.ref && <div className="mt-1 text-sm font-extrabold text-[#0F6F9E]">{q.ref}</div>}
          <button type="button" onClick={next} className="btn-primary mt-3 rounded-2xl px-6 py-2.5 text-base font-bold" style={fredoka}>
            {idx + 1 >= run.length ? 'See results' : 'Continue'} <span className="ml-1 text-xs opacity-70">Enter</span>
          </button>
        </FeedbackSheet>
      )}
    </div>
  );
};

export default TriviaGame;
