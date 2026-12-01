import { createGame, type GameSetup, type X01State } from './engines/x01';
import { clearCurrentGame, loadCurrentGame, saveCurrentGame } from './storage/currentGame';
import { recordFinishedGame } from './storage/leaderboard';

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

// A game that has just finished is recorded on the leaderboard, which also removes the
// save, all in one step. Anything else is just saved.
function persist(state: X01State, previous: X01State | null) {
  let job: Promise<void>;
  if (state.status === 'finished') {
    job = previous?.status === 'finished' ? Promise.resolve() : recordFinishedGame(state);
  } else {
    job = saveCurrentGame(state);
  }
  job.then(
    () => (saveFailed = false),
    () => (saveFailed = true),
  );
}

// Every change to the game goes through here, so every change is saved.
export function setGame(next: X01State) {
  const previous = game;
  game = next;
  persist(next, previous);
}

export function startGame(setup: GameSetup) {
  setGame(createGame(setup));
}

export function endGame() {
  game = null;
  clearCurrentGame().catch(() => {});
}