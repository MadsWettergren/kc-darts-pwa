<script lang="ts">
  import GameLayout from "../components/GameLayout.svelte";
  import PlayerCard from "../components/PlayerCard.svelte";
  import { reduce, type Action } from "../engines/x01";
  import type { Game } from "../games";
  import { t } from "../i18n/index.svelte";
  import { replace, setLeaveGuard } from "../router.svelte";
  import { endGame, session, setGame, startX01 } from "../session.svelte";

  // App.svelte only shows this screen while an X01 game exists.
  const game = $derived((session.game as Extract<Game, { kind: "x01" }>).state);

  let bust = $state(false);
  let bustTimer: ReturnType<typeof setTimeout> | undefined;
  let dialog = $state<HTMLDialogElement>();
  let leaveDialog = $state<HTMLDialogElement>();

  const numbers = Array.from({ length: 20 }, (_, i) => i + 1);

  const active = $derived(game.players[game.activeIndex]);
  const winner = $derived(game.players.find((p) => p.id === game.winnerId));
  const pending = $derived(
    game.status === "roundWon" || game.status === "gameWon",
  );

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

  // Open and close the native dialog to match the game status.
  $effect(() => {
    if (!dialog) return;
    if (pending && !dialog.open) dialog.showModal();
    if (!pending && dialog.open) dialog.close();
  });

  // Esc on the win dialog counts as Cancel.
  function onDialogCancel(event: Event) {
    event.preventDefault();
    dispatch({ type: "undo" });
  }

  // The browser's Back button and the Android back gesture ask before leaving a game.
  $effect(() => {
    setLeaveGuard({
      shouldBlock: () => game.status !== "finished",
      onBlocked: () => {
        if (leaveDialog && !leaveDialog.open) leaveDialog.showModal();
      },
    });
    return () => setLeaveGuard(null);
  });

  function leave() {
    leaveDialog?.close();
    setLeaveGuard(null);
    const finished = game.status === "finished";
    // Replace, so the browser's Back does not return into the game just left.
    replace("/");
    // An unfinished game stays saved, so it can be continued from the menu.
    if (finished) endGame();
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

{#snippet done()}
  <p class="won">{t("game.wonBanner", { name: winner?.name ?? "" })}</p>
  <p class="error" role="alert">
    {session.saveFailed ? t("game.recordFailed") : ""}
  </p>
  <div class="actions">
    <button onclick={leave}>{t("game.toMenu")}</button>
    <button class="primary" onclick={newGame}>{t("game.newGame")}</button>
  </div>
{/snippet}

<GameLayout
  title={String(game.startScore)}
  firstTo={game.firstTo}
  currentName={active.name}
  currentPoints={active.points}
  hint={bust ? t("game.bust") : ""}
  warning={session.saveFailed && game.status !== "finished"
    ? t("game.saveFailed")
    : ""}
  {bust}
  onLeave={() => leaveDialog?.showModal()}
  onUndo={() => dispatch({ type: "undo" })}
  onConfirm={() => dispatch({ type: "confirm" })}
  {players}
  {pad}
  done={game.status === "finished" ? done : undefined}
/>

<dialog bind:this={dialog} oncancel={onDialogCancel}>
  <p>
    {t(game.status === "gameWon" ? "dialog.gameWon" : "dialog.roundWon", {
      name: winner?.name ?? "",
    })}
  </p>
  <div class="actions">
    <button onclick={() => dispatch({ type: "undo" })}>
      {t("common.cancel")}
    </button>
    <button class="primary" onclick={() => dispatch({ type: "confirmWin" })}>
      {t("common.confirm")}
    </button>
  </div>
</dialog>

<dialog bind:this={leaveDialog}>
  <p><strong>{t("game.leaveTitle")}</strong></p>
  <p>{t("game.leaveText")}</p>
  <div class="actions">
    <button onclick={() => leaveDialog?.close()}>{t("common.cancel")}</button>
    <button class="primary" onclick={leave}>{t("game.leave")}</button>
  </div>
</dialog>

<style>
  /* Four rows of five numbers, then Bull across the bottom. */
  .keys {
    grid-template-columns: repeat(5, 1fr);
    grid-template-rows: repeat(5, minmax(2.4rem, 1fr));
  }

  .won {
    margin: 0;
    font-size: 1.2rem;
  }

  .error {
    min-height: 1.25rem;
    margin: 0;
    color: var(--red);
    font-size: 0.9rem;
  }
</style>
