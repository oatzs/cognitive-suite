// Invert the normal CDF by bisection. The half-count correction below
// keeps every rate for a 999-trial game well within ±5 standard deviations.
function zScore(rate) {
  let low = -5
  let high = 5
  for (let i = 0; i < 36; i++) {
    const z = (low + high) / 2
    // Integral of the normal density, expanded about zero (Marsaglia).
    let term = z
    let sum = z
    for (let k = 3; Math.abs(term) > 1e-15; k += 2) {
      term *= z * z / k
      sum += term
    }
    const cdf = 0.5 + sum * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI)
    if (cdf < rate) low = z
    else high = z
  }
  return (low + high) / 2
}

export function scoreDPrime({ nBack, tags }, trials, answers) {
  let targets = 0
  let hits = 0
  let falseAlarms = 0
  // A false answer is either a missed match or an incorrect keypress.
  // Only the original trial distinguishes these two cases.
  for (let i = nBack; i < answers.length; i++) {
    for (const tag of tags) {
      if (trials[i].matches.includes(tag)) {
        targets++
        if (answers[i][tag] === true) hits++
      } else if (answers[i][tag] === false) {
        falseAlarms++
      }
    }
  }
  const nonTargets = (answers.length - nBack) * tags.length - targets
  if (!targets || !nonTargets) return null

  const hitRate = (hits + 0.5) / (targets + 1)
  const falseAlarmRate = (falseAlarms + 0.5) / (nonTargets + 1)
  return zScore(hitRate) - zScore(falseAlarmRate)
}

export function dPrimeDifficulty(levelProgress) {
  return {
    trialTime: Math.round(2500 - 1000 * levelProgress),
    matchChance: Math.round(25 * 2 ** -levelProgress),
    interference: Math.round(35 * levelProgress ** 2),
  }
}

export function nextDPrimeLevel({ nBack, levelProgress, dp }) {
  // Work in hundredths so a step landing on 0.90 always promotes.
  let points = Math.round(levelProgress * 100)
  if (dp >= 2.75) points += 8
  else if (dp >= 2.2) points += 4
  else if (dp >= 1.7) points += 1
  else if (dp < 0.5) points -= 6
  else if (dp < 1.2) points -= 2

  if (points >= 90 && nBack < 12) return { nBack: nBack + 1, levelProgress: 0 }
  if (points <= 0 && dp < 0.5 && nBack > 1) return { nBack: nBack - 1, levelProgress: 0.5 }
  return { nBack, levelProgress: Math.max(0, Math.min(100, points)) / 100 }
}
