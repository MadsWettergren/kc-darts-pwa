<script lang="ts">
  import { onMount } from "svelte";
  import { gameMode } from "./domain/games";
  import { router, replace } from "./app/router.svelte";
  import { restoreSession, session } from "./app/session.svelte";
  import MenuScreen from "./screens/MenuScreen.svelte";
  import PlayersScreen from "./screens/PlayersScreen.svelte";
  import PlayerSelectScreen from "./screens/PlayerSelectScreen.svelte";
  import LeaderboardScreen from "./screens/LeaderboardScreen.svelte";
  import X01Game from "./screens/games/X01Game.svelte";
  import CricketGame from "./screens/games/CricketGame.svelte";
  import BermudaGame from "./screens/games/BermudaGame.svelte";
  import { initSound } from "./platform/sound.svelte";
  import { trackKeyboard } from "./platform/viewport";
  import UpdateBanner from "./components/UpdateBanner.svelte";
  import { initPwa } from "./platform/pwa.svelte";
  import SettingsScreen from "./screens/SettingsScreen.svelte";
  import { askForPersistentStorageOnFirstOpen } from "./storage/safety/persist";

  const route = $derived(router.route);
  const game = $derived(session.game);

  onMount(() => {
    restoreSession();
    initSound();
    trackKeyboard();
    initPwa();
    void askForPersistentStorageOnFirstOpen();
  });

  // A refresh or a bookmark on #/game goes back to the saved game, if there is one.
  $effect(() => {
    if (!session.ready || route.name !== "game") return;
    if (!game) replace("/");
    else if (gameMode(game) !== route.mode) replace("/game/" + gameMode(game));
  });
</script>

{#if !session.ready}
  <!-- Looking for a saved game: this takes a few milliseconds. -->
{:else if route.name === "menu"}
  <MenuScreen />
{:else if route.name === "players"}
  <PlayersScreen />
{:else if route.name === "leaderboard"}
  <LeaderboardScreen />
{:else if route.name === "settings"}
  <SettingsScreen />
{:else if route.name === "select"}
  <PlayerSelectScreen mode={route.mode} />
{:else if route.name === "game" && game}
  {#if game.kind === "x01"}
    <X01Game />
  {:else if game.kind === "cricket"}
    <CricketGame />
  {:else}
    <BermudaGame />
  {/if}
{/if}

<!-- Never during a game, so an update cannot get in the way of the pad. -->
{#if route.name !== "game"}
  <UpdateBanner />
{/if}
