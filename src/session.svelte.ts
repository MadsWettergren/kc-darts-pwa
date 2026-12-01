import { createGame, type GameSetup, type X01State } from './engines/x01';
import { clearCurrentGame, loadCurrentGame, saveCurrentGame } from './storage/currentGame';

// The engine only ever returns new objects, so the state is not made deeply reactive.
let game = $state.raw<X01State | null>(null);
let ready = $state(false); // true once the saved game has been looked up
let saveFailed = $state(false);

export const session = {
  get game() {
    return game;
  },
  get ready() {
    return ready;
  },
  get saveFailed() {
    return saveFailed;
  },
};

// Called once when the app starts: pick up a game saved earlier.
export async function restoreSession() {
  try {
    game = await loadCurrentGame();
  } catch {
    game = null;
  }
  ready = true;
}

// A finished game has nothing left to continue, so its save is deleted instead.
function persist(state: X01State) {
  const job = state.status === 'finished' ? clearCurrentGame() : saveCurrentGame(state);
  job.then(
    () => (saveFailed = false),
    () => (saveFailed = true),
  );
}

// Every change to the game goes through here, so every change is saved.
export function setGame(next: X01State) {
  game = next;
  persist(next);
}

export function startGame(setup: GameSetup) {
  setGame(createGame(setup));
}

export function endGame() {
  game = null;
  clearCurrentGame().catch(() => {});
}