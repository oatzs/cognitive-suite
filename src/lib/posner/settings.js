import { LEVELS, SETTINGS_KEY } from './constants.js'
import { RULES } from './rules.js'

export const allRules = RULES.map(rule => rule.id)
export const classicRules = ['meaning', 'physical']
export const advancedRules = allRules.filter(id => id !== 'modulo' && id !== 'cross-sum')

export function validKey(code) {
  return typeof code === 'string' && code !== 'KeyP' &&
    /^(Key[A-Z]|Digit\d|Numpad\d|Arrow(Left|Right|Up|Down)|Space|Comma|Period|Slash|Semicolon)$/.test(code)
}

export function keyLabel(code) {
  const labels = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
    Comma: ',', Period: '.', Slash: '/', Semicolon: ';',
  }
  return labels[code] ?? code.replace(/^(Key|Digit)/, '')
}

export function normalizeSettings(value) {
  const bounded = (number, max, fallback) => Number.isInteger(number) && number >= 1 && number <= max ? number : fallback
  const rules = allRules.filter(id => Array.isArray(value?.rules) && value.rules.includes(id))
  const validBindings = validKey(value?.sameKey) && validKey(value.diffKey) && value.sameKey !== value.diffKey
  return {
    mode: value?.mode === 'trials' ? 'trials' : 'time',
    minutes: bounded(value?.minutes, 120, 15),
    progression: ['manual', 'normal'].includes(value?.progression) ? value.progression : 'adaptive',
    up: bounded(value?.up, 50, 5),
    down: bounded(value?.down, 50, 3),
    level: LEVELS.includes(value?.level) ? value.level : 1,
    rules: rules.length ? rules : [...classicRules],
    sound: value?.sound !== false,
    peripheral: value?.peripheral === true,
    inversion: value?.inversion === true,
    sameKey: validBindings ? value.sameKey : 'KeyS',
    diffKey: validBindings ? value.diffKey : 'KeyD',
  }
}

export function loadSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)))
  } catch {
    return normalizeSettings()
  }
}
