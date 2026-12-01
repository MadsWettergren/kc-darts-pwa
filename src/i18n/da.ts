// Danish texts. The keys are the single source of truth: every other language
// must provide exactly the same keys, and TypeScript enforces it.
export const da = {
  'common.undo': 'Fortryd',
  'common.confirm': 'Bekræft',
  'common.cancel': 'Annuller',

  'game.firstTo': 'Først til: {n}',
  'game.wins': 'Sejre: {n}',
  'game.bust': 'Kastet ignoreret: over 0 point',
  'game.newGame': 'Nyt spil',
  'game.wonBanner': '{name} har vundet spillet!',

  'dialog.roundWon': '{name} har vundet runden! Bekræft?',
  'dialog.gameWon': '{name} har vundet spillet! Bekræft?',

  'pad.bull': 'Bull',
} as const;

export type MessageKey = keyof typeof da;