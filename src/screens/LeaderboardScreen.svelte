<script lang="ts">
  import { navigate } from "../router.svelte";
  import { t } from "../i18n/index.svelte";
</script>

<main>
  <header>
    <button onclick={() => navigate("/")}>{t("common.back")}</button>
    <h1>{t("leaderboard.title")}</h1>
  </header>
  <p>{t("common.comingSoon")}</p>
</main>

<style>
  main {
    max-width: 40rem;
    margin: 0 auto;
    padding: 0.75rem;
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
</style>
