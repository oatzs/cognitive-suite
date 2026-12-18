<script>
  import { views } from './suiteViews.js'
  import SuiteLink from './SuiteLink.svelte'

  export let active = 'info'
  export let locked = false
  export let onNavigate = () => {}
</script>

<header class="suite-nav flex h-12 shrink-0 items-center gap-3 border-b border-base-300 bg-base-100 px-2 font-sans text-base-content sm:px-3">
  <div class="shrink-0 items-center gap-2 max-sm:hidden sm:flex">
    <img src={`${import.meta.env.BASE_URL}quadbox.svg`} alt="" class="h-7 w-7" />
    <span class="text-sm font-semibold max-[1420px]:hidden">Cognitive Suite</span>
  </div>

  <nav aria-label="Training views" class="flex min-w-0 flex-1 items-center justify-center gap-1">
    {#each views as view (view.id)}
      {@const disabled = locked && active !== view.id}
      <SuiteLink
        {view}
        {onNavigate}
        {disabled}
        class="suite-nav-item"
        aria-current={active === view.id ? 'page' : undefined}
        title={disabled ? 'Finish the current session before switching views' : view.label}
      >
        <svelte:component this={view.icon} size={17} strokeWidth={1.8} />
        <span class="full" class:long={view.shortLabel}>{view.label}</span>
        {#if view.shortLabel}<span class="short" aria-hidden="true">{view.shortLabel}</span>{/if}
      </SuiteLink>
    {/each}
  </nav>
</header>

<style>
  .suite-nav :global(.suite-nav-item) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0 0.6rem;
    height: 2.4rem;
    border-radius: 0.4rem;
    color: color-mix(in oklab, currentColor 75%, transparent);
    text-align: center;
    font-size: 0.875rem;
    font-weight: 500;
    line-height: 1.15;
  }

  .suite-nav :global(.suite-nav-item:hover:not(:disabled)) {
    background: color-mix(in oklab, currentColor 9%, transparent);
    color: currentColor;
  }

  .suite-nav :global([aria-current="page"]) {
    background: color-mix(in oklab, #16a34a 18%, transparent);
    color: currentColor;
    box-shadow: inset 0 -2px #16a34a;
  }

  .suite-nav :global(button:disabled) {
    cursor: not-allowed;
    opacity: 0.38;
  }

  .short { display: none; }
  .full { white-space: nowrap; }
  .long { white-space: normal; text-wrap: balance; }
  .suite-nav :global(svg) { flex-shrink: 0; }

  @media (max-width: 1260px) {
    .suite-nav :global(.suite-nav-item) { padding: 0 0.35rem; font-size: 0.8rem; }
  }
  @media (max-width: 960px) {
    .short { display: inline; }
    .long { display: none; }
  }
  @media (max-width: 639px) {
    nav { gap: 1px; }
    .suite-nav :global(.suite-nav-item) {
      flex: 1;
      height: 2.65rem;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 0.67rem;
      padding: 0;
      white-space: nowrap;
    }
  }
  @media (max-width: 374px) {
    .suite-nav :global(.suite-nav-item) { font-size: 0.6rem; }
  }
</style>
