import { ProgressPill, FeedbackSheet, Kbd } from '../ui/Pippin';
import React, { useMemo, useRef, useState } from 'react';
import { useEnterKey } from '../../utils/useEnterKey';
import { ArrowLeft, CheckCircle, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { matchesTypedAnswer, type FillBlanksQuestion, type Quiz, type QuizQuestion, type TypedBlankQuestion, type VerseBuilderQuestion } from '../../utils/quiz';

interface QuizPlayerProps {
  quiz: Quiz;
  onExit: () => void;
}

/** What the player gave: an option index (mc/blanks), a boolean (tf), typed text, or a built order. */
type Answer = number | boolean | string | string[];

const shuffle = <T,>(items: T[]): T[] => {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};

/** Tap-to-order board for a verse-builder question. Local state resets via the parent's key. */
const VerseBuilderBoard: React.FC<{
  question: VerseBuilderQuestion;
  answered: boolean;
  onSubmit: (order: string[]) => void;
}> = ({ question, answered, onSubmit }) => {
  const [placed, setPlaced] = useState<string[]>([]);
  const [pool, setPool] = useState<string[]>(() => shuffle(question.chunks));

  return (
    <div className="space-y-4">
      <div className="min-h-[3rem] rounded-xl border border-iron-800 bg-soot-850 p-3">
        {placed.length === 0 ? (
          <span className="text-sm text-ash-600">Tap the chunks below in order…</span>
        ) : (
          // Each placed chunk has ‹ › to nudge it left/right (fix a mistake without restarting) and
          // the body taps back to the pool.
          <div className="flex flex-wrap gap-2">
            {placed.map((chunk, i) => (
              <div
                key={`${chunk}-${i}`}
                className="inline-flex items-stretch overflow-hidden rounded-lg border border-iron-800 bg-forge-500/10"
              >
                <button
                  type="button"
                  disabled={answered || i === 0}
                  aria-label="Move left"
                  onClick={() =>
                    setPlaced((pl) => {
                      const n = [...pl];
                      [n[i - 1], n[i]] = [n[i], n[i - 1]];
                      return n;
                    })
                  }
                  className="px-1.5 text-ash-400 hover:bg-forge-500/10 disabled:opacity-25"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={answered}
                  onClick={() => {
                    setPool((p) => [...p, chunk]);
                    setPlaced((pl) => pl.filter((_, idx) => idx !== i));
                  }}
                  className="px-2 py-1.5 text-sm text-ash-200 disabled:cursor-default"
                >
                  {chunk}
                </button>
                <button
                  type="button"
                  disabled={answered || i === placed.length - 1}
                  aria-label="Move right"
                  onClick={() =>
                    setPlaced((pl) => {
                      const n = [...pl];
                      [n[i], n[i + 1]] = [n[i + 1], n[i]];
                      return n;
                    })
                  }
                  className="px-1.5 text-ash-400 hover:bg-forge-500/10 disabled:opacity-25"
                >
                  ›
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {!answered && pool.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {pool.map((chunk, i) => (
            <button
              key={`${chunk}-${i}`}
              type="button"
              onClick={() => {
                setPlaced((pl) => [...pl, chunk]);
                setPool((p) => p.filter((_, idx) => idx !== i));
              }}
              className="opt px-3.5 py-2 text-base font-extrabold"
            >
              {chunk}
            </button>
          ))}
        </div>
      )}

      {!answered && pool.length === 0 && (
        <button
          type="button"
          onClick={() => onSubmit([...placed])}
          className="btn-primary w-full py-3 font-display text-lg font-bold"
        >
          Check order
        </button>
      )}
    </div>
  );
};

const isCorrect = (question: QuizQuestion, answer: Answer): boolean => {
  switch (question.kind) {
    case 'mc':
      return answer === question.correctIndex;
    case 'tf':
      return answer === question.isTrue;
    case 'blanks':
    case 'type':
      return (
        Array.isArray(answer) &&
        answer.length === question.answers.length &&
        answer.every((w, i) => typeof w === 'string' && matchesTypedAnswer(w, question.answers[i]))
      );
    case 'builder':
      return Array.isArray(answer) && answer.join('') === question.chunks.join('');
  }
};

/** Renders a prompt (verse with `_____` tokens) as text with a React node in place of each blank. */
const renderWithBlanks = (prompt: string, slot: (i: number) => React.ReactNode) => {
  const parts = prompt.split('_____');
  return (
    <span>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {part}
          {i < parts.length - 1 && slot(i)}
        </React.Fragment>
      ))}
    </span>
  );
};

/** Word-bank board for a (multi-)fill-blanks question. Tap a bank word to fill the next blank. */
const BlanksBoard: React.FC<{
  question: FillBlanksQuestion;
  answered: boolean;
  onSubmit: (words: string[]) => void;
}> = ({ question, answered, onSubmit }) => {
  const blanks = question.answers.length;
  // Each slot holds a bank index, or null. The bank is question.options.
  const [slots, setSlots] = useState<(number | null)[]>(Array(blanks).fill(null));

  const usedBank = new Set(slots.filter((s): s is number => s !== null));
  const fillNext = (bankIdx: number) => {
    const empty = slots.findIndex((s) => s === null);
    if (empty === -1) return;
    setSlots((cur) => cur.map((s, i) => (i === empty ? bankIdx : s)));
  };
  const clearSlot = (slotIdx: number) => setSlots((cur) => cur.map((s, i) => (i === slotIdx ? null : s)));

  const allFilled = slots.every((s) => s !== null);
  const filledWords = () => slots.map((s) => (s === null ? '' : question.options[s]));

  return (
    <div className="space-y-4">
      <div className="text-xl font-bold leading-loose text-ash-200">
        {renderWithBlanks(question.prompt, (i) => {
          const bankIdx = slots[i];
          return (
            <button
              type="button"
              disabled={answered || bankIdx === null}
              onClick={() => clearSlot(i)}
              className={`mx-1 inline-block min-w-[4rem] rounded border-b-2 px-2 text-center align-baseline ${
                bankIdx === null
                  ? 'border-forge-500 text-transparent'
                  : 'border-forge-500 bg-forge-500/10 text-ember-400'
              }`}
            >
              {bankIdx === null ? '···' : question.options[bankIdx]}
            </button>
          );
        })}
      </div>

      {!answered && (
        <div className="flex flex-wrap gap-2">
          {question.options.map((word, i) => (
            <button
              key={i}
              type="button"
              disabled={usedBank.has(i)}
              onClick={() => fillNext(i)}
              className="opt px-3.5 py-2 text-base font-extrabold disabled:opacity-30"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      {!answered && allFilled && (
        <button
          type="button"
          onClick={() => onSubmit(filledWords())}
          className="btn-primary w-full py-3 font-display text-lg font-bold"
        >
          Check answer
        </button>
      )}
    </div>
  );
};

/** Multi-input board for a type-the-words question. */
const TypedBoard: React.FC<{
  question: TypedBlankQuestion;
  answered: boolean;
  onSubmit: (words: string[]) => void;
}> = ({ question, answered, onSubmit }) => {
  const [inputs, setInputs] = useState<string[]>(Array(question.answers.length).fill(''));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Colour each blank green/red once answered — no hints, so no answer ever leaks into another.
  const inputClass = (i: number) => {
    if (!answered) return 'border-forge-500 bg-soot-850 text-ember-400 focus:border-ember-500';
    return matchesTypedAnswer(inputs[i], question.answers[i])
      ? 'border-[#3dbe6b] bg-[#e9f8ee] text-[#14532d]'
      : 'border-[#e5604f] bg-[#fde4e0] text-[#7a1f15]';
  };

  // Enter jumps to the next blank instead of submitting, so you never have to reach for the mouse mid-question.
  const handleKeyDown = (i: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const next = inputRefs.current[i + 1];
    if (next) {
      next.focus();
    } else if (inputs.every((t) => t.trim())) {
      onSubmit(inputs);
    }
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (inputs.every((t) => t.trim()) && !answered) onSubmit(inputs); }}
      className="space-y-4"
    >
      {/* Type directly into each blank, in context. */}
      <div className="text-xl font-bold leading-loose text-ash-200">
        {renderWithBlanks(question.prompt, (i) => (
          <input
            ref={(el) => { inputRefs.current[i] = el; }}
            value={inputs[i]}
            onChange={(e) => setInputs((cur) => cur.map((t, j) => (j === i ? e.target.value : t)))}
            onKeyDown={handleKeyDown(i)}
            disabled={answered}
            autoFocus={i === 0}
            size={Math.max(6, inputs[i].length + 1)}
            aria-label={`Blank ${i + 1}`}
            className={`mx-1 inline-block rounded border-b-2 px-2 py-0.5 text-center align-baseline text-lg outline-none ${inputClass(i)}`}
          />
        ))}
      </div>

      {!answered && (
        <button
          type="submit"
          disabled={!inputs.every((t) => t.trim())}
          className="btn-primary w-full py-3 font-display text-lg font-bold disabled:opacity-40"
        >
          Check answer
        </button>
      )}
    </form>
  );
};

const QuizPlayer: React.FC<QuizPlayerProps> = ({ quiz, onExit }) => {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const question = quiz.questions[index];
  const total = quiz.questions.length;

  const correctLabel = useMemo(() => {
    if (!question) return '';
    switch (question.kind) {
      case 'mc':
        return question.options[question.correctIndex];
      case 'tf':
        return question.isTrue ? 'True' : 'False';
      case 'blanks':
      case 'type':
        return question.answers.join(', ');
      case 'builder':
        return question.chunks.join(' ');
    }
  }, [question]);

  const submit = (value: Answer) => {
    if (answer !== null) return; // already answered this one
    setAnswer(value);
    if (isCorrect(question, value)) setScore((s) => s + 1);
  };

  const next = () => {
    if (index + 1 >= total) {
      setFinished(true);
      return;
    }
    setIndex((i) => i + 1);
    setAnswer(null);
  };

  const restart = () => {
    setIndex(0);
    setAnswer(null);
    setScore(0);
    setFinished(false);
  };

  // Enter = Next once the question is answered (also from a text answer's input).
  useEnterKey(answer !== null && !finished, next, true);

  if (finished) {
    const pct = total ? Math.round((score / total) * 100) : 0;

    return (
      <div className="plate p-8 text-center">
        <Trophy size={44} className="mx-auto mb-3 text-[#E0A21A]" strokeWidth={2.2} />
        <h2 className="font-display text-3xl font-bold text-ash-200">{quiz.name}</h2>
        <div className="mt-2 text-sm text-ash-500">
          You scored <span className="font-black text-ember-400">{score}</span> out of {total} ({pct}%)
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={restart}
            className="btn-primary inline-flex items-center gap-2 px-6 py-3 font-display text-base font-bold"
          >
            <RotateCcw size={14} /> Play again
          </button>
          <button
            type="button"
            onClick={onExit}
            className="btn-secondary inline-flex items-center gap-2 px-6 py-3 font-display text-base"
          >
            <ArrowLeft size={14} /> Back to quizzes
          </button>
        </div>
      </div>
    );
  }

  if (!question) return null;

  const answered = answer !== null;
  const gotItRight = answered && isCorrect(question, answer);

  const optionClass = (selected: boolean, correct: boolean) => {
    if (!answered) return 'opt';
    if (correct) return 'opt opt-correct';
    if (selected) return 'opt opt-wrong';
    return 'opt opacity-60';
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-4">
        <ProgressPill className="flex-1" value={(index + (answered ? 1 : 0)) / Math.max(total, 1)} />
        <span className="font-display text-base font-bold text-ash-400">{index + 1}/{total}</span>
        <span className="rounded-full bg-[#FFF1C7] px-3 py-0.5 font-display text-base font-bold text-[#5A3E00]" title="Correct so far">{score}</span>
      </div>

      {question.reference && question.kind !== 'mc' && question.kind !== 'tf' && (
        <div className="mb-2 text-sm font-black text-ember-400">{question.reference}</div>
      )}
      {(question.kind === 'mc' || question.kind === 'tf') && (
        <div className="mb-5 text-2xl font-extrabold leading-snug text-ash-200">{question.prompt}</div>
      )}
      {question.kind === 'builder' && (
        <div className="mb-5 text-xl font-bold leading-relaxed text-ash-200">Put the verse back in order.</div>
      )}

      {question.kind === 'mc' && (
        <div className="space-y-3">
          {question.options.map((option, i) => (
            <button
              key={i}
              type="button"
              onClick={() => submit(i)}
              disabled={answered}
              className={`flex w-full items-center justify-between px-4 py-3.5 text-left text-lg font-extrabold disabled:cursor-default ${optionClass(
                answer === i,
                i === question.correctIndex,
              )}`}
            >
              {option}
              {answered && i === question.correctIndex && <CheckCircle size={16} />}
              {answered && answer === i && i !== question.correctIndex && <XCircle size={16} />}
            </button>
          ))}
        </div>
      )}

      {question.kind === 'blanks' && (
        <BlanksBoard key={question.id} question={question} answered={answered} onSubmit={submit} />
      )}

      {question.kind === 'tf' && (
        <div className="grid grid-cols-2 gap-2">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="button"
              onClick={() => submit(value)}
              disabled={answered}
              className={`py-4 text-lg font-extrabold disabled:cursor-default ${optionClass(
                answer === value,
                value === question.isTrue,
              )}`}
            >
              {value ? 'True' : 'False'}
            </button>
          ))}
        </div>
      )}

      {question.kind === 'builder' && (
        // Keyed by id so each question starts with a fresh, freshly-scrambled board.
        <VerseBuilderBoard key={question.id} question={question} answered={answered} onSubmit={submit} />
      )}

      {question.kind === 'type' && (
        <TypedBoard key={question.id} question={question} answered={answered} onSubmit={submit} />
      )}

      {answered && (
        <>
          <div className="h-44" aria-hidden="true" />
          <FeedbackSheet kind={gotItRight ? 'correct' : 'incorrect'} title={gotItRight ? 'Nice work!' : 'Not quite'}>
            {!gotItRight && (
              <div className="mt-1 text-sm font-bold text-[#7a1f15]">The answer was “{correctLabel}”</div>
            )}
            {question.explanation && <div className="mt-1 text-base font-bold text-ash-200">{question.explanation}</div>}
            {question.reference && <div className="mt-1 text-xs font-black text-ember-400">{question.reference}</div>}
            <button type="button" onClick={next} className="btn-primary mt-3 inline-flex items-center gap-2 px-6 py-2.5 font-display text-base font-bold">
              {index + 1 >= total ? 'See results' : 'Continue'} <Kbd>Enter</Kbd>
            </button>
          </FeedbackSheet>
        </>
      )}
    </div>
  );
};

export default QuizPlayer;
