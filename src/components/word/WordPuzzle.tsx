import PipIcon from '../ui/PipIcon';
import { finishTask, resetTime } from '../../utils/journey';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete, Share2, Snowflake } from 'lucide-react';
import { loadBible, type BibleData } from '../../utils/bible';
import { MAX_GUESSES, WORD_LEN, WORD_STORAGE_KEY, answerFor, buildWordLists, gridText, puzzleNumber, scoreGuess, verseFor, type TileState } from '../../utils/dailyWord';
import { utcDayKey, type ActivityResult } from '../../utils/userStats';
import { shareResult } from '../../utils/shareResult';
import { Card, Kbd, Page, PageTitle, P, fredoka } from '../ui/Pippin';

interface Saved { day: string; guesses: string[]; recorded: boolean }
const KEY = WORD_STORAGE_KEY;

const loadSaved = (day: string): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as Saved | null;
    if (s && s.day === day && Array.isArray(s.guesses)) return s;
  } catch { /* fall through */ }
  return { day, guesses: [], recorded: false };
};
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

const TILE: Record<TileState, { bg: string; edge: string; color: string }> = {
  correct: { bg: P.leaf, edge: P.leafEdge, color: P.leafInk },
  present: { bg: P.honey, edge: P.honeyEdge, color: '#3A2A00' },
  absent: { bg: '#D5DDD2', edge: '#B9C4B6', color: '#3C4A40' },
};
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

interface Props {
  onBack: () => void;
  /** Called once when the puzzle ends. Members get their streak updated; guests get null. */
  onRecord: (win: boolean) => Promise<ActivityResult | null>;
}

const WordPuzzle: React.FC<Props> = ({ onBack, onRecord }) => {
  const day = useMemo(() => utcDayKey(), []);
  const [data, setData] = useState<BibleData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState<Saved>(() => loadSaved(day));
  const [current, setCurrent] = useState('');
  const [notice, setNotice] = useState('');
  const [shareMsg, setShareMsg] = useState('');
  const [result, setResult] = useState<ActivityResult | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);

  useEffect(() => { loadBible().then(setData).catch((e) => setLoadError(String(e?.message || e))); }, []);

  const lists = useMemo(() => (data ? buildWordLists(data) : null), [data]);
  const answer = useMemo(() => (lists ? answerFor(day, lists) : ''), [lists, day]);
  const verse = useMemo(() => (data && answer ? verseFor(day, answer, data) : null), [data, answer, day]);

  const rows = useMemo(() => (answer ? saved.guesses.map((g) => scoreGuess(g, answer)) : []), [saved.guesses, answer]);
  const won = !!answer && saved.guesses[saved.guesses.length - 1] === answer;
  const lost = !won && saved.guesses.length >= MAX_GUESSES;
  const over = won || lost;
  const resultCard = useRef<HTMLElement>(null);
  useEffect(() => {
    if (over && lists) resultCard.current?.scrollIntoView({ block: 'nearest' });
  }, [over, lists]);
  const number = puzzleNumber(day);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 1800);
  }, []);

  const submit = useCallback(() => {
    if (!lists || over) return;
    if (current.length < WORD_LEN) { flash('Five letters'); return; }
    if (!lists.valid.has(current)) { flash('Not a word in the Bible'); return; }
    const next = { ...saved, guesses: [...saved.guesses, current] };
    setSaved(next);
    save(next);
    setCurrent('');
  }, [lists, over, current, saved, flash]);

  const type = useCallback((letter: string) => {
    if (over || !lists) return;
    setCurrent((c) => (c.length < WORD_LEN ? c + letter : c));
  }, [over, lists]);
  const erase = useCallback(() => setCurrent((c) => c.slice(0, -1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      if (e.key === 'Enter') { if (e.repeat) return; e.preventDefault(); submit(); }
      else if (e.key === 'Backspace') { e.preventDefault(); erase(); }
      else if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); type(e.key.toLowerCase()); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [submit, erase, type]);

  // Record the finished puzzle once, for the streak. Reloading a finished puzzle must not count it again.
  useEffect(() => {
    if (!over || saved.recorded) return;
    const next = { ...saved, recorded: true };
    setSaved(next);
    save(next);
    finishTask('word', saved.day);
    onRecord(won).then(setResult).catch(console.error);
  }, [over, saved, won, onRecord]);

  const letterState = useMemo(() => {
    const rank: Record<TileState, number> = { absent: 0, present: 1, correct: 2 };
    const m: Record<string, TileState> = {};
    saved.guesses.forEach((g, gi) => g.split('').forEach((ch, i) => {
      const s = rows[gi]?.[i];
      if (s && (!m[ch] || rank[s] > rank[m[ch]])) m[ch] = s;
    }));
    return m;
  }, [saved.guesses, rows]);

  const share = async () => {
    const head = `pippin Word #${number} ${won ? saved.guesses.length : 'X'}/${MAX_GUESSES}`;
    const streak = result ? `\nStreak ${result.streak}` : '';
    const r = await shareResult(`${head}\n${gridText(rows)}${streak}\n${window.location.origin}`);
    setShareMsg(r === 'copied' ? 'Copied. Paste it anywhere.' : r === 'failed' ? 'Could not share from here.' : '');
    if (r === 'copied') window.setTimeout(() => setShareMsg(''), 2500);
  };

  const cell = (i: number, j: number) => {
    const guess = saved.guesses[i];
    if (guess) {
      const t = TILE[rows[i]?.[j] || 'absent'];
      return { ch: guess[j], style: { background: t.bg, borderColor: t.edge, color: t.color } as React.CSSProperties };
    }
    if (i === saved.guesses.length && !over) {
      const ch = current[j] || '';
      return { ch, style: { background: '#fff', borderColor: ch ? P.muted : P.line, color: P.ink } as React.CSSProperties };
    }
    return { ch: '', style: { background: '#fff', borderColor: P.line, color: P.ink } as React.CSSProperties };
  };

  return (
    <Page onBack={onBack} backLabel="Back to the path" width="max-w-xl">
      <PageTitle kicker={`Word #${number}`} title="Word of the day">
        One word from the Bible, five letters, six tries. The same word for everyone today.
      </PageTitle>

      {loadError && <p className="mt-6" style={{ fontWeight: 800, color: P.apple }}>{loadError}</p>}
      {!lists && !loadError && <p className="mt-6" style={{ fontWeight: 700, color: P.muted }}>Opening the Bible…</p>}

      {lists && (
        <>
          <div className="relative mt-5 flex h-9 items-center justify-center" aria-live="polite">
            {notice && <span className="rounded-xl px-4 py-1.5" style={{ ...fredoka, background: P.ink, color: '#fff', fontWeight: 600, fontSize: 15 }}>{notice}</span>}
          </div>

          <div className="mx-auto mt-1 flex w-full max-w-[330px] flex-col gap-2" role="grid" aria-label="Guesses">
            {Array.from({ length: over ? saved.guesses.length : MAX_GUESSES }, (_, i) => (
              <div key={i} className="grid grid-cols-5 gap-2" role="row">
                {Array.from({ length: WORD_LEN }, (_, j) => {
                  const c = cell(i, j);
                  return (
                    <div key={j} role="gridcell" className="flex aspect-square items-center justify-center rounded-xl border-2 border-b-4 uppercase" style={{ ...fredoka, fontWeight: 700, fontSize: 28, ...c.style }}>
                      {c.ch}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {!over && (
            <div className="mx-auto mt-6 flex w-full max-w-[460px] flex-col gap-2">
              {ROWS.map((row, ri) => (
                <div key={row} className="flex justify-center gap-1.5">
                  {ri === 2 && (
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit} className="rounded-lg border-2 border-b-4 px-3" style={{ ...fredoka, height: 48, borderColor: P.leafEdge, background: P.leaf, color: P.leafInk, fontWeight: 700, fontSize: 14 }}>Enter</button>
                  )}
                  {row.split('').map((ch) => {
                    const st = letterState[ch];
                    const t = st ? TILE[st] : null;
                    return (
                      <button key={ch} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => type(ch)} aria-label={ch} className="rounded-lg border-2 border-b-4 uppercase" style={{ ...fredoka, height: 48, minWidth: 0, flex: '1 1 0', maxWidth: 42, fontWeight: 700, fontSize: 16, background: t?.bg || '#fff', borderColor: t?.edge || P.line, color: t?.color || P.ink }}>{ch}</button>
                    );
                  })}
                  {ri === 2 && (
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={erase} aria-label="Delete" className="flex items-center justify-center rounded-lg border-2 border-b-4 px-3" style={{ height: 48, borderColor: P.line, background: '#fff', color: P.muted }}><Delete size={18} /></button>
                  )}
                </div>
              ))}
              <div className="mt-1 text-center" style={{ fontWeight: 700, fontSize: 13, color: P.muted }}>Type, then press <Kbd>Enter</Kbd></div>
            </div>
          )}

          {over && (
            <section ref={resultCard} aria-label="Word result" className="mt-6 scroll-mb-5">
              <Card tone={won ? 'garden' : 'white'} className="pip-rise px-4 pb-5 pt-3 text-center sm:px-7">
                <img src={won ? '/pip/companion/celebration.webp' : '/pip/companion/puzzled.webp'}
                  alt="" className="mx-auto h-40 w-full object-contain sm:h-48" />
                <h2 className="mt-1 text-3xl font-bold" style={{ ...fredoka, color: won ? '#197747' : P.ink }}>
                  {won ? (saved.guesses.length === 1 ? 'First try!' : `Got it in ${saved.guesses.length}`) : <>The word was <span className="uppercase" style={{ color: P.leafEdge }}>{answer}</span></>}
                </h2>
                {verse && (
                  <p className="mx-auto mt-3 max-w-md text-balance" style={{ fontFamily: 'Nunito, sans-serif', fontWeight: 700, fontSize: 17, lineHeight: 1.5 }}>
                    “{verse.text}” <span className="mt-1 block" style={{ fontWeight: 800, fontSize: 14, color: won ? '#197747' : P.skyInk }}>{verse.reference}</span>
                  </p>
                )}
                {result && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1" style={{ fontWeight: 800, fontSize: 15 }}>
                    <span className="inline-flex items-center gap-1.5"><PipIcon name="flame" size={20} /> {result.streak} day streak</span>
                    {result.earnedFreeze && <span className="inline-flex items-center gap-1.5"><Snowflake size={17} /> You earned a streak freeze</span>}
                    {result.usedFreeze && <span className="inline-flex items-center gap-1.5"><Snowflake size={17} /> A freeze kept your streak alive</span>}
                  </div>
                )}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button type="button" onClick={share} className="btn-primary inline-flex w-full items-center justify-center sm:w-auto gap-2 rounded-2xl px-5 py-2.5 text-base font-bold" style={fredoka}><Share2 size={17} /> Share result</button>
                  <button type="button" onClick={onBack} className="btn-secondary w-full rounded-2xl sm:w-auto px-5 py-2.5 text-base font-bold" style={fredoka}>Back to the path</button>
                  {shareMsg && <span role="status" className="w-full" style={{ fontWeight: 800, fontSize: 14 }}>{shareMsg}</span>}
                </div>
                <div className="mt-3" style={{ fontWeight: 700, fontSize: 13, opacity: 0.75 }}>Come back at {resetTime(day)} for a new word and verse.</div>
              </Card>
            </section>
          )}
        </>
      )}
    </Page>
  );
};

export default WordPuzzle;
