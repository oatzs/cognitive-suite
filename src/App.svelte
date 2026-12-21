<script>
import Drawer from "./lib/Drawer.svelte"
import DefaultGame from "./lib/DefaultGame.svelte"
import TallyGame from "./lib/TallyGame.svelte"
import ErrorDisplay from "./lib/ErrorDisplay.svelte"
import SuiteNav from "./lib/SuiteNav.svelte"
import InfoPage from "./lib/InfoPage.svelte"
import AnecdotesPage from "./lib/AnecdotesPage.svelte"
import { views } from "./lib/suiteViews.js"
import { viewFromLocation, viewPath } from "./lib/routing.js"
import CommunityLinks from "./lib/CommunityLinks.svelte"
import { settings } from "./stores/settingsStore"
import { setMobile } from "./stores/mobileStore"
import { isPlaying } from "./stores/gameRunningStore"
import { analytics } from "./stores/analyticsStore"
import { addDocctSession, addIctSession, addPosnerSession, addSyllogimousSession, deleteGamesBySource } from "./lib/gamedb"
import { error } from "./stores/errorStore"
import { recoverRrtHistory } from "./lib/syllogimous/sessions.js"
import { onMount, onDestroy } from "svelte"

$: theme = $settings.theme === 'dark' ? 'black' : 'bumblebee'
let view = viewFromLocation()
let routeIndex = window.history.state?.routeIndex ?? 0
let docctActive = false
let syllogimousActive = false
let ictActive = false
let posnerActive = false
let renderedQuadMode = $settings.mode
const optionalViews = new Map()
const rrtRecovery = recoverRrtHistory().catch(reason => {
  error.set({ message: 'Could not recover RRT history', stacktrace: reason?.stack || reason })
})
const optionalViewLoaders = {
  docct: () => import('./lib/docct/DocctApp.svelte'),
  syllogimous: () => rrtRecovery.then(() => import('./lib/syllogimous/SyllogimousApp.svelte')),
  ict: () => import('./lib/ict/IctApp.svelte'),
  posner: () => import('./lib/posner/PosnerApp.svelte'),
  statistics: () => rrtRecovery.then(() => import('./lib/statistics/StatisticsPage.svelte')),
}
$: navigationLocked = $isPlaying || docctActive || syllogimousActive || ictActive || posnerActive
$: if (!$isPlaying) renderedQuadMode = $settings.mode
$: pageTitle = views.find(item => item.id === view).label

function loadView(id) {
  if (!optionalViewLoaders[id]) return null
  if (!optionalViews.has(id)) optionalViews.set(id, optionalViewLoaders[id]())
  return optionalViews.get(id)
}
$: optionalViewPromise = loadView(view)

function navigate(nextView) {
  if (navigationLocked || nextView === view) return
  const path = viewPath(nextView)
  if (path) window.history.pushState({ routeIndex: ++routeIndex }, '', path)
  view = nextView
}

function handlePopState(event) {
  const nextView = viewFromLocation()
  const nextIndex = event.state?.routeIndex ?? 0
  if (navigationLocked && nextView !== view) {
    // Undo a history traversal without remounting the active trainer.
    const delta = routeIndex - nextIndex
    if (delta) window.history.go(delta)
    else window.history.replaceState({ routeIndex }, '', viewPath(view))
    return
  }
  routeIndex = nextIndex
  view = nextView
}

const persistDocctSession = async (session) => {
  let added
  try {
    added = await addDocctSession(session)
  } catch (reason) {
    error.set({
      message: reason?.message || 'Could not save the DocCT session',
      stacktrace: reason?.stack || reason,
    })
    return
  }
  if (added) {
    try {
      await analytics.refreshDaily()
    } catch (reason) {
      error.set({
        message: reason?.message || 'The session was saved, but today’s counters could not be refreshed',
        stacktrace: reason?.stack || reason,
      })
    }
  }
}

const persistSyllogimousSession = async (session, change) => {
  try {
    await addSyllogimousSession(session, change)
  } catch (reason) {
    error.set({
      message: reason?.message || 'Could not save the Syllogimous session',
      stacktrace: reason?.stack || reason,
    })
  }
}

const resetSyllogimousStatistics = async () => {
  try {
    await deleteGamesBySource('syllogimous')
    await analytics.refreshDaily()
  } catch (reason) {
    error.set({
      message: reason?.message || 'Could not clear Syllogimous statistics',
      stacktrace: reason?.stack || reason,
    })
  }
}

const persistIctSession = async (session) => {
  try {
    await addIctSession(session)
  } catch (reason) {
    error.set({
      message: reason?.message || 'Could not save the ICT session',
      stacktrace: reason?.stack || reason,
    })
  }
}

onMount(() => {
  setMobile()
})
const onResize = () => setMobile()
const onOrientationChange = () => setMobile()

window.addEventListener('resize', onResize)
window.addEventListener('orientationchange', onOrientationChange)

const handleTouchStart = (event) => {
  for (const touch of event.changedTouches) {
    const target = document.elementFromPoint(touch.clientX, touch.clientY)
    if (target?.classList.contains('stimulus-button')) {
      target.click()
    }
  }
}
document.addEventListener('touchstart', handleTouchStart)
const handleTouchMove = (event) => {
  for (const touch of event.touches) {
    const target = document.elementFromPoint(touch.clientX, touch.clientY)
    if (target?.classList.contains('stimulus-button')) {
      target.click()
    }
  }
}
document.addEventListener('touchmove', handleTouchMove)

onDestroy(async () => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('orientationchange', onOrientationChange)
  document.removeEventListener('touchstart', handleTouchStart)
  document.removeEventListener('touchmove', handleTouchMove)
})

</script>

<svelte:window on:popstate={handlePopState} />

<svelte:head>
  <title>{pageTitle} · Cognitive Suite</title>
</svelte:head>

<div data-theme={theme} class="flex h-svh min-h-0 flex-col overflow-hidden {$settings.theme}">
  <ErrorDisplay />
  <SuiteNav active={view} locked={navigationLocked} onNavigate={navigate} />
  <div class="min-h-0 flex-1 overflow-hidden">
    {#if view === 'info'}
      <InfoPage onNavigate={navigate} />
    {:else if view === 'anecdotes'}
      <AnecdotesPage />
    {:else if view === 'quad-box'}
      <main class="h-full">
        <Drawer>
          {#if renderedQuadMode === 'tally' || renderedQuadMode === 'vtally' || renderedQuadMode === 'atally'}
            <TallyGame />
          {:else}
            <DefaultGame />
          {/if}
        </Drawer>
      </main>
    {:else if view === 'docct'}
      {#await optionalViewPromise}
        <div class="flex h-full items-center justify-center"><span class="loading loading-spinner loading-lg"></span></div>
      {:then module}
        <svelte:component this={module.default} onActiveChange={(active) => docctActive = active} onSessionComplete={persistDocctSession} />
      {:catch reason}
        <div class="p-6 text-error">{reason?.message || 'Could not load DocCT'}</div>
      {/await}
    {:else if view === 'syllogimous'}
      {#await optionalViewPromise}
        <div class="flex h-full items-center justify-center"><span class="loading loading-spinner loading-lg"></span></div>
      {:then module}
        <svelte:component
          this={module.default}
          onActiveChange={(active) => syllogimousActive = active}
          onSessionComplete={persistSyllogimousSession}
          onDataReset={resetSyllogimousStatistics}
        />
      {:catch reason}
        <div class="p-6 text-error">{reason?.message || 'Could not load Syllogimous'}</div>
      {/await}
    {:else if view === 'ict'}
      {#await optionalViewPromise}
        <div class="flex h-full items-center justify-center"><span class="loading loading-spinner loading-lg"></span></div>
      {:then module}
        <svelte:component this={module.default} onActiveChange={(active) => ictActive = active} onSessionComplete={persistIctSession} />
      {:catch reason}
        <div class="p-6 text-error">{reason?.message || 'Could not load ICT'}</div>
      {/await}
    {:else if view === 'posner'}
      {#await optionalViewPromise}
        <div class="flex h-full items-center justify-center"><span class="loading loading-spinner loading-lg"></span></div>
      {:then module}
        <svelte:component this={module.default} onActiveChange={(active) => posnerActive = active} onSessionComplete={addPosnerSession} />
      {:catch reason}
        <div class="p-6 text-error">{reason?.message || 'Could not load Posner'}</div>
      {/await}
    {:else}
      {#await optionalViewPromise}
        <div class="flex h-full items-center justify-center"><span class="loading loading-spinner loading-lg"></span></div>
      {:then module}
        <svelte:component this={module.default} onHistoryChange={analytics.refresh} />
      {:catch reason}
        <div class="p-6 text-error">{reason?.message || 'Could not load statistics'}</div>
      {/await}
    {/if}
  </div>
  <CommunityLinks locked={navigationLocked} />
</div>

<style>
</style>
