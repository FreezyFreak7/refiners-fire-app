import PipIcon from './PipIcon';
import React from 'react';
import { LogIn, LogOut, UserRound } from 'lucide-react';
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

const NAV: { id: NavId; label: string }[] = [
  { id: 'learn', label: 'LEARN' },
  { id: 'live', label: 'LIVE CLASS' },
  { id: 'daily', label: 'DAILY' },
  { id: 'word', label: 'WORD' },
  { id: 'trivia', label: 'TRIVIA' },
  { id: 'furnace', label: 'SPROUT SPRINT' },
  { id: 'quizzes', label: 'MY QUIZZES' },
  { id: 'profile', label: 'PROFILE' },
];

export const PippinMark: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <img src="/pip/sky-192.png" width={size} height={size} className="rounded-[23%]" alt="" />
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
                <PipIcon name={n.id} />{n.label}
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
