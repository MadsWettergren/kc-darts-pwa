import { LAST_BACKUP_KEY } from './backupStatus';
import { db } from '../db';

// Deletes ALL the data on this device. Every table of the database is cleared, so a table that
// is added later is wiped too, without anyone having to remember it. It is all one
// transaction: if anything goes wrong, nothing is deleted.
//
// Preferences are kept (the mute setting, and the note that the app has already asked about
// protecting the storage). The date of the last backup is forgotten, since the data it was
// about is gone.
export async function wipeAllData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
  });

  try {
    localStorage.removeItem(LAST_BACKUP_KEY);
  } catch {
    // Storage is blocked: there was no date to forget.
  }
}

// The person has to type a word before the red button works. It is compared without regard to
// upper and lower case or surrounding spaces, so "slet" and " SLET " both count.
export function isWipeConfirmed(text: string, word: string): boolean {
  return text.trim().toLocaleLowerCase('da') === word.trim().toLocaleLowerCase('da');
}