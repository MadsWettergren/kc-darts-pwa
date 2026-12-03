# KC Dart

A darts scoring app for phone and tablet, built as an installable web app (a PWA). It has four game modes, saved players, a win leaderboard for each mode, and statistics. It works fully offline, needs no account and no server, and keeps all its data in your own browser.

The interface is in Danish and English. It starts in the device's language, and the language can be changed under *Settings*.

KC Dart is a rebuild of an earlier Android app that was made with .NET MAUI and SQLite. The behaviour of the original is kept, and the places where the original left a rule open have been decided (see [Game rules](#game-rules)).

**Live app:** `https://<your-username>.github.io/kc-darts-pwa/`

## Contents

- [Features](#features)
- [Install it on your phone](#install-it-on-your-phone)
- [Using the app](#using-the-app)
- [Game rules](#game-rules)
- [Statistics](#statistics)
- [Your data](#your-data)
- [Getting started (development)](#getting-started-development)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Testing](#testing)
- [Deployment](#deployment)
- [How to change things](#how-to-change-things)
- [Browser support](#browser-support)
- [Status and roadmap](#status-and-roadmap)
- [License](#license)

## Features

- **Four game modes:** 501, 301, Mickey Mouse (a Danish cricket variant) and Bermuda Triangle (a Halve-It variant).
- **First to N:** every game is first to N round wins, with N from 1 to 10 (default 2). The player who reaches N wins the game and gets a leaderboard win.
- **2 to 8 players** per game, with a chosen turn order. The starting player moves on by one every round.
- **Saved players:** add, rename and delete. Names are unique, ignoring upper and lower case.
- **Undo and confirm:** every game has Undo (one dart or one turn at a time, across turns) and a Confirm button that ends the turn. A won round or game must be confirmed, and Cancel takes the winning move back.
- **Autosave:** the game in progress is saved after every move. Refresh the page, leave the game, or close the browser, and continue later from the menu.
- **Leaderboard:** one list per game mode, with games won and round wins. Medals for the top three.
- **Statistics:** games played, wins, win rate and round wins per player and mode, the 3-dart average, points per turn and best turn for 501 and 301, and a head-to-head comparison between any two players.
- **Backup and restore:** save your players, leaderboards and game history to a file, and restore them later. A restore replaces everything on the device and never merges, and the app says so clearly before it does anything.
- **Wipe all data:** a setting that deletes everything on the device. It asks for a word to be typed, and offers to save a backup first.
- **Danish and English,** including numbers and dates. The choice is remembered on the device.
- **Two layouts:** a single column in portrait and a three-column layout in landscape, chosen by the device's orientation. Long player lists scroll inside their own box, so the page never scrolls.
- **Light and dark theme,** following the device's setting.
- **Sound:** a click on every button and a fanfare when a game is won, with a mute button on the menu.
- **The screen stays on during a game,** on browsers that support it, so the phone does not sleep between throws.
- **Works offline and installs like an app,** with a small banner when a new version is ready.
- **Phone details:** player names start with a capital letter, and dialogs move up above the on-screen keyboard.

## Install it on your phone

Open the live app in the phone's browser first.

- **Android (Chrome):** open the browser menu and choose *Install app* (or *Add to Home screen*).
- **Android (Firefox):** open the menu and choose *Install*.
- **iPhone or iPad (Safari):** tap the share button and choose *Add to Home Screen*.

An installed app opens full screen, works with no connection, and has its own icon. On a desktop computer, Chrome and Edge can install it from the address bar. Firefox on desktop can use the app but cannot install it.

## Using the app

1. **Menu.** Pick a game mode, or press *Continue game* to continue an unfinished game. *Players* manages players, *Leaderboard* shows the ranking and the statistics, and the gear-like button in the top left opens *Settings*. The speaker button in the top right mutes the sound.
2. **Players.** Add players first. A name is 1 to 20 characters. Deleting a player asks for confirmation and keeps that player's leaderboard rows and game history.
3. **Select players.** Choose players in the order they should throw (use the arrows to reorder), set *First to* and press *Start game*. If an unfinished game is saved, you are asked whether to replace it.
4. **Play.** The big green number is the current player's score (in Bermuda Triangle, the points of the current turn). Tap the pad, then press *Confirm* to end the turn. *Undo* takes back the last dart, or hands the turn back after a *Confirm*.
5. **Winning.** When a round is won, a dialog asks for confirmation. *Cancel* takes the winning move back. Confirming a game win plays the fanfare and records the win.
6. **Leaving.** *Leave*, or the browser's Back button, asks first. Leaving keeps the game, and it can be continued from the menu. Only one game is saved at a time.
7. **Leaderboard and statistics.** The switch in the top right of the leaderboard screen changes between the ranking and the statistics.
8. **Settings.** Language, backup and restore, protection of the stored data, and deleting all data.

(The names of the buttons are shown in English here. In Danish they are *Fortsæt spil*, *Spillere*, *Rangliste*, *Start spil*, *Bekræft*, *Fortryd*, *Annuller*, *Forlad* and so on.)

## Game rules

Everything below is how the app behaves. Rules that the original app left open are marked **(decided)**.

### Common to all games

- 2 to 8 players, and First to N from 1 to 10.
- Every tap is one dart. There is no limit of three darts per turn: a turn ends only when *Confirm* is pressed, and an empty turn counts as zero.
- The turn passes in the chosen order and wraps around.
- A round win counts only when it is confirmed. **(decided)** The starting player moves on by one every round, whoever won it.
- A game ends when a player reaches First to N round wins.

### 501 and 301

- Every player starts on 501 or 301 points.
- The pad has the numbers 1 to 20 and Bull (25). There are no multiplier buttons: a double or a treble is entered as two or three taps.
- Each tap subtracts its value at once. A tap that would take the score below 0 is ignored, with a brief warning, and the turn carries on. **(decided)** This means a misclick costs nothing.
- Reaching exactly 0 wins the round. No double-out is required. **(decided)** The pad has no multiplier, so one could not be checked.

### Mickey Mouse

A cricket variant with nine targets, in this order on the pad: 20, 19, 18, 17, 16, 15, Double, Treble and Bull.

- Each player has 0 to 3 marks on each target. Three marks close the target for that player.
- Tapping a target with fewer than 3 marks adds one mark.
- Tapping a target you have closed scores points: the number itself (20, 19 and so on), or 25 for Bull. A double or treble is entered as two or three taps.
- Double and Treble work the same way, but once the row is closed a tap opens a picker with the numbers 1 to 20. The number picked scores times 2 (Double) or times 3 (Treble).
- Points are scored only while at least one player has not closed the target. Once every player has closed it, the target is dead: its button shows a lock and does nothing.
- Bull has no bullseye shortcut: every tap adds a mark, or scores 25. **(decided)**
- A player wins the round by closing all nine targets while their points are at least equal to everyone else's. A tie on points is enough. The check runs after every dart.
- After a round, all marks and points are reset.
- The marks are shown on each player card: a slash for one mark, an X for two, and a circled X for a closed target.

### Bermuda Triangle

Fifteen rounds (stages), always in this order:

`11, 12, Double, 13, 14, Outer, 15, 16, Treble, 17, 18, Inner, 19, 20, Bull`

- **Number rounds (11 to 20):** one big button. Each tap scores that number, so a treble 11 is three taps.
- **Double, Treble, Outer and Inner:** a grid of 1 to 20. A tap scores the number times 2 for Double, times 3 for Treble, and times 1 for Outer and Inner.
- **Bull:** one big button, 25 per tap. Two taps make a bullseye, 50.
- The taps of a turn add up in a pending score, shown as "this turn". It is added to the player's total when the turn is confirmed.
- **Halving:** confirming a turn with 0 pending halves the player's total, rounding down.
- Every player has one turn in a round, starting with the round's starting player. After the last player confirms, the next round begins.
- **Undo** first takes back pending taps one by one. When there are none, it takes back the last confirmed turn, including a halving or the end of a round. **(decided)**
- After round 15, the highest total wins the game round. **On a tie, every tied leader gets the win.** If several players then reach First to N together, one more round is played. **(decided)**

### Leaderboard

- One list per mode: 501, 301, Mickey Mouse and Bermuda Triangle.
- A win is recorded when a whole game is won and confirmed, never for a single round.
- Each row shows **games won** and **round wins**. Round wins are the rounds that counted towards First to N, summed over every game the player took part in. **(decided)**
- Only players with at least one game win are listed. They are ranked by games won, then round wins, then name. Players equal on both share a rank.
- Renaming a player renames their rows. Deleting a player keeps them, so past wins are not lost. **(decided)**

## Statistics

Statistics are worked out from the record that is kept of every finished game: the mode, the date, First to N, the players in turn order with their round wins, who won, and, for 501 and 301 only, each player's darts, points, turns and best turn. Mickey Mouse and Bermuda record no darts, because their points depend on what the opponents do and say little about how well someone played.

- **Games, wins, win rate and rounds** are shown per player and per mode, or for all modes together. The win rate is games won divided by games played, and a dash is shown when nothing has been played.
- **The 3-dart average** is the points per dart, times 3, over the 501 and 301 games. **Points per turn** and the **best turn** are shown too. "All" combines every 501 and 301 game.
- **Head-to-head** compares two players over the games both took part in: the wins of each, the games a third player won, and the round wins.
- **The numbers start with the first recorded game.** The leaderboard can contain older wins from before the records existed, so the two can differ. The statistics screen says which date the numbers are from.
- A player's name is the one from their most recent game, so a rename shows. A deleted player is still listed, under their last name.

The calculations are pure functions in `src/domain/statistics.ts`.

## Your data

Everything is stored in the browser on the device you use, and nothing is sent anywhere. There are no accounts, no analytics and no server.

- **IndexedDB** (a database called `kc-darts`) holds the players, the leaderboard, the record of every finished game, and the game in progress.
- **localStorage** holds a few small preferences: the mute setting, the language, the date of the last backup, and a note that the app has already asked the browser to protect its storage.
- Data is per browser and per device. Your phone and your tablet each have their own players and leaderboards.
- Clearing the site's data, or a browser that cleans up storage, deletes everything. Installing the app to the home screen makes this less likely. Safari in particular can remove the data of sites that have not been used for a while.
- The app asks the browser to protect its data against automatic cleanup, once when it is first opened and once more after your first finished game if the browser said no. *Settings* shows whether it is protected.
- *Settings* can save a **backup file** (and share it from a phone). The file holds the players, the leaderboard and the game history. The game in progress is not part of it. A restore **replaces** everything on the device with the file's contents, and never merges. A backup from an older version of the app can still be restored. A file from an older version has no game history.
- *Settings* also has *Delete all data*, which deletes everything on the device for good. The sound and language settings are kept.

## Getting started (development)

### What you need

- [Node.js](https://nodejs.org/) 20.19 or newer, or 22.12 or newer (the current LTS is a good choice). Vite 8 needs one of these.
- npm, which comes with Node.js.
- git.

### Set up and run

```bash
git clone https://github.com/<your-username>/kc-darts-pwa.git
cd kc-darts-pwa
npm install
npm run dev
```

The app opens at `http://localhost:5173`.

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server with live reload |
| `npm run dev -- --host` | The same, but reachable from other devices on your network |
| `npm run build` | Builds the app into `dist/`, with the service worker and manifest |
| `npm run preview` | Serves the built app on `http://localhost:4173`, for testing offline use |
| `npm run check` | Type-checks the Svelte and TypeScript code |
| `npm test` | Runs the tests and keeps watching for changes |
| `npm run test:run` | Runs the tests once |

### Trying it on a phone

Run `npm run dev -- --host`. It prints an address with your computer's network IP, which you can open on a phone on the same Wi-Fi.

A page served over plain `http` from the network is not a "secure context", so a few browser features are missing there. Three things follow from that:

- `crypto.randomUUID()` does not exist, so player ids come from a small helper (`src/platform/ids.ts`) that falls back to `crypto.getRandomValues()`.
- The wake lock (keeping the screen on) does not work.
- Service workers, and so installing and offline use, only work on `https` or on `localhost`. To test them, use `npm run build` and `npm run preview` on your computer, or the deployed app on your phone.

### Testing offline use

```bash
npm run build
npm run preview
```

Open `http://localhost:4173`, wait for the "Ready to use offline" banner, stop the preview server with `Ctrl+C` and reload the page. The app should still open, with its sounds and data.

## Project structure

```
src/
  main.ts                    Starts the app
  App.svelte                 Chooses the screen from the route, and starts sound, PWA and keyboard tracking
  app.css                    Global styles, and the colour tokens for the light and dark theme
  vite-env.d.ts              Type declarations for Vite and the PWA module

  app/
    routes.ts                Turns a URL hash into a route (pure, tested)
    router.svelte.ts         The current route, navigation, and the "leave game?" guard
    session.svelte.ts        The game in progress: starting, saving, restoring and recording it

  domain/
    games.ts                 A tagged wrapper around the three kinds of game state
    statistics.ts            The statistics, worked out from finished games (pure functions)

  engines/
    x01.ts                   501 and 301 rules
    cricket.ts               Mickey Mouse rules
    bermuda.ts               Bermuda Triangle rules

  storage/
    db.ts                    The IndexedDB database and its versions
    players.ts               Add, rename, list and delete players
    games/
      currentGame.ts         Save, load and validate the game in progress
      gameRecord.ts          Builds the record that is kept for a finished game
      finishedGames.ts       Reads the finished games
      leaderboard.ts         Records finished games and ranks the players
    safety/
      backup.ts              Creates, checks and restores backups
      backupStatus.ts        The date of the last backup, and the reminder
      wipe.ts                Deletes all data
      persist.ts             Asks the browser to protect the data

  platform/                  What the browser provides
    sound.svelte.ts          Click and fanfare, and the mute setting
    pwa.svelte.ts            Registers the service worker and tracks "update ready"
    viewport.ts              Measures the on-screen keyboard so dialogs can move above it
    wakelock.ts              Keeps the screen on while a game is on screen
    backupFile.ts            Saving and sharing the backup file
    ids.ts                   Random ids for players, which also work over plain http

  i18n/
    da.ts                    Every Danish text, by key
    en.ts                    Every English text, with the same keys
    locale.ts                The languages, and which one to start in
    index.svelte.ts          The t() function and the current language
    format.ts                Numbers and dates, in the current language

  screens/
    MenuScreen.svelte        PlayersScreen.svelte        PlayerSelectScreen.svelte
    LeaderboardScreen.svelte SettingsScreen.svelte
    games/
      X01Game.svelte         CricketGame.svelte          BermudaGame.svelte

  components/
    StatisticsView.svelte    UpdateBanner.svelte
    game/
      GameLayout.svelte      The two layouts (portrait and landscape)
      GameShell.svelte       The dialogs, the leave guard and the finished screen
      PlayerCard.svelte      A player in the list, with marks for Mickey Mouse

public/
  appicon.png                The source of the app icons
  sounds/                    click.wav and fanfare.flac
  pwa-*.png, ...             Generated icons (see "Icons")

scripts/
  move.mjs                   Moves files and fixes every import (see "Moving files")
  rewriteImports.mjs         The logic behind it, with tests

.github/workflows/deploy.yml Builds, tests and publishes the app
```

Every test sits next to the file it tests, as `*.test.ts`.

## How it works

### Game engines are pure functions

Each game is a function `reduce(state, action) => new state`, with no Svelte, no browser and no storage in it. The three engines (`x01.ts`, `cricket.ts`, `bermuda.ts`) all follow the same pattern:

- **State** holds the players, whose turn it is, who started the round, a status (`playing`, `roundWon`, `gameWon` or `finished`) and a turn log.
- **Actions** are `tap`, `confirm`, `undo` and `confirmWin`.
- **Undo** pops the last entry of the turn log and reverses it. That is also how *Cancel* on the win dialog works.
- **An ignored action returns the very same state object.** The screen compares before and after to see that nothing happened, which is how the bust warning works.
- **A win is counted only when it is confirmed.** Reaching the goal changes the status to `roundWon` or `gameWon`, and `confirmWin` does the counting.
- **The X01 engine also adds up each player's darts, points, turns and best turn,** worked out from the turn log when a round win is confirmed, so Undo can never leave traces. These feed the statistics.

This is why the rules can be tested thoroughly without a browser.

### One game at a time

`domain/games.ts` wraps the three states as `{ kind: 'x01' | 'cricket' | 'bermuda', state }`. The session, the saved game and the leaderboard use the wrapper, and the engines never see it. `app/session.svelte.ts` holds the one game in progress. Every change goes through `setGame`, which saves it, and a game that has just finished is recorded in one step: the leaderboard rows, the record of the game and the removal of the saved game are written in a single transaction.

### Screens

A game screen (`X01Game`, `CricketGame`, `BermudaGame`) supplies its own pad, player cards and button actions. `GameShell` adds everything the games share: the win dialog, the leave dialog, the Back-button guard, the screen wake lock and the finished screen. `GameLayout` is the layout itself, in two forms chosen by CSS `orientation`.

### Routing

The app uses hash routes, so it works on any static host and the browser's Back button works:

`#/` (menu), `#/players`, `#/leaderboard`, `#/settings`, `#/select/<mode>`, `#/game/<mode>`

The modes are `501`, `301`, `mickeyMouse` and `bermuda`. An unknown address shows the menu. While a game is unfinished, leaving it (including with the browser's Back button) asks first.

### Storage and versions

IndexedDB is accessed through [Dexie](https://dexie.org/). The database is versioned:

| Version | Stores |
| --- | --- |
| 1 | `players` |
| 2 | adds `currentGame` |
| 3 | adds `leaderboard` |
| 4 | adds `games` (one record for every finished game) |

The saved game has its own `SAVE_VERSION` (currently 3), checked when it is loaded. A save that is from another version, or whose shape does not match its kind of game, is discarded instead of crashing the app. Backup files have their own format version too (currently 2), and older versions are still read.

### Sound

`platform/sound.svelte.ts` decodes the two sounds once and plays them through the Web Audio API, so a click lands right with the tap. A single listener on the page plays the click on any enabled button. A phone only allows sound after the first touch, and the first touch unlocks it.

### PWA

`vite-plugin-pwa` generates the web manifest and the service worker. The service worker caches every file the app needs, including the sounds, so it works offline. New versions wait until the player accepts them with the banner on the menu, and the banner never appears during a game.

## Testing

The tests use [Vitest](https://vitest.dev/). The storage tests run against an in-memory IndexedDB (`fake-indexeddb`), so they need no browser.

- **Engines:** every rule above has a test, including undo, ties, round rotation, invalid setup and the statistics each round adds up.
- **Storage:** players, the saved game (including discarding bad saves), the leaderboard, the records of finished games, backup and restore (including that a restore changes nothing when it fails half way), wiping, and the storage protection.
- **Logic:** the statistics, routes, the game wrapper, id creation, the wake lock, number and date formatting, and which language to start in.
- **Translations:** both languages must have the same keys and the same `{placeholders}`.
- **Tools:** the script that moves files has its own tests.

The screens are tested by hand, in portrait and landscape and on a real phone.

Run `npm run check` and `npm run test:run` before committing. The deployment workflow runs them too, and does not publish if they fail.

## Deployment

The app is published to GitHub Pages by `.github/workflows/deploy.yml`. Every push to `main` type-checks, tests and builds the app, and then publishes it.

One-time setup in the repository: open *Settings*, then *Pages*, and under *Build and deployment* set *Source* to **GitHub Actions**. The repository must be public.

The app lives at `https://<your-username>.github.io/<repository>/`, so the build needs that base path. The workflow sets the environment variable `BASE_PATH` from the repository's name, and `vite.config.ts` reads it. Locally, `BASE_PATH` is not set and the base is `/`. All file addresses in the code go through `import.meta.env.BASE_URL`, so they work under both.

To publish by hand, run the workflow from the *Actions* tab.

## How to change things

### Icons

The icons are generated from `public/appicon.png`, which should be 512 by 512 pixels. After replacing it, run:

```bash
npx pwa-assets-generator
```

This rewrites the icons in `public/` that the web manifest uses.

### Sounds

Replace `public/sounds/click.wav` or `public/sounds/fanfare.flac`. Their volumes are set at the top of `src/platform/sound.svelte.ts`.

### Texts and languages

Every text is a key in `src/i18n/da.ts` (Danish) and `src/i18n/en.ts` (English), used as `t('key')`. TypeScript refuses to build if the two files do not have exactly the same keys, and a test checks that both use the same `{placeholders}`.

The app starts in the language that was chosen under *Settings*. If none was chosen, it uses the first of the device's languages that the app has (Danish or English), and English if there is none. Numbers and dates follow the language (`src/i18n/format.ts`).

To add a language: add its code to `LOCALES` and a name in `LANGUAGE_NAMES` and `INTL_LOCALE` in `src/i18n/locale.ts`, write a file with the same keys as `en.ts`, and register it in `src/i18n/index.svelte.ts`.

### The database

A change to the stored data needs a **new** version in `src/storage/db.ts`, with an upgrade step if existing data has to move. Never edit a version that has already been published, because players' browsers already hold data in the old shape. If the shape of a saved game changes, raise `SAVE_VERSION` in `src/storage/games/currentGame.ts`. If the backup file changes, raise `BACKUP_FORMAT_VERSION` in `src/storage/safety/backup.ts` and keep reading the old versions. The wipe test fails if a new table is left out of the wipe.

### A new game mode

1. Write the engine in `src/engines/` with the same pattern as the others, and write its tests first.
2. Add its kind to `src/domain/games.ts` (the wrapper, the mode id and the winner), to the validation in `src/storage/games/currentGame.ts`, and to the record in `src/storage/games/gameRecord.ts`.
3. Add the mode id to `PLAYABLE_MODES` and to the leaderboard modes, and a name in both language files.
4. Add a screen in `src/screens/games/` that uses `GameShell`, and show it in `App.svelte`.
5. Add the menu button, the start function in `src/app/session.svelte.ts`, and the case in `PlayerSelectScreen.svelte`.

### Moving files

`scripts/move.mjs` moves files with `git mv` and fixes every relative import that points at them or out of them:

```bash
node scripts/move.mjs --dry src/old/place.ts=src/new/place.ts   # shows what would happen
node scripts/move.mjs src/old/place.ts=src/new/place.ts         # does it
```

It refuses to run with uncommitted changes, so a result you do not like is undone with `git reset --hard`. Run `npm run check`, `npm run test:run` and `npm run build` afterwards.

## Browser support

- **Android:** current Chrome and Firefox. Installing is supported in both.
- **iPhone and iPad:** Safari 16.4 or newer. Add it to the home screen to install it. Some features, such as the screen wake lock inside an installed app, need a newer version of iOS.
- **Desktop:** current Chrome, Edge and Firefox. Chrome and Edge can install it, and Firefox can run it but not install it.

## Status and roadmap

**Done**

- All four game modes, with tests for every rule
- Players, player selection, saving, continuing and the leaderboard
- Statistics, and a record of every finished game
- Backup and restore, wiping all data, and protection of the stored data
- Danish and English
- Portrait and landscape layouts
- Sounds and a mute button
- The screen stays on during a game
- Installable, offline-capable app with an update banner, published on GitHub Pages

**Planned**

- A choice of license

## License

No license has been chosen yet.
