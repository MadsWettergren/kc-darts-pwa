import { gameMode, gameStatus, gameWinnerId, type Game } from '../../domain/games';
import type { GameRecord } from '../db';

// Turns a finished game into the record that is kept for the statistics. It copies what it
// needs, so the record shares nothing with the game it came from.
export function buildGameRecord(game: Game, id: string, finishedAt: number): GameRecord {
  if (gameStatus(game) !== 'finished') throw new Error('Only a finished game can be recorded');

  const winnerId = gameWinnerId(game);
  if (winnerId === null) throw new Error('A finished game has a winner');

  return {
    id,
    mode: gameMode(game),
    finishedAt,
    firstTo: game.state.firstTo,
    winnerId,
    players:
      game.kind === 'x01'
        ? game.state.players.map((p) => ({ id: p.id, name: p.name, wins: p.wins, stats: { ...p.stats } }))
        : game.state.players.map((p) => ({ id: p.id, name: p.name, wins: p.wins })),
  };
}