import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LAST_BACKUP_KEY,
  REMINDER_AFTER_DAYS,
  needsBackupReminder,
  readLastBackup,
  writeLastBackup,
} from './backupStatus';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 3);

describe('needsBackupReminder', () => {
  it('never reminds when there is nothing to lose', () => {
    expect(needsBackupReminder(null, false, NOW)).toBe(false);
    expect(needsBackupReminder(NOW - 100 * DAY, false, NOW)).toBe(false);
  });

  it('reminds when there is data and a backup was never made', () => {
    expect(needsBackupReminder(null, true, NOW)).toBe(true);
  });

  it('does not remind during the first 30 days after a backup', () => {
    expect(needsBackupReminder(NOW, true, NOW)).toBe(false);
    expect(needsBackupReminder(NOW - 10 * DAY, true, NOW)).toBe(false);
    expect(needsBackupReminder(NOW - REMINDER_AFTER_DAYS * DAY, true, NOW)).toBe(false);
  });

  it('reminds once the backup is more than 30 days old', () => {
    expect(needsBackupReminder(NOW - REMINDER_AFTER_DAYS * DAY - 1, true, NOW)).toBe(true);
    expect(needsBackupReminder(NOW - 90 * DAY, true, NOW)).toBe(true);
  });
});

describe('the stored date of the last backup', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('is null before any backup', () => {
    expect(readLastBackup()).toBeNull();
  });

  it('remembers the time of a backup', () => {
    writeLastBackup(NOW);
    expect(readLastBackup()).toBe(NOW);
  });

  it.each(['', 'abc', '-5', '0', '1.5', 'NaN'])('ignores a stored value that is %j', (value) => {
    store.set(LAST_BACKUP_KEY, value);
    expect(readLastBackup()).toBeNull();
  });

  it('does not fail when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readLastBackup()).toBeNull();
    expect(() => writeLastBackup(NOW)).not.toThrow();
  });
});