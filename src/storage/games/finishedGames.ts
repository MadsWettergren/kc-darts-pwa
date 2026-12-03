import { db, type GameRecord } from '../db';

// Every finished game, for the statistics.
export function listGames(): Promise<GameRecord[]> {
  return db.games.toArray();
}