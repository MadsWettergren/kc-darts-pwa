import Dexie, { type EntityTable } from 'dexie';
import type { Game } from '../domain/games';

export interface PlayerRecord {
  id: string;
  name: string;
  createdAt: number;
}

// The game in progress. There is only ever one, stored under the key 'current'.
export interface CurrentGameRecord {
  id: 'current';
  version: number;
  savedAt: number;
  game: Game;
}

export type LeaderboardMode = '501' | '301' | 'mickeyMouse' | 'bermuda';

// One row per player and mode. The name is stored on the row on purpose, so a
// deleted player's wins stay on the board.
export interface LeaderboardRecord {
  key: string; // `${mode}:${playerId}`
  mode: LeaderboardMode;
  playerId: string;
  playerName: string;
  wins: number; // games won
  legs: number; // round wins that counted towards First to N
}

// What one player did in one finished X01 game (501 or 301).
export interface GameRecordStats {
  turns: number;
  darts: number;
  points: number; // the total of the darts thrown, not the score left
  bestTurn: number; // the most points in a single turn
}

export interface GameRecordPlayer {
  id: string;
  name: string; // as in the game, so a deleted player keeps their name here
  wins: number; // round wins in the game
  stats?: GameRecordStats; // only for 501 and 301
}

// One finished game. Written when the game is won and confirmed, and then never changed,
// except that a rename of a player follows through.
export interface GameRecord {
  id: string;
  mode: LeaderboardMode;
  finishedAt: number;
  firstTo: number;
  winnerId: string; // the player who won the GAME
  players: GameRecordPlayer[]; // in turn order
}

export type KcDartsDb = Dexie & {
  players: EntityTable<PlayerRecord, 'id'>;
  currentGame: EntityTable<CurrentGameRecord, 'id'>;
  leaderboard: EntityTable<LeaderboardRecord, 'key'>;
  games: EntityTable<GameRecord, 'id'>;
};

export const db = new Dexie('kc-darts') as KcDartsDb;

// Every schema change must get a NEW version number (with an upgrade step if data
// has to move). Never edit a version that has already shipped, because players'
// browsers would already hold data in the old shape.
db.version(1).stores({
  players: 'id, name', // 'id' is the key; 'name' is indexed
});

// Versions 2 to 4 only add a store, so what is already saved stays as it is.
db.version(2).stores({
  players: 'id, name',
  currentGame: 'id',
});

db.version(3).stores({
  players: 'id, name',
  currentGame: 'id',
  leaderboard: 'key, mode, playerId',
});

db.version(4).stores({
  players: 'id, name',
  currentGame: 'id',
  leaderboard: 'key, mode, playerId',
  games: 'id, mode, finishedAt',
});