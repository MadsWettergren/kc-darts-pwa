<script lang="ts">
  import { onMount } from "svelte";
  import { formatDate, formatDecimal, formatPercent } from "../i18n/format";
  import { modeKey } from "../domain/games";
  import { i18n, t } from "../i18n/index.svelte";
  import {
    firstGameAt,
    headToHead,
    knownPlayers,
    mostActivePlayerId,
    mostCommonOpponentId,
    playerStats,
    type ModeFilter,
  } from "../domain/statistics";
  import type { GameRecord } from "../storage/db";
  import { listGames } from "../storage/games/finishedGames";

  const MODES: ModeFilter[] = ["all", "501", "301", "mickeyMouse", "bermuda"];

  let games = $state.raw<GameRecord[]>([]);
  let loaded = $state(false);
  let failed = $state(false);

  let mode = $state<ModeFilter>("all");
  // What the person picked. If it does not exist in the chosen mode, the first choice is used.
  let chosenPlayer = $state<string | null>(null);
  let chosenOpponent = $state<string | null>(null);

  onMount(async () => {
    try {
      games = await listGames();
    } catch {
      failed = true;
    }
    loaded = true;
  });

  const players = $derived(knownPlayers(games, mode));

  const playerId = $derived.by(() => {
    if (chosenPlayer && players.some((p) => p.id === chosenPlayer))
      return chosenPlayer;
    return mostActivePlayerId(games, mode);
  });

  const others = $derived(players.filter((p) => p.id !== playerId));

  const opponentId = $derived.by(() => {
    if (chosenOpponent && others.some((p) => p.id === chosenOpponent))
      return chosenOpponent;
    if (playerId === null) return null;
    return mostCommonOpponentId(games, playerId, mode) ?? others[0]?.id ?? null;
  });

  const stats = $derived(playerId ? playerStats(games, playerId, mode) : null);
  const versus = $derived(
    playerId && opponentId
      ? headToHead(games, playerId, opponentId, mode)
      : null,
  );
  const since = $derived(firstGameAt(games));
  const showAverages = $derived(
    mode === "all" || mode === "501" || mode === "301",
  );

  const nameOf = (id: string | null) =>
    players.find((p) => p.id === id)?.name ?? "";
  const label = (m: ModeFilter) =>
    m === "all" ? t("stats.mode.all") : t(modeKey[m]);
</script>

<div class="view">
  <div class="tabs" role="tablist">
    {#each MODES as m (m)}
      <button
        role="tab"
        aria-selected={mode === m}
        class:selected={mode === m}
        onclick={() => (mode = m)}
      >
        {label(m)}
      </button>
    {/each}
  </div>

  <div class="scroll">
    {#if failed}
      <p class="error" role="alert">{t("stats.error")}</p>
    {:else if loaded && games.length === 0}
      <div class="empty">
        <strong>{t("stats.empty.title")}</strong>
        <span>{t("stats.empty.text")}</span>
      </div>
    {:else if loaded && stats && playerId}
      <div class="body">
        <section class="panel">
          <label class="pick">
            <span>{t("stats.player")}</span>
            <select
              onchange={(e) => (chosenPlayer = e.currentTarget.value)}
              disabled={players.length < 2}
            >
              {#each players as p (p.id)}
                <option value={p.id} selected={p.id === playerId}>
                  {p.name}
                </option>
              {/each}
            </select>
          </label>

          <div class="tiles four">
            <div class="tile">
              <small>{t("stats.games")}</small><b>{stats.gamesPlayed}</b>
            </div>
            <div class="tile">
              <small>{t("stats.wins")}</small><b>{stats.gamesWon}</b>
            </div>
            <div class="tile">
              <small>{t("stats.winRate")}</small><b>
                {formatPercent(stats.winRate, i18n.locale)}
              </b>
            </div>
            <div class="tile">
              <small>{t("stats.rounds")}</small><b>{stats.roundWins}</b>
            </div>
          </div>

          {#if showAverages}
            <p class="section">{t("stats.x01Only")}</p>
            <div class="tiles three">
              <div class="tile">
                <small>{t("stats.average")}</small><b>
                  {formatDecimal(stats.threeDartAverage, 1, i18n.locale)}
                </b>
              </div>
              <div class="tile">
                <small>{t("stats.pointsPerTurn")}</small><b>
                  {formatDecimal(stats.pointsPerTurn, 1, i18n.locale)}
                </b>
              </div>
              <div class="tile">
                <small>{t("stats.bestTurn")}</small><b>
                  {stats.x01Games > 0 ? stats.bestTurn : "–"}
                </b>
              </div>
            </div>
          {/if}
        </section>

        <section class="panel">
          {#if others.length === 0}
            <p class="note">{t("stats.needTwo")}</p>
          {:else if versus}
            <label class="pick">
              <span>{t("stats.versus")}</span>
              <select
                onchange={(e) => (chosenOpponent = e.currentTarget.value)}
              >
                {#each others as p (p.id)}
                  <option value={p.id} selected={p.id === opponentId}>
                    {p.name}
                  </option>
                {/each}
              </select>
            </label>

            {#if versus.games === 0}
              <p class="note">{t("stats.noShared")}</p>
            {:else}
              <div class="versus">
                <div class="score">
                  <span class="num">{versus.winsA}</span>
                  <span class="shared">
                    {t("stats.sharedGames", { n: versus.games })}
                  </span>
                  <span class="num">{versus.winsB}</span>
                </div>
                <div class="bar" aria-hidden="true">
                  {#if versus.winsA > 0}<i
                      class="a"
                      style="flex: {versus.winsA}"
                    ></i>{/if}
                  {#if versus.others > 0}<i
                      class="o"
                      style="flex: {versus.others}"
                    ></i>{/if}
                  {#if versus.winsB > 0}<i
                      class="b"
                      style="flex: {versus.winsB}"
                    ></i>{/if}
                </div>
                <div class="names">
                  <span>{nameOf(playerId)}</span>
                  <span>
                    {versus.others > 0
                      ? t("stats.wonByOthers", { n: versus.others })
                      : ""}
                  </span>
                  <span>{nameOf(opponentId)}</span>
                </div>
              </div>
            {/if}
          {/if}
        </section>
      </div>

      {#if since !== null}
        <p class="since">
          {t("stats.since", { date: formatDate(since, i18n.locale) })}
        </p>
      {/if}
    {/if}
  </div>
</div>

<style>
  .view {
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.6rem;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.35rem;
  }

  .tabs button {
    min-height: 2.4rem;
    padding: 0.3rem 0.15rem;
    font-size: clamp(0.7rem, 2.8vw, 0.9rem);
    line-height: 1.1;
  }

  .tabs .selected {
    background: var(--pink);
    border-color: transparent;
    color: var(--on-color);
    font-weight: 700;
  }

  /* The page scrolls inside its own box. */
  .scroll {
    min-height: 0;
    overflow-y: auto;
  }

  .body {
    display: grid;
    gap: 0.75rem;
    align-content: start;
  }

  .panel {
    display: grid;
    gap: 0.5rem;
    align-content: start;
    min-width: 0;
    container-type: inline-size;
  }

  .pick {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0 0.75rem;
    min-height: 2.6rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }

  select {
    flex: 1;
    min-width: 0;
    font: inherit;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text);
    background: transparent;
    border: none;
    text-align: right;
    padding: 0.4rem 0;
  }

  select option {
    background: var(--card);
    color: var(--text);
  }

  .tiles {
    display: grid;
    gap: 0.4rem;
  }

  .tiles.four {
    grid-template-columns: 1fr 1fr;
  }

  .tiles.three {
    grid-template-columns: repeat(3, 1fr);
  }

  .tile {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.1rem;
    min-width: 0;
    min-height: 3.2rem;
    padding: 0.4rem 0.6rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
  }

  .tile small {
    font-size: 0.75rem;
    line-height: 1.15;
    color: var(--text-secondary);
  }

  .tile b {
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1.1;
    color: var(--green);
  }

  .section {
    margin: 0.25rem 0 0;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .versus {
    display: grid;
    gap: 0.4rem;
    padding: 0.6rem 0.75rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
  }

  .score {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
  }

  .num {
    font-size: 1.8rem;
    font-weight: 700;
    line-height: 1;
  }

  .shared {
    font-size: 0.8rem;
    color: var(--text-secondary);
    text-align: center;
  }

  .bar {
    display: flex;
    height: 0.5rem;
    gap: 2px;
    border-radius: 999px;
    overflow: hidden;
  }

  .bar i {
    display: block;
  }

  .bar .a {
    background: var(--blue);
  }

  .bar .o {
    background: var(--border);
  }

  .bar .b {
    background: var(--pink);
  }

  .names {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .names span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .since {
    margin: 0.75rem 0 0.25rem;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .note {
    margin: 0.25rem 0;
    font-size: 0.9rem;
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

  /* Landscape: one player's numbers on the left, the comparison on the right. */
  @media (orientation: landscape) {
    .body {
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
  }

  /* Four tiles in a row only when the panel is wide enough for a number like "100 %". */
  @container (min-width: 28rem) {
    .tiles.four {
      grid-template-columns: repeat(4, 1fr);
    }
  }
</style>
