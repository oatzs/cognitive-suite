<script>
  import { onMount } from 'svelte'
  import { Download, FileJson, RefreshCw, Trash2, Upload } from '@lucide/svelte'
  import { deleteCompletedGame, getAllCompletedGames } from '../gamedb'
  import { formatSeconds } from '../utils'
  import { settings } from '../../stores/settingsStore'
  import ActivityHeatmap from './ActivityHeatmap.svelte'
  import MeasurePicker from './MeasurePicker.svelte'
  import StatisticsChart from './StatisticsChart.svelte'
  import {
    exportSessionHistoryBackup,
    importSessionHistoryBackup,
  } from '../sessionTransfer'
  import { MAX_BACKUP_CHARACTERS } from '../sessionBackup'
  import {
    METRICS,
    TRAINERS,
    filterSessions,
    formatMetric,
    getBestThresholdScores,
    getLifetimeTotals,
    getModalityRollups,
    getProgressModeOptions,
    groupDaily,
    metricValue,
    normalizeGames,
    resolveProgressMode,
    sessionsToCsv,
    summarizeSessions,
  } from './stats'

  export let onHistoryChange = () => {}
  let games = []
  let deleting = false
  let visibleCount = 20
  let loading = true
  let loadError = ''
  let source = 'quad-box'
  let mode = 'quad-box:quad'
  let range = 'all'
  let metric = 'adjusted'
  let progressMode = 'quad-box:quad'
  let progressModeManuallySelected = true
  let progressMetricSource = 'quad-box'
  let importInput
  let importing = false
  let transferNotice = null

  const lifetimeCardDefinitions = {
    docct: { key: 'docct', label: 'DocCT' },
    rrt: { key: 'rrt', label: 'RRT' },
    quad: { key: 'quad', label: 'Quad N-back' },
    dual: { key: 'dual', label: 'Dual N-back' },
    ict: { key: 'ict', label: 'ICT' },
    posner: { key: 'posner', label: 'Posner' },
  }
  const lifetimeKeysForSource = {
    all: Object.keys(lifetimeCardDefinitions),
    'quad-box': ['quad', 'dual'],
    docct: ['docct'],
    syllogimous: ['rrt'],
    ict: ['ict'],
    posner: ['posner'],
  }

  async function load() {
    loading = true
    loadError = ''
    try {
      games = await getAllCompletedGames()
    } catch (reason) {
      loadError = reason?.message || 'Statistics could not be loaded.'
    } finally {
      loading = false
    }
  }

  onMount(load)

  $: sessions = normalizeGames(games)
  $: sourceSessions = source === 'all' ? sessions : sessions.filter((session) => session.source === source)
  $: modeOptions = [...new Map([
    ...(source === 'quad-box' ? [['quad-box:quad', 'Quad']] : []),
    ...sourceSessions.map((session) => [session.modeKey, session.modeLabel]),
  ]).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
  $: if (!loading && mode !== 'all' && !modeOptions.some(([key]) => key === mode)) mode = 'all'
  $: progressModeOptions = getProgressModeOptions(sourceSessions, source)
  $: if (!loading) {
    progressMode = resolveProgressMode(
      progressModeOptions,
      sourceSessions,
      progressMode,
      progressModeManuallySelected,
    )
  }
  $: selectedProgressMode = progressModeOptions.find((option) => option.key === progressMode)
  $: progressSource = selectedProgressMode?.source ?? (source === 'all' ? 'quad-box' : source)
  $: metricOptions = TRAINERS[progressSource].metrics
  $: if (progressSource !== progressMetricSource) {
    progressMetricSource = progressSource
    if (metric !== 'sessions') metric = metricOptions[0]
  }
  $: if (!metricOptions.includes(metric)) metric = metricOptions[0]
  $: thresholds = { advance: Number($settings.successCriteria) || 80, fallback: Number($settings.failureCriteria) || 50 }
  $: filtered = filterSessions(sessions, { source, mode, range })
  $: quadBoxSessions = filterSessions(sessions, { source: 'quad-box', range })
  $: progressSessions = filterSessions(sessions, { mode: progressMode, range })
  $: activitySessions = filterSessions(sessions, { source, mode, range: 'all' })
  $: summary = summarizeSessions(filtered)
  $: lifetimeTotals = getLifetimeTotals(sessions)
  $: lifetimeCards = lifetimeKeysForSource[source].map((key) => ({
    ...lifetimeCardDefinitions[key],
    ...lifetimeTotals[key],
  }))
  $: daily = groupDaily(progressSessions, metric, thresholds)
  $: rollups = getModalityRollups(filtered)
  $: recent = filtered.slice(0, visibleCount)
  $: metricConfig = METRICS[metric]
  $: metricValues = filtered.map((session) => metricValue(session, metric, thresholds)).filter(Number.isFinite)
  $: quadBoxBestScores = getBestThresholdScores(quadBoxSessions, thresholds)
  $: bestMetric = metric === 'sessions'
    ? (daily.length ? Math.max(...daily.map((point) => point.count)) : null)
    : metricValues.length
    ? (metricConfig.lowerIsBetter ? Math.min(...metricValues) : Math.max(...metricValues))
    : null

  function changeSource(nextSource) {
    source = nextSource
    mode = 'all'
    progressModeManuallySelected = false
  }

  function changeMode(nextMode) {
    mode = nextMode
    if (nextMode !== 'all' && progressModeOptions.some((option) => option.key === nextMode)) {
      progressMode = nextMode
      progressModeManuallySelected = true
    }
  }

  function changeProgressMode(nextMode) {
    progressMode = nextMode
    progressModeManuallySelected = true
  }

  function download(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  function exportCsv() {
    download('cognitive-suite-sessions.csv', sessionsToCsv(filtered), 'text/csv;charset=utf-8')
  }

  async function exportJson() {
    transferNotice = null
    try {
      const payload = await exportSessionHistoryBackup()
      download('cognitive-suite-backup.json', payload, 'application/json')
    } catch (reason) {
      transferNotice = {
        kind: 'error',
        message: reason?.message || 'The backup could not be exported.',
      }
    }
  }

  function chooseImportFile() {
    importInput?.click()
  }

  async function removeSession(session) {
    const description = `${session.sourceLabel} · ${session.modeLabel} · ${formatDate(session.timestamp)} · ${formatSeconds(session.durationSec)}`
    const scope = session.source === 'docct' ? 'Statistics and CCT history' : 'Statistics'
    if (!window.confirm(`Delete this session from ${scope}?\n\n${description}\n\nThis cannot be undone.`)) return
    deleting = true
    try {
      await deleteCompletedGame(session.raw)
      games = games.filter(game => game.id !== session.id)
      transferNotice = { kind: 'success', message: `Deleted ${description}.` }
    } catch (reason) {
      transferNotice = { kind: 'error', message: reason?.message || 'Could not delete this session.' }
      return
    } finally {
      deleting = false
    }
    if (session.source === 'quad-box') {
      try {
        await onHistoryChange()
      } catch {
        transferNotice = { kind: 'error', message: 'Session deleted. Reopen the app to refresh the N-Back counters.' }
      }
    }
  }

  async function importJson(event) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    importing = true
    transferNotice = null
    try {
      if (file.size > MAX_BACKUP_CHARACTERS) {
        throw new Error('Backup files must be 25 MB or smaller.')
      }
      const report = await importSessionHistoryBackup(await file.text())
      await load()
      transferNotice = {
        kind: 'success',
        message: report.added > 0
          ? `Imported ${report.added} session${report.added === 1 ? '' : 's'}; skipped ${report.duplicates} duplicate${report.duplicates === 1 ? '' : 's'}. ${report.total} total sessions.`
          : `No new sessions found; skipped ${report.duplicates} duplicate${report.duplicates === 1 ? '' : 's'}. ${report.total} total sessions.`,
      }
    } catch (reason) {
      transferNotice = {
        kind: 'error',
        message: `${reason?.message || 'The backup could not be imported.'} No sessions were changed.`,
      }
    } finally {
      importing = false
    }
  }

  const formatPercent = (value) => `${(value * 100).toFixed(0)}%`

  const formatDate = (timestamp) => new Date(timestamp).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

  const detailText = (session) => {
    if (session.source === 'posner') {
      const { progression, startingLevel, endingLevel, timeouts, endedEarly } = session.raw.posner
      return [
        `${session.hits}/${session.possible} correct`,
        `${progression} progression`,
        `Level ${startingLevel} → ${endingLevel} (peak ${session.peakLevel})`,
        session.responseTimeMs > 0 && `${Math.round(session.responseTimeMs)}ms response`,
        timeouts && `${timeouts} timeout${timeouts === 1 ? '' : 's'}`,
        endedEarly && 'Ended early',
      ].filter(Boolean).join(' · ')
    }
    if (session.source === 'ict') {
      const pace = session.raw.ict?.adaptive ? 'Adaptive' : 'Fixed pace'
      const response = Number.isFinite(session.responseTimeMs) && session.responseTimeMs > 0
        ? ` · ${Math.round(session.responseTimeMs)}ms response`
        : ''
      const endedEarly = session.raw.ict?.endedEarly ? ' · Ended early' : ''
      return `${session.hits}/${session.possible} correct · ${pace}${response}${endedEarly}`
    }
    if (session.source === 'docct') {
      const fastest = Number.isFinite(session.fastestIntervalMs) ? `${(session.fastestIntervalMs / 1000).toFixed(2)}s fastest` : 'No interval'
      const response = Number.isFinite(session.responseTimeMs) && session.responseTimeMs > 0 ? `${Math.round(session.responseTimeMs)}ms response` : 'No response time'
      return `${fastest} · ${response}`
    }
    if (session.source === 'syllogimous') {
      const response = Number.isFinite(session.responseTimeMs) && session.responseTimeMs > 0
        ? `${Math.round(session.responseTimeMs)}ms response`
        : 'No response time'
      const premises = Number.isFinite(session.averagePremises)
        ? `${session.averagePremises.toFixed(1)} avg premises`
        : 'No premise count'
      return `${session.hits}/${session.possible} correct · ${response} · ${premises}`
    }
    return `${session.hits}/${session.possible} correct`
  }

  const scoreClass = (accuracy) => {
    const percent = accuracy * 100
    if (percent >= thresholds.advance) return 'score-advance'
    if (percent < thresholds.fallback) return 'score-fallback'
    return 'score-neutral'
  }
</script>

<div class="statistics-page h-full overflow-y-auto bg-base-100 text-base-content" data-testid="statistics-page">
  <div class="mx-auto flex w-full max-w-[1500px] flex-col px-4 py-5 sm:px-6 lg:px-8">
    <div class="flex flex-col gap-4 border-b border-base-300 pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="text-xl font-semibold">Training statistics</h1>
        <p class="mt-1 text-sm opacity-60">Sessions roll over to a new training day at 4:00 AM.</p>
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <label class="stats-control">
          <span>Trainer</span>
          <select class="select select-sm min-w-32" value={source} on:change={(event) => changeSource(event.currentTarget.value)}>
            <option value="all">All trainers</option>
            {#each Object.entries(TRAINERS) as [key, trainer] (key)}
              <option value={key}>{trainer.label}</option>
            {/each}
          </select>
        </label>

        <label class="stats-control">
          <span>Mode</span>
          <select class="select select-sm min-w-32" value={mode} on:change={(event) => changeMode(event.currentTarget.value)}>
            <option value="all">All modes</option>
            {#each modeOptions as [key, label] (key)}
              <option value={key}>{label}</option>
            {/each}
          </select>
        </label>

        <label class="stats-control">
          <span>Range</span>
          <select class="select select-sm min-w-28" bind:value={range}>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="365">1 year</option>
            <option value="all">All time</option>
          </select>
        </label>

        <button class="btn btn-sm btn-square btn-ghost" title="Refresh statistics" aria-label="Refresh statistics" on:click={load} disabled={loading}>
          <RefreshCw size={17} class={loading ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>

    {#if loadError}
      <div class="my-6 border-l-4 border-error bg-error/10 px-4 py-3 text-sm">{loadError}</div>
    {:else}
      <section
        aria-label="Summary"
        class="summary-grid grid grid-cols-2 border-b border-base-300 py-5 md:grid-cols-3 {source === 'quad-box' ? 'xl:grid-cols-7' : 'xl:grid-cols-6'}"
      >
        <div class="summary-item">
          <span>Today</span>
          <strong>{summary.todaySessions} sessions</strong>
          <small>{formatSeconds(summary.todayDurationSec)}</small>
        </div>
        <div class="summary-item">
          <span>Last 24 hours</span>
          <strong>{summary.rollingSessions} sessions</strong>
          <small>{formatSeconds(summary.rollingDurationSec)}</small>
        </div>
        <div class="summary-item">
          <span>Selected history</span>
          <strong>{summary.totalSessions} sessions</strong>
          <small>{formatSeconds(summary.totalDurationSec)}</small>
        </div>
        <div class="summary-item">
          <span>Average accuracy</span>
          <strong>{formatPercent(summary.averageAccuracy)}</strong>
          <small>{summary.activeDays} active days</small>
        </div>
        <div class="summary-item">
          <span>Training streak</span>
          <strong>{summary.current} days</strong>
          <small>{summary.longest} day best</small>
        </div>
        {#if source === 'quad-box'}
          <div class="summary-item">
            <span>Best dual score</span>
            <strong>{formatMetric(quadBoxBestScores.dual, 'adjusted')}</strong>
            <small>Threshold score</small>
          </div>
          <div class="summary-item">
            <span>Best quad score</span>
            <strong>{formatMetric(quadBoxBestScores.quad, 'adjusted')}</strong>
            <small>Threshold score</small>
          </div>
        {:else}
          <div class="summary-item">
            <span>Best {metricConfig.shortLabel.toLowerCase()}</span>
            <strong>{formatMetric(bestMetric, metric)}</strong>
            <small>{metricConfig.lowerIsBetter ? 'Lowest result' : 'Highest result'}</small>
          </div>
        {/if}
      </section>

      <section class="border-b border-base-300 py-5">
        <div class="grid gap-5 xl:grid-cols-[max-content_minmax(0,1fr)]" data-testid="activity-lifetime-layout">
          <div class="min-w-0">
            <div class="mb-3 flex items-center justify-between gap-4">
              <h2 class="text-sm font-semibold">Training activity</h2>
              <span class="text-xs opacity-55">Last 12 months</span>
            </div>
            <ActivityHeatmap sessions={activitySessions} />
          </div>
          <aside class="border-t border-base-300 pt-4 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0" aria-label="Lifetime totals">
            <h2 class="mb-3 text-sm font-semibold">Lifetime totals</h2>
            <div
              class="grid gap-2 {source === 'all' ? 'grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6' : lifetimeCards.length === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'}"
              data-lifetime-grid
            >
              {#each lifetimeCards as card (card.key)}
                <div class="lifetime-card min-w-0 rounded-md border border-base-300 bg-base-200/50 px-3 py-2.5" data-lifetime-card={card.key}>
                  <span class="block truncate text-[0.7rem] opacity-60">{card.label}</span>
                  <strong class="my-0.5 block text-sm font-semibold">{formatSeconds(card.durationSec)}</strong>
                  <small class="block text-[0.68rem] opacity-55">{card.sessions} session{card.sessions === 1 ? '' : 's'}</small>
                </div>
              {/each}
            </div>
          </aside>
        </div>
      </section>

      <section class="border-b border-base-300 py-5">
        <div class="mb-4 flex flex-col gap-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 class="text-sm font-semibold">Daily progress</h2>
              <p class="mt-1 text-xs opacity-55">{selectedProgressMode?.label ?? 'Selected mode'} sessions only.</p>
            </div>
            <div class="stats-control">
              <span id="measure-picker-label">Measure</span>
              <MeasurePicker
                options={metricOptions}
                value={metric}
                {thresholds}
                labelledby="measure-picker-label"
                onChange={(nextMetric) => metric = nextMetric}
              />
            </div>
          </div>
          <div>
            <span class="mb-1 block text-[0.7rem] opacity-60">Progress mode</span>
            <div class="inline-flex max-w-full flex-wrap gap-1 rounded-md border border-base-300 bg-base-200 p-1" role="group" aria-label="Progress mode">
              {#each progressModeOptions as option (option.key)}
                <button
                  type="button"
                  class="min-h-8 rounded-md px-3 py-1.5 text-sm font-medium"
                  class:bg-success={progressMode === option.key}
                  class:text-success-content={progressMode === option.key}
                  class:hover:bg-base-300={progressMode !== option.key}
                  aria-pressed={progressMode === option.key}
                  on:click={() => changeProgressMode(option.key)}
                >{option.label}</button>
              {/each}
            </div>
          </div>
        </div>
        <div class="h-[360px] min-h-64 w-full sm:h-[430px]">
          <StatisticsChart
            points={daily}
            {metric}
            metricLabel={metricConfig.label}
            unit={metricConfig.unit}
            theme={$settings.theme}
          />
        </div>
      </section>

      <section class="border-b border-base-300 py-5">
        <div class="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 class="text-sm font-semibold">Recent modality accuracy</h2>
            <p class="mt-1 text-xs opacity-55">Latest 50 selected sessions.</p>
          </div>
        </div>
        {#if rollups.length}
          <div class="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {#each rollups as rollup (`${rollup.source}:${rollup.label}`)}
              <div class="min-w-0">
                <div class="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span class="truncate">{rollup.label}</span>
                  <span class="font-semibold">{formatPercent(rollup.accuracy)}</span>
                </div>
                <div class="h-1.5 overflow-hidden rounded-sm bg-base-300">
                  <div class="h-full bg-success" style={`width: ${Math.min(100, rollup.accuracy * 100)}%`}></div>
                </div>
                <div class="mt-1 text-[11px] opacity-50">{rollup.hits}/{rollup.possible}</div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="py-6 text-sm opacity-55">No modality results in this selection.</div>
        {/if}
      </section>

      <section class="py-5">
        <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-sm font-semibold">Recent sessions</h2>
            <p class="mt-1 text-xs opacity-55">Showing {recent.length} of {filtered.length} selected sessions.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <input
              bind:this={importInput}
              type="file"
              accept=".json,application/json"
              class="hidden"
              on:change={importJson}
            />
            <button class="btn btn-sm" on:click={chooseImportFile} disabled={importing || deleting}>
              <Upload size={16} /> {importing ? 'Importing' : 'Import JSON'}
            </button>
            <button class="btn btn-sm" on:click={exportCsv} disabled={!filtered.length}>
              <Download size={16} /> CSV
            </button>
            <button class="btn btn-sm" on:click={exportJson} disabled={!games.length}>
              <FileJson size={16} /> Export JSON
            </button>
          </div>
        </div>

        {#if transferNotice?.kind === 'success'}
          <div class="mb-4 border-l-4 border-success bg-success/10 px-4 py-3 text-sm" role="status" aria-live="polite">
            {transferNotice.message}
          </div>
        {:else if transferNotice?.kind === 'error'}
          <div class="mb-4 border-l-4 border-error bg-error/10 px-4 py-3 text-sm" role="alert">
            {transferNotice.message}
          </div>
        {/if}

        <div class="overflow-x-auto border border-base-300">
          <table class="table table-sm min-w-[850px]">
            <thead>
              <tr>
                <th>Date</th>
                <th>Trainer</th>
                <th>Mode</th>
                <th>{metricConfig.shortLabel}</th>
                <th>Accuracy</th>
                <th>Time</th>
                <th>Details</th>
                <th><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {#each recent as session (session.source + ':' + session.id + ':' + session.timestamp)}
                <tr>
                  <td>{formatDate(session.timestamp)}</td>
                  <td>{session.sourceLabel}</td>
                  <td>{session.modeLabel}</td>
                  <td>{formatMetric(metricValue(session, metric, thresholds), metric)}</td>
                  <td><span class="score-pill {scoreClass(session.accuracy)}">{formatPercent(session.accuracy)}</span></td>
                  <td>{formatSeconds(session.durationSec)}</td>
                  <td class="text-xs opacity-65">{detailText(session)}</td>
                  <td>
                    <button
                      class="btn btn-sm btn-ghost text-error"
                      aria-label={`Delete ${session.sourceLabel} session from ${formatDate(session.timestamp)}`}
                      disabled={deleting || importing}
                      on:click={() => removeSession(session)}
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </td>
                </tr>
              {:else}
                <tr>
                  <td colspan="8" class="py-10 text-center opacity-55">No completed sessions in this selection.</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if recent.length < filtered.length}
          <button class="btn btn-sm mt-3" on:click={() => visibleCount += 20}>Show older sessions</button>
        {/if}
      </section>
    {/if}
  </div>
</div>

<style>
  .stats-control {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .stats-control > span {
    font-size: 0.7rem;
    opacity: 0.58;
  }

  .summary-item {
    min-width: 0;
    padding: 0.65rem 1rem;
    border-left: 1px solid color-mix(in oklab, currentColor 12%, transparent);
  }

  .summary-item:first-child {
    border-left: 0;
  }

  .summary-item > span,
  .summary-item > small {
    display: block;
    font-size: 0.7rem;
    opacity: 0.58;
  }

  .summary-item > strong {
    display: block;
    margin: 0.2rem 0;
    font-size: 1.05rem;
    font-weight: 650;
  }

  .score-pill {
    display: inline-block;
    min-width: 3.25rem;
    border-radius: 4px;
    padding: 0.2rem 0.45rem;
    text-align: center;
    font-size: 0.75rem;
    font-weight: 650;
  }

  .score-advance { background: #15803d; color: white; }
  .score-fallback { background: #b91c1c; color: white; }
  .score-neutral { background: #ca8a04; color: #111827; }

  @media (max-width: 1279px) {
    .summary-item:nth-child(4),
    .summary-item:nth-child(7) {
      border-left: 0;
    }
  }

  @media (max-width: 767px) {
    .summary-item:nth-child(odd) {
      border-left: 0;
    }
  }
</style>
