import { get } from 'svelte/store'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('N-back starting mode', () => {
  const defaults = {
    mode: 'dual',
    gameSettings: {
      dual: { nBack: 2, grid: 'static2D' },
      quad: { nBack: 2, grid: 'rotate3D' },
    },
  }

  beforeEach(() => {
    vi.resetModules()
    vi.stubGlobal('localStorage', { getItem: vi.fn(), setItem: vi.fn() })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('starts new users at 2D Dual 2-back and keeps Quad in 3D', async () => {
    const { settings } = await import('../src/stores/settingsStore.js')
    expect(get(settings)).toMatchObject(defaults)
  })

  it('keeps saved choices until the user resets settings', async () => {
    const saved = { mode: 'quad', gameSettings: { dual: { nBack: 4, grid: 'rotate3D' } } }
    localStorage.getItem.mockReturnValue(JSON.stringify({ version: 'v3', ...saved }))
    const { settings } = await import('../src/stores/settingsStore.js')
    expect(get(settings)).toMatchObject(saved)

    settings.reset()
    expect(get(settings)).toMatchObject(defaults)
    expect(localStorage.setItem).toHaveBeenCalledWith('quad-box-settings', JSON.stringify(get(settings)))
  })
})
