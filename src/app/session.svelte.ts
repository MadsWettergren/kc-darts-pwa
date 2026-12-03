import { createGame as createCricket, type CricketSetup } from '../engines/cricket';
import { createGame as createX01, type GameSetup as X01Setup } from '../engines/x01';
import { gameStatus, type Game } from '../domain/games';
import { clearCurrentGame, loadCurrentGame, saveCurrentGame } from '../storage/games/currentGame';
import { recordFinishedGame } from '../storage/games/leaderboard';
import { createGame as createBermuda, type BermudaSetup } from '../engines/bermuda';
import { requestPersistentStorage } from '../storage/safety/persist';

// The engines only ever return new objects, so the game is not made deeply reactive.
let game = $state.raw<Game | null>(null);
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
function persist(next: Game, previous: Game | null) {
  let job: Promise<void>;
  if (gameStatus(next) === 'finished') {
    const alreadyRecorded = previous !== null && gameStatus(previous) === 'finished';
    job = alreadyRecorded
      ? Promise.resolve()
      : recordFinishedGame(next).then(() => void requestPersistentStorage());
  } else {
    job = saveCurrentGame(next);
  }
  job.then(
    () => (saveFailed = false),
    () => (saveFailed = true),
  );
}

// Every change to the game goes through here, so every change is saved.
export function setGame(next: Game) {
  const previous = game;
  game = next;
  persist(next, previous);
}

export function startX01(setup: X01Setup) {
  setGame({ kind: 'x01', state: createX01(setup) });
}

export function startCricket(setup: CricketSetup) {
  setGame({ kind: 'cricket', state: createCricket(setup) });
}

export function startBermuda(setup: BermudaSetup) {
  setGame({ kind: 'bermuda', state: createBermuda(setup) });
}

export function endGame() {
  game = null;
  clearCurrentGame().catch(() => {});
}