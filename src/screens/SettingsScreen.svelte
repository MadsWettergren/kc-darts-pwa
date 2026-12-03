<script lang="ts">
  import { onMount } from "svelte";
  import { canShareBackup, downloadBackup, shareBackup } from "../platform/backupFile";
  import type { MessageKey } from "../i18n/da";
  import { formatDate } from "../i18n/format";
  import { i18n, setLocale, t } from "../i18n/index.svelte";
  import { LANGUAGE_NAMES, LOCALES } from "../i18n/locale";
  import { navigate } from "../app/router.svelte";
  import { endGame } from "../app/session.svelte";
  import {
    BackupError,
    MAX_BACKUP_CHARACTERS,
    backupFileName,
    createBackup,
    parseBackup,
    restoreBackup,
    serializeBackup,
    summarizeBackup,
    type BackupErrorCode,
    type BackupFile,
  } from "../storage/safety/backup";
  import { readLastBackup, writeLastBackup } from "../storage/safety/backupStatus";
  import { loadCurrentGame } from "../storage/games/currentGame";
  import {
    isStoragePersistent,
    requestPersistentStorage,
  } from "../storage/safety/persist";
  import { isWipeConfirmed, wipeAllData } from "../storage/safety/wipe";

  type Counts = { players: number; gameWins: number; games: number };
  // What the confirmation dialog shows: the file, and what is on the device now.
  type Pending = {
    backup: BackupFile;
    fileCounts: Counts;
    deviceCounts: Counts;
    hasGame: boolean;
  };

  const errorKey: Record<BackupErrorCode, MessageKey> = {
    notJson: "settings.error.notJson",
    notABackup: "settings.error.notABackup",
    newerVersion: "settings.error.newerVersion",
    invalid: "settings.error.invalid",
    tooLarge: "settings.error.tooLarge",
  };

  let lastBackup = $state<number | null>(null);
  let canShare = $state(false);
  let persisted = $state<boolean | null>(null);
  let busy = $state(false);
  let message = $state("");
  let failed = $state(false);
  let pending = $state.raw<Pending | null>(null);

  let fileInput = $state<HTMLInputElement>();
  let confirmDialog = $state<HTMLDialogElement>();

  let wipeDialog = $state<HTMLDialogElement>();
  let wipeCounts = $state<Counts | null>(null);
  let wipeText = $state("");

  onMount(async () => {
    lastBackup = readLastBackup();
    canShare = canShareBackup();
    persisted = await isStoragePersistent();
  });

  function counts(c: Counts): string {
    const players =
      c.players === 1
        ? t("count.player.one")
        : t("count.player.other", { n: c.players });
    const wins =
      c.gameWins === 1
        ? t("count.win.one")
        : t("count.win.other", { n: c.gameWins });
    const games =
      c.games === 1
        ? t("count.game.one")
        : t("count.game.other", { n: c.games });
    return `${players}, ${wins}, ${games}`;
  }

  const dateOf = (when: number | string) =>
    formatDate(typeof when === "number" ? when : Date.parse(when), i18n.locale);

  function show(text: string) {
    message = text;
    failed = false;
  }

  function showError(key: MessageKey) {
    message = t(key);
    failed = true;
  }

  // Saves the backup as a file, or opens the share sheet.
  async function save(share: boolean) {
    busy = true;
    message = "";
    try {
      const text = serializeBackup(await createBackup());
      const name = backupFileName();
      if (share) {
        if (!(await shareBackup(text, name))) return; // the share sheet was closed
        show(t("settings.shared"));
      } else {
        downloadBackup(text, name);
        show(t("settings.saved", { name }));
      }
      lastBackup = Date.now();
      writeLastBackup(lastBackup);
    } catch {
      showError("settings.saveFailed");
    } finally {
      busy = false;
    }
  }

  // A file was chosen. Nothing is changed here: it is only checked, and then the person is asked.
  async function onFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ""; // so that choosing the same file again works
    if (!file) return;

    busy = true;
    message = "";
    try {
      if (file.size > MAX_BACKUP_CHARACTERS) throw new BackupError("tooLarge");
      const backup = parseBackup(await file.text());
      pending = {
        backup,
        fileCounts: summarizeBackup(backup),
        deviceCounts: summarizeBackup(await createBackup()),
        hasGame: (await loadCurrentGame()) !== null,
      };
      confirmDialog?.showModal();
    } catch (error) {
      showError(
        error instanceof BackupError
          ? errorKey[error.code]
          : "settings.error.unreadable",
      );
    } finally {
      busy = false;
    }
  }

  // The person confirmed: everything on the device is replaced.
  async function confirmRestore() {
    if (!pending) return;
    const { backup, fileCounts } = pending;
    busy = true;
    try {
      await restoreBackup(backup);
      endGame(); // the game in progress was deleted by the restore
      lastBackup = Date.parse(backup.exportedAt); // the data now matches that file
      writeLastBackup(lastBackup);
      confirmDialog?.close();
      show(t("settings.restored", { counts: counts(fileCounts) }));
    } catch {
      confirmDialog?.close();
      showError("settings.restoreFailed");
    } finally {
      busy = false;
    }
  }

  async function protect() {
    busy = true;
    const granted = await requestPersistentStorage();
    persisted = await isStoragePersistent();
    if (granted) message = "";
    else showError("settings.protectFailed");
    busy = false;
  }

  // Opens the dialog and shows what is about to be deleted.
  async function openWipe() {
    message = "";
    wipeText = "";
    try {
      wipeCounts = summarizeBackup(await createBackup());
    } catch {
      wipeCounts = null;
    }
    wipeDialog?.showModal();
  }

  // The person has typed the word and pressed the red button: everything is deleted.
  async function confirmWipe() {
    if (!isWipeConfirmed(wipeText, t("settings.wipeWord"))) return;
    busy = true;
    try {
      await wipeAllData();
      endGame(); // the game in progress was deleted too
      lastBackup = null;
      wipeDialog?.close();
      show(t("settings.wiped"));
    } catch {
      wipeDialog?.close();
      showError("settings.wipeFailed");
    } finally {
      busy = false;
    }
  }
</script>

<main>
  <header>
    <button onclick={() => navigate("/")}>{t("common.back")}</button>
    <h1>{t("settings.title")}</h1>
  </header>

  <div class="content">
    <section>
      <h2>{t("settings.language")}</h2>
      <div class="buttons">
        {#each LOCALES as code (code)}
          <button
            class:primary={i18n.locale === code}
            aria-pressed={i18n.locale === code}
            onclick={() => setLocale(code)}
          >
            {LANGUAGE_NAMES[code]}
          </button>
        {/each}
      </div>
    </section>
    <section>
      <h2>{t("settings.backup")}</h2>
      <p>{t("settings.backupText")}</p>
      <p class="last">
        {lastBackup === null
          ? t("settings.neverBackedUp")
          : t("settings.lastBackup", { date: dateOf(lastBackup) })}
      </p>
      <div class="buttons">
        <button class="primary" disabled={busy} onclick={() => save(false)}>
          {t("settings.save")}
        </button>
        {#if canShare}
          <button disabled={busy} onclick={() => save(true)}>
            {t("settings.share")}
          </button>
        {/if}
      </div>
    </section>

    <section>
      <h2>{t("settings.restore")}</h2>
      <p class="replace">{t("settings.restoreWarning")}</p>
      <input
        bind:this={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onchange={onFile}
      />
      <div class="buttons">
        <button disabled={busy} onclick={() => fileInput?.click()}>
          {t("settings.restore")}
        </button>
      </div>
    </section>

    {#if persisted !== null}
      <section>
        <h2>{t("settings.storage")}</h2>
        <p>
          {persisted
            ? t("settings.storageProtected")
            : t("settings.storageNotProtected")}
        </p>
        {#if !persisted}
          <div class="buttons">
            <button disabled={busy} onclick={protect}>
              {t("settings.protect")}
            </button>
          </div>
        {/if}
      </section>
    {/if}

    <section class="danger-zone">
      <h2>{t("settings.wipe")}</h2>
      <p class="replace">{t("settings.wipeText")}</p>
      <div class="buttons">
        <button class="danger" disabled={busy} onclick={openWipe}>
          {t("settings.wipe")}
        </button>
      </div>
    </section>

    <p class="message" class:failed role={failed ? "alert" : "status"}>
      {message}
    </p>
  </div>

  <dialog bind:this={confirmDialog} onclose={() => (pending = null)}>
    {#if pending}
      <h2>{t("settings.restoreTitle")}</h2>
      <p class="replace"><strong>{t("settings.restoreReplace")}</strong></p>
      <dl class="compare">
        <div>
          <dt>{t("settings.nowOnDevice")}</dt>
          <dd>{counts(pending.deviceCounts)}</dd>
        </div>
        <div>
          <dt>
            {t("settings.inFile", { date: dateOf(pending.backup.exportedAt) })}
          </dt>
          <dd>{counts(pending.fileCounts)}</dd>
        </div>
      </dl>
      {#if pending.hasGame}
        <p>{t("settings.gameDeleted")}</p>
      {/if}
      <!-- Annuller comes first, so it is the button that has the focus. -->
      <div class="actions">
        <button onclick={() => confirmDialog?.close()}>
          {t("common.cancel")}
        </button>
        <button class="danger" disabled={busy} onclick={confirmRestore}>
          {t("settings.confirmReplace")}
        </button>
      </div>
    {/if}
  </dialog>

  <dialog bind:this={wipeDialog}>
    <h2>{t("settings.wipeTitle")}</h2>
    <p class="replace"><strong>{t("settings.wipeWarning")}</strong></p>
    {#if wipeCounts}
      <p>{t("settings.nowOnDevice")}: {counts(wipeCounts)}</p>
    {/if}
    <p>{t("settings.gameDeleted")}</p>
    <div class="buttons">
      <button disabled={busy} onclick={() => save(false)}>
        {t("settings.wipeBackupFirst")}
      </button>
    </div>
    <label>
      {t("settings.wipeType", { word: t("settings.wipeWord") })}
      <input
        bind:value={wipeText}
        autocomplete="off"
        autocapitalize="characters"
        autocorrect="off"
        spellcheck="false"
      />
    </label>
    <p class="message" class:failed role={failed ? "alert" : "status"}>
      {message}
    </p>
    <div class="actions">
      <button onclick={() => wipeDialog?.close()}>{t("common.cancel")}</button>
      <button
        class="danger"
        disabled={busy || !isWipeConfirmed(wipeText, t("settings.wipeWord"))}
        onclick={confirmWipe}
      >
        {t("settings.wipeConfirm")}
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
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  h1 {
    margin: 0;
    font-size: 1.25rem;
  }

  h2 {
    margin: 0 0 0.4rem;
    font-size: 1.05rem;
  }

  /* The content scrolls inside its own box. */
  .content {
    min-height: 0;
    overflow-y: auto;
    display: grid;
    align-content: start;
    gap: 0.75rem;
  }

  section {
    padding: 0.85rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
  }

  p {
    margin: 0 0 0.6rem;
    font-size: 0.92rem;
  }

  .last {
    color: var(--text-secondary);
  }

  .replace {
    padding-left: 0.6rem;
    border-left: 3px solid var(--red);
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .danger {
    background: var(--red);
    border-color: transparent;
    color: var(--on-color);
    font-weight: 600;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .message {
    min-height: 1.3rem;
    margin: 0;
    color: var(--text-secondary);
  }

  .message.failed {
    color: var(--red);
  }

  .compare {
    display: grid;
    gap: 0.5rem;
    margin: 0 0 0.75rem;
  }

  .compare div {
    padding: 0.5rem 0.65rem;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
  }

  dt {
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  dd {
    margin: 0.1rem 0 0;
    font-weight: 600;
  }

  .danger-zone {
    border-color: var(--red);
  }

  label {
    display: grid;
    gap: 0.3rem;
    margin: 0.75rem 0 0.4rem;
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
