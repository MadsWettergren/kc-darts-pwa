<script lang="ts">
  import { navigate } from "../router.svelte";
  import { t } from "../i18n/index.svelte";

  const logo = import.meta.env.BASE_URL + "appicon.png";
</script>

<main>
  <img class="logo" src={logo} alt="" />
  <h1>{t("app.title")}</h1>

  <section class="modes">
    <!-- 501 and 301 start a temporary game until the player select screen exists. -->
    <button class="mode" onclick={() => navigate("/game/501")}>
      {t("mode.501")}
    </button>
    <button class="mode" disabled>
      {t("mode.mickeyMouse")}<small>{t("common.comingSoon")}</small>
    </button>
    <button class="mode" onclick={() => navigate("/game/301")}>
      {t("mode.301")}
    </button>
    <button class="mode" disabled>
      {t("mode.bermuda")}<small>{t("common.comingSoon")}</small>
    </button>
  </section>

  <section class="nav">
    <button onclick={() => navigate("/players")}>{t("menu.players")}</button>
    <button onclick={() => navigate("/leaderboard")}>
      {t("menu.leaderboard")}
    </button>
  </section>
</main>

<style>
  main {
    min-height: 100dvh;
    max-width: 28rem;
    margin: 0 auto;
    padding: 1rem;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 1rem;
  }

  .logo {
    width: clamp(4.5rem, 28vw, 8rem);
    height: auto;
  }

  h1 {
    margin: 0;
    color: var(--pink);
  }

  .modes,
  .nav {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }

  .mode {
    min-height: 5rem;
    display: grid;
    place-content: center;
    gap: 0.2rem;
    background: var(--pink);
    color: #0a0a0a;
    font-size: clamp(1rem, 4.5vw, 1.25rem);
    font-weight: 700;
  }

  .mode:disabled {
    opacity: 0.45;
    cursor: default;
  }

  small {
    font-size: 0.7rem;
    font-weight: 400;
  }
</style>
