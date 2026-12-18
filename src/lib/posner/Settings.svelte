<script>
  import { X } from '@lucide/svelte'
  import { RULES } from './rules.js'
  import { advancedRules, allRules, classicRules, keyLabel, validKey } from './settings.js'

  let { settings = $bindable() } = $props()
  const presets = [
    { label: 'Classic', rules: classicRules },
    { label: 'Advanced', rules: advancedRules },
    { label: 'All rules', rules: allRules },
  ]
  let dialog
  let binding = $state('')
  let warning = $state('')

  export function open() {
    dialog.showModal()
  }

  export function isOpen() {
    return dialog.open
  }

  function capture(event) {
    if (!binding || event.key === 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    const { code } = event
    if (code !== 'Escape') {
      if (!validKey(code)) {
        warning = 'Use a letter other than P, a number, an arrow or Space.'
        return
      }
      if (code === settings[binding === 'sameKey' ? 'diffKey' : 'sameKey']) {
        warning = 'Choose a different key for each answer.'
        return
      }
      settings[binding] = code
    }
    binding = ''
    warning = ''
  }
</script>

<svelte:window onkeydown={capture} />

<dialog class="modal" bind:this={dialog} aria-labelledby="posner-options" onclose={() => { binding = ''; warning = '' }}>
  <div class="modal-box max-w-xl max-sm:px-4">
    <div class="mb-5 flex items-center justify-between gap-2">
      <h2 id="posner-options" class="text-xl font-bold">Posner settings</h2>
      <button class="btn btn-sm btn-square" aria-label="Close settings" onclick={() => dialog.close()}><X size={16}/></button>
    </div>
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <h3 class="mr-auto font-semibold max-sm:w-full">Rules</h3>
      {#each presets as preset (preset.label)}
        {@const selected = preset.rules.length === settings.rules.length && preset.rules.every(id => settings.rules.includes(id))}
        <button class="btn btn-sm max-sm:px-1.5" class:start={selected} aria-pressed={selected}
          onclick={() => settings.rules = [...preset.rules]}>{preset.label}</button>
      {/each}
    </div>
    <div class="grid grid-cols-2 gap-x-2 gap-y-3 text-sm">
      {#each RULES as rule (rule.id)}
        <label title={rule.hint}>
          <input type="checkbox" class="checkbox checkbox-sm" value={rule.id}
            disabled={settings.rules.length === 1 && settings.rules[0] === rule.id}
            bind:group={settings.rules}/>
          {rule.label}
        </label>
      {/each}
    </div>
    <p class="mt-3 text-xs opacity-70">Classic uses Meaning and Physical. Advanced includes every rule except Cross-sum and Modulo. You can also mix your own rules.</p>
    <h3 class="my-4 border-t border-base-300 pt-4 font-semibold">Options</h3>
    <div class="flex flex-col gap-3 text-sm">
      <label><input type="checkbox" class="toggle toggle-sm" bind:checked={settings.peripheral}/> Vary item positions</label>
      <label><input type="checkbox" class="toggle toggle-sm" bind:checked={settings.inversion}/> Inversion · reverse answers on red trials</label>
      <label><input type="checkbox" class="toggle toggle-sm" bind:checked={settings.sound}/> Sound feedback</label>
    </div>
    <h3 class="my-4 border-t border-base-300 pt-4 font-semibold">Answer keys</h3>
    <div class="flex flex-wrap gap-4">
      {#each ['sameKey', 'diffKey'] as key (key)}
        <button class="btn" onclick={() => { binding = key; warning = '' }}>
          {key === 'sameKey' ? 'Same' : 'Different'}
          <kbd class="kbd">{binding === key ? 'Press key' : keyLabel(settings[key])}</kbd>
        </button>
      {/each}
    </div>
    {#if warning}<p class="mt-3 text-sm text-error" role="alert">{warning}</p>{/if}
    <div class="modal-action">
      <button class="btn start" onclick={() => dialog.close()}>Done</button>
    </div>
  </div>
</dialog>

<style>
  label {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    cursor: pointer;
  }
</style>
