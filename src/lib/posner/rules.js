export const RULES = [
  { id: 'meaning', label: 'Meaning', hint: 'Do they mean the same number?' },
  { id: 'physical', label: 'Physical', hint: 'Same letter, ignoring case?' },
  { id: 'category', label: 'Category', hint: 'Are they in the same category?' },
  { id: 'part-whole', label: 'Part-whole', hint: 'Is the first part of the second?' },
  { id: 'functional', label: 'Functional', hint: 'Are they typically used together?' },
  { id: 'color-property', label: 'Color property', hint: 'Are they usually the same color?' },
  { id: 'antonyms', label: 'Antonyms', hint: 'Are the words opposites?' },
  { id: 'action-object', label: 'Action-object', hint: 'Does the action fit the object?' },
  { id: 'cross-sum', label: 'Cross-sum', hint: 'Do the digits add up to the same sum?' },
  { id: 'modulo', label: 'Modulo', hint: 'Do the values match after taking remainders (%)?' },
]

const groups = {
  category: [
    ['FOX', 'DEER', 'WOLF', 'MOUSE', 'HORSE'],
    ['FLUTE', 'HARP', 'PIANO', 'DRUM', 'VIOLIN'],
    ['SOCK', 'HAT', 'SKIRT', 'COAT', 'SHIRT'],
    ['PEAR', 'MELON', 'PLUM', 'PEACH', 'ORANGE'],
  ],
  'color-property': [
    ['SNOW', 'MILK', 'SUGAR', 'COTTON'],
    ['PEA', 'BROCCOLI', 'SPINACH', 'LIME'],
    ['CANARY', 'CORN', 'BUTTER', 'GOLD'],
  ],
}

const pairs = {
  'part-whole': [
    ['PETAL', 'FLOWER'], ['FIN', 'FISH'], ['CHAPTER', 'NOVEL'],
    ['PEDAL', 'BIKE'], ['SLEEVE', 'SHIRT'], ['PAW', 'CAT'],
  ],
  functional: [
    ['BOW', 'ARROW'], ['STAPLER', 'STAPLES'], ['REMOTE', 'TV'],
    ['ROD', 'REEL'], ['SHOE', 'SOCK'], ['CUP', 'SAUCER'],
  ],
  antonyms: [
    ['WIDE', 'NARROW'], ['EMPTY', 'FULL'], ['OPEN', 'CLOSED'],
    ['EARLY', 'LATE'], ['LOUD', 'QUIET'], ['WET', 'DRY'],
  ],
  'action-object': [
    ['BAKE', 'CAKE'], ['PLAY', 'PIANO'], ['RIDE', 'HORSE'],
    ['TIE', 'KNOT'], ['RING', 'BELL'], ['LIGHT', 'CANDLE'],
  ],
}

const words = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE']
const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9]
const letters = [...'ABCDEFGHJKMNPQRSTUVWXYZ']
// No other two-digit number shares the digit sum of 99.
const numbers = Array.from({ length: 88 }, (_, i) => i + 11)
const digitSum = n => Math.floor(n / 10) + n % 10

export function createTrial(ruleId, random = Math.random) {
  const pick = items => items[Math.floor(random() * items.length)]
  const other = (items, item) => pick(items.filter(value => value !== item))
  const same = random() < 0.5

  if (ruleId === 'meaning') {
    const value = pick(digits)
    const right = pick([words, roman])[same ? value : other(digits, value)]
    return { left: String(value), right, same }
  }
  if (ruleId === 'physical') {
    const left = pick(letters)
    const letter = same ? left : other(letters, left)
    return { left, right: random() < 0.5 ? letter : letter.toLowerCase(), same }
  }
  if (Object.hasOwn(groups, ruleId)) {
    const group = pick(groups[ruleId])
    const left = pick(group)
    const right = same ? other(group, left) : pick(other(groups[ruleId], group))
    return { left, right, same }
  }
  if (Object.hasOwn(pairs, ruleId)) {
    const pair = pick(pairs[ruleId])
    return { left: pair[0], right: (same ? pair : other(pairs[ruleId], pair))[1], same }
  }
  if (ruleId === 'cross-sum') {
    const left = pick(numbers)
    const sum = digitSum(left)
    const right = pick([...digits, ...numbers].filter(n => n !== left && (digitSum(n) === sum) === same))
    return { left: String(left), right: String(right), same }
  }
  if (ruleId === 'modulo') {
    const remainders = [0, 1, 2, 3, 4, 5]
    const expression = remainder => {
      const divisor = pick([3, 4, 5, 6].filter(n => n > remainder))
      return `${divisor * pick([2, 3, 4, 5, 6, 7]) + remainder} % ${divisor}`
    }
    const value = pick(remainders)
    const target = same ? value : other(remainders, value)
    const right = random() < 0.5 ? expression(target) : pick([String(target), words[target]])
    return { left: expression(value), right, same }
  }
  throw new RangeError(`Unknown Posner rule: ${ruleId}`)
}
