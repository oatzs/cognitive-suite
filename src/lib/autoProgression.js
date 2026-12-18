import { nextDPrimeLevel } from './dPrime'
import { getLast48HoursGames, addGame } from './gamedb'
import { get } from 'svelte/store'
import { autoProgression } from '../stores/autoProgressionStore'
import { settings } from '../stores/settingsStore'
import { gameSettings } from '../stores/gameSettingsStore'

const takeUntil = (array, condition) => {
  const i = array.findIndex(condition)
  return array.slice(0, i === -1 ? array.length : i)
}

export const runAutoProgression = async (gameInfo, sessionSettings = get(settings)) => {
  const $settings = sessionSettings
  if (!$settings.enableAutoProgression) {
    return
  }
  if (gameInfo.levelProgress !== undefined) {
    if (!Number.isFinite(gameInfo.dp)) return
    const next = nextDPrimeLevel(gameInfo)
    const current = get(settings)
    const mode = sessionSettings.mode
    settings.update('gameSettings', {
      ...current.gameSettings,
      [mode]: { ...current.gameSettings[mode], ...next },
    })
    if (next.nBack !== gameInfo.nBack) {
      await addGame({ ...gameInfo, status: 'tombstone' })
      if (next.nBack > gameInfo.nBack) autoProgression.advance()
      else autoProgression.fallback()
    }
    return
  }
  const successCriteria = $settings.successCriteria
  const failureCriteria = $settings.failureCriteria
  const successComboRequired = $settings.successComboRequired
  const failureComboRequired = $settings.failureComboRequired

  const recentGames = await getLast48HoursGames(Math.max(successComboRequired, failureComboRequired))
  const sameGames = recentGames.filter(game => game.levelProgress === undefined && ['completed', 'tombstone'].includes(game.status) && game.title === gameInfo.title && game.nBack === gameInfo.nBack)
  const applicableGames = takeUntil(sameGames, game => game.status === 'tombstone')
  const successGames = applicableGames.slice(0, successComboRequired)
  const failureGames = applicableGames.slice(0, failureComboRequired)

  if (successGames.length >= successComboRequired && successGames.every(game => (game.total.percent * 100) >= successCriteria)) {
    gameSettings.setField('nBack', Math.min(gameInfo.nBack + 1, 12))
    await addGame({ ...gameInfo, status: 'tombstone' }) 
    autoProgression.advance()
  } else if (failureGames.length >= failureComboRequired && failureGames.every(game => (game.total.percent * 100) < failureCriteria)) {
    gameSettings.setField('nBack', Math.max(gameInfo.nBack - 1, 1))
    await addGame({ ...gameInfo, status: 'tombstone' }) 
    autoProgression.fallback()
  }
}
