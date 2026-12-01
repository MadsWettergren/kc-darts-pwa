import type { X01State } from '../engines/x01';
import { db, type LeaderboardMode, type LeaderboardRecord } from './db';

export const LEADERBOARD_MODES: LeaderboardMode[] = ['501', '301', 'mickeyMouse', 'bermuda'];

export interface RankedRow extends LeaderboardRecord {
  rank: number;
}

// Only players with a game win are listed. Best first: games won, then round wins,
// then name in Danish order. Players equal on games and rounds share a rank (1, 1, 3).
export function rankRows(rows: LeaderboardRecord[]): RankedRow[] {
  const sorted = rows
    .filter((r) => r.wins > 0)
    .sort(
      (a, b) =>
        b.wins - a.wins || b.legs - a.legs || a.playerName.localeCompare(b.playerName, 'da'),
    );

  const ranked: RankedRow[] = [];
  sorted.forEach((row, i) => {
    const prev = ranked[i - 1];
    const tied = prev !== undefined && prev.wins === row.wins && prev.legs === row.legs;
    ranked.push({ ...row, rank: tied ? prev.rank : i + 1 });
  });
  return ranked;
}

export async function getLeaderboard(mode: LeaderboardMode): Promise<RankedRow[]> {
  return rankRows(await db.leaderboard.where('mode').equals(mode).toArray());
}

// Called once, when a game has been won and confirmed. The leaderboard rows and the
// removal of the saved game happen in ONE transaction: either both happen, or neither.
export async function recordFinishedGame(state: X01State): Promise<void> {
  if (state.status !== 'finished') throw new Error('Only a finished game can be recorded');

  const mode: LeaderboardMode = state.startScore === 301 ? '301' : '501';

  await db.transaction('rw', db.leaderboard, db.currentGame, async () => {
    for (const player of state.players) {
      const key = `${mode}:${player.id}`;
      const existing = await db.leaderboard.get(key);
      await db.leaderboard.put({
        key,
        mode,
        playerId: player.id,
        playerName: player.name,
        wins: (existing?.wins ?? 0) + (player.id === state.winnerId ? 1 : 0),
        legs: (existing?.legs ?? 0) + player.wins,
      });
    }
    await db.currentGame.delete('current');
  });
}