<script lang="ts">
  import { t } from "../i18n/index.svelte";
  import { applyUpdate, dismissPwa, pwa } from "../platform/pwa.svelte";
</script>

{#if pwa.needRefresh || pwa.offlineReady}
  <div class="banner" role="status">
    <span>{pwa.needRefresh ? t("pwa.update") : t("pwa.offlineReady")}</span>
    {#if pwa.needRefresh}
      <button class="primary" onclick={applyUpdate}>
        {t("pwa.updateNow")}
      </button>
    {/if}
    <button onclick={dismissPwa}>
      {pwa.needRefresh ? t("pwa.later") : t("pwa.ok")}
    </button>
  </div>
{/if}

<style>
  .banner {
    position: fixed;
    left: 0.75rem;
    right: 0.75rem;
    bottom: 0.75rem;
    max-width: 28rem;
    margin: 0 auto;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 0.75rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.35);
    z-index: 10;
  }

  span {
    flex: 1;
    font-size: 0.9rem;
  }
</style>
