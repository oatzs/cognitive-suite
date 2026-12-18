<script>
  import { ArrowUpRight, ChevronDown, FileText, X } from '@lucide/svelte'
  import { tick } from 'svelte'

  const folder = `${import.meta.env.BASE_URL}anecdotes/cct/`
  const screenshots = [
    { file: 'forum', width: 1090, height: 815, alt: 'Overview of seven CCT discussions in the Mindbuilding Discord forum.' },
    { file: 'fifteen-minutes', width: 1015, height: 848, alt: 'A member describes their daily 15-minute routine, training scores and experience with motivation after COVID.' },
    { file: 'habits', width: 632, height: 109, alt: 'A member says habits that used to feel impossible now seem manageable.' },
    { file: 'routines', width: 1302, height: 374, alt: 'Follow-up conversation about sticking to gym, study and eating routines.' },
    { file: 'conversation', width: 1102, height: 425, alt: 'A member describes changes they noticed in conversations, confidence and physical tension.' },
    { file: 'rumination', width: 572, height: 111, alt: 'A member reports that their rumination passes more quickly.' },
    { file: 'difficult-day', width: 657, height: 110, alt: 'A member reflects on interrupting rumination after a difficult day.' },
    { file: 'tests', width: 1295, height: 163, alt: 'A student describes feeling more decisive and finishing tests sooner.' },
    { file: 'sustained-focus', width: 895, height: 149, alt: 'A member shares their experience combining N-Back and CCT to stay focused throughout the day.' },
    { file: 'planning', width: 909, height: 182, alt: 'A member discusses scheduling CCT first thing in the morning.' },
    { file: 'self-discipline', width: 886, height: 102, alt: 'A 40-year-old member discusses self-discipline and different training exercises.' },
    { file: 'productivity', width: 938, height: 143, alt: 'A member reports a change in productivity since starting CCT.' },
    { file: 'one-to-two-months', width: 505, height: 303, alt: 'A member describes their experience with exercise, self-control and reading after one to two months.' },
    { file: 'distractions', width: 772, height: 175, alt: 'A member describes managing distractions after two weeks of ten-minute sessions.' },
  ]

  let viewer
  let selected

  async function enlarge(shot) {
    selected = shot
    await tick()
    viewer.showModal()
  }
</script>

<main class="h-full overflow-y-auto bg-base-100 font-sans text-base-content">
  <div class="mx-auto max-w-[1200px] px-3 pb-8 sm:px-6">
    <header class="flex flex-wrap items-center justify-between gap-4 py-6 sm:py-8">
      <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">
        Anecdotes <span class="mt-1 block text-base font-normal tracking-normal opacity-75">from the Mindbuilding Discord server</span>
      </h1>
      <a href="https://discord.gg/brain" target="_blank" rel="noopener noreferrer"
        class="inline-flex items-center gap-2 rounded-lg bg-[#c4b5fd] px-4 py-2.5 font-medium text-[#251b4e] hover:bg-[#d8ceff]">
        discord.gg/brain <ArrowUpRight size={17}/>
      </a>
    </header>

    <details open>
      <summary class="flex cursor-pointer list-none items-center gap-3 rounded-lg border border-base-300 bg-base-200 px-4 py-3 hover:bg-base-300">
        <span class="text-xl font-semibold">CCT</span>
        <span class="ml-auto text-sm opacity-70">{screenshots.length} images · 1 PDF</span>
        <ChevronDown class="chevron" size={20}/>
      </summary>

      <div class="mt-4 flex flex-col items-center gap-4">
        {#each screenshots as shot, index (shot.file)}
          <button type="button" class="shot rounded-lg" class:large={shot.file === 'fifteen-minutes'}
            aria-label="Enlarge image {index + 1}. {shot.alt}" aria-haspopup="dialog" onclick={() => enlarge(shot)}>
            <img src="{folder}{shot.file}.png" alt={shot.alt} width={shot.width} height={shot.height}
              loading={index === 0 ? 'eager' : 'lazy'} class="h-auto max-w-full rounded-lg"/>
          </button>
          {#if index === 0}
            <a href="{folder}25-days.pdf" target="_blank" rel="noopener noreferrer"
              class="flex w-full max-w-[1090px] items-center gap-3 rounded-lg border border-base-300 bg-base-200 p-4 hover:bg-base-300">
              <FileText size={26} class="shrink-0 text-rose-500"/>
              <span>
                <span class="block font-semibold">1 Hour of CCT Per Day for 25 Days — Benefits, Downsides &amp; Is It Worth It</span>
                <span class="text-sm opacity-70">PDF · 7 pages</span>
              </span>
              <ArrowUpRight size={20} class="ml-auto shrink-0"/>
            </a>
          {/if}
        {/each}
      </div>
    </details>

    <p class="mt-8 text-center font-medium">More will be added soon!</p>
  </div>

  <dialog bind:this={viewer} aria-label="Enlarged CCT anecdote" onclose={() => selected = null}>
    {#if selected}
      <form method="dialog" class="flex items-center justify-end border-b border-base-300 p-2">
        <button class="btn btn-sm" aria-label="Close enlarged image"><X size={16}/> Close</button>
      </form>
      <button class="cursor-zoom-out overflow-auto" aria-label="Zoom out" onclick={() => viewer.close()}>
        <img src="{folder}{selected.file}.png" alt={selected.alt} width={selected.width} height={selected.height}
          class="h-auto max-w-none" style:width="{selected.width * 1.4}px"/>
      </button>
    {/if}
  </dialog>
</main>

<style>
  summary::-webkit-details-marker { display: none; }
  details:not([open]) :global(.chevron) { transform: rotate(-90deg); }
  .shot {
    cursor: zoom-in;
    max-width: 100%;
  }
  .large, .large img { width: 100%; }
  .shot:hover { outline: 2px solid #a78bfa; }
  :is(a, button, summary):focus-visible { outline: 2px solid #16a34a; outline-offset: 2px; }
  dialog[open] {
    display: flex;
    flex-direction: column;
    margin: auto;
    max-width: 96vw;
    max-height: 94svh;
    color: var(--color-base-content);
    background-color: var(--color-base-100);
    border-radius: 0.75rem;
  }
  dialog::backdrop { background: rgb(0 0 0 / 75%); }
</style>
