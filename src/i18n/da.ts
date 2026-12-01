// Danish texts. The keys are the single source of truth: every other language
// must provide exactly the same keys, and TypeScript enforces it.
export const da = {
  'app.title': 'KC Dart',

  'common.undo': 'Fortryd',
  'common.confirm': 'Bekræft',
  'common.cancel': 'Annuller',
  'common.back': 'Tilbage',
  'common.save': 'Gem',
  'common.edit': 'Rediger',
  'common.delete': 'Slet',
  'common.comingSoon': 'Kommer snart',

  'menu.players': 'Spillere',
  'menu.leaderboard': 'Rangliste',

  'mode.501': '501',
  'mode.301': '301',
  'mode.mickeyMouse': 'Mickey Mouse',
  'mode.bermuda': 'Bermuda Triangle',

  'game.firstTo': 'Først til: {n}',
  'game.wins': 'Sejre: {n}',
  'game.bust': 'Kastet ignoreret: over 0 point',
  'game.newGame': 'Nyt spil',
  'game.wonBanner': '{name} har vundet spillet!',

  'dialog.roundWon': '{name} har vundet runden! Bekræft?',
  'dialog.gameWon': '{name} har vundet spillet! Bekræft?',

  'pad.bull': 'Bull',

  'players.title': 'Spillere',
  'players.add': '+ Tilføj spiller',
  'players.addTitle': 'Tilføj spiller',
  'players.editTitle': 'Rediger spiller',
  'players.nameLabel': 'Navn',
  'players.empty': 'Ingen spillere endnu. Tilføj den første!',
  'players.deleteTitle': 'Slet {name}?',
  'players.deleteText': 'Spillerens sejre på ranglisten beholdes.',
  'players.error.empty': 'Skriv et navn.',
  'players.error.tooLong': 'Navnet må højst have {max} tegn.',
  'players.error.duplicate': 'Der findes allerede en spiller med det navn.',
  'players.error.notFound': 'Spilleren findes ikke længere.',
  'players.error.storage': 'Kunne ikke gemme eller hente spillere. Prøv igen.',

  'leaderboard.title': 'Rangliste',
} as const;

export type MessageKey = keyof typeof da;