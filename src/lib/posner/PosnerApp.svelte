<script>
  import { onDestroy } from 'svelte'
  import { Pause, Play } from '@lucide/svelte'
  import { formatSeconds } from '../utils.js'
  import { SETTINGS_KEY, TRIAL_COUNT } from './constants.js'
  import { keyLabel, loadSettings, normalizeSettings } from './settings.js'
  import { PosnerSession } from './session.svelte.js'
  import Setup from './Setup.svelte'

  let { onActiveChange, onSessionComplete } = $props()
  let settings = $state(loadSettings())
  let run = $state.raw(null)
  let result = $state.raw(null)
  let saving = $state(false)
  let saveError = $state(false)
  let settingsError = $state(false)
  let audio
  let container

  $effect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)))
      settingsError = false
    } catch {
      settingsError = true
    }
  })

  function tone(correct) {
    if (!audio || audio.state !== 'running') return
    const oscillator = audio.createOscillator()
    const volume = audio.createGain()
    oscillator.type = correct ? 'sine' : 'sawtooth'
    oscillator.frequency.value = correct ? 620 : 160
    volume.gain.value = 0.08
    volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.15)
    oscillator.connect(volume).connect(audio.destination)
    oscillator.start()
    oscillator.stop(audio.currentTime + 0.15)
  }

  function start() {
    if (run || saving) return
    if (settings.sound && window.AudioContext) {
      try {
        audio = new AudioContext()
      } catch {
        // Visual feedback still works without an audio device.
      }
    }
    container.scrollTop = 0
    result = null
    onActiveChange(true)
    run = new PosnerSession(normalizeSettings(settings), finish, tone)
  }

  async function finish(session) {
    audio?.close()
    audio = null
    run = null
    result = session
    saveError = false
    if (session) {
      settings.level = session.endingLevel
      saving = true
      try {
        saveError = await onSessionComplete(session) === false
      } catch {
        saveError = true
      } finally {
        saving = false
      }
    }
    onActiveChange(false)
  }

  function handleKey(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    if (result && (event.code === 'Escape' || event.code === 'Space') && !saving) {
      event.preventDefault()
      if (!event.repeat) result = null
    }
    if (!run) return
    const { code } = event
    if (code === 'KeyP' || code === 'Escape') {
      event.preventDefault()
      if (!event.repeat) run.togglePause()
    } else if (!run.paused && (code === run.settings.sameKey || code === run.settings.diffKey)) {
      event.preventDefault()
      if (!event.repeat) run.answer(code === run.settings.sameKey)
    }
  }

  function pauseIfHidden() {
    if (document.hidden && run && !run.paused) run.togglePause()
  }

  onDestroy(() => {
    run?.dispose()
    audio?.close()
    onActiveChange(false)
  })
</script>

<svelte:window onkeydown={handleKey} />
<svelte:document onvisibilitychange={pauseIfHidden} />

<main bind:this={container} class="posner h-full overflow-y-auto bg-base-100 font-sans text-base-content">
  {#if run && !run.paused}
    {@const trial = run.trial}
    {@const cue = run.phase === 'cue'}
    {@const feedback = run.phase === 'feedback'}
    <div class="play-area mx-auto flex h-full max-w-6xl select-none flex-col px-3 sm:px-8"
      class:correct={feedback && run.feedback === 'Correct'}
      class:miss={feedback && run.feedback !== 'Correct'}>
      <header class="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 py-3 text-sm font-medium tabular-nums sm:text-base">
        <span>Trial {run.total + (feedback ? 0 : 1)}{#if run.settings.mode === 'trials'} / {TRIAL_COUNT}{/if}</span>
        {#if run.settings.mode === 'time'}<span>{formatSeconds(run.secondsLeft)}</span>{/if}
        <span>Level {run.level}</span>
        <span>{run.total ? Math.round(run.correct * 100 / run.total) + '%' : '—'}</span>
        <button class="btn btn-sm" onclick={() => run.togglePause()} title="Pause (P or Esc)"><Pause size={14}/> Pause</button>
      </header>
      <div class="flex flex-1 flex-col items-center justify-center gap-[3vh] py-3 text-center">
        <div class:text-red-500={trial.inverted}>
          <div class="text-xl font-bold sm:text-3xl">{trial.rule.label}{trial.inverted ? ' · Inverted' : ''}</div>
          <p class="mt-1 text-sm sm:text-lg">{trial.inverted ? 'Reverse your answer.' : trial.rule.hint}</p>
        </div>
        <div class="pair" style:--offset={trial.offset} class:inverted={trial.inverted}
          style:--length={cue ? 1 : Math.max(trial.left.length, trial.right.length)}>
          <div><span style:--position={trial.leftPosition}>{cue ? '·' : trial.left}</span></div>
          <div><span style:--position={trial.rightPosition}>{cue ? '·' : trial.right}</span></div>
        </div>
        <div class="h-6 font-semibold" role="status">
          {#if feedback}
            {run.feedback} · {trial.same !== trial.inverted ? 'Same' : 'Different'}
          {:else if cue}
            Get ready
          {/if}
        </div>
        <div class="grid w-full max-w-[22rem] grid-cols-2 gap-3">
          <button class="btn h-14 px-2 text-base" disabled={run.phase !== 'response'} onclick={() => run.answer(true)}>Same <kbd class="kbd">{keyLabel(run.settings.sameKey)}</kbd></button>
          <button class="btn h-14 px-2 text-base" disabled={run.phase !== 'response'} onclick={() => run.answer(false)}>Different <kbd class="kbd">{keyLabel(run.settings.diffKey)}</kbd></button>
        </div>
      </div>
    </div>
  {:else if run || result}
    <div class="mx-auto flex min-h-full max-w-lg flex-col justify-center gap-5 px-5 py-6 text-center">
      {#if run}
        <h1 class="text-3xl font-semibold">Session paused</h1>
        <p>{run.total ? 'Ending now will save your scored trials.' : 'No trials scored yet.'}</p>
        <button class="btn btn-lg start" onclick={() => run.togglePause()}><Play size={16}/> Resume</button>
        <button class="btn" onclick={() => run.finish()}>End session</button>
      {:else}
        <h1 class="text-3xl font-semibold">{result.endedEarly ? 'Session ended' : 'Session complete'}</h1>
        <p class="text-5xl font-bold tabular-nums">{Math.round(result.correctCount * 100 / result.totalAnswers)}%</p>
        <p>{result.correctCount} of {result.totalAnswers} correct · {result.timeouts} timed out</p>
        <dl class="grid grid-cols-2 gap-4 rounded-xl border border-base-300 bg-base-200 p-5">
          <div><dt>Peak level</dt><dd>{result.peakLevel}</dd></div>
          <div><dt>Ending level</dt><dd>{result.endingLevel}</dd></div>
          <div><dt>Average response</dt><dd>{result.averageResponseTimeMs ? result.averageResponseTimeMs + ' ms' : '—'}</dd></div>
          <div><dt>Training time</dt><dd>{formatSeconds(result.durationSec)}</dd></div>
        </dl>
        {#if saveError}<p role="alert" class="text-error">Could not save this session to Statistics.</p>{/if}
        <button class="btn btn-lg start" disabled={saving} onclick={() => result = null}>{saving ? 'Saving…' : 'Back to Posner'}</button>
      {/if}
    </div>
  {:else}
    <Setup bind:settings {settingsError} {start} />
  {/if}
</main>

<style>
  .posner :global(.start) {
    background: #15803d;
    border-color: #15803d;
    color: white;
  }
  .posner :global(.start:hover) { background: #166534; }
  .posner :global(dd) { font-weight: 700; font-size: 1.35rem; }
  .posner :global(dt) { font-size: 0.85rem; opacity: 0.7; }
  .play-area { min-height: 360px; }
  .correct { background: #22c55e24; }
  .miss { background: #ef44442b; }
  .pair {
    display: grid;
    width: min(100%, clamp(16rem, 68vw, 22rem));
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(0.75rem, 3vw, 2rem);
    transform: translateY(calc(var(--offset) * min(3vh, 20px)));
  }
  .pair div {
    container-type: inline-size;
    display: grid;
    align-items: center;
    justify-items: start;
    padding-inline: 5%;
    height: clamp(4rem, 12vh, 5.5rem);
    background: var(--color-base-200);
    border: 2px solid var(--color-base-300);
    border-radius: 1rem;
  }
  .pair span {
    /* Scale both labels to the longer word using the tile's usable width. */
    font: 700 min(2.2rem, 8vw, calc(155cqi / var(--length))) 'Go Mono', monospace;
    white-space: nowrap;
    position: relative;
    left: calc(var(--position) * 100%);
    transform: translateX(calc(var(--position) * -100%));
  }
  .pair.inverted div { color: #ef4444; border-color: currentColor; }
  @media (max-width: 480px) {
    .play-area .kbd { display: none; }
  }
  @media (max-height: 510px) {
    .play-area { min-height: 280px; }
    .play-area button { height: 2rem; }
    .play-area > div { gap: 4px; padding: 0; }
  }
</style>
