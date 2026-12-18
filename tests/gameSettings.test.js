// @vitest-environment jsdom
import { mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { get } from 'svelte/store'
import { settings } from '../src/stores/settingsStore'
import GameSettings from '../src/lib/GameSettings.svelte'

describe('N-back game settings', () => {
  let component
  let target

  beforeEach(() => {
    const storage = new Map()
    vi.stubGlobal('localStorage', {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    })
    target = document.createElement('div')
    document.body.append(target)
  })

  afterEach(async () => {
    if (component) await unmount(component)
    target?.remove()
    settings.reset()
    vi.unstubAllGlobals()
  })

  it('allows 100ms trials without changing the 2500ms default', () => {
    component = mount(GameSettings, { target })

    const input = target.querySelector('#trial-time-range')
    expect(input?.min).toBe('100')
    expect(input?.max).toBe('5000')
    expect(input?.step).toBe('100')
    expect(input?.value).toBe('2500')
  })

  it('enables fractional difficulty per mode without overwriting manual values', async () => {
    component = mount(GameSettings, { target })
    const toggle = target.querySelector('#d-prime-enabled')
    expect(toggle.checked).toBe(false)
    toggle.click()
    await tick()
    const progress = target.querySelector('#level-progress')
    progress.value = '0.50'
    progress.dispatchEvent(new Event('change'))
    await tick()
    expect(target.textContent).toContain('2000 ms')
    expect(target.textContent).toContain('18%')
    expect(target.textContent).toContain('9%')
    expect(get(settings).gameSettings.quad.dPrimeEnabled).toBe(false)
    expect(JSON.parse(localStorage.getItem('quad-box-settings')).gameSettings.dual.levelProgress).toBe(0.5)
    toggle.click()
    await tick()
    expect(target.querySelector('#trial-time-range').value).toBe('2500')
    expect(get(settings).gameSettings.dual.matchChance).toBe(30)
    expect(get(settings).gameSettings.dual.interference).toBe(20)
  })
})
