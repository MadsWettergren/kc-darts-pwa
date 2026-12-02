<script lang="ts">
  import { t } from "../i18n/index.svelte";

  // `marks` (0 to 3 for each of the nine targets) is only given by Mickey Mouse.
  let {
    name,
    points,
    wins,
    active = false,
    marks,
  }: {
    name: string;
    points: number;
    wins: number;
    active?: boolean;
    marks?: number[];
  } = $props();

  const LABELS = ["20", "19", "18", "17", "16", "15", "B", "D", "T"];
  // No mark, one mark, two marks, closed.
  const SYMBOLS = ["", "/", "X", "⊗"];

  let el = $state<HTMLElement>();

  // Keep the active player in view when the list scrolls.
  $effect(() => {
    if (active && el) el.scrollIntoView({ block: "nearest" });
  });
</script>

<div
  class="pcard"
  class:active
  class:withmarks={marks !== undefined}
  bind:this={el}
>
  <span class="pname">{name}</span>
  <span class="ppoints">{points}</span>
  {#if marks}
    <div class="mlabels" aria-hidden="true">
      {#each LABELS as label (label)}<span>{label}</span>{/each}
    </div>
    <div
      class="msyms"
      role="img"
      aria-label={LABELS.map((label, i) => `${label}: ${marks[i]}`).join(", ")}
    >
      {#each marks as count, i (i)}<span>{SYMBOLS[count]}</span>{/each}
    </div>
  {/if}
  <span class="pwins">
    <span class="long">{t("game.wins", { n: wins })}</span><span class="short">
      {wins}
    </span>
  </span>
</div>

<style>
  /* Portrait: one thin row. */
  .pcard {
    flex: none;
    display: grid;
    align-items: center;
    column-gap: 0.4rem;
    padding: 0.3rem 0.6rem;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 10px;
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: "name points wins";
  }

  .pcard.withmarks {
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    grid-template-areas: "name points syms wins";
  }

  .pcard.active {
    border-color: var(--blue);
  }

  .pcard.active .pname {
    color: var(--blue);
  }

  .pname {
    grid-area: name;
    min-width: 0;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ppoints {
    grid-area: points;
    min-width: 2.2rem;
    text-align: right;
    font-weight: 700;
    color: var(--green);
  }

  .pwins {
    grid-area: wins;
    min-width: 1rem;
    text-align: right;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .mlabels {
    grid-area: labels;
    display: none;
  }

  .msyms {
    grid-area: syms;
    display: grid;
    grid-template-columns: repeat(9, 1rem);
    text-align: center;
    font-size: 0.85rem;
  }

  .long {
    display: none;
  }

  /* Landscape: a card, like in your old app. */
  @media (orientation: landscape) {
    .pcard {
      padding: 0.45rem 0.6rem;
      row-gap: 0.1rem;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas:
        "name name"
        "points wins";
    }

    .pcard.withmarks {
      grid-template-areas:
        "name points"
        "wins wins"
        "labels labels"
        "syms syms";
    }

    .pname {
      font-size: 1.05rem;
    }

    .ppoints {
      font-size: 1.5rem;
      text-align: left;
    }

    .pcard.withmarks .ppoints {
      font-size: 1.15rem;
      text-align: right;
    }

    .pcard.withmarks .pwins {
      text-align: left;
    }

    .mlabels,
    .msyms {
      display: grid;
      grid-template-columns: repeat(9, 1fr);
      text-align: center;
    }

    .mlabels {
      font-size: 0.7rem;
      color: var(--text-muted);
    }

    .long {
      display: inline;
    }

    .short {
      display: none;
    }
  }
</style>
