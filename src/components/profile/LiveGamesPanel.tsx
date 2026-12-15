import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { fetchLiveGames, type LiveGameRecord } from '../../utils/liveGames';
import { Card, P, fredoka } from '../ui/Pippin';

/** The live-room games this member hosted, newest first. Shows nothing until they have hosted one. */
const LiveGamesPanel: React.FC<{ uid: string }> = ({ uid }) => {
  const [games, setGames] = useState<LiveGameRecord[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    fetchLiveGames(uid).then((g) => { if (!off) setGames(g); }).catch(() => { if (!off) setGames([]); });
    return () => { off = true; };
  }, [uid]);

  if (!games || games.length === 0) return null;

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2" style={{ ...fredoka, fontWeight: 700, fontSize: 20, color: P.ink }}><Users size={20} strokeWidth={2.4} color={P.plum} /> Live games you hosted</div>
      <div className="mt-3 flex flex-col gap-2">
        {games.map((g) => {
          const isOpen = open === g.id;
          return (
            <div key={g.id} className="rounded-2xl border-2 px-4 py-3" style={{ borderColor: P.line, borderBottomWidth: 4 }}>
              <button type="button" onClick={() => setOpen(isOpen ? null : g.id || null)} aria-expanded={isOpen} className="flex w-full items-center gap-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate" style={{ ...fredoka, fontWeight: 600, fontSize: 17, color: P.ink }}>{g.label}</span>
                  <span className="block" style={{ fontWeight: 700, fontSize: 13, color: P.muted }}>
                    {g.at ? new Date(g.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Just now'} · {g.players.length} {g.players.length === 1 ? 'player' : 'players'} · {g.questions} questions
                  </span>
                </span>
                <span style={{ fontWeight: 800, fontSize: 13, color: P.sky }}>{isOpen ? 'HIDE' : 'SCORES'}</span>
              </button>
              {isOpen && (
                <ol className="mt-2 flex flex-col gap-1">
                  {g.players.map((p, i) => (
                    <li key={i} className="flex items-center justify-between" style={{ fontWeight: 700, fontSize: 15, color: P.ink }}>
                      <span><span style={{ color: P.muted }}>{i + 1}.</span> {p.name}</span>
                      <span style={{ fontWeight: 800 }}>{p.score}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
};

export default LiveGamesPanel;
