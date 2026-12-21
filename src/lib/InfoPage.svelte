<script>
  import { ChevronRight } from '@lucide/svelte'
  import { exercises } from './suiteViews.js'
  import SuiteLink from './SuiteLink.svelte'

  export let onNavigate
</script>

<main class="h-full overflow-y-auto bg-base-100 font-sans text-base-content">
  <div class="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
    <h1 class="py-6 text-center text-4xl font-bold tracking-tight sm:py-8 sm:text-[2.65rem]">Mindbuilding</h1>

    <ul class="divide-y divide-base-300 border-y border-base-300" aria-label="Exercises">
      {#each exercises as exercise (exercise.id)}
        <li>
          <SuiteLink
            view={exercise}
            {onNavigate}
            class="exercise group grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-start gap-x-4 gap-y-3 py-5 text-left lg:grid-cols-[auto_16rem_1fr_auto] lg:gap-x-5 lg:px-3"
            aria-describedby="{exercise.id}-skill {exercise.id}-description"
          >
            <span class="symbol {exercise.id} grid size-11 place-items-center rounded-xl">
              <svelte:component this={exercise.icon} size={25} strokeWidth={1.7} />
            </span>
            <span>
              <span class="block text-lg leading-snug font-semibold">{exercise.label}</span>
              <span class="mt-1 block text-sm opacity-70" id="{exercise.id}-skill">{exercise.skill}</span>
            </span>
            <span class="text-[0.95rem] leading-relaxed max-lg:col-span-full max-lg:row-start-2" id="{exercise.id}-description">
              <span class="block opacity-85">{exercise.description}</span>
              {#if exercise.tip}
                <span class="mt-2 block text-sm leading-relaxed italic opacity-75">{exercise.tip}</span>
              {/if}
            </span>
            <ChevronRight size={20} class="mt-3 opacity-50 group-hover:opacity-100 lg:my-auto"/>
          </SuiteLink>
          {#if exercise.id === 'syllogimous'}
            <details class="mb-5 text-sm leading-relaxed lg:ml-[22.5rem] lg:mr-12">
              <summary class="cursor-pointer font-semibold text-violet-700 dark:text-violet-300">RRT timing, history and keyboard shortcuts</summary>
              <div class="mt-3 grid gap-3">
                <p><strong>Play at your own pace.</strong> With Timer off, Statistics saves each answer in the same session until you leave RRT, clear the list or turn Timer on. With Timer on, switch it off to finish and save the run. Only timed answers count toward RRT’s own progress graphs and automatic difficulty changes.</p>
                <p><strong>Take breaks before NEXT.</strong> RRT counts time from the moment a question appears until you answer or time runs out. Reviewing an answer adds no time. Leaving an unanswered question open does.</p>
                <p><strong>Fix a long answer.</strong> Press H to open History and choose Delete on that question. This updates its linked Statistics session. Clear Session resets the question list and time shown in RRT, keeping saved runs in Statistics.</p>
                <p><strong>Find a session.</strong> In Statistics, select Syllogimous under Trainer. Recent sessions lets you delete a whole run or export a JSON backup. Deleting a run there keeps the question list in RRT.</p>
                <p><strong>Shortcuts.</strong> Space toggles Timer. Press ← or J for True and → or K for False. In Carousel mode, A and D move between premises.</p>
              </div>
            </details>
          {/if}
        </li>
      {/each}
    </ul>

  </div>
</main>

<style>
  .symbol { background: color-mix(in oklab, currentColor 12%, transparent); }
  .quad-box { color: light-dark(#047857, #6ee7b7); }
  .docct { color: light-dark(#0369a1, #7dd3fc); }
  .syllogimous { color: light-dark(#6d28d9, #c4b5fd); }
  .ict { color: light-dark(#b45309, #fcd34d); }
  .posner { color: light-dark(#be185d, #f9a8d4); }
  main :global(.exercise:is(:hover, :focus-visible)) {
    background: color-mix(in oklab, currentColor 5%, transparent);
  }
  main :global(:is(button, a):focus-visible) {
    outline: 2px solid #16a34a;
    outline-offset: 2px;
  }
</style>
