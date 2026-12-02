<script lang="ts">
  import { navigate } from "../router.svelte";
  import { t } from "../i18n/index.svelte";
  import { session } from "../session.svelte";
  import { gameMode, gamePlayers, isUnfinished, modeKey } from "../games";
  import { setMuted, sound } from "../sound.svelte";

  const logo = import.meta.env.BASE_URL + "appicon.png";

  // An unfinished game can be continued; a finished one has nothing left to continue.
  const saved = $derived(
    session.game && isUnfinished(session.game) ? session.game : null,
  );
</script>

<main>
  <button
    class="mute"
    aria-label={t("menu.sound")}
    aria-pressed={!sound.muted}
    onclick={() => setMuted(!sound.muted)}
  >
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      {#if sound.muted}
        <path d="M22 9l-6 6M16 9l6 6" />
      {:else}
        <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
      {/if}
    </svg>
  </button>
  <div class="brand">
    <img class="logo" src={logo} alt="" />
    <h1>{t("app.title")}</h1>
  </div>

  <div class="buttons">
    {#if saved}
      <button
        class="continue primary"
        onclick={() => navigate("/game/" + gameMode(saved))}
      >
        {t("menu.continue")}
        <small>
          {t("menu.continueDetail", {
            mode: t(modeKey[gameMode(saved)]),
            players: gamePlayers(saved)
              .map((p) => p.name)
              .join(", "),
          })}
        </small>
      </button>
    {/if}

    <section class="modes">
      <button class="mode" onclick={() => navigate("/select/501")}>
        {t("mode.501")}
      </button>
      <button class="mode" onclick={() => navigate("/select/mickeyMouse")}>
        {t("mode.mickeyMouse")}
      </button>
      <button class="mode" onclick={() => navigate("/select/301")}>
        {t("mode.301")}
      </button>
      <button class="mode" onclick={() => navigate("/select/bermuda")}>
        {t("mode.bermuda")}
      </button>
    </section>

    <section class="nav">
      <button onclick={() => navigate("/players")}>{t("menu.players")}</button>
      <button onclick={() => navigate("/leaderboard")}>
        {t("menu.leaderboard")}
      </button>
    </section>
  </div>
</main>

<style>
  /* Portrait: one centred column, logo and title above the buttons. */
  main {
    min-height: 100dvh;
    max-width: 28rem;
    margin: 0 auto;
    padding: 1rem;
    display: grid;
    align-content: center;
    gap: 1rem;
  }

  .brand {
    display: grid;
    justify-items: center;
    gap: 0.75rem;
  }

  .logo {
    width: clamp(4.5rem, 28vw, 8rem);
    height: auto;
  }

  h1 {
    margin: 0;
    color: var(--pink);
  }

  .buttons {
    display: grid;
    gap: 0.6rem;
  }

  .modes,
  .nav {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }

  /* All mode rows get the height of the tallest one, so no button is bigger than another. */
  .modes {
    grid-auto-rows: 1fr;
  }

  .mode {
    min-height: 5rem;
    display: grid;
    place-content: center;
    gap: 0.2rem;
    background: var(--pink);
    color: var(--on-color);
    font-size: clamp(1rem, 4.5vw, 1.25rem);
    font-weight: 700;
  }

  .mode:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .continue {
    min-height: 4rem;
    display: grid;
    place-content: center;
    gap: 0.2rem;
    font-size: 1.1rem;
  }

  .continue small {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    font-size: 0.7rem;
    font-weight: 400;
  }

  /* Landscape: the logo and title on the left, every button on the right.
     Nothing stacks above the buttons, so the height is only what the buttons need. */
  @media (orientation: landscape) {
    main {
      max-width: 60rem;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      align-items: center;
      gap: 1.5rem;
      padding: 0.75rem 1.5rem;
    }

    .logo {
      width: clamp(4rem, 38dvh, 9rem);
    }

    .mode {
      min-height: 3.6rem;
      font-size: clamp(0.95rem, 2.6vw, 1.2rem);
    }

    .continue {
      min-height: 3.2rem;
    }
  }

  .mute {
    position: fixed;
    top: 0.5rem;
    right: 0.5rem;
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    display: grid;
    place-content: center;
    border-radius: 50%;
  }
</style>
