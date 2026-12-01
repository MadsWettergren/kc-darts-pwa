<script lang="ts">
  import { router } from "./router.svelte";
  import MenuScreen from "./screens/MenuScreen.svelte";
  import PlayersScreen from "./screens/PlayersScreen.svelte";
  import LeaderboardScreen from "./screens/LeaderboardScreen.svelte";
  import X01Game from "./screens/X01Game.svelte";

  // TEMPORARY: hard-coded players until the player select screen exists.
  const tempPlayers = [
    { id: "a", name: "Anna" },
    { id: "b", name: "Ben" },
  ];

  const route = $derived(router.route);
</script>

{#if route.name === "menu"}
  <MenuScreen />
{:else if route.name === "players"}
  <PlayersScreen />
{:else if route.name === "leaderboard"}
  <LeaderboardScreen />
{:else if route.name === "game"}
  {#key route.mode}
    <X01Game
      setup={{ startScore: route.mode, firstTo: 2, players: tempPlayers }}
    />
  {/key}
{/if}
