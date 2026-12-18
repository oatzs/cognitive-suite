<script>
  import { ArrowUpRight, X } from '@lucide/svelte'
  import { exercises } from './suiteViews.js'

  export let locked = false
  let credits

  const projects = {
    'quad-box': {
      original: 'Quad Box',
      site: 'https://quad-box.netlify.app/',
      github: 'https://github.com/soamsy/quad-box',
    },
    docct: {
      original: 'DocCT',
      site: 'https://docct-cn5.pages.dev/',
      github: 'https://github.com/SafEight/docct',
    },
    syllogimous: {
      original: 'Syllogimous v3',
      site: 'https://soamsy.github.io/Syllogimous-v3/',
      github: 'https://github.com/soamsy/Syllogimous-v3',
    },
    ict: {
      original: 'Context-Dependent Inhibitory Control Training',
      site: 'https://ict-five-tau.vercel.app/',
      github: 'https://github.com/oatzs/cognitive-suite/tree/main/public/ict',
      githubLabel: 'GitHub (suite copy)',
    },
    posner: {
      original: 'Semantic LTMR by TURPENSTEIN',
      site: 'https://turpenstein.github.io/POSNER/',
      github: 'https://github.com/turpenstein/posner',
    },
  }

  const communities = [
    {
      label: 'Mindbuilding Discord',
      displayUrl: 'discord.gg/brain',
      href: 'https://discord.gg/brain',
    },
  ]
</script>

<footer class="flex h-7 shrink-0 items-center justify-center gap-2 border-t border-base-300 bg-base-100 text-base-content">
  <nav aria-label="Discord communities" class="flex items-center gap-1.5">
    {#each communities as community (community.href)}
      <span class="group relative flex">
        <a
          href={community.href}
          target="_blank"
          rel="noopener noreferrer"
          class="flex h-6 w-6 items-center justify-center rounded-md bg-[#c4b5fd] text-[#251b4e] hover:bg-[#d8ceff] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9383f7]"
          aria-label={`${community.label}: ${community.displayUrl}`}
          title={`${community.label}: ${community.displayUrl}`}
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4" aria-hidden="true">
            <path
              fill="currentColor"
              d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515c-.074.136-.159.315-.194.458a18.27 18.27 0 0 0-7.67 0 6.2 6.2 0 0 0-.195-.458A19.74 19.74 0 0 0 2.49 4.37C-.654 9.046-.321 13.58.106 18.058a19.9 19.9 0 0 0 5.993 3.03 14.24 14.24 0 0 0 1.535-2.126 12.93 12.93 0 0 1-2.42-1.162c.203-.149.4-.303.592-.464a13.99 13.99 0 0 0 12.385 0c.192.16.389.315.592.464a12.92 12.92 0 0 1-2.42 1.162 14.24 14.24 0 0 0 1.535 2.126 19.9 19.9 0 0 0 5.993-3.03c.5-5.177-.838-9.674-3.574-13.688ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.42s.955-2.419 2.157-2.419c1.213 0 2.177 1.096 2.157 2.42 0 1.333-.955 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.42s.955-2.419 2.157-2.419c1.213 0 2.177 1.096 2.157 2.42 0 1.333-.944 2.419-2.157 2.419Z"
            />
          </svg>
        </a>
        <span
          role="tooltip"
          class="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-sm border border-base-300 bg-base-200 px-2 py-1 text-[0.65rem] opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
        >{community.label}: {community.displayUrl}</span>
      </span>
    {/each}
  </nav>
  <button
    type="button"
    class="h-6 cursor-pointer rounded-md px-2 text-xs opacity-80 hover:bg-base-300 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-40"
    aria-haspopup="dialog"
    disabled={locked}
    on:keydown={(event) => event.stopPropagation()}
    on:click={() => credits.showModal()}
  >Credits</button>
  <a
    href="https://github.com/oatzs/cognitive-suite"
    target="_blank"
    rel="noopener noreferrer"
    class="inline-flex h-6 items-center rounded-md px-2 text-xs opacity-80 hover:bg-base-300 hover:opacity-100"
    on:keydown={(event) => event.stopPropagation()}
  >Download</a>

  <dialog
    class="modal font-sans"
    bind:this={credits}
    aria-labelledby="credits-title"
    on:keydown={(event) => event.stopPropagation()}
  >
    <div class="modal-box max-w-xl p-5 sm:p-6">
      <header class="flex items-center justify-between">
        <h2 id="credits-title" class="text-xl font-semibold">Credits</h2>
        <button type="button" class="btn btn-sm btn-square" aria-label="Close credits" on:click={() => credits.close()}>
          <X size={16} />
        </button>
      </header>
      {#each communities as community (community.href)}
        <a href={community.href} target="_blank" rel="noopener noreferrer" class="mt-1 font-medium">
          {community.displayUrl} <ArrowUpRight size={16} />
        </a>
      {/each}
      <p class="mt-2 text-sm opacity-75">Thanks to the original creators.</p>
      <ul class="mt-4 divide-y divide-base-300">
        {#each exercises as exercise (exercise.id)}
          {@const project = projects[exercise.id]}
          <li class="flex flex-col justify-between gap-x-3 gap-y-1 py-2 last:pb-0 sm:flex-row sm:items-center sm:py-3">
            <div>
              <h3 class="font-semibold">{exercise.label}</h3>
              <p class="text-sm opacity-70">{project.original}</p>
            </div>
            <div class="flex gap-3 text-sm">
              <a href={project.site} aria-label="{project.original} website" target="_blank" rel="noopener noreferrer">
                Website <ArrowUpRight size={14} />
              </a>
              <a href={project.github} aria-label="{project.original} {project.githubLabel ?? 'GitHub'}" target="_blank" rel="noopener noreferrer">
                {project.githubLabel ?? 'GitHub'} <ArrowUpRight size={14} />
              </a>
            </div>
          </li>
        {/each}
      </ul>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button aria-label="Dismiss credits">Close</button>
    </form>
  </dialog>
</footer>

<style>
  dialog a {
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    min-height: 2rem;
    white-space: nowrap;
    color: light-dark(#5145a8, #c4b5fd);
  }
  dialog a:hover { text-decoration: underline; }
</style>
