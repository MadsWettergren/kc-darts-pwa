<script lang="ts">
  import { onMount } from "svelte";
  import type { PlayerRecord } from "../storage/db";
  import {
    MAX_NAME_LENGTH,
    PlayerError,
    addPlayer,
    deletePlayer,
    listPlayers,
    renamePlayer,
    type PlayerErrorCode,
  } from "../storage/players";
  import type { MessageKey } from "../i18n/da";
  import { t } from "../i18n/index.svelte";
  import { navigate } from "../app/router.svelte";

  const errorKey: Record<PlayerErrorCode, MessageKey> = {
    empty: "players.error.empty",
    tooLong: "players.error.tooLong",
    duplicate: "players.error.duplicate",
    notFound: "players.error.notFound",
  };

  let players = $state<PlayerRecord[]>([]);
  let loaded = $state(false);
  let listError = $state(false);

  let editing = $state<PlayerRecord | null>(null); // null means adding a new player
  let name = $state("");
  let error = $state<MessageKey | null>(null);
  let toDelete = $state<PlayerRecord | null>(null);

  let nameDialog = $state<HTMLDialogElement>();
  let deleteDialog = $state<HTMLDialogElement>();
  let input = $state<HTMLInputElement>();

  async function refresh() {
    try {
      players = await listPlayers();
      listError = false;
    } catch {
      listError = true;
    }
    loaded = true;
  }

  onMount(refresh);

  function openAdd() {
    editing = null;
    name = "";
    error = null;
    nameDialog?.showModal();
  }

  function openEdit(player: PlayerRecord) {
    editing = player;
    name = player.name;
    error = null;
    nameDialog?.showModal();
    input?.select();
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    try {
      if (editing) await renamePlayer(editing.id, name);
      else await addPlayer(name);
      nameDialog?.close();
      await refresh();
    } catch (e) {
      error =
        e instanceof PlayerError ? errorKey[e.code] : "players.error.storage";
    }
  }

  function openDelete(player: PlayerRecord) {
    toDelete = player;
    deleteDialog?.showModal();
  }

  async function confirmDelete() {
    if (toDelete) {
      try {
        await deletePlayer(toDelete.id);
      } catch (e) {
        // A player that is already gone is fine; anything else shows below.
        if (!(e instanceof PlayerError && e.code === "notFound"))
          listError = true;
      }
    }
    deleteDialog?.close();
    await refresh();
  }
</script>

<main>
  <header>
    <button onclick={() => navigate("/")}>{t("common.back")}</button>
    <h1>{t("players.title")}</h1>
    <button class="add" onclick={openAdd}>{t("players.add")}</button>
  </header>

  <div class="list">
    {#if listError}
      <p class="error" role="alert">{t("players.error.storage")}</p>
    {:else if loaded && players.length === 0}
      <p class="empty">{t("players.empty")}</p>
    {:else}
      <ul>
        {#each players as player (player.id)}
          <li>
            <span class="name">{player.name}</span>
            <button class="edit" onclick={() => openEdit(player)}>
              {t("common.edit")}
            </button>
            <button class="delete" onclick={() => openDelete(player)}>
              {t("common.delete")}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  <dialog bind:this={nameDialog}>
    <form onsubmit={save}>
      <h2>{editing ? t("players.editTitle") : t("players.addTitle")}</h2>
      <label>
        {t("players.nameLabel")}
        <input
          bind:this={input}
          bind:value={name}
          autocomplete="off"
          autocapitalize="words"
          autocorrect="off"
          spellcheck="false"
        />
      </label>
      <p class="error" role="alert">
        {error ? t(error, { max: MAX_NAME_LENGTH }) : ""}
      </p>
      <div class="actions">
        <button type="button" onclick={() => nameDialog?.close()}>
          {t("common.cancel")}
        </button>
        <button type="submit" class="primary">{t("common.save")}</button>
      </div>
    </form>
  </dialog>

  <dialog bind:this={deleteDialog}>
    <h2>{t("players.deleteTitle", { name: toDelete?.name ?? "" })}</h2>
    <p>{t("players.deleteText")}</p>
    <div class="actions">
      <button onclick={() => deleteDialog?.close()}>
        {t("common.cancel")}
      </button>
      <button class="delete" onclick={confirmDelete}>
        {t("common.delete")}
      </button>
    </div>
  </dialog>
</main>

<style>
  main {
    height: 100dvh;
    max-width: 40rem;
    margin: 0 auto;
    padding: 0.75rem;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.75rem;
  }

  header {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 0.5rem;
  }

  h1 {
    margin: 0;
    font-size: 1.25rem;
    text-align: center;
  }

  h2 {
    margin: 0 0 0.75rem;
    font-size: 1.1rem;
  }

  /* The list scrolls inside its own container. */
  .list {
    min-height: 0;
    overflow-y: auto;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.4rem;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.5rem 0.65rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
  }

  .name {
    flex: 1;
    min-width: 0;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .add {
    background: var(--pink);
    color: var(--on-color);
    font-weight: 600;
  }

  .edit {
    color: var(--blue);
  }

  .delete {
    background: var(--red);
    color: var(--on-color);
  }

  .empty {
    text-align: center;
    color: var(--text-secondary);
  }

  .error {
    min-height: 1.25rem;
    margin: 0.4rem 0;
    color: var(--red);
    font-size: 0.9rem;
  }

  label {
    display: grid;
    gap: 0.3rem;
    font-size: 0.9rem;
    color: var(--text-secondary);
  }

  input {
    font: inherit;
    font-size: 1rem;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.6rem 0.7rem;
  }
</style>
