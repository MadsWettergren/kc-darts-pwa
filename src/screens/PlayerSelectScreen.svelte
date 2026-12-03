<script lang="ts">
  import { onMount } from "svelte";
  import type { PlayerRecord } from "../storage/db";
  import { listPlayers } from "../storage/players";
  import {
    MAX_FIRST_TO,
    MAX_PLAYERS,
    MIN_FIRST_TO,
    MIN_PLAYERS,
  } from "../engines/x01";
  import type { Mode } from "../app/routes";
  import { t } from "../i18n/index.svelte";
  import { navigate } from "../app/router.svelte";
  import { isUnfinished, modeKey } from "../domain/games";
  import {
    session,
    startBermuda,
    startCricket,
    startX01,
  } from "../app/session.svelte";

  let { mode }: { mode: Mode } = $props();

  let all = $state<PlayerRecord[]>([]);
  let loaded = $state(false);
  let failed = $state(false);
  let selected = $state<PlayerRecord[]>([]); // the order here is the turn order
  let firstTo = $state(2);
  let replaceDialog = $state<HTMLDialogElement>();

  const available = $derived(
    all.filter((p) => !selected.some((s) => s.id === p.id)),
  );
  const full = $derived(selected.length >= MAX_PLAYERS);
  const canStart = $derived(selected.length >= MIN_PLAYERS);

  onMount(async () => {
    try {
      all = await listPlayers();
    } catch {
      failed = true;
    }
    loaded = true;
  });

  function select(player: PlayerRecord) {
    if (!full) selected = [...selected, player];
  }

  function remove(id: string) {
    selected = selected.filter((p) => p.id !== id);
  }

  function move(index: number, step: -1 | 1) {
    const target = index + step;
    if (target < 0 || target >= selected.length) return;
    const next = [...selected];
    [next[index], next[target]] = [next[target], next[index]];
    selected = next;
  }

  function start() {
    if (!canStart) return;
    if (session.game && isUnfinished(session.game)) replaceDialog?.showModal();
    else begin();
  }

  function begin() {
    replaceDialog?.close();
    const players = selected.map(({ id, name }) => ({ id, name }));
    if (mode === "mickeyMouse") startCricket({ firstTo, players });
    else if (mode === "bermuda") startBermuda({ firstTo, players });
    else startX01({ startScore: mode === "301" ? 301 : 501, firstTo, players });
    navigate("/game/" + mode);
  }
</script>

<main>
  <header>
    <button onclick={() => navigate("/")}>{t("common.back")}</button>
    <h1>{t("select.title")}: {t(modeKey[mode])}</h1>
  </header>

  <div class="panels">
    <section class="panel">
      <h2>{t("select.players")}</h2>
      <div class="list">
        {#if failed}
          <p class="error" role="alert">{t("players.error.storage")}</p>
        {:else if loaded && all.length === 0}
          <p class="empty">{t("select.noPlayers")}</p>
          <button class="primary" onclick={() => navigate("/players")}>
            {t("select.addPlayers")}
          </button>
        {:else}
          <ul>
            {#each available as player (player.id)}
              <li>
                <span class="name">{player.name}</span>
                <button
                  class="pick"
                  disabled={full}
                  onclick={() => select(player)}
                >
                  {t("select.select")}
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </section>

    <section class="panel">
      <h2>{t("select.selected")}</h2>
      <div class="list">
        {#if selected.length === 0}
          <p class="empty">{t("select.nobodySelected")}</p>
        {:else}
          <ul>
            {#each selected as player, i (player.id)}
              <li>
                <span class="order">{i + 1}</span>
                <span class="name">{player.name}</span>
                <button
                  class="step"
                  aria-label={t("common.moveUp")}
                  disabled={i === 0}
                  onclick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  class="step"
                  aria-label={t("common.moveDown")}
                  disabled={i === selected.length - 1}
                  onclick={() => move(i, 1)}
                >
                  ↓
                </button>
                <button class="remove" onclick={() => remove(player.id)}>
                  {t("select.remove")}
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </section>

    <section class="panel settings">
      <h2>{t("select.settings")}</h2>
      <div class="stepper">
        <span>{t("select.firstTo")}</span>
        <button
          aria-label={t("select.fewer")}
          disabled={firstTo <= MIN_FIRST_TO}
          onclick={() => (firstTo -= 1)}
        >
          −
        </button>
        <strong>{firstTo}</strong>
        <button
          aria-label={t("select.more")}
          disabled={firstTo >= MAX_FIRST_TO}
          onclick={() => (firstTo += 1)}
        >
          +
        </button>
      </div>
      <p class="hint">
        {canStart ? "" : t("select.needMore", { min: MIN_PLAYERS })}
      </p>
      <button class="primary start" disabled={!canStart} onclick={start}>
        {t("select.start")}
      </button>
    </section>
  </div>

  <dialog bind:this={replaceDialog}>
    <p><strong>{t("select.replaceTitle")}</strong></p>
    <p>{t("select.replaceText")}</p>
    <div class="actions">
      <button onclick={() => replaceDialog?.close()}>
        {t("common.cancel")}
      </button>
      <button class="primary" onclick={begin}>{t("select.replace")}</button>
    </div>
  </dialog>
</main>

<style>
  main {
    height: 100dvh;
    max-width: 60rem;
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

  h1 {
    margin: 0;
    font-size: 1.25rem;
  }

  h2 {
    margin: 0;
    font-size: 1rem;
    color: var(--text-secondary);
  }

  /* Portrait: the two lists stack, and the settings sit below them. */
  .panels {
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 0.6rem;
  }

  /* A wider portrait screen, such as a tablet held upright: the lists go side by side. */
  @media (orientation: portrait) and (min-width: 36rem) {
    .panels {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
    }

    .panel.settings {
      grid-column: 1 / -1;
    }
  }

  /* Landscape: three columns whatever the width, so each list gets the full height. */
  @media (orientation: landscape) {
    .panels {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(10rem, 13rem);
      grid-template-rows: minmax(0, 1fr);
    }
  }

  .panel {
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.4rem;
  }

  .panel.settings {
    grid-template-rows: auto;
    align-content: start;
    gap: 0.6rem;
  }

  /* Each list scrolls inside its own container. */
  .list {
    min-height: 0;
    overflow-y: auto;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.5rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
  }

  li button {
    padding: 0.35rem 0.55rem;
  }

  .name {
    flex: 1;
    min-width: 0;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .order {
    color: var(--text-secondary);
    font-size: 0.85rem;
    min-width: 1rem;
  }

  .pick {
    background: var(--pink);
    color: var(--on-color);
    font-weight: 600;
  }

  .remove {
    background: var(--red);
    color: var(--on-color);
  }

  button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .stepper {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .stepper span {
    flex: 1;
  }

  .stepper strong {
    min-width: 1.5rem;
    text-align: center;
    font-size: 1.25rem;
  }

  .stepper button {
    width: 2.5rem;
    padding: 0.4rem 0;
  }

  .hint {
    min-height: 1.1rem;
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.85rem;
  }

  .start {
    padding: 0.8rem;
  }

  .empty {
    color: var(--text-secondary);
    margin: 0.25rem 0 0.5rem;
  }

  .error {
    color: var(--red);
  }
</style>
