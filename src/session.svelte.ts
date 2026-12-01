import type { GameSetup } from './engines/x01';

let setup = $state.raw<GameSetup | null>(null);

export const session = {
  get setup() {
    return setup;
  },
};

export function startSession(next: GameSetup) {
  setup = next;
}

export function endSession() {
  setup = null;
}