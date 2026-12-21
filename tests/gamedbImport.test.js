import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  addDocctSession,
  addImportedGames,
  addIctSession,
  addPosnerSession,
  addSyllogimousSession,
  deleteCompletedGame,
  deleteDB,
  deleteGamesBySource,
  getAllCompletedGames,
  getPosnerHistory,
  getTrainingSummarySince4AM,
  getYearOfPlayTime,
} from '../src/lib/gamedb.js'
import { recoverRrtHistory, summarizeAnswers } from '../src/lib/syllogimous/sessions.js'
import { parseSessionBackup, planSessionMerge, serializeSessionBackup } from '../src/lib/sessionBackup.js'
import {
  getLifetimeTotals,
  getModalityRollups,
  groupDaily,
  METRICS,
  normalizeGames,
  sessionsToCsv,
  summarizeSessions,
} from '../src/lib/statistics/stats.js'

const game = (sessionId, timestamp) => ({
  sessionId,
  source: 'quad-box',
  timestamp,
  status: 'completed',
  title: 'dual',
  mode: 'dual',
  variant: 'dual',
  nBack: 2,
  tags: ['position'],
  scores: { position: { hits: 8, misses: 2 } },
  completedTrials: 10,
  trialTime: 2500,
})

const syllogimousSession = (timestamp = Date.now()) => ({
  sessionId: 'syllogimous-session-a',
  startedAt: new Date(timestamp - 90_000).toISOString(),
  completedAt: new Date(timestamp).toISOString(),
  durationSec: 90,
  mode: 'syllogism',
  correctCount: 7,
  totalAnswers: 10,
  averageResponseTimeMs: 1250,
  averagePremises: 3.4,
  categoryCounts: { syllogism: 10 },
})

const ictSession = (timestamp = Date.now(), overrides = {}) => ({
  sessionId: 'ict-session-a',
  startedAt: new Date(timestamp - 30_000).toISOString(),
  completedAt: new Date(timestamp).toISOString(),
  durationSec: 30,
  mode: 'color',
  adaptive: true,
  startingWindowMs: 1000,
  minimumWindowMs: 350,
  fastestIntervalMs: 850,
  endingIntervalMs: 900,
  correctCount: 7,
  totalAnswers: 10,
  averageResponseTimeMs: 410,
  endedEarly: false,
  ...overrides,
})

const posnerSession = (timestamp = Date.now()) => ({
  sessionId: 'posner-session-a',
  startedAt: new Date(timestamp - 98_000).toISOString(),
  completedAt: new Date(timestamp).toISOString(),
  durationSec: 83.5,
  mode: 'trials',
  progression: 'adaptive',
  startingLevel: 7,
  endingLevel: 7.5,
  peakLevel: 8,
  totalAnswers: 32,
  correctCount: 24,
  timeouts: 3,
  averageResponseTimeMs: 513,
  endedEarly: false,
})

describe('imported game persistence', () => {
  beforeEach(async () => {
    await deleteDB()
  })

  afterEach(async () => {
    await deleteDB()
  })

  it('commits imported sessions in one batch', async () => {
    await expect(addImportedGames([
      game('session-a', 1_700_000_000_000),
      game('session-b', 1_700_000_100_000),
    ])).resolves.toBe(2)

    const stored = await getAllCompletedGames()
    expect(stored.map((entry) => entry.sessionId).sort()).toEqual(['session-a', 'session-b'])
  })

  it('rolls back the full batch when a session ID conflicts', async () => {
    await expect(addImportedGames([
      game('duplicate-session', 1_700_000_000_000),
      game('duplicate-session', 1_700_000_100_000),
    ])).rejects.toBeTruthy()

    await expect(getAllCompletedGames()).resolves.toEqual([])
  })

  it('does not duplicate a legacy DocCT session when it gains a session ID', async () => {
    const completedAt = '2026-08-23T12:00:00.000Z'
    const base = {
      completedAt,
      mode: '1-back',
      durationSec: 600,
      correctCount: 8,
      totalAnswers: 10,
      endingIntervalMs: 1200,
    }

    await expect(addDocctSession(base)).resolves.toBe(true)
    await expect(addDocctSession({
      ...base,
      sessionId: `docct:${completedAt}`,
    })).resolves.toBe(false)
    await expect(getAllCompletedGames()).resolves.toHaveLength(1)
  })

  it('adds a Syllogimous session once without changing the N-back page summary', async () => {
    const session = syllogimousSession()

    await expect(addSyllogimousSession(session)).resolves.toBe(true)
    await expect(addSyllogimousSession(structuredClone(session))).resolves.toBe(false)

    const stored = await getAllCompletedGames()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      sessionId: 'syllogimous-session-a',
      source: 'syllogimous',
      sourceSessionId: 'syllogimous-session-a',
      status: 'completed',
      title: 'syllogimous syllogism',
      mode: 'syllogimous',
      variant: 'syllogism',
      completedTrials: 10,
      elapsedSeconds: 90,
      total: { hits: 7, misses: 3, possible: 10, percent: 0.7 },
      syllogimous: {
        mode: 'syllogism',
        correctCount: 7,
        totalAnswers: 10,
        averageResponseTimeMs: 1250,
        averagePremises: 3.4,
        categoryCounts: { syllogism: 10 },
      },
    })
    await expect(getTrainingSummarySince4AM()).resolves.toEqual({
      playTime: 0,
      sessionCount: 0,
    })
  })

  it('recovers only unsaved RRT answers and keeps deleted runs out of Statistics', async () => {
    const end = Date.now() - 600000
    await addSyllogimousSession(syllogimousSession(end))
    const questions = [-5000, 1000, 100000].map(delta => ({
      startedAt: end + delta, answeredAt: end + delta + 3000, correctness: 'right', type: 'linear', plen: 3,
    }))
    let raw = JSON.stringify({ questions })
    const storage = { getItem: () => raw, setItem: (_, value) => { raw = value } }
    await recoverRrtHistory(storage)
    await recoverRrtHistory(storage)
    const games = await getAllCompletedGames()
    expect(games).toHaveLength(2)
    expect(games[0]).toMatchObject({ completedTrials: 2, elapsedSeconds: 6 })
    expect(getLifetimeTotals(normalizeGames(games)).rrt).toEqual({ sessions: 2, durationSec: 18.5 })
    await deleteCompletedGame(games[0])
    await recoverRrtHistory(storage)
    await addSyllogimousSession(summarizeAnswers(games[0].sessionId, questions.slice(-1)), 'edit')
    expect(await getAllCompletedGames()).toEqual([games[1]])
  })

  it('updates a single RRT session and recalculates scores and time after individual deletions', async () => {
    const fast = { startedAt: 1000, answeredAt: 4500, correctness: 'right', type: 'linear' }
    const slow = { startedAt: 8000, answeredAt: 208000, correctness: 'wrong', type: 'distinction' }
    const save = (answers, change) => addSyllogimousSession(summarizeAnswers('run-a', answers), change)
    await save([fast], 'append')
    await save([fast, slow], 'append')
    await save([fast], 'append')
    const all = await getAllCompletedGames()
    expect(all).toHaveLength(1)
    expect(all[0]).toMatchObject({ elapsedSeconds: 203.5, variant: 'mixed', total: { percent: 0.5 } })
    await save([fast], 'edit')
    const edited = await getAllCompletedGames()
    expect(edited[0]).toMatchObject({ id: all[0].id, elapsedSeconds: 3.5, variant: 'linear', total: { percent: 1 } })
    expect(parseSessionBackup(serializeSessionBackup(edited)).games[0].syllogimous.totalAnswers).toBe(1)
    await save([], 'edit')
    expect(await getAllCompletedGames()).toHaveLength(0)
  })

  it('stores an ICT session once and round-trips its portable history without affecting N-back summaries', async () => {
    const input = ictSession()
    await expect(addIctSession(input)).resolves.toBe(true)
    await expect(addIctSession(structuredClone(input))).resolves.toBe(false)
    const stored = await getAllCompletedGames()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      sessionId: input.sessionId,
      source: 'ict',
      sourceSessionId: input.sessionId,
      variant: 'color',
      completedTrials: 10,
      elapsedSeconds: 30,
      total: { hits: 7, misses: 3, possible: 10, percent: 0.7 },
      ict: input,
    })
    expect(stored[0]).not.toHaveProperty('nBack')
    const normalized = normalizeGames(stored)
    expect(normalized[0]).toMatchObject({ source: 'ict', nLevel: null, durationSec: 30, accuracy: 0.7 })
    const portable = parseSessionBackup(serializeSessionBackup(stored))
    expect(portable.games[0].ict).toEqual(input)
    await deleteDB()
    await addImportedGames(portable.games)
    expect(normalizeGames(await getAllCompletedGames())[0]).toMatchObject({ source: 'ict', durationSec: 30, accuracy: 0.7 })
    await expect(getTrainingSummarySince4AM()).resolves.toEqual({ playTime: 0, sessionCount: 0 })
  })

  it('keeps real ICT sessions ended early but ignores zero scored trials and invalid data', async () => {
    const now = Date.now()
    await expect(addIctSession(ictSession(now, { totalAnswers: 0, correctCount: 0 }))).resolves.toBe(false)
    await expect(addIctSession(ictSession(now, { mode: 'unknown' }))).resolves.toBe(false)
    await expect(addIctSession(ictSession(now, { durationSec: 31 }))).resolves.toBe(false)
    await expect(addIctSession(ictSession(now, { correctCount: 11 }))).resolves.toBe(false)
    await expect(addIctSession(ictSession(now, { minimumWindowMs: 1100 }))).resolves.toBe(false)
    await expect(getAllCompletedGames()).resolves.toEqual([])
    await expect(addIctSession(ictSession(now, { totalAnswers: 1, correctCount: 1, endedEarly: true }))).resolves.toBe(true)
    const stored = await getAllCompletedGames()
    expect(stored).toHaveLength(1)
    expect(stored[0].ict.endedEarly).toBe(true)
  })

  it('saves Posner once and preserves scores and active time through backup and restore', async () => {
    const input = posnerSession()
    await expect(addPosnerSession(input)).resolves.toBe(true)
    await expect(addPosnerSession(structuredClone(input))).resolves.toBe(false)
    const stored = await getAllCompletedGames()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      sessionId: input.sessionId,
      source: 'posner',
      sourceSessionId: input.sessionId,
      mode: 'posner',
      variant: 'trials',
      completedTrials: 32,
      elapsedSeconds: 83.5,
      total: { hits: 24, misses: 8, possible: 32, percent: 0.75 },
      posner: input,
    })
    expect(stored[0]).not.toHaveProperty('nBack')
    const { games } = parseSessionBackup(serializeSessionBackup(stored))
    expect(games[0].posner).toEqual(input)
    expect(planSessionMerge(stored, games)).toEqual({ additions: [], duplicates: 1 })
    await deleteDB()
    await addImportedGames(games)
    expect(await getAllCompletedGames()).toEqual(stored)
    await expect(getTrainingSummarySince4AM()).resolves.toEqual({ playTime: 0, sessionCount: 0 })
  })

  it('loads just Posner history in completion order across local and imported runs', async () => {
    const now = Date.now()
    const latest = posnerSession(now)
    const older = { ...posnerSession(now - 200_000), sessionId: 'posner-session-b' }
    await addPosnerSession(older)
    const { games } = parseSessionBackup(serializeSessionBackup(await getAllCompletedGames()))
    await deleteDB()
    await addImportedGames(games)
    await addIctSession(ictSession(now))
    await addPosnerSession(latest)
    expect(await getPosnerHistory()).toEqual([latest, older])
  })

  it('saves scored Posner runs ended early and rejects invalid runs', async () => {
    const input = posnerSession()
    for (const invalid of [
      { totalAnswers: 0, correctCount: 0, timeouts: 0 },
      { totalAnswers: 33 }, { correctCount: 33 }, { timeouts: 9 },
      { mode: 'unknown' }, { progression: 'unknown' }, { progression: 'manual' }, { endedEarly: 'false' },
      { startingLevel: 6.5 }, { peakLevel: 7 }, { endingLevel: 21 },
      { durationSec: 99 }, { completedAt: 'invalid' }, { sessionId: '' },
      { averageResponseTimeMs: -1 }, { correctCount: 0, timeouts: 32 },
    ]) {
      await expect(addPosnerSession({ ...input, ...invalid })).resolves.toBe(false)
    }
    await expect(getAllCompletedGames()).resolves.toEqual([])
    const timed = { ...input, mode: 'time', totalAnswers: 36, endedEarly: true }
    await expect(addPosnerSession(timed)).resolves.toBe(true)
    const { games } = parseSessionBackup(serializeSessionBackup(await getAllCompletedGames()))
    expect(games[0].posner).toEqual(timed)
  })

  it('accepts a Posner session with only timeouts and no response time', async () => {
    const input = {
      ...posnerSession(),
      progression: 'manual',
      peakLevel: 7,
      endingLevel: 7,
      correctCount: 0,
      timeouts: 32,
      averageResponseTimeMs: 0,
    }
    await expect(addPosnerSession(input)).resolves.toBe(true)
    const [stored] = await getAllCompletedGames()
    expect(stored.total).toMatchObject({ hits: 0, misses: 32, percent: 0 })
    expect(stored.posner).toEqual(input)
  })

  it('rejects Posner backups whose session data disagrees with the history record', async () => {
    await addPosnerSession(posnerSession())
    const backup = parseSessionBackup(serializeSessionBackup(await getAllCompletedGames()))
    for (const [change, message] of [
      [game => { delete game.posner }, 'Posner session data is required'],
      [game => { game.posner.sessionId = 'other-id' }, 'Posner session identity'],
      [game => { game.timestamp++ }, 'Posner session times'],
      [game => { game.variant = 'time' }, 'Posner session scores'],
      [game => { game.posner.correctCount-- }, 'Posner session scores'],
      [game => { game.posner.peakLevel = 5 }, 'Invalid Posner levels'],
      [game => { game.nBack = 1 }, 'Posner sessions cannot have an n-back level'],
    ]) {
      const altered = structuredClone(backup)
      change(altered.games[0])
      expect(() => parseSessionBackup(JSON.stringify(altered))).toThrow(message)
    }
  })

  it('clears Syllogimous statistics without deleting another trainer’s history', async () => {
    const now = Date.now()
    await addImportedGames([game('quad-session', now)])
    await addSyllogimousSession(syllogimousSession(now))

    await expect(deleteGamesBySource('syllogimous')).resolves.toBe(1)
    const stored = await getAllCompletedGames()
    expect(stored).toHaveLength(1)
    expect(stored[0].sessionId).toBe('quad-session')
  })

  it('counts only completed Quad Box N-back sessions in the current training day', async () => {
    const now = Date.now()
    await addImportedGames([
      game('completed-a', now),
      {
        ...game('completed-docct', now),
        source: 'docct',
        mode: 'docct',
        variant: '1-back',
        start: now - 30_000,
      },
    ])

    await expect(getTrainingSummarySince4AM()).resolves.toEqual({
      playTime: 25,
      sessionCount: 1,
    })

    const yearlyMinutes = await getYearOfPlayTime()
    expect(Object.values(yearlyMinutes).reduce((sum, minutes) => sum + minutes, 0)).toBeCloseTo(25 / 60)
  })

  it('does not count Quad Box tally activities as N-back page activity', async () => {
    const now = Date.now()
    await addImportedGames([{
      ...game('completed-tally', now),
      start: now - 45_000,
      title: 'tally dual',
      mode: 'tally',
      variant: 'tally dual',
      scores: { tally: { hits: 8, possible: 10 } },
    }])

    await expect(getTrainingSummarySince4AM()).resolves.toEqual({
      playTime: 0,
      sessionCount: 0,
    })

    const yearlyMinutes = await getYearOfPlayTime()
    expect(Object.values(yearlyMinutes).reduce((sum, minutes) => sum + minutes, 0)).toBe(0)
  })

  it('can store, normalize, summarize, display, and export every generated accepted backup', async () => {
    const timestampArbitrary = fc.integer({ min: 1_600_000_000_000, max: 4_102_444_800_000 })
    const baseArbitrary = fc.record({
      sessionId: fc.uuid(),
      timestamp: timestampArbitrary,
      nBack: fc.integer({ min: 1, max: 12 }),
    })
    const quadArbitrary = fc.record({
      base: baseArbitrary,
      hits: fc.integer({ min: 0, max: 100 }),
      misses: fc.integer({ min: 0, max: 100 }),
      trialTime: fc.integer({ min: 500, max: 5000 }),
    }).map(({ base, hits, misses, trialTime }) => ({
      ...base,
      source: 'quad-box',
      status: 'completed',
      title: 'dual',
      mode: 'dual',
      variant: 'dual',
      tags: ['position'],
      scores: { position: { hits, misses, possible: hits + misses } },
      completedTrials: hits + misses,
      trialTime,
    }))
    const tallyArbitrary = fc.record({
      base: baseArbitrary,
      hits: fc.integer({ min: 0, max: 100 }),
      misses: fc.integer({ min: 0, max: 100 }),
    }).map(({ base, hits, misses }) => {
      const possible = hits + misses
      const completedTrials = possible + base.nBack
      return {
        ...base,
        source: 'quad-box',
        start: base.timestamp - Math.max(1, completedTrials) * 1000,
        status: 'completed',
        title: 'tally dual',
        mode: 'tally',
        variant: 'tally dual',
        tags: ['position0'],
        scores: { tally: { hits, misses: 0, possible } },
        completedTrials: Math.max(1, completedTrials),
      }
    })
    const docctArbitrary = fc.record({
      base: baseArbitrary,
      correctCount: fc.integer({ min: 0, max: 100 }),
      wrongCount: fc.integer({ min: 0, max: 100 }),
      durationSec: fc.integer({ min: 0, max: 3600 }),
      endingIntervalMs: fc.integer({ min: 500, max: 5000 }),
    }).map(({ base, correctCount, wrongCount, durationSec, endingIntervalMs }) => {
      const totalAnswers = correctCount + wrongCount
      const completedAt = new Date(base.timestamp).toISOString()
      return {
        ...base,
        source: 'docct',
        timestamp: base.timestamp,
        start: base.timestamp - durationSec * 1000,
        status: 'completed',
        title: 'docct 1-back',
        mode: 'docct',
        variant: '1-back',
        nBack: 1,
        tags: ['answer'],
        scores: { answer: { hits: correctCount, misses: wrongCount, possible: totalAnswers } },
        completedTrials: totalAnswers,
        trialTime: endingIntervalMs,
        docct: {
          sessionId: base.sessionId,
          completedAt,
          mode: '1-back',
          intervalMode: 'adaptive',
          adaptationMode: 'responsive',
          adaptationStepMs: 100,
          durationSec,
          accuracy: totalAnswers > 0 ? correctCount / totalAnswers : 0,
          fastestIntervalMs: endingIntervalMs,
          endingIntervalMs,
          averageResponseTimeMs: 250,
          correctCount,
          totalAnswers,
          streaks: 0,
          useVoice: false,
          useKeypad: true,
        },
      }
    })
    const sessionsArbitrary = fc.uniqueArray(
      fc.oneof(quadArbitrary, tallyArbitrary, docctArbitrary),
      { selector: (session) => session.sessionId, maxLength: 8 },
    )

    await fc.assert(fc.asyncProperty(sessionsArbitrary, async (sessions) => {
      await deleteDB()
      try {
        const parsed = parseSessionBackup(serializeSessionBackup(sessions, '2026-08-26T12:00:00.000Z'))
        await addImportedGames(parsed.games)
        const stored = await getAllCompletedGames()
        const normalized = normalizeGames(stored)

        expect(stored).toHaveLength(sessions.length)
        expect(normalized).toHaveLength(sessions.length)
        expect(() => summarizeSessions(normalized)).not.toThrow()
        expect(() => getModalityRollups(normalized)).not.toThrow()
        for (const metric of Object.keys(METRICS)) {
          expect(() => groupDaily(normalized, metric)).not.toThrow()
        }
        expect(() => sessionsToCsv(normalized)).not.toThrow()
        expect(() => serializeSessionBackup(stored, '2026-08-26T12:00:00.000Z')).not.toThrow()
      } finally {
        await deleteDB()
      }
    }), { numRuns: 50 })
  })
})
