<script>
  import { viewPath } from './routing.js'

  export let view
  export let onNavigate
  export let disabled = false

  $: href = disabled ? null : viewPath(view.id)

  function activate(event) {
    // Keep the browser's normal open-in-new-tab and copy-link behavior.
    if (href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return
    event.preventDefault()
    if (!disabled) onNavigate(view.id)
  }
</script>

{#if href}
  <a {href} aria-label={view.label} {...$$restProps} on:click={activate}><slot /></a>
{:else}
  <button type="button" {disabled} aria-label={view.label} {...$$restProps} on:click={activate}><slot /></button>
{/if}
