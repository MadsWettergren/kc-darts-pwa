<script lang="ts">
  import { router, replace } from "./router.svelte";
  import { session } from "./session.svelte";
  import MenuScreen from "./screens/MenuScreen.svelte";
  import PlayersScreen from "./screens/PlayersScreen.svelte";
  import PlayerSelectScreen from "./screens/PlayerSelectScreen.svelte";
  import LeaderboardScreen from "./screens/LeaderboardScreen.svelte";
  import X01Game from "./screens/X01Game.svelte";

  const route = $derived(router.route);
  const setup = $derived(session.setup);

  // Opening #/game directly (a refresh, a bookmark) has no game to show yet.
  // Autosave will change this later.
  $effect(() => {
    if (route.name === "game" && !setup) replace("/");
  });
</script>

{#if route.name === "menu"}
  <MenuScreen />
{:else if route.name === "players"}
  <PlayersScreen />
{:else if route.name === "leaderboard"}
  <LeaderboardScreen />
{:else if route.name === "select"}
  <PlayerSelectScreen mode={route.mode} />
{:else if route.name === "game" && setup}
  {#key setup}
    <X01Game {setup} />
  {/key}
{/if}
