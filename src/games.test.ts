import { describe, expect, it } from 'vitest';
import * as cricket from './engines/cricket';
import * as x01 from './engines/x01';
import { gameMode, gamePlayers, gameStatus, isUnfinished, type Game } from './games';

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

const finished = (game: Game): Game =>
  game.kind === 'x01'
    ? { kind: 'x01', state: { ...game.state, status: 'finished' } }
    : { kind: 'cricket', state: { ...game.state, status: 'finished' } };

describe('gameMode', () => {
  it('tells 301 and 501 apart, and calls the cricket game Mickey Mouse', () => {
    expect(gameMode(x01Game(301))).toBe('301');
    expect(gameMode(x01Game(501))).toBe('501');
    expect(gameMode(cricketGame())).toBe('mickeyMouse');
  });
});

describe('gameStatus and isUnfinished', () => {
  it('see a new game as playing, in both kinds', () => {
    for (const game of [x01Game(501), cricketGame()]) {
      expect(gameStatus(game)).toBe('playing');
      expect(isUnfinished(game)).toBe(true);
    }
  });

  it('see a finished game as finished, in both kinds', () => {
    for (const game of [finished(x01Game(501)), finished(cricketGame())]) {
      expect(gameStatus(game)).toBe('finished');
      expect(isUnfinished(game)).toBe(false);
    }
  });
});

describe('gamePlayers', () => {
  it('lists the players in turn order, in both kinds', () => {
    for (const game of [x01Game(501), cricketGame()]) {
      expect(gamePlayers(game).map((p) => p.name)).toEqual(['Anna', 'Ben']);
    }
  });
});