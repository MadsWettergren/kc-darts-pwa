import { describe, expect, it } from 'vitest';
import * as bermuda from '../engines/bermuda';
import * as cricket from '../engines/cricket';
import * as x01 from '../engines/x01';
import { gameMode, gamePlayers, gameStatus, gameWinnerId, isUnfinished, type Game } from './games';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];

const x01Game = (startScore: x01.StartScore): Game => ({
  kind: 'x01',
  state: x01.createGame({ startScore, firstTo: 2, players: PLAYERS }),
});

const cricketGame = (): Game => ({
  kind: 'cricket',
  state: cricket.createGame({ firstTo: 2, players: PLAYERS }),
});

const bermudaGame = (): Game => ({
  kind: 'bermuda',
  state: bermuda.createGame({ firstTo: 2, players: PLAYERS }),
});

const ALL = () => [x01Game(501), cricketGame(), bermudaGame()];

const finished = (game: Game): Game => {
  switch (game.kind) {
    case 'x01':
      return { kind: 'x01', state: { ...game.state, status: 'finished' } };
    case 'cricket':
      return { kind: 'cricket', state: { ...game.state, status: 'finished' } };
    case 'bermuda':
      return { kind: 'bermuda', state: { ...game.state, status: 'finished' } };
  }
};

describe('gameMode', () => {
  it('tells 301 and 501 apart, and names the other two games', () => {
    expect(gameMode(x01Game(301))).toBe('301');
    expect(gameMode(x01Game(501))).toBe('501');
    expect(gameMode(cricketGame())).toBe('mickeyMouse');
    expect(gameMode(bermudaGame())).toBe('bermuda');
  });
});

describe('gameStatus and isUnfinished', () => {
  it('see a new game as playing, in every kind', () => {
    for (const game of ALL()) {
      expect(gameStatus(game)).toBe('playing');
      expect(isUnfinished(game)).toBe(true);
    }
  });

  it('see a finished game as finished, in every kind', () => {
    for (const game of ALL().map(finished)) {
      expect(gameStatus(game)).toBe('finished');
      expect(isUnfinished(game)).toBe(false);
    }
  });
});

describe('gamePlayers', () => {
  it('lists the players in turn order, in every kind', () => {
    for (const game of ALL()) {
      expect(gamePlayers(game).map((p) => p.name)).toEqual(['Anna', 'Ben']);
    }
  });
});

describe('gameWinnerId', () => {
  it('is null while the game is being played, in every kind', () => {
    for (const game of ALL()) expect(gameWinnerId(game)).toBeNull();
  });

  it('is null for a round win that is not a game win', () => {
    const state = { ...x01.createGame({ startScore: 501, firstTo: 3, players: PLAYERS }) };
    const roundWon: Game = { kind: 'x01', state: { ...state, status: 'roundWon', winnerId: 'a' } };
    expect(gameWinnerId(roundWon)).toBeNull();
  });

  it('names the winner of an X01 or Mickey Mouse game', () => {
    const x: Game = {
      kind: 'x01',
      state: { ...x01.createGame({ startScore: 501, firstTo: 1, players: PLAYERS }), status: 'gameWon', winnerId: 'b' },
    };
    const c: Game = {
      kind: 'cricket',
      state: { ...cricket.createGame({ firstTo: 1, players: PLAYERS }), status: 'finished', winnerId: 'a' },
    };
    expect(gameWinnerId(x)).toBe('b');
    expect(gameWinnerId(c)).toBe('a');
  });

  it('names the winner of a Bermuda game by round wins, even when a tie decided the last round', () => {
    const base = bermuda.createGame({ firstTo: 2, players: PLAYERS });
    const game: Game = {
      kind: 'bermuda',
      state: {
        ...base,
        status: 'gameWon',
        winnerIds: ['a', 'b'],
        players: base.players.map((p) => ({ ...p, wins: p.id === 'a' ? 1 : 0 })),
      },
    };
    expect(gameWinnerId(game)).toBe('a');
  });
});