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

  'common.moveUp': 'Flyt op',
  'common.moveDown': 'Flyt ned',

  'game.leave': 'Forlad',
  'game.leaveTitle': 'Forlad spillet?',
  'game.leaveText': 'Spillet gemmes, og du kan fortsætte det fra menuen.',
  'game.toMenu': 'Til menuen',

  'select.title': 'Vælg spillere',
  'select.players': 'Spillere',
  'select.selected': 'Valgte',
  'select.settings': 'Spilindstillinger',
  'select.select': 'Vælg',
  'select.remove': 'Fjern',
  'select.firstTo': 'Først til',
  'select.fewer': 'Færre',
  'select.more': 'Flere',
  'select.start': 'Start spil',
  'select.needMore': 'Vælg mindst {min} spillere.',
  'select.noPlayers': 'Du har ingen spillere endnu.',
  'select.addPlayers': 'Opret spillere',
  'select.nobodySelected': 'Vælg spillere til venstre.',

  'game.saveFailed': 'Spillet kunne ikke gemmes.',

  'menu.continue': 'Fortsæt spil',
  'menu.continueDetail': '{mode}: {players}',

  'select.replaceTitle': 'Erstat det igangværende spil?',
  'select.replaceText': 'Der er et gemt spil. Hvis du starter et nyt, bliver det gamle slettet.',
  'select.replace': 'Erstat',

  'game.recordFailed': 'Sejren kunne ikke gemmes på ranglisten.',

  'leaderboard.games': 'Spil',
  'leaderboard.legs': 'Runder',
  'leaderboard.empty.title': '🎯 Ingen sejre endnu',
  'leaderboard.empty.text': 'Spil et spil for at komme på ranglisten!',
  'leaderboard.error': 'Kunne ikke hente ranglisten. Prøv igen.',

  'pad.double': 'Double',
  'pad.treble': 'Treble',

  'cricket.pickDouble': 'Double: vælg tal',
  'cricket.pickTreble': 'Treble: vælg tal',
  'cricket.marks': '{label}: {n} af 3',
  'cricket.closed': '{label}: lukket',
  'cricket.dead': '{label}: låst',

  'common.and': 'og',

  'bermuda.round': 'Runde {n} af {total}',
  'bermuda.pending': 'denne tur',
  'bermuda.perDart': 'pr. pil',
  'bermuda.stage.double': 'Double ×2',
  'bermuda.stage.treble': 'Treble ×3',
  'bermuda.stage.outer': 'Outer',
  'bermuda.stage.inner': 'Inner',

  'menu.sound': 'Lyd',

  'pwa.update': 'Der er en ny version.',
  'pwa.updateNow': 'Opdater',
  'pwa.later': 'Senere',
  'pwa.offlineReady': 'Klar til brug uden internet.',
  'pwa.ok': 'OK',

  'menu.settings': 'Indstillinger',
  'menu.backupReminder': 'Husk at tage en sikkerhedskopi',

  'count.player.one': '1 spiller',
  'count.player.other': '{n} spillere',
  'count.win.one': '1 vundet spil',
  'count.win.other': '{n} vundne spil',

  'settings.title': 'Indstillinger',
  'settings.backup': 'Sikkerhedskopi',
  'settings.backupText':
    'Gem dine spillere og ranglister i en fil, så de ikke går tabt, hvis browserens data bliver slettet, eller du får en ny telefon. Det igangværende spil er ikke med.',
  'settings.save': 'Gem sikkerhedskopi',
  'settings.share': 'Del sikkerhedskopi',
  'settings.saved': 'Sikkerhedskopien er gemt som {name}.',
  'settings.shared': 'Sikkerhedskopien er delt.',
  'settings.saveFailed': 'Sikkerhedskopien kunne ikke laves. Prøv igen.',
  'settings.lastBackup': 'Seneste sikkerhedskopi: {date}',
  'settings.neverBackedUp': 'Der er ikke lavet nogen sikkerhedskopi endnu.',

  'settings.restore': 'Gendan fra fil',
  'settings.restoreWarning':
    'Gendan erstatter alt på denne enhed med indholdet i filen. Det bliver ikke lagt sammen med det, der er her nu.',
  'settings.restoreTitle': 'Erstat alt på denne enhed?',
  'settings.restoreReplace':
    'Dette erstatter alt. Det lægges ikke sammen. Alt på denne enhed bliver slettet og erstattet af indholdet i filen.',
  'settings.nowOnDevice': 'Nu på denne enhed',
  'settings.inFile': 'I filen (lavet {date})',
  'settings.gameDeleted': 'Det igangværende spil slettes også.',
  'settings.confirmReplace': 'Erstat alt',
  'settings.restored': 'Gendannet. Nu på denne enhed: {counts}.',
  'settings.restoreFailed': 'Kunne ikke gendanne. Der er ikke ændret noget.',
  'settings.error.unreadable': 'Filen kunne ikke åbnes.',
  'settings.error.notJson': 'Filen kan ikke læses som en sikkerhedskopi.',
  'settings.error.notABackup': 'Filen er ikke en sikkerhedskopi fra KC Dart.',
  'settings.error.newerVersion':
    'Sikkerhedskopien er lavet med en nyere version af appen. Opdater appen først.',
  'settings.error.invalid': 'Sikkerhedskopien er beskadiget eller har ugyldigt indhold.',
  'settings.error.tooLarge': 'Filen er for stor til at være en sikkerhedskopi.',

  'settings.storage': 'Lagring',
  'settings.storageProtected': 'Dine data er beskyttet mod automatisk sletning.',
  'settings.storageNotProtected':
    'Browseren kan slette dine data, hvis telefonen mangler plads. Tag en sikkerhedskopi.',
  'settings.protect': 'Beskyt lagring',
  'settings.protectFailed': 'Browseren ville ikke beskytte lagringen.',

  'settings.wipe': 'Slet alle data',
  'settings.wipeText':
    'Sletter alle spillere, ranglister og spil på denne enhed. Det kan ikke fortrydes. Tag en sikkerhedskopi først, hvis du vil kunne få dem tilbage.',
  'settings.wipeTitle': 'Slet alle data?',
  'settings.wipeWarning': 'Alt på denne enhed bliver slettet for altid.',
  'settings.wipeType': 'Skriv {word} for at bekræfte',
  'settings.wipeWord': 'SLET',
  'settings.wipeBackupFirst': 'Gem sikkerhedskopi først',
  'settings.wipeConfirm': 'Slet alt',
  'settings.wiped': 'Alle data er slettet.',
  'settings.wipeFailed': 'Kunne ikke slette. Der er ikke ændret noget.',

  'count.game.one': '1 spil i historikken',
  'count.game.other': '{n} spil i historikken',

  'stats.view.ranking': 'Rangliste',
  'stats.view.statistics': 'Statistik',
  'stats.mode.all': 'Alle',
  'stats.player': 'Spiller',
  'stats.games': 'Spil',
  'stats.wins': 'Sejre',
  'stats.winRate': 'Sejrsrate',
  'stats.rounds': 'Runder vundet',
  'stats.x01Only': 'Kun 501 og 301',
  'stats.average': 'Gns. pr. 3 pile',
  'stats.pointsPerTurn': 'Point pr. tur',
  'stats.bestTurn': 'Bedste tur',
  'stats.versus': 'Indbyrdes mod',
  'stats.sharedGames': 'Fælles spil: {n}',
  'stats.wonByOthers': '{n} vundet af andre',
  'stats.noShared': 'Ingen fælles spil endnu.',
  'stats.needTwo': 'Spil med mindst to forskellige spillere for at se indbyrdes opgør.',
  'stats.since': 'Tal siden {date}',
  'stats.empty.title': '📊 Ingen spil endnu',
  'stats.empty.text': 'Statistikken bygger på de spil, der er afsluttet i denne version. Spil et spil for at komme i gang!',
  'stats.error': 'Kunne ikke hente statistikken. Prøv igen.',

  'settings.language': 'Sprog / Language',
} as const;

export type MessageKey = keyof typeof da;