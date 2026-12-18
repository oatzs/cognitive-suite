import { getAudioPool } from './constants'

const cacheName = 'quad-box-audio-v1'
const concurrentLoads = 4
const base = `${import.meta.env.BASE_URL}audio/`

async function openCache() {
  // Private browsing can deny access even when Cache Storage is present.
  try {
    return await globalThis.caches?.open(cacheName)
  } catch {
    return undefined
  }
}

class AudioPlayer {
  buffers = new Map()
  pending = new Map()

  async load(clip, cache) {
    const urls = ['opus', 'mp3'].map(format => `${base}${clip}.${format}`)
    for (const url of urls) {
      const cached = await cache?.match(url).catch(() => undefined)
      if (!cached) continue
      try {
        return await this.context.decodeAudioData(await cached.arrayBuffer())
      } catch {
        await cache.delete(url).catch(() => {})
      }
    }

    for (const url of urls) {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 6000)
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) continue
        const copy = cache && response.clone()
        const buffer = await this.context.decodeAudioData(await response.arrayBuffer())
        // A full cache must never prevent an already decoded sound from playing.
        if (cache) await cache.put(url, copy).catch(() => {})
        return buffer
      } catch {
        // A network failure or unsupported codec can still work in the other format.
      } finally {
        clearTimeout(timeout)
      }
    }
    throw new Error(`Could not load ${clip}. Check your connection and press Play to retry.`)
  }

  preload(clip, cache) {
    if (this.buffers.has(clip)) return
    if (!this.pending.has(clip)) {
      const request = this.load(clip, cache)
        .then(buffer => this.buffers.set(clip, buffer))
        .finally(() => this.pending.delete(clip))
      this.pending.set(clip, request)
    }
    return this.pending.get(clip)
  }

  async cacheAudioSource(audioSource) {
    // Resume inside the Play gesture, before waiting on any downloads.
    this.context ??= new AudioContext()
    if (this.context.state !== 'running') await this.context.resume()
    const clips = getAudioPool(audioSource).filter(clip => !this.buffers.has(clip))
    if (!clips.length) return
    const cache = await openCache()
    // Limit simultaneous requests on a cold start, especially for larger voices.
    const loadNext = async () => {
      while (clips.length) await this.preload(clips.shift(), cache)
    }
    await Promise.all(Array.from({ length: Math.min(concurrentLoads, clips.length) }, loadNext))
  }

  play(clip) {
    const buffer = this.buffers.get(clip)
    if (!buffer || this.context.state !== 'running') {
      throw new Error('Audio is unavailable. Press Play to retry.')
    }
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.connect(this.context.destination)
    source.start()
    return buffer.duration * 1000
  }
}

export const audioPlayer = new AudioPlayer()
