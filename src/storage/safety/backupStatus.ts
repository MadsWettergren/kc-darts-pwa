import { db } from '../db';

// When the last backup was made, and when to remind about the next one. The date is a
// per-device preference, so like the mute setting it lives in localStorage.
export const LAST_BACKUP_KEY = 'kc-darts-last-backup';
export const REMINDER_AFTER_DAYS = 30;

const DAY = 86_400_000;

export function readLastBackup(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_BACKUP_KEY));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  } catch {
    return null; // storage can be blocked
  }
}

export function writeLastBackup(time: number): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(time));
  } catch {
    // The date is then forgotten when the page closes, which only affects the reminder.
  }
}

// Remind only when there is something to lose: a finished game on the leaderboard, and either
// no backup ever, or one that is more than 30 days old.
export function needsBackupReminder(
  lastBackup: number | null,
  hasData: boolean,
  now: number = Date.now(),
): boolean {
  if (!hasData) return false;
  if (lastBackup === null) return true;
  return now - lastBackup > REMINDER_AFTER_DAYS * DAY;
}

export async function hasData(): Promise<boolean> {
  return (await db.leaderboard.count()) > 0;
}