<script lang="ts">
  import StatisticsView from "../components/StatisticsView.svelte";
  import { modeKey } from "../domain/games";
  import { t } from "../i18n/index.svelte";
  import { navigate } from "../app/router.svelte";
  import type { LeaderboardMode } from "../storage/db";
  import {
    LEADERBOARD_MODES,
    getLeaderboard,
    type RankedRow,
  } from "../storage/games/leaderboard";

  const medals = ["🥇", "🥈", "🥉"];

  let view = $state<"ranking" | "statistics">("ranking");
  let mode = $state<LeaderboardMode>("501");
  let rows = $state<RankedRow[]>([]);
  let loaded = $state(false);
  let failed = $state(false);

  // Loads the list again whenever the tab changes. If the tab changes again before the
  // answer arrives, the old answer is thrown away.
  $effect(() => {
    const current = mode;
    let stale = false;
    loaded = false;
    failed = false;
    getLeaderboard(current).then(
      (result) => {
        if (stale) return;
        rows = result;
        loaded = true;
      },
      () => {
        if (stale) return;
        failed = true;
        loaded = true;
      },
    );
    return () => {
      stale = true;
    };
  });
</script>

<main>
  <header>
    <button onclick={() => navigate("/")}>{t("common.back")}</button>
    <div class="switch">
      <button
        class:on={view === "ranking"}
        aria-pressed={view === "ranking"}
        onclick={() => (view = "ranking")}
      >
        {t("stats.view.ranking")}
      </button>
      <button
        class:on={view === "statistics"}
        aria-pressed={view === "statistics"}
        onclick={() => (view = "statistics")}
      >
        {t("stats.view.statistics")}
      </button>
    </div>
  </header>

  {#if view === "ranking"}
    <div class="ranking">
      <div class="tabs" role="tablist">
        {#each LEADERBOARD_MODES as m (m)}
          <button
            role="tab"
            aria-selected={mode === m}
            class:selected={mode === m}
            onclick={() => (mode = m)}
          >
            {t(modeKey[m])}
          </button>
        {/each}
      </div>

      <div class="list">
        {#if failed}
          <p class="error" role="alert">{t("leaderboard.error")}</p>
        {:else if loaded && rows.length === 0}
          <div class="empty">
            <strong>{t("leaderboard.empty.title")}</strong>
            <span>{t("leaderboard.empty.text")}</span>
          </div>
        {:else if loaded}
          <ol>
            <li class="head" aria-hidden="true">
              <span></span>
              <span></span>
              <span class="num">{t("leaderboard.games")}</span>
              <span class="num">{t("leaderboard.legs")}</span>
            </li>
            {#each rows as row (row.key)}
              <li>
                <span class="rank">{medals[row.rank - 1] ?? row.rank}</span>
                <span class="name">{row.playerName}</span>
                <span class="num wins">{row.wins}</span>
                <span class="num legs">{row.legs}</span>
              </li>
            {/each}
          </ol>
        {/if}
      </div>
    </div>
  {:else}
    <StatisticsView />
  {/if}
</main>

<style>
  main {
    height: 100dvh;
    max-width: 40rem;
    margin: 0 auto;
    padding: 0.75rem;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.6rem;
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .switch {
    margin-left: auto;
    display: flex;
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }

  .switch button {
    border: none;
    border-radius: 0;
    background: none;
    padding: 0.45rem 0.9rem;
    font-size: 0.9rem;
  }

  .switch .on {
    background: var(--pink);
    color: var(--on-color);
    font-weight: 700;
  }

  .ranking {
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.6rem;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.35rem;
  }

  .tabs button {
    padding: 0.5rem 0.2rem;
    font-size: clamp(0.75rem, 3.2vw, 0.95rem);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tabs .selected {
    background: var(--pink);
    border-color: transparent;
    color: var(--on-color);
    font-weight: 700;
  }

  /* The list scrolls inside its own container. */
  .list {
    min-height: 0;
    overflow-y: auto;
  }

  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
  }

  li {
    display: grid;
    grid-template-columns: 2.5rem minmax(0, 1fr) 3.5rem 3.5rem;
    align-items: center;
    gap: 0.4rem;
    padding: 0.55rem 0.65rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
  }

  li.head {
    background: none;
    border: none;
    padding-block: 0;
    color: var(--text-secondary);
    font-size: 0.8rem;
  }

  .rank {
    font-size: 1.25rem;
    text-align: center;
  }

  .name {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .num {
    text-align: right;
  }

  .wins {
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--green);
  }

  .legs {
    color: var(--text-secondary);
  }

  .empty {
    display: grid;
    gap: 0.4rem;
    justify-items: center;
    margin-top: 2rem;
    text-align: center;
    color: var(--text-secondary);
  }

  .empty strong {
    font-size: 1.2rem;
    color: var(--text);
  }

  .error {
    color: var(--red);
  }
</style>
