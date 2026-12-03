// Asks the browser not to clear this app's data when the phone is short of space.
// Some browsers decide by themselves, and some ask the person.

export const ASKED_KEY = 'kc-darts-asked-storage';

// true or false, or null when the browser cannot tell.
export async function isStoragePersistent(): Promise<boolean | null> {
  try {
    return navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  } catch {
    return null;
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// Called every time the app starts, but it only asks once ever on this device, so a person who
// said no is not asked again at every start. (The app tries once more after the first finished
// game, and the settings screen has a button.)
export async function askForPersistentStorageOnFirstOpen(): Promise<void> {
  try {
    if (localStorage.getItem(ASKED_KEY) === '1') return;
  } catch {
    // Storage is blocked: go on and ask.
  }

  if ((await isStoragePersistent()) === true) return;

  // Written down before asking, so a crash while the browser's question is open cannot lead to
  // being asked over and over.
  try {
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    // The question may then be asked again next time, which is fine.
  }
  await requestPersistentStorage();
}