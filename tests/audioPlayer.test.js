import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const clip = 'LettersM1/j'
const ok = () => new Response('audio')
const unavailable = () => new Response(null, { status: 503 })

describe('N-back audio preparation', () => {
  let player
  let cache
  let start
  let decode

  beforeEach(async () => {
    vi.resetModules()
    cache = new Map()
    start = vi.fn()
    decode = vi.fn().mockResolvedValue({ duration: 0.5 })
    vi.stubGlobal('AudioContext', class {
      state = 'running'
      decodeAudioData = decode
      createBufferSource() {
        return { start, connect: vi.fn() }
      }
    })
    vi.stubGlobal('caches', { open: async () => ({
      match: async key => cache.get(key)?.clone(),
      put: async (key, response) => cache.set(key, response),
      delete: async key => cache.delete(key),
    }) })
    vi.stubGlobal('fetch', vi.fn(async () => ok()))
    player = (await import('../src/lib/audioPlayer')).audioPlayer
  })

  afterEach(() => vi.unstubAllGlobals())

  it('downloads clips even on browsers without AbortSignal.timeout', async () => {
    vi.stubGlobal('AbortSignal', {})
    await player.cacheAudioSource('letters2')
    player.play(clip)
    expect(start).toHaveBeenCalledOnce()
  })

  it('recovers from a 503 for j.opus before play and reuses the downloaded audio after reload', async () => {
    fetch.mockImplementation(async url => url.endsWith('/j.opus') ? unavailable() : ok())
    await player.cacheAudioSource('letters2')
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/j.mp3'))).toBe(true)
    fetch.mockClear()
    player.play(clip)
    expect(start).toHaveBeenCalledOnce()
    vi.resetModules()
    const fresh = (await import('../src/lib/audioPlayer')).audioPlayer
    await fresh.cacheAudioSource('letters2')
    fresh.play(clip)
    expect(start).toHaveBeenCalledTimes(2)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects when both formats fail and lets the next Play retry', async () => {
    fetch.mockImplementation(async url => url.includes('/j.') ? unavailable() : ok())
    await expect(player.cacheAudioSource('letters2')).rejects.toThrow()
    fetch.mockImplementation(async () => ok())
    await player.cacheAudioSource('letters2')
    player.play(clip)
    expect(start).toHaveBeenCalledOnce()
  })

  it('shares concurrent loads, falls back on decode failure and tolerates unavailable storage', async () => {
    vi.stubGlobal('caches', undefined)
    decode.mockRejectedValueOnce(new Error('Unsupported codec'))
    await Promise.all([player.cacheAudioSource('letters2'), player.cacheAudioSource('letters2')])
    expect(fetch).toHaveBeenCalledTimes(13)
    expect(decode).toHaveBeenCalledTimes(13)
  })
})
