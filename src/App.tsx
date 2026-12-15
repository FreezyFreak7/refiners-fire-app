import React, { useEffect, useRef, useState } from 'react';
import { signInAnonymously, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithCredential, linkWithPopup, type AuthError } from 'firebase/auth';
import RevelationGame from './components/revelation-game/index';
import MemoryGame from './components/memory-game/GameifiedMemoryGame';
import PathHome from './components/home/PathHome';
import type { PathMode } from './utils/pathProgress';
import AuthModal from './components/main-menu/AuthModal';
import AppShell, { type NavId } from './components/ui/AppShell';
import LaunchAnimation from './components/main-menu/LaunchAnimation';
import ProfilePage from './components/profile/ProfilePage';
import QuizPlayScreen from './components/profile/QuizPlayScreen';
import DailyChallenge from './components/daily/DailyChallenge';
import FurnaceGame from './components/daily/FurnaceGame';
import TriviaGame from './components/trivia/TriviaGame';
import WordPuzzle from './components/word/WordPuzzle';
import ReviewGame from './components/review/ReviewGame';
import { auth } from './utils/firebase';
import { subscribeUserProfile, type UserProfile } from './utils/userProfile';
import { liveStreak, recordActivity, subscribeUserStats, type UserStats } from './utils/userStats';
import { fetchSharedQuiz } from './utils/sharedQuiz';
import type { Quiz } from './utils/quiz';

const App: React.FC = () => {
  // A ?room=CODE link drops the player straight into the join form for that live room.
  const [sharedRoomCode, setSharedRoomCode] = useState(() => {
    const c = new URLSearchParams(window.location.search).get('room') || '';
    return /^[A-Za-z0-9]{4}$/.test(c) ? c.toUpperCase() : '';
  });
  const [mode, setMode] = useState<'old_testament' | 'gospels' | 'new_testament' | 'revelation' | 'alpha_omega' | 'live_group' | 'profile' | 'daily' | 'word' | 'review' | 'furnace' | 'trivia' | null>(sharedRoomCode ? 'live_group' : null);

  // Set when a passage is opened from the path home: the solo game then starts at its level picker.
  const [pathStart, setPathStart] = useState<{ chapterId: string; mode: PathMode } | null>(null);
  const [pathBook, setPathBook] = useState<{ libraryId: 'old_testament' | 'new_testament'; book: string; mode: PathMode } | null>(null);
  // Which trivia set to open: a PATH_UNITS id, null for the whole Bible, undefined to show the picker.
  const [triviaUnit, setTriviaUnit] = useState<string | null | undefined>(undefined);
  const [showLaunch, setShowLaunch] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  // A quiz being played on its own full-screen page — from the profile, or a shared link.
  const [playingQuiz, setPlayingQuiz] = useState<{ quiz: Quiz; byline?: string; fromProfile: boolean } | null>(null);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }

    const a = auth;

    const unsubscribe = onAuthStateChanged(a, (currentUser) => {
      if (currentUser) setUser(currentUser);
      else signInAnonymously(a).catch(console.error);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = async (email: string, password: string) => {
    if (!auth) throw new Error('Auth unavailable.');
    await signInWithEmailAndPassword(auth, email, password);
  };

  const handleRegister = async (email: string, password: string) => {
    if (!auth) throw new Error('Auth unavailable.');
    await createUserWithEmailAndPassword(auth, email, password);
  };

  const handleGoogleAuth = async () => {
    if (!auth) throw new Error('Auth unavailable.');
    const a = auth;
    const provider = new GoogleAuthProvider();
    const current = a.currentUser;

    // Everyone starts as an anonymous user, and live-session seats are keyed by uid, so we link
    // the Google account onto the existing one to keep that uid.
    if (current?.isAnonymous) {
      try {
        const linked = await linkWithPopup(current, provider);
        setUser(linked.user);
        return;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== 'auth/credential-already-in-use' && code !== 'auth/email-already-in-use') throw err;

        // Returning player: the Google account already exists, so linking fails — but the popup
        // we just showed already collected the credential. Reuse it rather than opening a second
        // popup, which browsers block because we are no longer inside the click's user gesture.
        const credential = GoogleAuthProvider.credentialFromError(err as AuthError);
        if (credential) {
          const result = await signInWithCredential(a, credential);
          setUser(result.user);
          return;
        }
      }
    }

    const result = await signInWithPopup(a, provider);
    setUser(result.user);
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const isMember = !!user && !user.isAnonymous;

  // Reservation rules block anonymous users from reading the profile, so only subscribe once the
  // user is a real member. Clearing in cleanup (rather than synchronously) means switching
  // accounts can't briefly show the previous user's name.
  useEffect(() => {
    if (!isMember || !user) return;
    const unsubProfile = subscribeUserProfile(user.uid, setProfile, console.error);
    const unsubStats = subscribeUserStats(user.uid, setStats, console.error);
    return () => {
      unsubProfile();
      unsubStats();
      setProfile(null);
      setStats(null);
    };
  }, [isMember, user]);

  // A ?quiz=<id> link opens that shared quiz on its own page. Needs auth (everyone is anon-signed
  // in on load), so it waits for `user`, and runs once.
  const sharedLoadedRef = useRef(false);
  useEffect(() => {
    if (!user || sharedLoadedRef.current) return;
    const shareId = new URLSearchParams(window.location.search).get('quiz');
    if (!shareId) return;
    sharedLoadedRef.current = true;
    fetchSharedQuiz(shareId)
      .then((shared) => {
        if (!shared) return;
        setPlayingQuiz({
          quiz: { id: shared.id, name: shared.name, questions: shared.questions, createdAt: null, updatedAt: null },
          byline: shared.ownerName,
          fromProfile: false,
        });
      })
      .catch(console.error);
  }, [user]);

  const exitQuiz = () => {
    const wasFromProfile = playingQuiz?.fromProfile;
    setPlayingQuiz(null);
    // Drop the ?quiz= param so a refresh doesn't reopen the shared quiz.
    if (window.location.search.includes('quiz=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setMode(wasFromProfile ? 'profile' : null);
  };

  // Word and review runs count toward the day streak for members; guests have no stored streak.
  const recordPlay = async (kind: 'word' | 'review', versesCorrect: number, score: number) =>
    isMember && user ? recordActivity(user.uid, { versesCorrect, mode: kind, score }) : null;

  const goNav = (id: NavId) => {
    if (id === 'learn') { setPathBook(null); setPathStart(null); setMode(null); }
    else if (id === 'live') setMode('live_group');
    else if (id === 'daily') setMode('daily');
    else if (id === 'word') setMode('word');
    else if (id === 'trivia') { setTriviaUnit(undefined); setMode('trivia'); }
    else if (id === 'furnace') setMode('furnace');
    else if (isMember) { setPlayingQuiz(null); setMode('profile'); }
    else { setAuthModalTab('register'); setAuthModalOpen(true); }
  };
  const activeNav: NavId =
    mode === 'live_group' ? 'live' : mode === 'daily' ? 'daily' : mode === 'word' ? 'word' : mode === 'review' ? 'learn' : mode === 'trivia' ? 'trivia' : mode === 'furnace' ? 'furnace' : mode === 'profile' ? 'profile' : 'learn';
  const shell = (active: NavId, children: React.ReactNode) => (
    <AppShell active={active} isMember={isMember} profile={profile} onNavigate={goNav} onOpenAuth={() => { setAuthModalTab('login'); setAuthModalOpen(true); }} onLogout={handleLogout}>
      {children}
    </AppShell>
  );

  if (showLaunch) {
    return <LaunchAnimation onComplete={() => setShowLaunch(false)} />;
  }

  if (playingQuiz) {
    return (
      shell('profile', <QuizPlayScreen quiz={playingQuiz.quiz} byline={playingQuiz.byline} onExit={exitQuiz} />)
    );
  }

  // Opens sign-in on top of a results screen instead of leaving it, so the finished run is still
  // there to post once the guest becomes a member.
  const openAuthOverResults = () => {
    setAuthModalTab('register');
    setAuthModalOpen(true);
  };

  const authModal = (
    <AuthModal
      isOpen={authModalOpen}
      initialTab={authModalTab}
      onClose={() => setAuthModalOpen(false)}
      onLogin={handleLogin}
      onRegister={handleRegister}
      onGoogle={handleGoogleAuth}
    />
  );

  if (!mode) {
    return (
      <>
        <PathHome
          isMember={isMember}
          profile={profile}
          streak={liveStreak(stats)}
          freezes={stats?.freezes ?? 0}
          versesRefined={stats?.versesRefined ?? 0}
          onStartStep={(source, m) => {
            if (source.kind === 'chapter') { setPathBook(null); setPathStart({ chapterId: source.chapterId, mode: m }); setMode('revelation'); }
            else { setPathStart(null); setPathBook({ libraryId: source.libraryId, book: source.book, mode: m }); setMode(source.libraryId); }
          }}
          onSelectLibrary={(m) => setMode(m)}
          onOpenLive={() => setMode('live_group')}
          onOpenDaily={() => setMode('daily')}
          onOpenWord={() => setMode('word')}
          onOpenReview={() => setMode('review')}
          onOpenFurnace={() => setMode('furnace')}
          onOpenTrivia={(unitId) => { setTriviaUnit(unitId); setMode('trivia'); }}
          onOpenAuth={(tab) => {
            setAuthModalTab(tab || 'login');
            setAuthModalOpen(true);
          }}
          onOpenProfile={() => {
            // Profiles are account-only, so a guest who taps Profile gets the sign-up prompt.
            if (isMember) setMode('profile');
            else {
              setAuthModalTab('register');
              setAuthModalOpen(true);
            }
          }}
          onLogout={handleLogout}
        />

        {authModal}
      </>
    );
  }

  return (
    shell(activeNav, <>
      {mode === 'profile' && isMember && user && (
        <ProfilePage
          user={user}
          onBack={() => setMode(null)}
          onPlayQuiz={(quiz) => setPlayingQuiz({ quiz, fromProfile: true })}
        />
      )}
      {mode === 'daily' && (
        <DailyChallenge
          user={user}
          isMember={isMember}
          profile={profile}
          onBack={() => setMode(null)}
          onOpenAuth={openAuthOverResults}
        />
      )}
      {mode === 'word' && <WordPuzzle onBack={() => setMode(null)} onRecord={(win) => recordPlay('word', win ? 1 : 0, win ? 1 : 0)} />}
      {mode === 'review' && <ReviewGame onBack={() => setMode(null)} onRecord={(correct) => recordPlay('review', correct, correct)} />}
      {mode === 'trivia' && <TriviaGame key={String(triviaUnit)} unitId={triviaUnit} onBack={() => setMode(null)} />}
      {mode === 'furnace' && (
        <FurnaceGame
          user={user}
          isMember={isMember}
          profile={profile}
          onBack={() => setMode(null)}
          onOpenAuth={openAuthOverResults}
        />
      )}
      {(mode === 'old_testament' || mode === 'gospels' || mode === 'new_testament' || mode === 'alpha_omega') && (
        <MemoryGame
          onBack={() => { setPathBook(null); setMode(null); }}
          isMember={isMember}
          initialSetId={mode}
          initialBook={pathBook?.libraryId === mode ? pathBook.book : undefined}
          initialMode={pathBook?.libraryId === mode ? (pathBook.mode === 'guess_verse' ? 'reference' : pathBook.mode) : undefined}
        />
      )}
      {(mode === 'revelation' || mode === 'live_group') && (
        <RevelationGame
          initialRoomCode={mode === 'live_group' ? sharedRoomCode : ''}
          onBack={() => {
            // Drop the ?room= param so a refresh doesn't reopen the invite.
            if (sharedRoomCode) { setSharedRoomCode(''); window.history.replaceState(null, '', window.location.pathname); }
            setPathStart(null);
            setMode(null);
          }}
          username={profile?.username || undefined}
          user={user}
          authLoading={authLoading}
          isMember={isMember}
          initialAppState={mode === 'live_group' ? 'lobby' : 'actSelect'}
          initialChapterId={mode === 'revelation' ? pathStart?.chapterId : undefined}
          initialMode={mode === 'revelation' ? pathStart?.mode : undefined}
        />
      )}
      {authModal}
    </>)
  );
};

export default App;