import Dexie, { type EntityTable } from 'dexie';
import type { X01State } from '../engines/x01';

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
  state: X01State;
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

export type KcDartsDb = Dexie & {
  players: EntityTable<PlayerRecord, 'id'>;
  currentGame: EntityTable<CurrentGameRecord, 'id'>;
  leaderboard: EntityTable<LeaderboardRecord, 'key'>;
};

export const db = new Dexie('kc-darts') as KcDartsDb;


// Every schema change must get a NEW version number (with an upgrade step if data
// has to move). Never edit a version that has already shipped, because players'
// browsers would already hold data in the old shape.
db.version(1).stores({
  players: 'id, name', // 'id' is the key; 'name' is indexed
});

// Version 2 only adds a store, so the players already saved in your browser stay as they are.
db.version(2).stores({
  players: 'id, name',
  currentGame: 'id',
});

// Version 3 only adds a store again, so everything already saved stays as it is.
db.version(3).stores({
  players: 'id, name',
  currentGame: 'id',
  leaderboard: 'key, mode, playerId',
});