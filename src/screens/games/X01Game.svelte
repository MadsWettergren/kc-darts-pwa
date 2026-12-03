<script lang="ts">
  import GameShell from "../../components/game/GameShell.svelte";
  import PlayerCard from "../../components/game/PlayerCard.svelte";
  import { reduce, type Action } from "../../engines/x01";
  import type { Game } from "../../domain/games";
  import { t } from "../../i18n/index.svelte";
  import { session, setGame, startX01 } from "../../app/session.svelte";

  // App.svelte only shows this screen while an X01 game exists.
  const game = $derived((session.game as Extract<Game, { kind: "x01" }>).state);

  let bust = $state(false);
  let bustTimer: ReturnType<typeof setTimeout> | undefined;

  const numbers = Array.from({ length: 20 }, (_, i) => i + 1);

  const active = $derived(game.players[game.activeIndex]);
  const winner = $derived(game.players.find((p) => p.id === game.winnerId));

  function dispatch(action: Action) {
    const next = reduce(game, action);
    if (next === game) {
      // The engine ignored it. For a tap in play, that means a bust.
      if (action.type === "tap" && game.status === "playing") flashBust();
      return;
    }
    setGame({ kind: "x01", state: next }); // updates the screen and saves the game
  }

  function flashBust() {
    bust = true;
    clearTimeout(bustTimer);
    bustTimer = setTimeout(() => (bust = false), 900);
  }

  function newGame() {
    startX01({
      startScore: game.startScore,
      firstTo: game.firstTo,
      players: game.players.map(({ id, name }) => ({ id, name })),
    });
  }
</script>

{#snippet players()}
  {#each game.players as player, i (player.id)}
    <PlayerCard
      name={player.name}
      points={player.points}
      wins={player.wins}
      active={i === game.activeIndex && game.status !== "finished"}
    />
  {/each}
{/snippet}

{#snippet pad()}
  <div class="keys">
    {#each numbers as value (value)}
      <button onclick={() => dispatch({ type: "tap", value })}>{value}</button>
    {/each}
    <button
      class="bull wide"
      onclick={() => dispatch({ type: "tap", value: 25 })}
    >
      {t("pad.bull")}
    </button>
  </div>
{/snippet}

<GameShell
  title={String(game.startScore)}
  firstTo={game.firstTo}
  status={game.status}
  winnerName={winner?.name ?? ""}
  currentName={active.name}
  currentPoints={active.points}
  hint={bust ? t("game.bust") : ""}
  {bust}
  onUndo={() => dispatch({ type: "undo" })}
  onConfirm={() => dispatch({ type: "confirm" })}
  onConfirmWin={() => dispatch({ type: "confirmWin" })}
  onNewGame={newGame}
  {players}
  {pad}
/>

<style>
  /* Four rows of five numbers, then Bull across the bottom. */
  .keys {
    grid-template-columns: repeat(5, 1fr);
    grid-template-rows: repeat(5, minmax(2.4rem, 1fr));
  }
</style>
