import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../engines/x01';
import {
  BACKUP_FORMAT_VERSION,
  BackupError,
  MAX_BACKUP_CHARACTERS,
  backupFileName,
  createBackup,
  parseBackup,
  restoreBackup,
  serializeBackup,
  summarizeBackup,
  type BackupFile,
} from './backup';
import { loadCurrentGame, saveCurrentGame } from './currentGame';
import { db } from './db';
import { getLeaderboard } from './leaderboard';
import { MAX_NAME_LENGTH, addPlayer, listPlayers } from './players';

function sample(): BackupFile {
  return {
    app: 'kc-dart',
    formatVersion: 1,
    exportedAt: '2026-12-03T08:00:00.000Z',
    players: [
      { id: 'a', name: 'Anna', createdAt: 1000 },
      { id: 'b', name: 'Øjvind', createdAt: 2000 },
    ],
    leaderboard: [
      { mode: '501', playerId: 'a', playerName: 'Anna', wins: 3, legs: 7 },
      { mode: '501', playerId: 'b', playerName: 'Øjvind', wins: 1, legs: 4 },
      { mode: 'bermuda', playerId: 'a', playerName: 'Anna', wins: 2, legs: 4 },
    ],
  };
}

const text = (value: unknown) => JSON.stringify(value);

// The error code of whatever the function throws, so a test can check which error it was.
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof BackupError ? error.code : 'not a BackupError';
  }
  return undefined;
}

const aGame = () =>
  ({
    kind: 'x01',
    state: createGame({
      startScore: 501,
      firstTo: 2,
      players: [
        { id: 'a', name: 'Anna' },
        { id: 'b', name: 'Ben' },
      ],
    }),
  }) as const;

beforeEach(async () => {
  await db.players.clear();
  await db.leaderboard.clear();
  await db.currentGame.clear();
});

describe('backupFileName', () => {
  it('names the file after the date, in local time', () => {
    expect(backupFileName(new Date(2026, 11, 3, 8, 59))).toBe('kc-dart-sikkerhedskopi-2026-12-03.json');
  });

  it('pads the month and day with a zero', () => {
    expect(backupFileName(new Date(2027, 0, 5))).toBe('kc-dart-sikkerhedskopi-2027-01-05.json');
  });
});

describe('createBackup', () => {
  it('makes an empty backup when there is nothing', async () => {
    const now = new Date('2026-12-03T10:00:00Z');
    expect(await createBackup(now)).toEqual({
      app: 'kc-dart',
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: '2026-12-03T10:00:00.000Z',
      players: [],
      leaderboard: [],
    });
  });

  it('holds the players and the leaderboard rows, without the internal key', async () => {
    const anna = await addPlayer('Anna');
    await db.leaderboard.put({
      key: `501:${anna.id}`,
      mode: '501',
      playerId: anna.id,
      playerName: 'Anna',
      wins: 3,
      legs: 7,
    });

    const backup = await createBackup();
    expect(backup.players).toEqual([{ id: anna.id, name: 'Anna', createdAt: anna.createdAt }]);
    expect(backup.leaderboard).toEqual([
      { mode: '501', playerId: anna.id, playerName: 'Anna', wins: 3, legs: 7 },
    ]);
  });

  it('keeps a deleted player on the leaderboard, as the app does', async () => {
    await db.leaderboard.put({
      key: '501:gone',
      mode: '501',
      playerId: 'gone',
      playerName: 'Gone',
      wins: 1,
      legs: 2,
    });
    expect((await createBackup()).leaderboard).toHaveLength(1);
  });

  it('sorts the players in Danish order, and the rows by mode and then name', async () => {
    for (const name of ['Zoe', 'Æble', 'Anna']) await addPlayer(name);
    await db.leaderboard.bulkPut([
      { key: 'bermuda:2', mode: 'bermuda', playerId: '2', playerName: 'Ben', wins: 1, legs: 1 },
      { key: '501:3', mode: '501', playerId: '3', playerName: 'Zoe', wins: 1, legs: 1 },
      { key: '501:1', mode: '501', playerId: '1', playerName: 'Anna', wins: 1, legs: 1 },
    ]);

    const backup = await createBackup();
    expect(backup.players.map((p) => p.name)).toEqual(['Anna', 'Zoe', 'Æble']);
    expect(backup.leaderboard.map((r) => `${r.mode}:${r.playerName}`)).toEqual([
      '501:Anna',
      '501:Zoe',
      'bermuda:Ben',
    ]);
  });

  it('leaves out the game in progress', async () => {
    await saveCurrentGame(aGame());
    const backup = await createBackup();
    expect(Object.keys(backup).sort()).toEqual(['app', 'exportedAt', 'formatVersion', 'leaderboard', 'players']);
  });
});

describe('serializeBackup and parseBackup', () => {
  it('turn a backup into text and back again', () => {
    const backup = sample();
    expect(parseBackup(serializeBackup(backup))).toEqual(backup);
  });

  it('write readable text that ends with a newline', () => {
    const out = serializeBackup(sample());
    expect(out.split('\n').length).toBeGreaterThan(10);
    expect(out.endsWith('\n')).toBe(true);
  });

  it('keep Danish letters', () => {
    expect(parseBackup(serializeBackup(sample())).players[1].name).toBe('Øjvind');
  });

  it('trim names, and drop fields it does not know', () => {
    const messy = {
      ...sample(),
      somethingNew: true,
      players: [
        { id: 'a', name: '  Anna ', createdAt: 1000, extra: 1 },
        { id: 'b', name: 'Øjvind', createdAt: 2000 },
      ],
      leaderboard: sample().leaderboard.map((r) => ({ ...r, playerName: ` ${r.playerName} `, more: 'x' })),
    };
    expect(parseBackup(text(messy))).toEqual(sample());
  });

  it('accept an empty backup', () => {
    const empty = { ...sample(), players: [], leaderboard: [] };
    expect(parseBackup(text(empty))).toEqual(empty);
  });

  describe('refuse', () => {
    it.each(['', 'hello', '{"app": '])('text that is not JSON: %j', (input) => {
      expect(codeOf(() => parseBackup(input))).toBe('notJson');
    });

    it.each(['[]', 'null', '42', '"text"', '{}', '{"app":"another-app"}'])(
      'JSON that is not a backup from this app: %s',
      (input) => {
        expect(codeOf(() => parseBackup(input))).toBe('notABackup');
      },
    );

    it('a backup from a newer version of the app', () => {
      expect(codeOf(() => parseBackup(text({ ...sample(), formatVersion: BACKUP_FORMAT_VERSION + 1 })))).toBe(
        'newerVersion',
      );
    });

    it('a file that is much too large, before it even reads it', () => {
      expect(codeOf(() => parseBackup('x'.repeat(MAX_BACKUP_CHARACTERS + 1)))).toBe('tooLarge');
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const BROKEN: [string, (b: any) => void][] = [
      ['a format version of 0', (b) => (b.formatVersion = 0)],
      ['a format version that is not a whole number', (b) => (b.formatVersion = 1.5)],
      ['a format version that is text', (b) => (b.formatVersion = '1')],
      ['an export time that is not a date', (b) => (b.exportedAt = 'yesterday')],
      ['players that are not a list', (b) => (b.players = 'Anna')],
      ['a player that is not an object', (b) => (b.players[0] = 'Anna')],
      ['a player without an id', (b) => delete b.players[0].id],
      ['a player with an empty id', (b) => (b.players[0].id = '')],
      ['a player with a blank name', (b) => (b.players[0].name = '   ')],
      ['a player with a name that is not text', (b) => (b.players[0].name = 5)],
      ['a player with a name that is too long', (b) => (b.players[0].name = 'x'.repeat(MAX_NAME_LENGTH + 1))],
      ['a player with a negative creation time', (b) => (b.players[0].createdAt = -1)],
      ['a player with a creation time that is not a whole number', (b) => (b.players[0].createdAt = 1.5)],
      ['a player with a creation time that is text', (b) => (b.players[0].createdAt = '1000')],
      ['two players with the same id', (b) => (b.players[1].id = 'a')],
      ['two players with the same name, ignoring case', (b) => (b.players[1].name = 'ANNA')],
      ['a leaderboard that is not a list', (b) => (b.leaderboard = {})],
      ['a row with an unknown mode', (b) => (b.leaderboard[0].mode = 'golf')],
      ['a row without a player id', (b) => delete b.leaderboard[0].playerId],
      ['a row with a blank player name', (b) => (b.leaderboard[0].playerName = ' ')],
      ['a row with negative wins', (b) => (b.leaderboard[0].wins = -1)],
      ['a row with wins that are not a whole number', (b) => (b.leaderboard[0].wins = 2.5)],
      ['a row with legs that are text', (b) => (b.leaderboard[0].legs = '7')],
      ['two rows for the same mode and player', (b) => (b.leaderboard[1].playerId = 'a')],
    ];

    it.each(BROKEN)('a backup with %s', (_name, damage) => {
      const backup = structuredClone(sample());
      damage(backup);
      expect(codeOf(() => parseBackup(text(backup)))).toBe('invalid');
    });
  });
});

describe('summarizeBackup', () => {
  it('counts the players, the leaderboard rows and the game wins', () => {
    expect(summarizeBackup(sample())).toEqual({ players: 2, leaderboardRows: 3, gameWins: 6 });
  });

  it('counts nothing in an empty backup', () => {
    expect(summarizeBackup({ ...sample(), players: [], leaderboard: [] })).toEqual({
      players: 0,
      leaderboardRows: 0,
      gameWins: 0,
    });
  });
});

describe('restoreBackup', () => {
  it('puts the players and the leaderboard from the file on the device', async () => {
    await restoreBackup(sample());

    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna', 'Øjvind']);
    expect((await getLeaderboard('501')).map((r) => `${r.rank} ${r.playerName} ${r.wins}`)).toEqual([
      '1 Anna 3',
      '2 Øjvind 1',
    ]);
    expect((await getLeaderboard('bermuda')).map((r) => r.playerName)).toEqual(['Anna']);
  });

  it('is exactly what was backed up: a backup of a restore equals the original', async () => {
    await restoreBackup(sample());
    expect(await createBackup(new Date('2026-12-03T08:00:00Z'))).toEqual(sample());
  });

  it('REPLACES everything on the device, it does not merge', async () => {
    const old = await addPlayer('Old Player');
    await db.leaderboard.put({
      key: `301:${old.id}`,
      mode: '301',
      playerId: old.id,
      playerName: 'Old Player',
      wins: 9,
      legs: 9,
    });

    await restoreBackup(sample());

    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna', 'Øjvind']);
    expect(await getLeaderboard('301')).toEqual([]);
    expect(await db.leaderboard.count()).toBe(3);
  });

  it('also removes the game in progress', async () => {
    await saveCurrentGame(aGame());
    await restoreBackup(sample());
    expect(await loadCurrentGame()).toBeNull();
  });

  it('can restore an empty backup, which clears the device', async () => {
    await addPlayer('Anna');
    await restoreBackup({ ...sample(), players: [], leaderboard: [] });
    expect(await listPlayers()).toEqual([]);
    expect(await db.leaderboard.count()).toBe(0);
  });

  it('changes nothing at all when it fails half way', async () => {
    const kept = await addPlayer('Kept');
    await db.leaderboard.put({
      key: `501:${kept.id}`,
      mode: '501',
      playerId: kept.id,
      playerName: 'Kept',
      wins: 4,
      legs: 8,
    });
    await saveCurrentGame(aGame());

    // Two rows for the same mode and player: the database refuses the second one.
    const broken = sample();
    broken.leaderboard[1].playerId = 'a';
    await expect(restoreBackup(broken)).rejects.toThrow();

    expect((await listPlayers()).map((p) => p.name)).toEqual(['Kept']);
    expect(await db.leaderboard.get(`501:${kept.id}`)).toMatchObject({ wins: 4, legs: 8 });
    expect(await db.leaderboard.count()).toBe(1);
    expect(await loadCurrentGame()).not.toBeNull();
  });
});

describe('a whole backup and restore, through a file', () => {
  it('brings back players and leaderboards after the device was emptied', async () => {
    const anna = await addPlayer('Anna');
    const zoe = await addPlayer('Zoe');
    await db.leaderboard.bulkPut([
      { key: `501:${anna.id}`, mode: '501', playerId: anna.id, playerName: 'Anna', wins: 5, legs: 11 },
      { key: `mickeyMouse:${zoe.id}`, mode: 'mickeyMouse', playerId: zoe.id, playerName: 'Zoe', wins: 2, legs: 3 },
    ]);

    const file = serializeBackup(await createBackup());

    await db.players.clear();
    await db.leaderboard.clear();
    await restoreBackup(parseBackup(file));

    expect((await listPlayers()).map((p) => p.id)).toEqual([anna.id, zoe.id]);
    expect((await getLeaderboard('501'))[0]).toMatchObject({ playerName: 'Anna', wins: 5, legs: 11 });
    expect((await getLeaderboard('mickeyMouse'))[0]).toMatchObject({ playerName: 'Zoe', wins: 2 });
  });
});