<script lang="ts">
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

  const padValues = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];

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

<main>
  <header>
    <button onclick={() => leaveDialog?.showModal()}>{t("game.leave")}</button>
    <h1>{game.startScore}</h1>
    <span class="first">{t("game.firstTo", { n: game.firstTo })}</span>
  </header>

  <section class="players">
    {#each game.players as player, i (player.id)}
      <div class="card" class:active={i === game.activeIndex}>
        <span class="name">{player.name}</span>
        <span class="points">{player.points}</span>
        <span class="wins">{t("game.wins", { n: player.wins })}</span>
      </div>
    {/each}
  </section>

  {#if game.status === "finished"}
    <section class="done">
      <p>{t("game.wonBanner", { name: winner?.name ?? "" })}</p>
      <p class="hint" role="alert">
        {session.saveFailed ? t("game.recordFailed") : ""}
      </p>
      <div class="actions">
        <button onclick={leave}>{t("game.toMenu")}</button>
        <button class="primary" onclick={newGame}>{t("game.newGame")}</button>
      </div>
    </section>
  {:else}
    <section class="turn">
      <div class="current">
        <div class="who">
          <span class="name">{active.name}</span>
          <span class="hint" role="status">
            {bust
              ? t("game.bust")
              : session.saveFailed
                ? t("game.saveFailed")
                : ""}
          </span>
        </div>
        <span class="points" class:bust>{active.points}</span>
      </div>
      <div class="actions">
        <button onclick={() => dispatch({ type: "undo" })}>
          {t("common.undo")}
        </button>
        <button class="primary" onclick={() => dispatch({ type: "confirm" })}>
          {t("common.confirm")}
        </button>
      </div>
    </section>

    <section class="pad">
      {#each padValues as value (value)}
        <button
          class:bull={value === 25}
          onclick={() => dispatch({ type: "tap", value })}
        >
          {value === 25 ? t("pad.bull") : value}
        </button>
      {/each}
    </section>
  {/if}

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
</main>

<style>
  main {
    max-width: 40rem;
    margin: 0 auto;
    padding: 0.75rem;
    display: grid;
    gap: 0.6rem;
    min-height: 100dvh;
    grid-template-rows: auto auto auto 1fr;
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .first {
    margin-left: auto;
  }

  h1 {
    margin: 0;
    font-size: 1.25rem;
  }

  .players {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
    gap: 0.4rem;
  }

  .card {
    display: grid;
    gap: 0.1rem;
    padding: 0.5rem 0.65rem;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 12px;
  }

  .card.active {
    border-color: var(--blue);
  }

  .card.active .name {
    color: var(--blue);
  }

  .name {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .points {
    font-size: clamp(1.4rem, 6vw, 2rem);
    font-weight: 700;
    color: var(--green);
  }

  .wins {
    color: var(--text-secondary);
    font-size: 0.8rem;
  }

  .turn {
    display: grid;
    gap: 0.5rem;
  }

  .current {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
  }

  .who {
    display: grid;
    min-width: 0;
  }

  .current .name {
    color: var(--blue);
    font-size: 1.1rem;
  }

  .current .points {
    font-size: clamp(2.25rem, 12vw, 3rem);
  }

  .hint {
    min-height: 1.1rem;
    color: var(--red);
    font-size: 0.85rem;
  }

  .points.bust {
    animation: shake 0.4s;
  }

  @keyframes shake {
    25% {
      transform: translateX(-8px);
    }
    75% {
      transform: translateX(8px);
    }
  }

  .pad {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    grid-auto-rows: minmax(2.75rem, 1fr);
    gap: 0.4rem;
  }

  .pad button {
    padding: 0;
    font-size: 1.1rem;
  }

  .pad .bull {
    grid-column: 1 / -1;
    background: var(--pink);
    color: #0a0a0a;
    font-weight: 600;
  }

  .done {
    text-align: center;
    display: grid;
    gap: 0.75rem;
  }
</style>
