<script lang="ts">
  import GameShell from "../../components/game/GameShell.svelte";
  import PlayerCard from "../../components/game/PlayerCard.svelte";
  import {
    STAGES,
    gameWinnerId,
    isGridStage,
    reduce,
    type Action,
  } from "../../engines/bermuda";
  import type { Game } from "../../domain/games";
  import type { MessageKey } from "../../i18n/da";
  import { t } from "../../i18n/index.svelte";
  import { session, setGame, startBermuda } from "../../app/session.svelte";

  // App.svelte only shows this screen while a Bermuda game exists.
  const game = $derived(
    (session.game as Extract<Game, { kind: "bermuda" }>).state,
  );

  const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);

  const stage = $derived(STAGES[game.stageIndex]);
  const grid = $derived(isGridStage(stage));
  const active = $derived(game.players[game.activeIndex]);

  const stageKey: Partial<Record<(typeof STAGES)[number], MessageKey>> = {
    double: "bermuda.stage.double",
    treble: "bermuda.stage.treble",
    outer: "bermuda.stage.outer",
    inner: "bermuda.stage.inner",
    bull: "pad.bull",
  };

  // The target of the current round: "13", "Treble ×3", "Bull" and so on.
  const stageLabel = $derived.by(() => {
    const key = stageKey[stage];
    return key ? t(key) : stage;
  });

  function joinNames(names: string[]): string {
    if (names.length <= 1) return names[0] ?? "";
    return `${names.slice(0, -1).join(", ")} ${t("common.and")} ${names[names.length - 1]}`;
  }

  // A tie gives the round to several players. The game itself is won by exactly one.
  const winnerName = $derived.by(() => {
    if (game.status === "roundWon") {
      const names = game.players
        .filter((p) => game.winnerIds.includes(p.id))
        .map((p) => p.name);
      return joinNames(names);
    }
    const id = gameWinnerId(game);
    return game.players.find((p) => p.id === id)?.name ?? "";
  });

  function dispatch(action: Action) {
    const next = reduce(game, action);
    if (next === game) return; // the engine ignored it
    setGame({ kind: "bermuda", state: next }); // updates the screen and saves the game
  }

  function newGame() {
    startBermuda({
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

{#snippet strip()}
  <div class="strip">
    <span class="round">
      {t("bermuda.round", { n: game.stageIndex + 1, total: STAGES.length })}
    </span>
    <span class="target">{stageLabel}</span>
  </div>
{/snippet}

{#snippet pad()}
  {#if grid}
    <!-- Double, Treble, Outer and Inner: pick the number that was hit. -->
    <div class="keys grid">
      {#each NUMBERS as number (number)}
        <button onclick={() => dispatch({ type: "tap", number })}>
          {number}
        </button>
      {/each}
    </div>
  {:else}
    <!-- A number or Bull: one big button, one tap per dart. -->
    <div class="keys single">
      <button
        class="big"
        aria-label={`${stageLabel}, ${t("bermuda.perDart")}`}
        onclick={() => dispatch({ type: "tap" })}
      >
        {stageLabel}
        <small>{t("bermuda.perDart")}</small>
      </button>
    </div>
  {/if}
{/snippet}

<GameShell
  title={t("mode.bermuda")}
  firstTo={game.firstTo}
  status={game.status}
  {winnerName}
  currentName={active.name}
  currentPoints={game.pending}
  pointsLabel={t("bermuda.pending")}
  onUndo={() => dispatch({ type: "undo" })}
  onConfirm={() => dispatch({ type: "confirm" })}
  onConfirmWin={() => dispatch({ type: "confirmWin" })}
  onNewGame={newGame}
  {players}
  {pad}
  {strip}
/>

<style>
  .strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }

  .target {
    padding: 0.1rem 0.7rem;
    border: 2px solid var(--pink);
    border-radius: 999px;
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
  }

  /* In landscape the strip sits in the narrow middle column, so it stacks. */
  @media (orientation: landscape) {
    .strip {
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.8rem;
      text-align: center;
    }
  }

  /* Four rows of five numbers, the same as the 501 pad without Bull. */
  .keys.grid {
    grid-template-columns: repeat(5, 1fr);
    grid-template-rows: repeat(4, minmax(2.4rem, 1fr));
  }

  .keys.single {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }

  .keys.single .big {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    border-radius: 16px;
    font-size: clamp(2.5rem, 16vmin, 5.5rem);
    font-weight: 700;
    line-height: 1;
  }

  .keys.single .big small {
    font-size: 0.9rem;
    font-weight: 400;
    color: var(--text-secondary);
  }
</style>
