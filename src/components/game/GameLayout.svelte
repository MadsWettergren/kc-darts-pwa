<script lang="ts">
  import type { Snippet } from "svelte";
  import { t } from "../../i18n/index.svelte";

  let {
    title,
    firstTo,
    currentName,
    currentPoints,
    pointsLabel = "",
    hint = "",
    warning = "",
    bust = false,
    onLeave,
    onUndo,
    onConfirm,
    players,
    pad,
    strip,
    done,
  }: {
    title: string;
    firstTo: number;
    currentName: string;
    currentPoints: number;
    pointsLabel?: string; // a small text under the big number, for example "denne tur"
    hint?: string; // replaces the player's name for a moment, for example on a bust
    warning?: string; // a lasting message, for example that saving failed
    bust?: boolean;
    onLeave: () => void;
    onUndo: () => void;
    onConfirm: () => void;
    players: Snippet;
    pad: Snippet;
    strip?: Snippet; // a game's own strip, for example the round and its target
    done?: Snippet; // when given, it replaces the turn controls and the pad
  } = $props();
</script>

<main
  class="game"
  class:isdone={done !== undefined}
  class:hasstrip={strip !== undefined && done === undefined}
>
  <header class="top">
    <button class="leave" onclick={onLeave}>{t("game.leave")}</button>
    <h1>{title}</h1>
    <span class="first">{t("game.firstTo", { n: firstTo })}</span>
    {#if warning}<p class="warn" role="alert">{warning}</p>{/if}
  </header>

  <section class="players">
    <div class="players-inner">{@render players()}</div>
  </section>

  {#if done}
    <section class="done">{@render done()}</section>
  {:else}
    {#if strip}
      <section class="stripbox">{@render strip()}</section>
    {/if}

    <section class="turn">
      <button class="undo" onclick={onUndo}>
        <span aria-hidden="true">↻</span>
        {t("common.undo")}
      </button>
      <div class="who">
        <span class="name" class:alert={hint !== ""} role="status">
          {hint || currentName}
        </span>
        <span class="points" class:bust>{currentPoints}</span>
        {#if pointsLabel}<span class="plabel">{pointsLabel}</span>{/if}
      </div>
      <button class="confirm" onclick={onConfirm}>{t("common.confirm")}</button>
    </section>

    <section class="pad">{@render pad()}</section>
  {/if}
</main>

<style>
  /* Portrait: header, players, a row with Undo, the current player and Confirm, then the pad. */
  .game {
    min-height: 100dvh;
    max-width: 48rem;
    margin: 0 auto;
    padding: 0.6rem;
    display: grid;
    gap: 0.5rem;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(5rem, 1fr) auto auto;
    grid-template-areas: "top" "players" "turn" "pad";
  }

  .game.hasstrip {
    grid-template-rows: auto minmax(5rem, 1fr) auto auto auto;
    grid-template-areas: "top" "players" "strip" "turn" "pad";
  }

  .game.isdone {
    grid-template-rows: auto minmax(5rem, 1fr) auto;
    grid-template-areas: "top" "players" "done";
  }

  .top {
    grid-area: top;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
  }

  .top h1 {
    margin: 0;
    font-size: 1.1rem;
  }

  .leave {
    padding: 0.35rem 0.7rem;
    font-size: 0.85rem;
  }

  .first {
    margin-left: auto;
    font-size: 0.9rem;
    color: var(--text-secondary);
  }

  .warn {
    flex-basis: 100%;
    margin: 0;
    font-size: 0.85rem;
    color: var(--red);
  }

  /* The list scrolls inside its own box, and takes no height of its own. */
  .players {
    grid-area: players;
    position: relative;
    min-height: 0;
  }

  .players-inner {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .stripbox {
    grid-area: strip;
  }

  .turn {
    grid-area: turn;
    display: grid;
    grid-template-columns: 1fr 1.3fr 1fr;
    gap: 0.5rem;
    align-items: center;
  }

  .who {
    display: grid;
    justify-items: center;
    min-width: 0;
    text-align: center;
  }

  .name {
    min-height: 2.3em;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    max-width: 100%;
    font-size: 0.95rem;
    line-height: 1.1;
    color: var(--blue);
  }

  .name.alert {
    font-size: 0.8rem;
    color: var(--red);
  }

  .points {
    font-size: clamp(2rem, 9dvh, 3rem);
    font-weight: 700;
    line-height: 1;
    color: var(--green);
  }

  .plabel {
    font-size: 0.7rem;
    color: var(--text-secondary);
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

  .undo,
  .confirm {
    min-height: 2.75rem;
    border: none;
    border-radius: 12px;
    font-weight: 600;
    color: var(--on-color);
  }

  .undo {
    background: var(--pink);
  }

  .confirm {
    background: var(--green);
  }

  .pad {
    grid-area: pad;
    display: grid;
    height: clamp(14rem, 48dvh, 24rem);
    min-height: 0;
  }

  /* The key grids come from the game screens; this is what they all share. */
  .pad :global(.keys) {
    display: grid;
    gap: 0.4rem;
    min-height: 0;
  }

  .pad :global(.keys button) {
    padding: 0;
    font-size: 1.1rem;
  }

  .pad :global(.keys .bull) {
    background: var(--pink);
    border-color: transparent;
    color: var(--on-color);
    font-weight: 600;
  }

  .pad :global(.keys .wide) {
    grid-column: 1 / -1;
  }

  .done {
    grid-area: done;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 0.75rem;
    text-align: center;
  }

  .done :global(.actions) {
    width: min(100%, 24rem);
  }

  /* Landscape: players on the left, the turn in the middle, the pad on the right. */
  @media (orientation: landscape) {
    .game {
      max-width: 80rem;
      grid-template-columns: minmax(0, 30fr) minmax(0, 24fr) minmax(0, 46fr);
      grid-template-rows: auto minmax(0, 1fr) auto auto;
      grid-template-areas:
        "players top pad"
        "players who pad"
        "players undo pad"
        "players ok pad";
    }

    .game.hasstrip {
      grid-template-rows: auto auto minmax(0, 1fr) auto auto;
      grid-template-areas:
        "players top pad"
        "players strip pad"
        "players who pad"
        "players undo pad"
        "players ok pad";
    }

    .game.isdone {
      grid-template-columns: minmax(0, 30fr) minmax(0, 70fr);
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-areas:
        "players top"
        "players done";
    }

    .top {
      display: grid;
      justify-items: center;
      gap: 0.3rem;
    }

    .leave {
      justify-self: start;
    }

    .top h1 {
      max-width: 100%;
      padding: 0 0.5rem 0.25rem;
      border-bottom: 2px solid var(--pink);
      text-align: center;
      text-wrap: balance;
    }

    .first {
      margin-left: 0;
      font-size: 0.8rem;
    }

    /* Undo, the current player and Confirm become separate rows of the middle column. */
    .turn {
      display: contents;
    }

    .who {
      grid-area: who;
      align-content: center;
    }

    .name {
      font-size: 1.1rem;
    }

    /* A game with a strip never shows a message in place of the name, so no room is kept for it. */
    .game.hasstrip .name {
      min-height: 0;
    }

    .undo {
      grid-area: undo;
    }

    .confirm {
      grid-area: ok;
    }

    .pad {
      height: auto;
    }

    .pad :global(.keys) {
      height: 100%;
    }
  }

  /* A short landscape phone: tighten everything a little. */
  @media (orientation: landscape) and (max-height: 340px) {
    .game {
      padding: 0.4rem;
      gap: 0.35rem;
    }

    .top h1 {
      font-size: 1rem;
    }

    .undo,
    .confirm {
      min-height: 2.4rem;
    }
  }
</style>
