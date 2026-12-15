import React from 'react';
import { LogIn, LogOut, ListChecks, Lightbulb, Type, Sprout, Sun, User, UserRound, Users } from 'lucide-react';
import { avatarSrc } from '../../data/avatars';
import type { UserProfile } from '../../utils/userProfile';
import { P, fredoka } from './Pippin';

export type NavId = 'learn' | 'live' | 'daily' | 'word' | 'trivia' | 'furnace' | 'quizzes' | 'profile';

interface AppShellProps {
  active: NavId;
  isMember: boolean;
  profile: UserProfile | null;
  onNavigate: (id: NavId) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV: { id: NavId; label: string; icon: (c?: string) => React.ReactNode; color: string }[] = [
  { id: 'learn', label: 'LEARN', color: P.leafEdge, icon: (c) => <Sprout size={26} strokeWidth={2.4} color={c} /> },
  { id: 'live', label: 'LIVE CLASS', color: P.plum, icon: (c) => <Users size={26} strokeWidth={2.4} color={c} /> },
  { id: 'daily', label: 'DAILY', color: P.honeyEdge, icon: (c) => <Sun size={26} strokeWidth={2.4} color={c} /> },
  { id: 'word', label: 'WORD', color: P.leafEdge, icon: (c) => <Type size={26} strokeWidth={2.4} color={c} /> },
  { id: 'trivia', label: 'TRIVIA', color: P.sky, icon: (c) => <Lightbulb size={26} strokeWidth={2.4} color={c} /> },
  { id: 'furnace', label: 'SPROUT SPRINT', color: '#F07A1A', icon: (c) => <Sprout size={26} strokeWidth={2.4} color={c} /> },
  { id: 'quizzes', label: 'MY QUIZZES', color: P.sky, icon: (c) => <ListChecks size={26} strokeWidth={2.4} color={c} /> },
  { id: 'profile', label: 'PROFILE', color: P.apple, icon: (c) => <User size={26} strokeWidth={2.4} color={c} /> },
];

export const PippinMark: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
    <rect width="200" height="200" rx="44" fill={P.leaf} />
    <path d="M100 58 L100 86" stroke={P.leafEdge} strokeWidth="11" strokeLinecap="round" />
    <path d="M100 66C76 66 60 52 58 36 82 32 98 46 100 66Z" fill="#F4FAF1" />
    <path d="M100 62C124 58 140 42 140 26 116 24 100 42 100 62Z" fill="#fff" />
    <ellipse cx="100" cy="144" rx="72" ry="68" fill="#F0D9A8" />
    <ellipse cx="76" cy="138" rx="19" ry="23" fill="#fff" /><ellipse cx="124" cy="138" rx="19" ry="23" fill="#fff" />
    <circle cx="79" cy="142" r="10" fill="#2A231E" /><circle cx="127" cy="142" r="10" fill="#2A231E" />
    <path d="M86 176Q100 188 114 176" stroke="#2A231E" strokeWidth="5.5" strokeLinecap="round" fill="none" />
  </svg>
);

/**
 * The frame every screen except the path home sits in: the same left nav as the home on md and up,
 * and a slim wordmark bar on phones (no bottom nav, so it never fights a feedback sheet).
 */
const AppShell: React.FC<AppShellProps> = ({ active, isMember, profile, onNavigate, onOpenAuth, onLogout, children }) => {
  const src = avatarSrc(profile?.avatarId);
  return (
    <div className="has-side min-h-screen w-full bg-white" style={{ color: P.ink }}>
      <div className="mx-auto flex min-h-screen w-full max-w-[1280px]">
        <nav aria-label="Main" className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-1.5 border-r-2 px-4 py-6 md:flex" style={{ borderColor: P.line }}>
          <button type="button" onClick={() => onNavigate('learn')} className="flex items-center gap-2.5 px-2.5 pb-5 text-left" aria-label="pippin, home">
            <PippinMark />
            <span style={{ ...fredoka, fontWeight: 700, fontSize: 28, color: P.leafEdge, letterSpacing: '-.01em' }}>pippin</span>
          </button>
          {NAV.map((n) => {
            const on = n.id === active;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onNavigate(n.id)}
                aria-current={on ? 'page' : undefined}
                className="flex items-center gap-3.5 rounded-2xl border-2 px-3.5 py-3 text-left"
                style={{ ...fredoka, fontWeight: 600, fontSize: 17, borderColor: on ? P.leaf : 'transparent', background: on ? P.leafTint : 'transparent', color: on ? '#1C7A3F' : P.muted }}
              >
                {n.icon(n.color)}{n.label}
              </button>
            );
          })}
          <div className="mt-auto flex flex-col gap-2 pt-4">
            {isMember ? (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => onNavigate('profile')} className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 border-transparent px-2.5 py-2 hover:border-[#E3EADF]">
                  {src ? <img src={src} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8EDE6]" style={{ color: P.muted }}><UserRound size={16} /></span>}
                  <span className="truncate" style={{ ...fredoka, fontWeight: 600, fontSize: 15, color: P.ink }}>{profile?.username?.trim() || 'Set username'}</span>
                </button>
                <button type="button" onClick={onLogout} aria-label="Log out" className="rounded-xl p-2 hover:bg-[#E8EDE6]" style={{ color: P.muted }}><LogOut size={17} /></button>
              </div>
            ) : (
              <button type="button" onClick={onOpenAuth} className="flex w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5" style={{ borderColor: P.line, borderBottomWidth: 4, ...fredoka, fontWeight: 600, fontSize: 15, color: P.ink }}>
                <LogIn size={17} /> Log in or sign up
              </button>
            )}
          </div>
        </nav>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-center gap-2 border-b-2 px-4 py-2.5 md:hidden" style={{ borderColor: P.line }}>
            <PippinMark size={28} />
            <span style={{ ...fredoka, fontWeight: 700, fontSize: 22, color: P.leafEdge }}>pippin</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

export default AppShell;
