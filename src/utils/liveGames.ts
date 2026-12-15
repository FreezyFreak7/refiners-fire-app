import { addDoc, collection, serverTimestamp, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { APP_ID } from './appConfig';

/**
 * A record of each live-room game the signed-in host ran: what it was, when, and the final scores.
 * Stored under the owner-only `users/{uid}` subtree (see firestore.rules), so no new rules are needed
 * and only the host can read it.
 */
export interface LiveGameRecord {
  id?: string;
  code: string;
  label: string;
  questions: number;
  players: { name: string; score: number }[];
  /** Milliseconds since the epoch; present when read back. */
  at?: number;
}

const gamesCol = (uid: string) => collection(db, 'artifacts', APP_ID, 'users', uid, 'liveGames');

export async function saveLiveGame(uid: string, game: Omit<LiveGameRecord, 'id' | 'at'>): Promise<void> {
  await addDoc(gamesCol(uid), { ...game, at: serverTimestamp() });
}

export async function fetchLiveGames(uid: string, max = 20): Promise<LiveGameRecord[]> {
  const snap = await getDocs(query(gamesCol(uid), orderBy('at', 'desc'), limit(max)));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      code: data.code ?? '',
      label: data.label ?? '',
      questions: data.questions ?? 0,
      players: Array.isArray(data.players) ? data.players : [],
      at: data.at?.toMillis ? data.at.toMillis() : undefined,
    };
  });
}
