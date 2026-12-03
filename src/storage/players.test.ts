import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, type GameRecord } from './db';
import {
  MAX_NAME_LENGTH,
  addPlayer,
  deletePlayer,
  getPlayer,
  listPlayers,
  renamePlayer,
} from './players';

beforeEach(async () => {
  await db.players.clear();
  await db.leaderboard.clear();
  await db.games.clear();
});

const names = async () => (await listPlayers()).map((p) => p.name);

describe('addPlayer', () => {
  it('starts with no players', async () => {
    expect(await listPlayers()).toEqual([]);
  });

  it('stores the player with an id and a name', async () => {
    const anna = await addPlayer('Anna');
    expect(anna.name).toBe('Anna');
    expect(anna.id).toBeTruthy();
    expect(await getPlayer(anna.id)).toEqual(anna);
    expect(await names()).toEqual(['Anna']);
  });

  it('gives every player a different id', async () => {
    const a = await addPlayer('Anna');
    const b = await addPlayer('Ben');
    expect(a.id).not.toBe(b.id);
  });

  it('trims the name', async () => {
    expect((await addPlayer('  Anna  ')).name).toBe('Anna');
  });

  it.each(['', '   '])('rejects the empty name %j', async (name) => {
    await expect(addPlayer(name)).rejects.toMatchObject({ code: 'empty' });
  });

  it('rejects a name longer than the limit, and accepts exactly the limit', async () => {
    await expect(addPlayer('x'.repeat(MAX_NAME_LENGTH + 1))).rejects.toMatchObject({
      code: 'tooLong',
    });
    await expect(addPlayer('x'.repeat(MAX_NAME_LENGTH))).resolves.toBeTruthy();
  });

  it('rejects a duplicate name, ignoring case and surrounding spaces', async () => {
    await addPlayer('Anna');
    await expect(addPlayer('anna')).rejects.toMatchObject({ code: 'duplicate' });
    await expect(addPlayer(' ANNA ')).rejects.toMatchObject({ code: 'duplicate' });
    expect(await names()).toEqual(['Anna']);
  });

  it('treats Danish letters as letters when comparing case', async () => {
    await addPlayer('Øjvind');
    await expect(addPlayer('øjvind')).rejects.toMatchObject({ code: 'duplicate' });
  });
});

describe('listPlayers', () => {
  it('sorts alphabetically in Danish order', async () => {
    for (const name of ['Ågot', 'Zoe', 'Anna', 'Øjvind', 'Æble']) await addPlayer(name);
    expect(await names()).toEqual(['Anna', 'Zoe', 'Æble', 'Øjvind', 'Ågot']);
  });
});

describe('renamePlayer', () => {
  it('changes the name and keeps the id', async () => {
    const anna = await addPlayer('Anna');
    const renamed = await renamePlayer(anna.id, 'Annika');
    expect(renamed.id).toBe(anna.id);
    expect(await names()).toEqual(['Annika']);
  });

  it('allows changing only the case of the own name', async () => {
    const anna = await addPlayer('anna');
    await renamePlayer(anna.id, 'Anna');
    expect(await names()).toEqual(['Anna']);
  });

  it('rejects a name another player already has', async () => {
    await addPlayer('Anna');
    const ben = await addPlayer('Ben');
    await expect(renamePlayer(ben.id, 'anna')).rejects.toMatchObject({ code: 'duplicate' });
    expect(await names()).toEqual(['Anna', 'Ben']);
  });

  it('applies the same name rules as adding', async () => {
    const anna = await addPlayer('Anna');
    await expect(renamePlayer(anna.id, '  ')).rejects.toMatchObject({ code: 'empty' });
    await expect(renamePlayer(anna.id, 'x'.repeat(MAX_NAME_LENGTH + 1))).rejects.toMatchObject({
      code: 'tooLong',
    });
  });

  it('rejects an unknown player', async () => {
    await expect(renamePlayer('nope', 'Anna')).rejects.toMatchObject({ code: 'notFound' });
  });
});

describe('deletePlayer', () => {
  it('removes only that player', async () => {
    const anna = await addPlayer('Anna');
    await addPlayer('Ben');
    await deletePlayer(anna.id);
    expect(await getPlayer(anna.id)).toBeUndefined();
    expect(await names()).toEqual(['Ben']);
  });

  it('frees the name for a new player', async () => {
    const anna = await addPlayer('Anna');
    await deletePlayer(anna.id);
    await expect(addPlayer('Anna')).resolves.toBeTruthy();
  });

  it('rejects an unknown player', async () => {
    await expect(deletePlayer('nope')).rejects.toMatchObject({ code: 'notFound' });
  });
});

describe('players and the leaderboard', () => {
  const rowFor = (playerId: string) => ({
    key: `501:${playerId}`,
    mode: '501' as const,
    playerId,
    playerName: 'Anna',
    wins: 2,
    legs: 4,
  });

  it('renaming a player renames their leaderboard rows', async () => {
    const anna = await addPlayer('Anna');
    await db.leaderboard.put(rowFor(anna.id));
    await renamePlayer(anna.id, 'Annika');
    expect((await db.leaderboard.get(`501:${anna.id}`))?.playerName).toBe('Annika');
  });

  it('deleting a player keeps their leaderboard rows', async () => {
    const anna = await addPlayer('Anna');
    await db.leaderboard.put(rowFor(anna.id));
    await deletePlayer(anna.id);
    expect(await db.leaderboard.get(`501:${anna.id}`)).toMatchObject({ playerName: 'Anna', wins: 2 });
  });
});

describe('players and the finished games', () => {
  const gameWith = (annaId: string): GameRecord => ({
    id: 'g1',
    mode: '501',
    finishedAt: 1000,
    firstTo: 2,
    winnerId: annaId,
    players: [
      { id: annaId, name: 'Anna', wins: 2, stats: { turns: 3, darts: 9, points: 501, bestTurn: 180 } },
      { id: 'b', name: 'Ben', wins: 0, stats: { turns: 3, darts: 9, points: 200, bestTurn: 60 } },
    ],
  });

  it('renaming a player renames them in the finished games, and only them', async () => {
    const anna = await addPlayer('Anna');
    await db.games.put(gameWith(anna.id));
    await renamePlayer(anna.id, 'Annika');

    const record = await db.games.get('g1');
    expect(record?.players.map((p) => p.name)).toEqual(['Annika', 'Ben']);
    expect(record?.players.map((p) => p.id)).toEqual([anna.id, 'b']);
  });

  it('deleting a player keeps the finished games, with their name', async () => {
    const anna = await addPlayer('Anna');
    await db.games.put(gameWith(anna.id));
    await deletePlayer(anna.id);

    const record = await db.games.get('g1');
    expect(record?.players.map((p) => p.name)).toEqual(['Anna', 'Ben']);
  });

  it('a rename that fails changes no finished game', async () => {
    const anna = await addPlayer('Anna');
    await addPlayer('Ben');
    await db.games.put(gameWith(anna.id));

    await expect(renamePlayer(anna.id, 'ben')).rejects.toMatchObject({ code: 'duplicate' });
    expect((await db.games.get('g1'))?.players[0].name).toBe('Anna');
  });
});