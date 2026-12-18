import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SETTINGS_KEY } from '../src/lib/posner/constants.js'
import { PosnerSession, windowMs } from '../src/lib/posner/session.svelte.js'
import { loadSettings, normalizeSettings } from '../src/lib/posner/settings.js'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function start(settings = {}) {
  const finish = vi.fn()
  const feedback = vi.fn()
  const session = new PosnerSession(normalizeSettings(settings), finish, feedback)
  return { session, finish, feedback }
}

function playTrial(session, correct) {
  vi.advanceTimersByTime(1250 + 80)
  session.answer(correct ? session.trial.same : !session.trial.same)
  vi.advanceTimersByTime(520)
}

describe('Posner level progression', () => {
  it.each([[30, 7.5], [29, 7]])('uses unrounded accuracy for %i correct out of 32', (hits, endingLevel) => {
    const { session, finish } = start({ level: 7, mode: 'trials', progression: 'normal' })
    // Space out misses so they do not trigger the three-error penalty.
    for (let i = 0; i < 32; i++) playTrial(session, i % 2 === 1 || i >= 2 * (32 - hits))
    expect(session.phase).toBe('done')
    expect(finish).toHaveBeenCalledWith(expect.objectContaining({
      totalAnswers: 32, correctCount: hits, startingLevel: 7, endingLevel,
      peakLevel: endingLevel, averageResponseTimeMs: 80, endedEarly: false,
    }))
    session.finish()
    expect(finish).toHaveBeenCalledTimes(1)
  })

  it('does not promote a perfect partial run', () => {
    const { session, finish } = start({ mode: 'trials', progression: 'normal' })
    playTrial(session, true)
    session.togglePause()
    vi.advanceTimersByTime(3000)
    session.finish()
    expect(finish).toHaveBeenCalledWith(expect.objectContaining({
      totalAnswers: 1, correctCount: 1, endingLevel: 1, durationSec: 1.85, endedEarly: true,
    }))
  })

  it.each([['normal', 7], ['manual', 7.5]])('handles three consecutive misses in %s mode', (progression, level) => {
    const { session } = start({ level: 7.5, progression })
    for (const correct of [false, true, false, false]) playTrial(session, correct)
    expect(session.level).toBe(7.5)
    playTrial(session, false)
    expect(session.level).toBe(level)
  })

  it('applies adaptive thresholds in both directions and keeps the peak', () => {
    const { session, finish } = start({ level: 12.5, progression: 'adaptive', up: 2, down: 1 })
    playTrial(session, true)
    expect(session.level).toBe(12.5)
    playTrial(session, true)
    expect(session.level).toBe(13)
    playTrial(session, false)
    session.finish()
    expect(finish).toHaveBeenCalledWith(expect.objectContaining({ endingLevel: 12.5, peakLevel: 13 }))
  })
})

describe('Posner timing and input', () => {
  it('reverses the required answer on inverted trials and accepts only one response', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { session, feedback } = start({ inversion: true, rules: ['meaning'] })
    expect(session.trial.inverted).toBe(true)
    session.answer(session.trial.same)
    vi.advanceTimersByTime(1250)
    session.answer(!session.trial.same)
    session.answer(session.trial.same)
    expect(feedback).toHaveBeenCalledExactlyOnceWith(true)
    expect(session.total).toBe(1)
  })

  it('resumes response and feedback with their remaining time and excludes pauses and timeouts from latency', () => {
    const { session, finish } = start()
    vi.advanceTimersByTime(1250 + 100)
    session.togglePause()
    vi.advanceTimersByTime(5000)
    session.answer(session.trial.same)
    expect(session.total).toBe(0)
    session.togglePause()
    vi.advanceTimersByTime(100)
    session.answer(session.trial.same)
    vi.advanceTimersByTime(120)
    session.togglePause()
    vi.advanceTimersByTime(5000)
    session.togglePause()
    vi.advanceTimersByTime(399)
    expect(session.phase).toBe('feedback')
    vi.advanceTimersByTime(1)
    expect(session.phase).toBe('cue')
    vi.advanceTimersByTime(1250 + 200)
    session.togglePause()
    vi.advanceTimersByTime(5000)
    session.togglePause()
    vi.advanceTimersByTime(windowMs(1) - 201)
    expect(session.phase).toBe('response')
    vi.advanceTimersByTime(1)
    expect(session.feedback).toBe('Too slow')
    session.finish()
    expect(finish).toHaveBeenCalledWith(expect.objectContaining({
      durationSec: 4.44, totalAnswers: 2, correctCount: 1, timeouts: 1, averageResponseTimeMs: 200,
    }))
  })

  it('ends a timed run after one active minute even if paused longer than that', () => {
    const { session, finish } = start({ mode: 'time', minutes: 1 })
    vi.advanceTimersByTime(1000)
    session.togglePause()
    vi.advanceTimersByTime(90000)
    expect(session.secondsLeft).toBe(59)
    session.togglePause()
    vi.advanceTimersByTime(58999)
    expect(session.secondsLeft).toBe(1)
    expect(finish).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(finish).toHaveBeenCalledWith(expect.objectContaining({
      mode: 'time', durationSec: 60, endedEarly: false,
      totalAnswers: 20, timeouts: 20, correctCount: 0, averageResponseTimeMs: 0,
    }))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('returns no record for an empty run and cancels pending callbacks', () => {
    const { session, finish, feedback } = start()
    session.finish()
    session.finish()
    vi.runAllTimers()
    expect(finish).toHaveBeenCalledExactlyOnceWith(null)
    expect(feedback).not.toHaveBeenCalled()
  })
})

describe('Posner settings recovery', () => {
  it('defaults to a 15-minute adaptive Classic session', () => {
    const { session } = start()
    expect(session.settings).toMatchObject({
      mode: 'time', minutes: 15, progression: 'adaptive', rules: ['meaning', 'physical'],
    })
    expect(session.secondsLeft).toBe(900)
  })

  it('recovers from malformed storage, invalid ranges, empty rules and conflicting keys', () => {
    const getItem = vi.fn().mockReturnValue('{')
    vi.stubGlobal('localStorage', { getItem })
    expect(loadSettings()).toEqual(normalizeSettings())
    expect(getItem).toHaveBeenCalledWith(SETTINGS_KEY)
    getItem.mockReturnValue(JSON.stringify({
      level: 2.5, minutes: 121, up: 0, down: 1.5, rules: ['unknown'], sameKey: 'KeyA', diffKey: 'KeyA',
    }))
    expect(loadSettings()).toEqual(normalizeSettings())
  })

  it('keeps supported rules and levels, discards duplicates and reserves the pause key', () => {
    expect(normalizeSettings({
      mode: 'trials', progression: 'manual', level: 8.5, rules: ['modulo', 'prime', 'odd-even', 'modulo'],
      sameKey: 'KeyP', diffKey: 'Space',
    })).toMatchObject({
      mode: 'trials', progression: 'manual', level: 8.5, rules: ['modulo'], sameKey: 'KeyS', diffKey: 'KeyD',
    })
    expect(normalizeSettings({ rules: ['prime', 'odd-even'] }).rules).toEqual(['meaning', 'physical'])
  })
})
