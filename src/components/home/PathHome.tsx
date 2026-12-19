import PipIcon from '../ui/PipIcon';
import PipScene from '../ui/PipScene';
import { PippinMark } from '../ui/AppShell';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Snowflake, RefreshCw, ChevronRight, Coffee, Crown, Trophy, Layers, LogIn, LogOut, Play, Search, Sprout, UserRound, X } from 'lucide-react';
import { PATH_UNITS, type PathStepSource } from '../../data/pathUnits';
import { fetchTopScores, dailyBoardId, type LeaderboardEntry } from '../../utils/leaderboard';
import { flowersEarned, historyForDevice, todayKey, resetTime } from '../../utils/journey';
import Journey from './Journey';
import { avatarSrc } from '../../data/avatars';
import type { UserProfile } from '../../utils/userProfile';
import type { AuthTab } from '../main-menu/AuthModal';
import { wordDoneToday } from '../../utils/dailyWord';
import { dueReviewIds, loadPathProgress, loadPathUnit, savePathUnit, type PathMode, type PathProgress } from '../../utils/pathProgress';
import { Bud, Bush, Flower, GroveTree, Mound, Sprout as SproutArt, Tree, Tuft, type GrowthStage } from './GardenArt';

/**
 * Pippin home: a garden path through one unit of the Bible, a left nav, and a right rail.
 * Design source: board 1 of the roadmap canvas, rules 11 to 14 in PIPPIN-DESIGN.md.
 */

type LibraryMode = 'old_testament' | 'gospels' | 'new_testament' | 'alpha_omega';

interface PathHomeProps {
  isMember: boolean;
  profile: UserProfile | null;
  streak: number;
  /** Streak freezes in hand (members only). */
  freezes: number;
  versesRefined: number;
  onStartStep: (source: PathStepSource, mode: PathMode) => void;
  onSelectLibrary: (mode: LibraryMode) => void;
  onOpenLive: () => void;
  onOpenDaily: () => void;
  onOpenWord: () => void;
  onOpenReview: () => void;
  onOpenFurnace: () => void;
  /** `unitId` opens that unit's trivia; no id opens the set picker. */
  onOpenTrivia: (unitId?: string) => void;
  onOpenProfile: () => void;
  onOpenAuth: (tab?: AuthTab) => void;
  onLogout: () => Promise<void>;
}

const C = {
  ink: '#2E3A31',
  muted: '#5B695F',
  line: '#E3EADF',
  leaf: '#3DBE6B',
  leafEdge: '#25994F',
  leafInk: '#0F2E1B',
  leafTint: '#E9F8EE',
  honey: '#FFC93C',
  honeyEdge: '#E0A21A',
  sky: '#1E8FCB',
  skyTint: '#CFEDFB',
  skyInk: '#0F6F9E',
  skyBright: '#8DD3F2',
  plum: '#7B5CE0',
  apple: '#C93A30',
};

const MODES: { id: PathMode; name: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'blanks', name: 'Fill the Blank', sub: 'Pick the missing words of the verse', icon: <BookOpen size={24} color={C.leafEdge} strokeWidth={2.4} /> },
  { id: 'builder', name: 'Verse Builder', sub: 'Put the words back in order', icon: <Layers size={24} color={C.sky} strokeWidth={2.4} /> },
  { id: 'guess_verse', name: 'Name the Reference', sub: 'Say where the verse is from', icon: <Search size={24} color={C.plum} strokeWidth={2.4} /> },
];

type StepState = 'done' | 'current' | 'ahead';

const growthFor = (done: number, total: number): GrowthStage =>
  done === 0 ? 'seed' : done >= total ? 'fruiting' : done * 2 >= total ? 'tree' : 'sapling';

const PathHome: React.FC<PathHomeProps> = ({
  isMember, profile, streak, freezes, versesRefined,
  onStartStep, onSelectLibrary, onOpenLive, onOpenDaily, onOpenWord, onOpenReview, onOpenFurnace, onOpenTrivia, onOpenProfile, onOpenAuth, onLogout,
}) => {
  const [progress] = useState<PathProgress>(() => loadPathProgress());
  const isDone = (id: string) => (progress[id]?.runs || 0) > 0;

  // The unit on the path: the one the player last picked, else the first with an unfinished step.
  const [unitId, setUnitId] = useState<string>(() => {
    const saved = loadPathUnit();
    if (saved && PATH_UNITS.some((u) => u.id === saved)) return saved;
    const done = loadPathProgress();
    const firstOpen = PATH_UNITS.find((u) => u.steps.some((c) => !(done[c.id]?.runs > 0)));
    return (firstOpen || PATH_UNITS[0]).id;
  });
  const unitIndex = Math.max(0, PATH_UNITS.findIndex((u) => u.id === unitId));
  const unit = PATH_UNITS[unitIndex];
  const steps = unit.steps;
  const currentIdx = steps.findIndex((c) => !isDone(c.id));
  const stateOf = (i: number): StepState => (isDone(steps[i].id) ? 'done' : i === currentIdx ? 'current' : 'ahead');

  const [selId, setSelId] = useState<string>('');
  const sel = steps.find((c) => c.id === selId) || steps[currentIdx === -1 ? 0 : currentIdx];
  const [modeIdx, setModeIdx] = useState(0);
  const [panel, setPanel] = useState<null | 'how' | 'credits' | 'units' | 'grove'>(null);

  useEffect(() => { setSelId(''); setModeIdx(0); }, [unit.id]);

  const start = (mode: PathMode) => { if (sel) onStartStep(sel.source, mode); };

  // Keyboard: 1/2/3 start a mode, Up/Down move the highlight, Enter starts the highlighted one.
  useEffect(() => {
    if (panel) {
      const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
      window.addEventListener('keydown', onEsc);
      return () => window.removeEventListener('keydown', onEsc);
    }
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setModeIdx((i) => (i + 1) % MODES.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setModeIdx((i) => (i + MODES.length - 1) % MODES.length); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') { e.preventDefault(); start(MODES[Number(e.key) - 1].id); }
      else if (e.key === 'Enter' && !(t && (t.tagName === 'BUTTON' || t.tagName === 'A'))) { e.preventDefault(); start(MODES[modeIdx].id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Path width: the stage is drawn at up to 560px and shrinks on phones.
  const stageRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(300, Math.min(560, Math.round(el.clientWidth)))));
    ro.observe(el);
    setW(Math.max(300, Math.min(560, Math.round(el.clientWidth))));
    return () => ro.disconnect();
  }, []);
  const small = W < 480;
  const k = small ? 0.62 : 1;
  const rowH = small ? 132 : 150;
  const nodeS = small ? 58 : 76;
  const cxL = Math.round(W * (small ? 0.27 : 0.27));
  const cxR = W - cxL;
  const cxOf = (i: number) => (i % 2 === 0 ? cxL : cxR);

  // Per-unit growth for the Grove card.
  const unitStats = PATH_UNITS.map((u) => ({ id: u.id, title: u.title, done: u.steps.filter((c) => isDone(c.id)).length, total: u.steps.length }));
  const totalDone = unitStats.reduce((n, u) => n + u.done, 0);
  const totalSteps = unitStats.reduce((n, u) => n + u.total, 0);

  const [day, setDay] = useState(() => todayKey());
  useEffect(() => {
    const refresh = () => setDay(todayKey());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  // Today's daily board, for the race card. Falls back to plain copy if the board can't be read.
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  useEffect(() => {
    let off = false;
    setBoard(null);
    fetchTopScores(dailyBoardId(day), 3).then((r) => { if (!off) setBoard(r); }).catch(() => { if (!off) setBoard([]); });
    return () => { off = true; };
  }, [day]);

  const blooms = flowersEarned(historyForDevice());
  const wordDone = wordDoneToday(day);
  const dueCount = dueReviewIds(Date.now(), progress).length;
  const completedCount = Object.values(progress).filter((p) => (p.runs || 0) > 0).length;

  const nav = [
    { id: 'learn', label: 'LEARN', icon: <PipIcon name="learn" />, active: true, on: () => {} },
    { id: 'live', label: 'LIVE CLASS', icon: <PipIcon name="live" />, on: onOpenLive },
    { id: 'daily', label: 'DAILY', icon: <PipIcon name="daily" />, on: onOpenDaily },
    { id: 'word', label: 'WORD', icon: <PipIcon name="word" />, on: onOpenWord },
    { id: 'trivia', label: 'TRIVIA', icon: <PipIcon name="trivia" />, on: () => onOpenTrivia() },
    { id: 'furnace', label: 'SPROUT SPRINT', icon: <PipIcon name="furnace" />, on: onOpenFurnace },
    { id: 'quizzes', label: 'MY QUIZZES', icon: <PipIcon name="quizzes" />, on: onOpenProfile },
    { id: 'profile', label: 'PROFILE', icon: <PipIcon name="profile" />, on: onOpenProfile },
  ];

  const fredoka: React.CSSProperties = { fontFamily: 'Fredoka, sans-serif' };

  const renderRow = (i: number) => {
    const ch = steps[i];
    const st = stateOf(i);
    const left = i % 2 === 0;
    const cx = cxOf(i);
    const box = st === 'current' ? nodeS + 20 : nodeS;
    const labelLeft = left ? cx + box / 2 + 14 : 10;
    const labelW = left ? W - labelLeft - 10 : cx - box / 2 - 14 - 10;
    const outerX = left ? Math.max(28, (cx - box / 2) / 2) : Math.min(W - 28, (W + cx + box / 2) / 2);
    const farX = left ? W - 22 : 22;
    const prevDone = i > 0 && stateOf(i - 1) === 'done';
    const nextDone = st === 'done';
    const isSel = sel?.id === ch.id;
    const mid = rowH / 2;
    const topHalf = `M${W / 2} 0 C${W / 2} ${rowH * 0.33} ${cx} ${rowH * 0.23} ${cx} ${mid}`;
    const botHalf = `M${cx} ${mid} C${cx} ${rowH * 0.77} ${W / 2} ${rowH * 0.67} ${W / 2} ${rowH}`;
    const seg = (d: string, solid: boolean) => (
      <path d={d} stroke={solid ? C.leaf : '#BFA878'} strokeWidth={solid ? 10 : 10} strokeLinecap="round" strokeDasharray={solid ? undefined : '1 22'} fill="none" />
    );
    const sand = (d: string) => <path d={d} stroke="#EDE0BE" strokeWidth={44 * (small ? 0.8 : 1)} strokeLinecap="round" fill="none" />;
    const status = st === 'done' ? 'DONE · TAP TO PRACTISE AGAIN' : st === 'current' ? 'NEXT UP' : 'NOT STARTED';

    return (
      <div key={ch.id} style={{ position: 'relative', height: rowH }}>
        <svg width={W} height={rowH} viewBox={`0 0 ${W} ${rowH}`} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
          {i > 0 && sand(topHalf)}
          {i < steps.length - 1 && sand(botHalf)}
          {i > 0 && seg(topHalf, prevDone)}
          {i < steps.length - 1 && seg(botHalf, nextDone)}
          {st === 'done' && (
            <>
              <Tree x={outerX} y={rowH * 0.72} s={0.8 * (small ? 0.75 : 1)} />
              <Flower x={outerX + (left ? 26 : -26) * k} y={rowH * 0.86} s={0.9 * k} color="#FF9F2E" />
              <Flower x={outerX + (left ? -22 : 22) * k} y={rowH * 0.9} s={0.85 * k} color="#7B5CE0" />
              <Bush x={farX} y={rowH * 0.95} s={0.5 * (small ? 0.8 : 1)} berries />
            </>
          )}
          {st === 'current' && (
            <>
              <g className="pip-bob"><image style={{ clipPath: "inset(0 round 24%)", transformBox: "fill-box" }} href="/pip/plum_happy.webp" x={outerX - 22 * k} y={rowH * 0.12} width={44 * k} height={44 * k} /></g>
              <g className="pip-sway"><SproutArt x={farX} y={rowH * 0.8} s={0.7 * k} /></g>
              <g className="pip-sway" style={{ animationDelay: '-1.4s' }}><Bud x={farX - 26 * k} y={rowH * 0.86} s={0.9 * k} /></g>
            </>
          )}
          {st === 'ahead' && (
            <>
              <Mound x={outerX} y={rowH * 0.8} s={0.85 * (small ? 0.8 : 1)} />
              <Tuft x={farX} y={rowH * 0.9} />
            </>
          )}
        </svg>

        <button
          type="button"
          onClick={() => {
            // The big play button: the step is already selected (its card is open), so a second click starts it.
            if (isSel) onStartStep(ch.source, MODES[modeIdx].id);
            else { setSelId(ch.id); setModeIdx(0); }
          }}
          aria-label={`${ch.title}, ${ch.ref}. ${st === 'done' ? 'Done' : st === 'current' ? 'Next up' : 'Not started'}.`}
          aria-pressed={isSel}
          className={`absolute flex items-center justify-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-[#8DD3F2] ${st === 'current' ? 'pip-float' : ''}`}
          style={{
            left: cx - box / 2, top: mid - box / 2, width: box, height: box,
            background: st === 'done' ? C.leaf : st === 'current' ? C.honey : '#E8EDE6',
            borderBottom: `${st === 'current' ? 8 : 7}px solid ${st === 'done' ? C.leafEdge : st === 'current' ? C.honeyEdge : '#CBD5C8'}`,
            boxShadow: st === 'current' ? '0 0 0 8px #FFF1C7' : isSel ? `0 0 0 5px ${C.skyBright}` : undefined,
          }}
        >
          {st === 'done' && <Check size={nodeS * 0.47} strokeWidth={3.4} color={C.leafInk} />}
          {st === 'current' && <Play size={nodeS * 0.52} fill="#5A3E00" color="#5A3E00" />}
          {st === 'ahead' && <Sprout size={nodeS * 0.42} strokeWidth={2.6} color="#8A988D" />}
        </button>

        <div style={{ position: 'absolute', ...(left ? { left: labelLeft } : { right: W - (labelLeft + labelW) }), top: mid, transform: 'translateY(-50%)', maxWidth: labelW, textAlign: left ? 'left' : 'right', pointerEvents: 'none', background: 'rgba(241,249,236,.94)', borderRadius: 14, padding: '4px 8px' }}>
          <div style={{ ...fredoka, fontWeight: 700, fontSize: small ? 18 : (st === 'current' ? 24 : 22), lineHeight: 1.15, color: st === 'ahead' ? '#6E7C71' : C.ink }}>{ch.title}</div>
          <div style={{ marginTop: 5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, justifyContent: left ? 'flex-start' : 'flex-end' }}>
            <span style={{ padding: '1px 9px', borderRadius: 99, background: C.skyTint, border: `2px solid ${C.skyBright}`, fontWeight: 800, fontSize: 13, color: C.skyInk }}>{ch.ref}</span>
            <span style={{ fontWeight: 700, fontSize: small ? 13 : 15, color: C.muted }}>{ch.desc}</span>
          </div>
          {st === 'current' ? (
            <div style={{ marginTop: 6, display: 'inline-block', padding: '3px 12px', borderRadius: 99, background: C.honey, borderBottom: `3px solid ${C.honeyEdge}`, fontWeight: 900, fontSize: small ? 12 : 14, letterSpacing: '.08em', color: '#3A2A00' }}>{status}</div>
          ) : (
            <div style={{ marginTop: 5, fontWeight: 800, fontSize: small ? 11 : 13, letterSpacing: '.04em', color: st === 'done' ? C.leafEdge : '#6E7C71' }}>{status}</div>
          )}
        </div>
      </div>
    );
  };

  const practiceCard = sel && (
    <div key={`practice-${sel.id}`} className="pip-rise relative z-10 mx-3 mt-5 rounded-[20px] border-2 bg-white p-4" style={{ borderColor: C.line, borderBottomWidth: 5 }}>
      <div style={{ ...fredoka, fontWeight: 700, fontSize: 19, color: C.ink }}>Practise {sel.source.kind === 'book' ? sel.title : sel.ref}</div>
      <div className="mt-2 flex flex-col gap-2">
        {MODES.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => start(m.id)}
            onMouseEnter={() => setModeIdx(i)}
            className="flex items-center gap-3 rounded-[14px] border-2 px-3.5 py-2.5 text-left outline-none focus-visible:ring-4 focus-visible:ring-[#8DD3F2]"
            style={{ borderColor: i === modeIdx ? C.leaf : C.line, borderBottomWidth: 4, background: i === modeIdx ? '#F2FBF5' : '#fff' }}
          >
            {m.icon}
            <span className="min-w-0 flex-1">
              <span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 17, color: C.ink }}>{m.name}</span>
              <span className="block" style={{ fontWeight: 700, fontSize: 13, color: C.muted }}>{m.sub}</span>
            </span>
            <kbd className="hidden h-7 min-w-[28px] items-center justify-center rounded-lg border-2 border-b-4 bg-white px-1.5 text-[13px] font-extrabold sm:inline-flex" style={{ borderColor: 'rgba(0,0,0,.2)', color: C.muted }}>{i + 1}</kbd>
          </button>
        ))}
      </div>
      <div className="mt-2.5" style={{ fontWeight: 700, fontSize: 13, color: C.muted }}>A short run of a few questions. You pick a level next.</div>
      <button
        type="button"
        onClick={() => start(MODES[modeIdx].id)}
        className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-2xl py-3 leading-none outline-none focus-visible:ring-4 focus-visible:ring-[#8DD3F2]"
        style={{ ...fredoka, background: C.leaf, borderBottom: `5px solid ${C.leafEdge}`, fontWeight: 700, fontSize: 18, color: C.leafInk }}
      >
        Start <kbd className="hidden h-7 items-center rounded-lg border-2 border-b-4 bg-white/85 px-2 pt-[3px] text-[13px] font-bold leading-none sm:inline-flex" style={{ borderColor: 'rgba(0,0,0,.2)' }}>Enter</kbd>
      </button>
    </div>
  );

  const identity = isMember ? (
    <div className="flex items-center gap-1">
      <button type="button" onClick={onOpenProfile} className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 border-transparent px-2.5 py-2 hover:border-[#E3EADF]">
        {(() => {
          const src = avatarSrc(profile?.avatarId);
          return src ? <img src={src} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8EDE6]" style={{ color: C.muted }}><UserRound size={16} /></span>;
        })()}
        <span className="truncate" style={{ ...fredoka, fontWeight: 600, fontSize: 15, color: C.ink }}>{profile?.username?.trim() || 'Set username'}</span>
      </button>
      <button type="button" onClick={() => onLogout()} aria-label="Log out" className="rounded-xl p-2 hover:bg-[#E8EDE6]" style={{ color: C.muted }}><LogOut size={17} /></button>
    </div>
  ) : (
    <button type="button" onClick={() => onOpenAuth('login')} className="flex w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5" style={{ borderColor: C.line, borderBottomWidth: 4, ...fredoka, fontWeight: 600, fontSize: 15, color: C.ink }}>
      <LogIn size={17} /> Log in or sign up
    </button>
  );

  return (
    <div className="min-h-screen w-full bg-white" style={{ color: C.ink }}>
      <div className="mx-auto flex min-h-screen w-full max-w-[1280px]">
        {/* Left nav (md and up) */}
        <nav aria-label="Main" className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-1.5 border-r-2 px-4 py-6 md:flex" style={{ borderColor: C.line }}>
          <div className="flex items-center gap-2.5 px-2.5 pb-5">
            <PippinMark />
            <span style={{ ...fredoka, fontWeight: 700, fontSize: 28, color: C.leafEdge, letterSpacing: '-.01em' }}>pippin</span>
          </div>
          {nav.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={n.on}
              aria-current={n.active ? 'page' : undefined}
              className="flex items-center gap-3.5 rounded-2xl border-2 px-3.5 py-3 text-left"
              style={{ ...fredoka, fontWeight: 600, fontSize: 17, borderColor: n.active ? C.leaf : 'transparent', background: n.active ? C.leafTint : 'transparent', color: n.active ? '#1C7A3F' : C.muted }}
            >
              {n.icon}{n.label}
            </button>
          ))}
          <div className="mt-auto flex flex-col gap-2 pt-4">
            {identity}
            <div className="flex items-center justify-center gap-4 pt-1" style={{ fontWeight: 800, fontSize: 12, color: C.muted }}>
              <button type="button" onClick={() => setPanel('how')} className="hover:underline">How to play</button>
              <button type="button" onClick={() => setPanel('credits')} className="hover:underline">Credits</button>
            </div>
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
          <main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-8 md:pb-14 md:pt-6">
            {/* Phone top bar */}
            <div className="mb-3 flex items-center justify-between md:hidden">
              <span className="flex items-center gap-1.5" style={{ ...fredoka, fontWeight: 700, fontSize: 19, color: '#FF9F2E' }}><PipIcon name="flame" size={22} /><span className="sr-only">Day streak </span>{streak}</span>
              <span style={{ ...fredoka, fontWeight: 700, fontSize: 24, color: C.leafEdge }}>pippin</span>
              <span className="flex items-center gap-1.5" style={{ ...fredoka, fontWeight: 700, fontSize: 19, color: C.apple }}><PipIcon name="fruit" size={22} /><span className="sr-only">Verses planted </span>{versesRefined}</span>
            </div>

            <div className="mx-auto w-full max-w-[560px]">
              <Journey day={day} username={profile?.username} due={dueCount}
                passage={sel.source.kind === 'book' ? sel.title : sel.ref}
                onPractice={() => start(MODES[modeIdx].id)} onWord={onOpenWord}
                onReview={onOpenReview} onRace={onOpenDaily} onGrove={() => setPanel('grove')} />
              <div className="flex items-center gap-4 rounded-[20px] px-5 py-4" style={{ background: C.leaf, borderBottom: `5px solid ${C.leafEdge}`, color: C.leafInk }}>
                <div className="min-w-0 flex-1">
                  <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em' }}>{unit.testament.toUpperCase()} <span className="whitespace-nowrap">· UNIT {unitIndex + 1} OF {PATH_UNITS.length}</span></div>
                  <div style={{ ...fredoka, fontWeight: 700, fontSize: 26, lineHeight: 1.15 }}>{unit.title}</div>
                </div>
                <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                  <button type="button" onClick={() => onOpenTrivia(unit.id)} className="inline-flex items-center justify-center gap-1.5 rounded-[14px] border-2 bg-white px-3.5 py-2" style={{ ...fredoka, borderColor: C.leafEdge, borderBottomWidth: 5, fontWeight: 600, fontSize: 15 }}><PipIcon name="trivia" size={18} />Trivia</button>
                  <button type="button" onClick={() => setPanel('units')} className="rounded-[14px] border-2 bg-white px-3.5 py-2" style={{ ...fredoka, borderColor: C.leafEdge, borderBottomWidth: 5, fontWeight: 600, fontSize: 15 }}>All units</button>
                </div>
              </div>

              <div ref={stageRef} className="relative mt-6 w-full overflow-hidden rounded-[28px] border-2" style={{ background: '#F1F9EC', borderColor: '#DDEBD3' }}>
                <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none">
                  <rect x="0" y="0" width="100%" height="90" fill="#E1F3D8" opacity=".6" />
                </svg>
                <div className="relative" style={{ width: W, margin: '0 auto', paddingTop: 12, paddingBottom: 18 }}>
                  {steps.map((c, i) => (
                    <React.Fragment key={c.id}>
                      {renderRow(i)}
                      {sel?.id === c.id && practiceCard}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </main>

          {/* Right rail */}
          <aside className="flex w-full flex-col gap-4 px-4 pb-28 md:px-8 md:pb-14 lg:w-[340px] lg:shrink-0 lg:pb-14 lg:pl-2 lg:pr-6 lg:pt-6">
            <div className="hidden gap-2.5 md:flex">
              <div className="flex flex-1 items-center gap-2 rounded-2xl border-2 px-3 py-2.5" style={{ borderColor: C.line, borderBottomWidth: 4 }}>
                <PipIcon name="flame" size={26} />
                <div><div style={{ ...fredoka, fontWeight: 700, fontSize: 20, lineHeight: 1 }}>{streak}</div><div style={{ fontWeight: 700, fontSize: 12, color: C.muted }}>day streak</div></div>
                {freezes > 0 && <span className="ml-auto inline-flex items-center gap-1" title={`${freezes} streak ${freezes === 1 ? 'freeze' : 'freezes'}: covers one missed day`} style={{ fontWeight: 800, fontSize: 13, color: C.sky }}><Snowflake size={16} strokeWidth={2.6} />{freezes}</span>}
              </div>
              <div className="flex flex-1 items-center gap-2 rounded-2xl border-2 px-3 py-2.5" style={{ borderColor: C.line, borderBottomWidth: 4 }}>
                <PipIcon name="fruit" />
                <div><div style={{ ...fredoka, fontWeight: 700, fontSize: 20, lineHeight: 1 }}>{versesRefined}</div><div style={{ fontWeight: 700, fontSize: 12, color: C.muted }}>verses planted</div></div>
              </div>
            </div>

            <div className="rounded-[20px] border-2 p-4" style={{ borderColor: C.line, borderBottomWidth: 5 }}>
              <div style={{ ...fredoka, fontWeight: 700, fontSize: 20 }}>Today</div>
              <div className="mt-2.5 flex flex-col gap-2">
                <button type="button" onClick={onOpenWord} className="flex items-center gap-3 rounded-[14px] border-2 px-3.5 py-2.5 text-left" style={{ borderColor: wordDone ? C.line : C.leaf, borderBottomWidth: 4, background: wordDone ? '#fff' : '#F2FBF5' }}>
                  <PipIcon name="word" size={24} />
                  <span className="min-w-0 flex-1"><span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 17 }}>Word of the day</span><span className="block" style={{ fontWeight: 700, fontSize: 13, color: C.muted }}>{wordDone ? 'Done. New word at ' + resetTime(day) : 'Five letters, six tries'}</span></span>
                  {wordDone ? <Check size={20} strokeWidth={3.4} color={C.leafEdge} /> : <ChevronRight size={20} color={C.muted} />}
                </button>
                <button type="button" onClick={onOpenReview} disabled={dueCount === 0} className="flex items-center gap-3 rounded-[14px] border-2 px-3.5 py-2.5 text-left disabled:cursor-default" style={{ borderColor: dueCount ? C.honey : C.line, borderBottomWidth: 4, background: dueCount ? '#FFF8E3' : '#fff' }}>
                  <RefreshCw size={22} strokeWidth={2.4} color={C.honeyEdge} />
                  <span className="min-w-0 flex-1"><span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 17 }}>Wake your verses</span><span className="block" style={{ fontWeight: 700, fontSize: 13, color: C.muted }}>{dueCount ? `${dueCount} ${dueCount === 1 ? 'passage is' : 'passages are'} fading` : completedCount ? 'All fresh. Check back tomorrow' : 'Finish a step and it shows up here'}</span></span>
                  {dueCount > 0 && <ChevronRight size={20} color={C.muted} />}
                </button>
              </div>
            </div>

            <div className="rounded-[20px] border-2 p-4" style={{ borderColor: C.line, borderBottomWidth: 5 }}>
              <div className="flex items-baseline justify-between">
                <div style={{ ...fredoka, fontWeight: 700, fontSize: 20 }}>Your Grove</div>
                <button type="button" onClick={() => setPanel('grove')} style={{ fontWeight: 800, fontSize: 13, color: C.sky }}>VIEW ALL</button>
              </div>
              <div className="mt-2.5 flex items-end justify-between gap-0.5 rounded-[14px] px-2 pt-3" style={{ background: '#F4FAF1' }}>
                {unitStats.map((u) => (
                  <div key={u.id} title={`${u.title}: ${u.done} of ${u.total} steps`}>
                    <GroveTree stage={growthFor(u.done, u.total)} size={27} />
                  </div>
                ))}
              </div>
              <div className="mt-3" style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.4, color: C.muted }}>
                {totalDone === 0 ? `${PATH_UNITS.length} seeds, one for each unit. Finish a step to plant the first.` : `${totalDone} of ${totalSteps} steps finished. Each tree grows as its unit does.`}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[24px] px-6 py-7" style={{ background: '#2B2250', borderBottom: '6px solid #17113A', color: '#fff' }}>
              <div className="flex items-center gap-2" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.1em', color: C.honey }}>
                <Trophy size={16} strokeWidth={2.6} /> DAILY RACE
              </div>
              <div style={{ ...fredoka, fontWeight: 700, fontSize: 34, lineHeight: 1.08, margin: '12px 0 8px' }}>Can you take #1 today?</div>
              <div style={{ fontWeight: 700, fontSize: 13, letterSpacing: '.04em', color: '#A99BDD' }}>Resets at {resetTime(day)}</div>
              <div className="mt-5" style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.5, color: '#D8D0F5' }}>Ten questions, the same for every player. Faster correct answers score more. Beat the world.</div>
              <div className="mt-6 flex flex-col gap-2.5">
                {board && board.length > 0 ? board.map((e, i) => (
                  <div key={e.uid} className="flex items-center gap-3 rounded-xl px-4 py-2.5" style={{ background: i === 0 ? 'rgba(255,201,60,.18)' : 'rgba(255,255,255,.08)' }}>
                    {i === 0 ? <Crown size={17} color={C.honey} fill={C.honey} /> : <span style={{ width: 17, textAlign: 'center', fontWeight: 800, fontSize: 13, color: '#D8D0F5' }}>{i + 1}</span>}
                    <span className="min-w-0 flex-1 truncate" style={{ ...fredoka, fontWeight: 600, fontSize: 16 }}>{e.username}</span>
                    <span style={{ fontWeight: 800, fontSize: 15, color: i === 0 ? C.honey : '#fff' }}>{e.score}</span>
                  </div>
                )) : board ? (
                  <div className="rounded-xl px-4 py-3" style={{ background: 'rgba(255,255,255,.08)', fontWeight: 700, fontSize: 14, color: '#D8D0F5' }}>Set the pace with your first run.</div>
                ) : null}
              </div>
              <button type="button" onClick={onOpenDaily} className="mt-6 w-full rounded-[14px] py-3.5" style={{ ...fredoka, background: C.honey, borderBottom: `5px solid ${C.honeyEdge}`, fontWeight: 700, fontSize: 18, color: '#3A2A00' }}>
                {board && board.length > 0 ? 'Race for #1' : 'Start the race'}
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Bottom nav (phones) */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t-2 bg-white px-1.5 pb-3 pt-2 md:hidden" style={{ borderColor: C.line }}>
        {[nav[0], nav[1], nav[2], nav[3], { ...nav[nav.length - 1], label: 'ME' }].map((n) => (
          <button key={n.id} type="button" onClick={n.on} className="flex flex-1 flex-col items-center gap-0.5 rounded-[14px] border-2 py-1.5" style={{ fontWeight: 800, fontSize: 11, letterSpacing: '.06em', borderColor: n.active ? C.leaf : 'transparent', background: n.active ? C.leafTint : 'transparent', color: n.active ? '#1C7A3F' : C.muted }}>
            {n.icon}{n.label}
          </button>
        ))}
      </nav>

      {panel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40" onClick={() => setPanel(null)} />
          <div className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[24px] border-2 bg-white p-6" style={{ borderColor: C.line, borderBottomWidth: 6 }}>
            <button type="button" onClick={() => setPanel(null)} aria-label="Close" className="absolute right-4 top-4 rounded-xl p-1.5 hover:bg-[#E8EDE6]" style={{ color: C.muted }}><X size={20} /></button>

            {panel === 'grove' && (
              <div>
                <h2 style={fredoka} className="text-2xl font-bold">Your Grove</h2>
                <div className="relative mx-auto mt-3 max-w-[260px] overflow-hidden rounded-2xl">
                  <PipScene scene={blooms ? 'watering' : 'planting'} className="mx-auto w-full max-w-[300px]" />
                  <svg viewBox="0 0 360 36" aria-hidden="true" className="absolute bottom-[12%] w-full">
                  {Array.from({ length: Math.min(12, blooms) }, (_, i) => (
                    <Flower key={i} x={180 + (i % 2 ? -1 : 1) * (14 + Math.floor(i / 2) * 24)}
                      y={i % 3 === 0 ? 34 : 25} color={['#EC6085', '#8059D6', '#FFFFFF'][i % 3]} />
                  ))}
                  </svg>
                </div>
                <p className="my-3 text-sm font-bold">{blooms} weekly {blooms === 1 ? 'flower' : 'flowers'} on this device. Finish Word, practice, a review or a race on three different days in a week to grow one.</p>
                <div className="grid grid-cols-3 gap-2">
                  {unitStats.map(u => (
                    <button type="button" key={u.id} onClick={() => {
                      savePathUnit(u.id);
                      setUnitId(u.id);
                      setPanel(null);
                      window.scrollTo(0, 0);
                    }} className="flex flex-col items-center rounded-xl border-2 border-b-4 border-[#D7E9D0] bg-[#F4FAF1] p-1 hover:border-[#3DBE6B]">
                      <GroveTree stage={growthFor(u.done, u.total)} size={56} />
                      <span style={fredoka} className="text-sm font-bold">{u.title}</span>
                      <span className="mt-auto text-xs font-bold">{u.done}/{u.total}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-sm font-bold">Choose a seed to open its unit. Each new step grows the tree. Finish the unit to see fruit.</p>
              </div>
            )}

            {panel === 'units' && (
              <div>
                <div style={{ ...fredoka, fontWeight: 700, fontSize: 24 }}>Choose a unit</div>
                {(['Old Testament', 'New Testament'] as const).map((t) => (
                  <div key={t} className="mt-4">
                    <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: C.muted }}>{t.toUpperCase()}</div>
                    <div className="mt-2 flex flex-col gap-2">
                      {PATH_UNITS.map((a, i) => {
                        if (a.testament !== t) return null;
                        const u = unitStats[i];
                        const on = a.id === unit.id;
                        return (
                          <button key={a.id} type="button" onClick={() => { savePathUnit(a.id); setUnitId(a.id); setPanel(null); }} className="flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left" style={{ borderColor: on ? C.leaf : C.line, borderBottomWidth: 4, background: on ? '#F2FBF5' : '#fff' }}>
                            <GroveTree stage={growthFor(u.done, u.total)} size={34} />
                            <span className="min-w-0 flex-1">
                              <span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 17 }}>{a.title}</span>
                              <span className="block" style={{ fontWeight: 700, fontSize: 13, color: C.muted }}>{a.range} · {a.desc}</span>
                            </span>
                            <span style={{ fontWeight: 800, fontSize: 13, color: C.muted }}>{u.done}/{u.total}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="mt-5" style={{ ...fredoka, fontWeight: 700, fontSize: 18 }}>Mixed-draw libraries</div>
                <div className="mt-2 flex flex-col gap-2">
                  {([
                    ['old_testament', 'Old Testament Library', 'Law, wisdom, prophets, and foundational passages'],
                    ['gospels', 'The Gospels Library', 'Teachings, parables, prayer, and discipleship'],
                    ['new_testament', 'New Testament Library', 'Acts, letters, endurance, and church life'],
                    ['alpha_omega', 'Alpha and Omega Library', 'A mixed run from Genesis to Revelation'],
                  ] as [LibraryMode, string, string][]).map(([id, name, desc]) => (
                    <button key={id} type="button" onClick={() => { setPanel(null); onSelectLibrary(id); }} className="flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left" style={{ borderColor: C.line, borderBottomWidth: 4 }}>
                      <BookOpen size={22} color={C.sky} strokeWidth={2.4} />
                      <span className="min-w-0 flex-1">
                        <span className="block" style={{ ...fredoka, fontWeight: 600, fontSize: 16 }}>{name}</span>
                        <span className="block" style={{ fontWeight: 700, fontSize: 13, color: C.muted }}>{desc}</span>
                      </span>
                      <ChevronRight size={18} color={C.muted} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {panel === 'how' && (
              <div>
                <div style={{ ...fredoka, fontWeight: 700, fontSize: 24 }}>How to play</div>
                <div className="mt-3 space-y-3" style={{ fontWeight: 700, fontSize: 15, color: C.muted }}>
                  <p>Choose a library, answer what comes, and keep your streak alive. Member accounts unlock saved passages, playlists, and your own quizzes.</p>
                  <p>Tip: on the path, press 1, 2 or 3 to start a practice type, or Enter for the highlighted one.</p>
                </div>
              </div>
            )}

            {panel === 'credits' && (
              <div className="space-y-4" style={{ fontWeight: 700, fontSize: 15, color: C.muted }}>
                <div style={{ ...fredoka, fontWeight: 700, fontSize: 24, color: C.ink }}>Credits</div>
                <p>Refiner&apos;s Fire. Built with React and Firebase.</p>
                <a href="https://buymeacoffee.com/playrefinersfire" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-2xl px-5 py-3" style={{ ...fredoka, background: C.leaf, borderBottom: `5px solid ${C.leafEdge}`, fontWeight: 700, fontSize: 16, color: C.leafInk }}>
                  <Coffee size={17} /> Buy me a coffee
                </a>
                <p style={{ fontSize: 13 }}>If you enjoy the app, your support keeps it going. Thank you.</p>
                <div className="border-t-2 pt-3" style={{ borderColor: C.line, fontSize: 12, lineHeight: 1.5 }}>
                  Scripture quotations taken from the Holy Bible, New International Version®, NIV®. Copyright © 1973, 1978, 1984 by Biblica, Inc.™ Used by permission. All rights reserved worldwide.
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PathHome;
