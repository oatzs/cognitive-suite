import { describe, expect, it } from 'vitest'
import { scoreDPrime, dPrimeDifficulty, nextDPrimeLevel } from '../src/lib/dPrime'
import { normalizeGame, metricValue } from '../src/lib/statistics/stats'
import { createSessionBackup } from '../src/lib/sessionBackup'

describe('d′ scoring', () => {
  const meta = { nBack: 1, tags: ['position', 'audio'] }
  const trials = [[], ['audio'], ['position'], ['audio'], ['position']].map(matches => ({ matches }))
  const perfect = [{}, { audio: true }, { position: true }, { audio: true }, { position: true }]

  it('excludes warmup, pools modalities and corrects extreme rates', () => {
    expect(scoreDPrime(meta, trials, perfect)).toBeCloseTo(2.563103, 5)
    expect(scoreDPrime(meta, trials, perfect.map(() => ({})))).toBeCloseTo(0)
    const flipped = perfect.map(() => ({ audio: false, position: false }))
    expect(scoreDPrime(meta, trials, flipped)).toBeCloseTo(-2.563103, 5)
  })

  it('distinguishes a missed target from a false alarm and counts correct rejections', () => {
    const answers = [{}, { audio: false, position: false }, { position: true }, { audio: true }, { position: true }]
    expect(scoreDPrime(meta, trials, answers)).toBeCloseTo(1.048801, 5)
    expect(scoreDPrime(meta, trials.map(() => ({ matches: [] })), answers)).toBeNull()
  })

  it('preserves the score and starting level across backups and leaves older rounds blank', () => {
    const game = {
      timestamp: 1700000000000, status: 'completed', title: 'dual', nBack: 2, levelProgress: 0.45,
      tags: ['position'], scores: { position: { hits: 4, misses: 1 } }, dp: -0.2, completedTrials: 20, trialTime: 2050,
    }
    const saved = createSessionBackup([game]).games[0]
    expect(metricValue(normalizeGame(saved), 'progressLevel')).toBe(2.45)
    expect(metricValue(normalizeGame(saved), 'dPrime')).toBe(-0.2)
    expect(metricValue(normalizeGame({ nBack: 2 }), 'dPrime')).toBeNull()
    expect(() => createSessionBackup([{ ...game, levelProgress: 2 }])).toThrow()
  })
})

describe('fractional progression', () => {
  it.each([
    [0, 2500, 25, 0], [0.25, 2250, 21, 2], [0.5, 2000, 18, 9], [1, 1500, 13, 35],
  ])('sets trial difficulty at %s', (progress, trialTime, matchChance, interference) => {
    expect(dPrimeDifficulty(progress)).toEqual({ trialTime, matchChance, interference })
  })

  it.each([[0.49, 0.44], [0.5, 0.48], [1.2, 0.5], [1.7, 0.51], [2.2, 0.54], [2.75, 0.58]])(
    'adjusts progress for d′ = %s', (dp, expected) => {
      expect(nextDPrimeLevel({ nBack: 2, levelProgress: 0.5, dp })).toEqual({ nBack: 2, levelProgress: expected })
    },
  )

  it('advances at 0.90, falls back at zero and respects N limits', () => {
    const next = (nBack, levelProgress, dp) => nextDPrimeLevel({ nBack, levelProgress, dp })
    expect(next(2, 0.82, 3)).toEqual({ nBack: 3, levelProgress: 0 })
    expect(next(2, 0.05, 0)).toEqual({ nBack: 1, levelProgress: 0.5 })
    expect(next(1, 0, -1)).toEqual({ nBack: 1, levelProgress: 0 })
    expect(next(12, 0.99, 3)).toEqual({ nBack: 12, levelProgress: 1 })
  })
})
