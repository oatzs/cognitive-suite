import { describe, expect, it } from 'vitest'
import { RULES, createTrial } from '../src/lib/posner/rules.js'
import { seededRandom } from '../src/lib/utils.js'

const words = 'ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE'.split(' ')
const numerals = '0 I II III IV V VI VII VIII IX'.split(' ')
const digitSum = text => [...text].reduce((sum, digit) => sum + Number(digit), 0)

function evaluateModulo(text) {
  if (words.includes(text)) return words.indexOf(text)
  const [dividend, divisor] = text.split(' % ').map(Number)
  return divisor === undefined ? dividend : dividend % divisor
}

describe('Posner trial generation', () => {
  it('keeps the two classic rules first and generates both outcomes for every rule', () => {
    expect(RULES.map(rule => rule.id)).toEqual([
      'meaning', 'physical', 'category', 'part-whole', 'functional',
      'color-property', 'antonyms', 'action-object', 'cross-sum', 'modulo',
    ])
    for (const { id } of RULES) {
      const random = seededRandom(173)
      const trials = Array.from({ length: 32 }, () => createTrial(id, random))
      expect(new Set(trials.map(trial => trial.same))).toEqual(new Set([true, false]))
      for (const { left, right } of trials) {
        expect(left).toMatch(/\S/)
        expect(right).toMatch(/\S/)
      }
    }
  })

  it.each([
    ['meaning', (a, b) => Number(a) === Math.max(words.indexOf(b), numerals.indexOf(b))],
    ['physical', (a, b) => a.toUpperCase() === b.toUpperCase()],
    ['cross-sum', (a, b) => digitSum(a) === digitSum(b)],
    ['modulo', (a, b) => evaluateModulo(a) === evaluateModulo(b)],
  ])('scores %s from the displayed stimuli', (id, matches) => {
    const random = seededRandom(451)
    for (let i = 0; i < 256; i++) {
      const { left, right, same } = createTrial(id, random)
      expect(same).toBe(matches(left, right))
    }
  })

  it.each([
    ['category', 'FOX', 'DEER', 'FLUTE'],
    ['color-property', 'SNOW', 'MILK', 'PEA'],
    ['part-whole', 'PETAL', 'FLOWER', 'FISH'],
    ['functional', 'BOW', 'ARROW', 'STAPLES'],
    ['antonyms', 'WIDE', 'NARROW', 'FULL'],
    ['action-object', 'BAKE', 'CAKE', 'PIANO'],
  ])('generates related and unrelated pairs for %s', (id, left, match, mismatch) => {
    expect(createTrial(id, () => 0)).toEqual({ left, right: match, same: true })
    const values = [0.9]
    expect(createTrial(id, () => values.shift() ?? 0)).toEqual({ left, right: mismatch, same: false })
  })
})
