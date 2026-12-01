import type { CricketState } from './engines/cricket';
import type { X01State } from './engines/x01';
import type { MessageKey } from './i18n/da';
import type { LeaderboardMode } from './storage/db';

// A game in progress, tagged with its kind. The engines know nothing about this wrapper:
// they stay pure, and only the session, the saved game and the leaderboard use it.
export type Game =
  | { kind: 'x01'; state: X01State }
  | { kind: 'cricket'; state: CricketState };

export type GameStatus = Game['state']['status'];

// The modes that can be played so far. Bermuda joins when its engine exists.
export const PLAYABLE_MODES = ['501', '301', 'mickeyMouse'] as const satisfies readonly LeaderboardMode[];
export type PlayableMode = (typeof PLAYABLE_MODES)[number];

export const modeKey: Record<LeaderboardMode, MessageKey> = {
  '501': 'mode.501',
  '301': 'mode.301',
  mickeyMouse: 'mode.mickeyMouse',
  bermuda: 'mode.bermuda',
};

export function gameMode(game: Game): LeaderboardMode {
  if (game.kind === 'cricket') return 'mickeyMouse';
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