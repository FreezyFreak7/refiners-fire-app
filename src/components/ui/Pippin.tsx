import React, { type ReactNode } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';

/** Pill progress bar: rounded track, flat leaf fill with a faint shine stripe. See PIPPIN-DESIGN.md. */
export function ProgressPill({ value, className = '' }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={`progress-track ${className}`}
    >
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * Bottom feedback sheet. Slides up after an answer: green for correct, red for a miss.
 * Children hold the detail (the right answer, an explanation) and the Continue button.
 */
export function FeedbackSheet({
  kind,
  title,
  children,
}: {
  kind: 'correct' | 'incorrect';
  title: string;
  children?: ReactNode;
}) {
  const ok = kind === 'correct';
  return (
    <div role="status" aria-live="polite" className={`feedback-sheet ${ok ? 'feedback-sheet-ok' : 'feedback-sheet-bad'}`}>
      <div className="mx-auto flex w-full max-w-3xl items-start gap-4 px-5 py-4 text-left">
        <div className={`feedback-icon ${ok ? 'feedback-icon-ok' : 'feedback-icon-bad'}`} aria-hidden="true">
          {ok ? <Check size={22} strokeWidth={3.5} /> : <X size={22} strokeWidth={3.5} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className={`font-display text-xl font-bold ${ok ? 'text-[#14532d]' : 'text-[#7a1f15]'}`}>{title}</div>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The Pippin palette, shared with the path home. */
export const P = {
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
  garden: '#F1F9EC',
} as const;

export const fredoka: React.CSSProperties = { fontFamily: 'Fredoka, sans-serif' };

/** Page title block used at the top of every non-home screen: small caps kicker, Fredoka title, optional blurb. */
export function PageTitle({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div>
      {kicker && <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.sky }}>{kicker.toUpperCase()}</div>}
      <h1 style={{ ...fredoka, fontWeight: 700, fontSize: 32, lineHeight: 1.1, color: P.ink }}>{title}</h1>
      {children && <p className="mt-1.5" style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.45, color: P.muted }}>{children}</p>}
    </div>
  );
}

/** Keyboard hint chip, as on the path home's Start button. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="hidden h-7 min-w-[28px] items-center justify-center rounded-lg border-2 border-b-4 bg-white/85 px-1.5 text-[13px] font-extrabold leading-none sm:inline-flex" style={{ borderColor: 'rgba(0,0,0,.2)', color: P.muted }}>{children}</kbd>
  );
}

/** Standard page frame for every screen inside the shell: back chip, then content in a centred column. */
export function Page({ onBack, backLabel = 'Back', width = 'max-w-3xl', children }: { onBack?: () => void; backLabel?: string; width?: string; children: ReactNode }) {
  return (
    <main className={`mx-auto flex min-h-screen w-full flex-col px-4 pb-16 pt-5 md:px-8 md:pt-6 ${width}`}>
      {onBack && (
        <div className="mb-4">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2" style={{ ...fredoka, borderColor: P.line, borderBottomWidth: 4, fontWeight: 600, fontSize: 15, color: P.muted }}>
            <ArrowLeft size={16} strokeWidth={2.6} /> {backLabel}
          </button>
        </div>
      )}
      {children}
    </main>
  );
}

/** The path home's card: white, 2px line, 5px bottom edge. */
export function Card({ children, className = '', tone = 'white' }: { children: ReactNode; className?: string; tone?: 'white' | 'leaf' | 'plum' | 'garden' }) {
  const t = {
    white: { background: '#fff', borderColor: P.line, color: P.ink },
    garden: { background: P.garden, borderColor: '#DDEBD3', color: P.ink },
    leaf: { background: P.leaf, borderColor: P.leafEdge, color: P.leafInk },
    plum: { background: '#2B2250', borderColor: '#17113A', color: '#fff' },
  }[tone];
  return <div className={`rounded-[20px] border-2 border-b-[5px] ${className}`} style={t}>{children}</div>;
}
