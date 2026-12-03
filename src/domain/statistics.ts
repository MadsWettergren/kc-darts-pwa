import type { GameRecord, LeaderboardMode } from '../storage/db';

// Statistics, worked out from the records of finished games. These are plain functions: they
// read the records they are given and change nothing, so they are easy to test and the screen
// just shows what they return.

// One mode, or every mode together.
export type ModeFilter = LeaderboardMode | 'all';

const inMode = (game: GameRecord, mode: ModeFilter) => mode === 'all' || game.mode === mode;

export interface PlayerStats {
  gamesPlayed: number;
  gamesWon: number;
  winRate: number | null; // 0 to 1, or null when no games have been played
  roundWins: number;
  // Only 501 and 301 record darts. These cover the games that have statistics:
  x01Games: number;
  turns: number;
  darts: number;
  points: number;
  threeDartAverage: number | null; // points per dart, times 3
  pointsPerTurn: number | null;
  bestTurn: number; // the most points in a single turn
}

export function playerStats(games: GameRecord[], playerId: string, mode: ModeFilter): PlayerStats {
  const s: PlayerStats = {
    gamesPlayed: 0,
    gamesWon: 0,
    winRate: null,
    roundWins: 0,
    x01Games: 0,
    turns: 0,
    darts: 0,
    points: 0,
    threeDartAverage: null,
    pointsPerTurn: null,
    bestTurn: 0,
  };

  for (const game of games) {
    if (!inMode(game, mode)) continue;
    const me = game.players.find((p) => p.id === playerId);
    if (!me) continue;

    s.gamesPlayed += 1;
    if (game.winnerId === playerId) s.gamesWon += 1;
    s.roundWins += me.wins;

    if (me.stats) {
      s.x01Games += 1;
      s.turns += me.stats.turns;
      s.darts += me.stats.darts;
      s.points += me.stats.points;
      s.bestTurn = Math.max(s.bestTurn, me.stats.bestTurn);
    }
  }

  if (s.gamesPlayed > 0) s.winRate = s.gamesWon / s.gamesPlayed;
  if (s.darts > 0) s.threeDartAverage = (s.points / s.darts) * 3;
  if (s.turns > 0) s.pointsPerTurn = s.points / s.turns;
  return s;
}

export interface HeadToHead {
  games: number; // the games both took part in
  winsA: number;
  winsB: number;
  others: number; // games that a third player won
  roundWinsA: number;
  roundWinsB: number;
}

// How two players have done against each other, in the games both took part in.
export function headToHead(
  games: GameRecord[],
  playerA: string,
  playerB: string,
  mode: ModeFilter,
): HeadToHead {
  const r: HeadToHead = { games: 0, winsA: 0, winsB: 0, others: 0, roundWinsA: 0, roundWinsB: 0 };
  if (playerA === playerB) return r; // a player against themselves means nothing

  for (const game of games) {
    if (!inMode(game, mode)) continue;
    const a = game.players.find((p) => p.id === playerA);
    const b = game.players.find((p) => p.id === playerB);
    if (!a || !b) continue;

    r.games += 1;
    if (game.winnerId === playerA) r.winsA += 1;
    else if (game.winnerId === playerB) r.winsB += 1;
    else r.others += 1;
    r.roundWinsA += a.wins;
    r.roundWinsB += b.wins;
  }
  return r;
}

export interface KnownPlayer {
  id: string;
  name: string;
  games: number;
}

// Everyone who has played a finished game, for the pickers. The name is the one from the player's
// most recent game, so a rename shows, and a player who has been deleted is still listed.
export function knownPlayers(games: GameRecord[], mode: ModeFilter): KnownPlayer[] {
  const known = new Map<string, { name: string; at: number; games: number }>();

  for (const game of games) {
    if (!inMode(game, mode)) continue;
    for (const p of game.players) {
      const entry = known.get(p.id);
      if (!entry) {
        known.set(p.id, { name: p.name, at: game.finishedAt, games: 1 });
      } else {
        entry.games += 1;
        if (game.finishedAt >= entry.at) {
          entry.name = p.name;
          entry.at = game.finishedAt;
        }
      }
    }
  }

  return [...known]
    .map(([id, e]) => ({ id, name: e.name, games: e.games }))
    .sort((a, b) => a.name.localeCompare(b.name, 'da'));
}

// When the oldest recorded game was finished, for "siden ...". null when there are none.
export function firstGameAt(games: GameRecord[]): number | null {
  return games.length === 0 ? null : Math.min(...games.map((g) => g.finishedAt));
}

// Who to show first in the player picker: the player with the most games. A tie goes to the first
// name in Danish order.
export function mostActivePlayerId(games: GameRecord[], mode: ModeFilter): string | null {
  let best: KnownPlayer | null = null;
  for (const player of knownPlayers(games, mode)) {
    if (!best || player.games > best.games) best = player;
  }
  return best?.id ?? null;
}

// Who to show first as the opponent: the player they have played most games with. A tie goes to
// the first name in Danish order. null when they have not played anyone.
export function mostCommonOpponentId(
  games: GameRecord[],
  playerId: string,
  mode: ModeFilter,
): string | null {
  const shared = new Map<string, number>();
  for (const game of games) {
    if (!inMode(game, mode) || !game.players.some((p) => p.id === playerId)) continue;
    for (const p of game.players) {
      if (p.id !== playerId) shared.set(p.id, (shared.get(p.id) ?? 0) + 1);
    }
  }

  let best: string | null = null;
  let bestCount = 0;
  for (const player of knownPlayers(games, mode)) {
    const count = shared.get(player.id) ?? 0;
    if (count > bestCount) {
      best = player.id;
      bestCount = count;
    }
  }
  return best;
}