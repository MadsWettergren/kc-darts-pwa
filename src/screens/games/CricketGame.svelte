<script lang="ts">
  import GameShell from "../../components/game/GameShell.svelte";
  import PlayerCard from "../../components/game/PlayerCard.svelte";
  import { isDead, reduce, type Action, type Target } from "../../engines/cricket";
  import type { Game } from "../../domain/games";
  import type { MessageKey } from "../../i18n/da";
  import { t } from "../../i18n/index.svelte";
  import { session, setGame, startCricket } from "../../app/session.svelte";

  // App.svelte only shows this screen while a Mickey Mouse game exists.
  const game = $derived(
    (session.game as Extract<Game, { kind: "cricket" }>).state,
  );

  // The pad's order, which is also the order of the marks on a player card.
  // Bull comes last and gets a row of its own on the pad.
  const PAD: Target[] = [
    "20",
    "19",
    "18",
    "17",
    "16",
    "15",
    "double",
    "treble",
    "bull",
  ];
  const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);

  const labelKey: Partial<Record<Target, MessageKey>> = {
    bull: "pad.bull",
    double: "pad.double",
    treble: "pad.treble",
  };

  function labelOf(target: Target): string {
    const key = labelKey[target];
    return key ? t(key) : target;
  }

  type KeyState = "dead" | "closed" | "two" | "one" | "none";

  const GLYPH: Record<KeyState, string> = {
    dead: "",
    closed: "✓",
    two: "••",
    one: "•",
    none: "",
  };

  let picker = $state<HTMLDialogElement>();
  let pickTarget = $state<"double" | "treble" | null>(null);

  const active = $derived(game.players[game.activeIndex]);
  const winner = $derived(game.players.find((p) => p.id === game.winnerId));

  // What the pad button looks like for the player whose turn it is.
  function keyState(target: Target): KeyState {
    if (isDead(game, target)) return "dead";
    const marks = active.marks[target];
    if (marks >= 3) return "closed";
    if (marks === 2) return "two";
    return marks === 1 ? "one" : "none";
  }

  function ariaOf(target: Target, state: KeyState): string {
    const label = labelOf(target);
    if (state === "dead") return t("cricket.dead", { label });
    if (state === "closed") return t("cricket.closed", { label });
    return t("cricket.marks", { label, n: active.marks[target] });
  }

  function dispatch(action: Action) {
    const next = reduce(game, action);
    if (next === game) return; // the engine ignored it
    setGame({ kind: "cricket", state: next }); // updates the screen and saves the game
  }

  function press(target: Target) {
    // A closed Double or Treble row scores the number you pick, so ask for it.
    if (
      (target === "double" || target === "treble") &&
      active.marks[target] >= 3
    ) {
      if (!isDead(game, target)) openPicker(target);
      return;
    }
    dispatch({ type: "tap", target });
  }

  function openPicker(target: "double" | "treble") {
    pickTarget = target;
    picker?.showModal();
  }

  function pick(number: number) {
    if (pickTarget) dispatch({ type: "tap", target: pickTarget, number });
    picker?.close();
  }

  function newGame() {
    startCricket({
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
      marks={PAD.map((target) => player.marks[target])}
    />
  {/each}
{/snippet}

{#snippet pad()}
  <div class="keys">
    {#each PAD as target (target)}
      {@const state = keyState(target)}
      <button
        class="key {state}"
        class:wide={target === "bull"}
        disabled={state === "dead"}
        aria-label={ariaOf(target, state)}
        onclick={() => press(target)}
      >
        <span class="lbl">{labelOf(target)}</span>
        <span class="glyph" aria-hidden="true">
          {#if state === "dead"}
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          {:else}
            {GLYPH[state]}
          {/if}
        </span>
      </button>
    {/each}
  </div>
{/snippet}

<GameShell
  title={t("mode.mickeyMouse")}
  firstTo={game.firstTo}
  status={game.status}
  winnerName={winner?.name ?? ""}
  currentName={active.name}
  currentPoints={active.points}
  onUndo={() => dispatch({ type: "undo" })}
  onConfirm={() => dispatch({ type: "confirm" })}
  onConfirmWin={() => dispatch({ type: "confirmWin" })}
  onNewGame={newGame}
  {players}
  {pad}
>
  <dialog bind:this={picker} onclose={() => (pickTarget = null)}>
    <p>
      <strong>
        {pickTarget
          ? t(
              pickTarget === "double"
                ? "cricket.pickDouble"
                : "cricket.pickTreble",
            )
          : ""}
      </strong>
    </p>
    <div class="numbers">
      {#each NUMBERS as number (number)}
        <button onclick={() => pick(number)}>{number}</button>
      {/each}
    </div>
    <button class="cancel" onclick={() => picker?.close()}>
      {t("common.cancel")}
    </button>
  </dialog>
</GameShell>

<style>
  /* Two columns of five rows: 20 19 / 18 17 / 16 15 / Double Treble / Bull across the bottom. */
  .keys {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: repeat(5, minmax(2.4rem, 1fr));
  }

  .key {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.1rem;
    line-height: 1.1;
  }

  .glyph {
    min-height: 1em;
    font-size: 0.85rem;
    display: inline-flex;
    align-items: center;
  }

  .key.one {
    background: var(--mark1-bg);
    border-color: var(--mark1-border);
    color: var(--mark1-text);
  }

  .key.two {
    background: var(--mark2-bg);
    border-color: var(--mark2-border);
    color: var(--mark2-text);
  }

  .key.closed {
    background: var(--closed-bg);
    border-color: var(--closed-border);
    color: var(--closed-text);
  }

  .key.dead {
    background: var(--dead-bg);
    border-color: var(--dead-border);
    color: var(--dead-text);
    cursor: default;
  }

  .numbers {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.4rem;
    margin: 0.75rem 0;
  }

  .numbers button {
    padding: 0.7rem 0;
    font-size: 1.05rem;
  }

  .cancel {
    width: 100%;
  }
</style>
