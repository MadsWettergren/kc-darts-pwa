import { gameWinnerId as bermudaWinnerId, type BermudaState } from '../engines/bermuda';
import type { CricketState } from '../engines/cricket';
import type { X01State } from '../engines/x01';
import type { MessageKey } from '../i18n/da';
import type { LeaderboardMode } from '../storage/db';

// A game in progress, tagged with its kind. The engines know nothing about this wrapper:
// they stay pure, and only the session, the saved game and the leaderboard use it.
export type Game =
  | { kind: 'x01'; state: X01State }
  | { kind: 'cricket'; state: CricketState }
  | { kind: 'bermuda'; state: BermudaState };

export type GameStatus = Game['state']['status'];

// The modes that can be played. Every leaderboard mode has an engine now.
export const PLAYABLE_MODES = ['501', '301', 'mickeyMouse', 'bermuda'] as const satisfies readonly LeaderboardMode[];
export type PlayableMode = (typeof PLAYABLE_MODES)[number];

export const modeKey: Record<LeaderboardMode, MessageKey> = {
  '501': 'mode.501',
  '301': 'mode.301',
  mickeyMouse: 'mode.mickeyMouse',
  bermuda: 'mode.bermuda',
};

export function gameMode(game: Game): LeaderboardMode {
  if (game.kind === 'cricket') return 'mickeyMouse';
  if (game.kind === 'bermuda') return 'bermuda';
  return game.state.startScore === 301 ? '301' : '501';
}

export function gameStatus(game: Game): GameStatus {
  return game.state.status;
}

export function isUnfinished(game: Game): boolean {
  return game.state.status !== 'finished';
}

export function gamePlayers(game: Game): { id: string; name: string; wins: number }[] {
  return game.state.players;
}

// Who has won the GAME, once it is won (and still while the win waits for confirmation).
// Before that it is null, so a round winner is never mistaken for a game winner.
// Bermuda has its own rule, because a tie can give several players the last round.
export function gameWinnerId(game: Game): string | null {
  const status = game.state.status;
  if (status !== 'gameWon' && status !== 'finished') return null;
  if (game.kind === 'bermuda') return bermudaWinnerId(game.state);
  return game.state.winnerId;
}