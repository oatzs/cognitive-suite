<script>
  import { onMount } from 'svelte'
  import { ChevronLeft, ChevronRight, History, Play, SlidersHorizontal } from '@lucide/svelte'
  import { getPosnerHistory } from '../gamedb.js'
  import { getGameDay } from '../utils.js'
  import { LEVELS, TRIAL_COUNT } from './constants.js'
  import { RULES, createTrial } from './rules.js'
  import { keyLabel } from './settings.js'
  import { windowMs } from './session.svelte.js'
  import Settings from './Settings.svelte'

  let { settings = $bindable(), settingsError, start } = $props()
  let history = $state.raw([])
  let historyError = $state(false)
  let options
  let form
  let index = $state(0)
  let rules = $derived(RULES.filter(rule => settings.rules.includes(rule.id)))
  let rule = $derived(rules[index % rules.length])
  let example = $derived(rule.id === 'meaning' ? { left: '4', right: 'IV', same: true } : createTrial(rule.id))
  let today = $derived.by(() => {
    const day = getGameDay(Date.now())
    return history.filter(session => getGameDay(session.completedAt) === day).length
  })
  let peak = $derived(history.reduce((max, session) => Math.max(max, session.peakLevel), 0))
  let trials = $derived(history.reduce((total, session) => total + session.totalAnswers, 0))
  let correct = $derived(history.reduce((total, session) => total + session.correctCount, 0))

  onMount(async () => {
    try {
      history = await getPosnerHistory()
    } catch {
      historyError = true
    }
  })

  function shortcut(event) {
    if (event.code !== 'Space' || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return
    if (options.isOpen() || event.target.closest?.('input,select,button:not([aria-current="page"]),a:not([aria-current="page"])')) return
    event.preventDefault()
    if (!event.repeat) form.requestSubmit()
  }
</script>

<svelte:window onkeydown={shortcut} />

<div class="mx-auto max-w-5xl px-4 py-5 sm:px-8 sm:py-8">
  <header class="mb-5 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
    <h1 class="text-3xl font-bold tracking-tight">Posner</h1>
    <button class="btn sm:row-span-2" onclick={() => options.open()}><SlidersHorizontal size={16}/> Settings</button>
    <p class="text-sm opacity-70 max-sm:col-span-2 sm:text-base">Decide whether two items match the rule before time runs out.</p>
  </header>
  <Settings bind:this={options} bind:settings />
  {#if settingsError}<p role="alert" class="mb-3 text-error">Settings could not be saved on this device.</p>{/if}

  <div class="grid gap-4 md:grid-cols-[1.2fr_1fr]">
    <section class="flex min-w-0 flex-col rounded-2xl border border-base-300 bg-base-200 p-4 sm:p-6" aria-label="Rule examples">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-sm font-semibold opacity-75">Rule example</h2>
        {#if rules.length > 1}
          <div class="flex items-center gap-3 text-sm tabular-nums">
            <button class="btn btn-sm btn-square" aria-label="Previous rule" onclick={() => index = (index + rules.length - 1) % rules.length}><ChevronLeft size={16}/></button>
            {index % rules.length + 1} / {rules.length}
            <button class="btn btn-sm btn-square" aria-label="Next rule" onclick={() => index = (index + 1) % rules.length}><ChevronRight size={16}/></button>
          </div>
        {/if}
      </div>
      <div class="flex flex-1 flex-col items-center justify-center gap-3 pt-4 text-center">
        <div>
          <h3 class="text-xl font-semibold">{rule.label}</h3>
          <p class="mt-1 text-sm opacity-70">{rule.hint}</p>
        </div>
        <div class="example grid w-full grid-cols-2 gap-3">
          <span>{example.left}</span><span>{example.right}</span>
        </div>
        <p class="text-sm">Answer <strong class="text-green-700 dark:text-green-400">{example.same ? 'Same' : 'Different'}</strong></p>
      </div>
    </section>
    <form bind:this={form} class="flex flex-col gap-4 rounded-2xl border border-base-300 p-4 max-md:order-first sm:p-6" onsubmit={event => { event.preventDefault(); start() }}>
      <h2 class="font-semibold">Session setup</h2>
      <label>Duration
        <select class="select" bind:value={settings.mode}>
          <option value="trials">{TRIAL_COUNT} trials</option>
          <option value="time">Timed</option>
        </select>
      </label>
      {#if settings.mode === 'time'}
        <label>Minutes <input class="input" required type="number" min="1" max="120" bind:value={settings.minutes}/></label>
      {/if}
      <label>Progression
        <select class="select" bind:value={settings.progression}>
          <option value="normal">Normal</option>
          <option value="adaptive">Adaptive</option>
          <option value="manual">Manual</option>
        </select>
      </label>
      {#if settings.progression === 'adaptive'}
        <label>Correct in a row to level up <input class="input" required type="number" min="1" max="50" bind:value={settings.up}/></label>
        <label>Misses in a row to drop <input class="input" required type="number" min="1" max="50" bind:value={settings.down}/></label>
      {/if}
      <label>Starting level
        <select class="select" bind:value={settings.level}>
          {#each LEVELS as level (level)}
            <option value={level}>{level} · {windowMs(level)} ms</option>
          {/each}
        </select>
      </label>
      <p class="text-sm opacity-70">
        {#if settings.progression === 'normal'}
          Finish at 91% or higher to level up. Three misses in a row drop you one level.
        {:else if settings.progression === 'adaptive'}
          Streaks change the response window as you play.
        {:else}
          Your level stays fixed for the whole session.
        {/if}
      </p>
      <button class="btn start mt-auto w-full text-base" type="submit"><Play size={16} fill="currentColor"/> Start session</button>
    </form>
  </div>
  <div class="my-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
    <span><kbd class="kbd kbd-sm">{keyLabel(settings.sameKey)}</kbd> Same</span>
    <span><kbd class="kbd kbd-sm">{keyLabel(settings.diffKey)}</kbd> Different</span>
    <span><kbd class="kbd kbd-sm">P</kbd> Pause</span>
    <span><kbd class="kbd kbd-sm">Space</kbd> Start</span>
  </div>
  <section class="border-t border-base-300 pt-5">
    <h2 class="flex items-center gap-2 font-semibold"><History size={17}/> Session history</h2>
    {#if historyError}
      <p role="alert" class="mt-3 text-error">Could not load Posner history.</p>
    {:else}
      <dl class="my-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div><dt>Today</dt><dd>{today}</dd></div>
        <div><dt>Total sessions</dt><dd>{history.length}</dd></div>
        <div><dt>Lifetime accuracy</dt><dd>{trials ? Math.round(correct * 100 / trials) + '%' : '—'}</dd></div>
        <div><dt>Peak level</dt><dd>{peak || '—'}</dd></div>
      </dl>
      {#if history.length}
        <div class="max-h-64 overflow-auto">
          <table class="table table-sm whitespace-nowrap">
            <thead><tr><th>Date</th><th>Mode</th><th>Trials</th><th>Accuracy</th><th>Peak level</th></tr></thead>
            <tbody>
              {#each history.slice(0, 25) as session (session.sessionId)}
                <tr>
                  <td>{new Date(session.completedAt).toLocaleString()}</td>
                  <td>{session.mode === 'time' ? 'Timed' : 'Fixed trials'}</td>
                  <td>{session.totalAnswers}</td>
                  <td>{Math.round(session.correctCount * 100 / session.totalAnswers)}%</td>
                  <td>{session.peakLevel}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="text-sm opacity-60">Your first session will appear here and in Statistics.</p>
      {/if}
    {/if}
  </section>
  <p class="mt-6 text-center text-xs opacity-60">Based on <a class="link" href="https://github.com/turpenstein/posner" target="_blank" rel="noopener noreferrer">Semantic LTMR by TURPENSTEIN</a></p>
</div>

<style>
  form label {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.9rem;
  }
  label :is(input, select) { width: 52%; }
  .example span {
    display: grid;
    place-items: center;
    border-radius: 0.75rem;
    border: 1px solid var(--color-base-300);
    background: var(--color-base-100);
    font: 700 clamp(1.15rem, 3vw, 2.3rem) 'Go Mono', monospace;
    min-height: clamp(4rem, 14vh, 7.5rem);
    white-space: nowrap;
  }
</style>
