<script lang="ts">
  import type { Snippet } from "svelte";
  import type { GameStatus } from "../../domain/games";
  import { t } from "../../i18n/index.svelte";
  import { replace, setLeaveGuard } from "../../app/router.svelte";
  import { endGame, session } from "../../app/session.svelte";
  import GameLayout from "./GameLayout.svelte";
  import { playFanfare } from "../../platform/sound.svelte";
  import { keepScreenOn } from "../../platform/wakelock";

  // Everything every game has in common: the layout, the win dialog, the leave dialog,
  // the Back-button guard and the finished screen. A game screen supplies only its own
  // pad, its player cards and what its buttons do.
  let {
    title,
    firstTo,
    status,
    winnerName = "",
    currentName,
    currentPoints,
    pointsLabel = "",
    hint = "",
    bust = false,
    onUndo,
    onConfirm,
    onConfirmWin,
    onNewGame,
    players,
    pad,
    strip,
    children,
  }: {
    title: string;
    firstTo: number;
    status: GameStatus;
    winnerName?: string;
    currentName: string;
    currentPoints: number;
    pointsLabel?: string; // a small text under the big number, for example "denne tur"
    hint?: string;
    bust?: boolean;
    onUndo: () => void;
    onConfirm: () => void;
    onConfirmWin: () => void;
    onNewGame: () => void;
    players: Snippet;
    pad: Snippet;
    strip?: Snippet; // a game's own strip, for example the round and its target
    children?: Snippet; // extra dialogs a game needs, for example the number picker
  } = $props();

  let winDialog = $state<HTMLDialogElement>();
  let leaveDialog = $state<HTMLDialogElement>();

  const pending = $derived(status === "roundWon" || status === "gameWon");

  // The screen stays on while the game is being played, and not on the finished screen.
  const live = $derived(status !== "finished");

  $effect(() => {
    if (!live) return;
    return keepScreenOn();
  });

  // Open and close the native dialog to match the game status.
  $effect(() => {
    if (!winDialog) return;
    if (pending && !winDialog.open) winDialog.showModal();
    if (!pending && winDialog.open) winDialog.close();
  });

  // Esc on the win dialog counts as Cancel, which is Undo.
  function onWinCancel(event: Event) {
    event.preventDefault();
    onUndo();
  }

  // The browser's Back button and the Android back gesture ask before leaving a game.
  $effect(() => {
    setLeaveGuard({
      shouldBlock: () => status !== "finished",
      onBlocked: () => {
        if (leaveDialog && !leaveDialog.open) leaveDialog.showModal();
      },
    });
    return () => setLeaveGuard(null);
  });

  // Confirming a game win plays the fanfare.
  function confirmWin() {
    if (status === "gameWon") playFanfare();
    onConfirmWin();
  }

  function leave() {
    leaveDialog?.close();
    setLeaveGuard(null);
    const finished = status === "finished";
    // Replace, so the browser's Back does not return into the game just left.
    replace("/");
    // An unfinished game stays saved, so it can be continued from the menu.
    if (finished) endGame();
  }
</script>

{#snippet done()}
  <p class="won">{t("game.wonBanner", { name: winnerName })}</p>
  <p class="error" role="alert">
    {session.saveFailed ? t("game.recordFailed") : ""}
  </p>
  <div class="actions">
    <button onclick={leave}>{t("game.toMenu")}</button>
    <button class="primary" onclick={onNewGame}>{t("game.newGame")}</button>
  </div>
{/snippet}

<GameLayout
  {title}
  {firstTo}
  {currentName}
  {currentPoints}
  {pointsLabel}
  {hint}
  {bust}
  warning={session.saveFailed && status !== "finished"
    ? t("game.saveFailed")
    : ""}
  onLeave={() => leaveDialog?.showModal()}
  {onUndo}
  {onConfirm}
  {players}
  {pad}
  {strip}
  done={status === "finished" ? done : undefined}
/>

<dialog bind:this={winDialog} oncancel={onWinCancel}>
  <p>
    {t(status === "gameWon" ? "dialog.gameWon" : "dialog.roundWon", {
      name: winnerName,
    })}
  </p>
  <div class="actions">
    <button onclick={onUndo}>{t("common.cancel")}</button>
    <button class="primary" onclick={confirmWin}>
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

{@render children?.()}

<style>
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
