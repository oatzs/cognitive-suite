// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { mount, tick, unmount } from 'svelte'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App.svelte'
import { entryPages, viewFromLocation, viewPath } from '../src/lib/routing.js'

vi.mock('../src/lib/shapeSvgPool.js', () => ({ default: {} }))

describe('suite routes', () => {
  it.each([
    ['info', ''], ['anecdotes', 'anecdotes'], ['quad-box', 'nback'], ['docct', 'cct'], ['syllogimous', 'rrt'],
    ['ict', 'ict'], ['posner', 'posner'], ['statistics', 'statistics'],
  ])('resolves %s for direct links and static index pages', (view, segment) => {
    for (const base of ['/', '/suite/']) {
      const location = new URL(`https://suite.test${base}${segment}?ref=test#top`)
      expect(viewPath(view, location, base)).toBe(base + segment)
      expect(viewFromLocation(location, base)).toBe(view)
      const directory = base + (segment ? segment + '/' : '')
      location.pathname = directory
      expect(viewFromLocation(location, base)).toBe(view)
      location.pathname += 'index.html'
      expect(viewFromLocation(location, base)).toBe(view)
    }
  })

  it('also builds and recognizes the short aliases for Info and Statistics', () => {
    expect(entryPages).toEqual(expect.arrayContaining(['info', 'stats']))
    expect(viewFromLocation(new URL('https://suite.test/info/'))).toBe('info')
    expect(viewFromLocation(new URL('https://suite.test/stats'))).toBe('statistics')
  })

  it('preserves desktop navigation and falls back to Info for unknown paths', () => {
    const desktop = new URL('quadbox://app/index.html')
    expect(viewPath('ict', desktop)).toBeNull()
    expect(viewFromLocation(desktop)).toBe('info')
    expect(viewFromLocation(new URL('https://suite.test/unknown'))).toBe('info')
    expect(viewFromLocation(new URL('https://suite.test/rrt'), '/suite/')).toBe('info')
  })

  it('opens and closes N-Back settings from the same website button', async () => {
    window.history.replaceState(null, '', '/nback')
    const target = document.body.appendChild(document.createElement('div'))
    const app = mount(App, { target })
    try {
      const toggle = target.querySelector('button[aria-label="Open settings"]')
      expect(toggle.textContent.trim()).toBe('Settings')
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      toggle.querySelector('span').click()
      await tick()
      expect(toggle.getAttribute('aria-expanded')).toBe('true')
      toggle.querySelector('svg').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await tick()
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
    } finally {
      await unmount(app)
      target.remove()
      window.history.replaceState(null, '', '/')
    }
  })

  it('loads ICT directly, handles Back and Forward, and preserves a running session', async () => {
    window.history.replaceState(null, '', '/ict/')
    const target = document.body.appendChild(document.createElement('div'))
    const app = mount(App, { target })
    const frame = () => target.querySelector('[data-testid="ict-frame"]')
    const info = () => target.querySelector('nav [aria-label="Info"]')
    const pop = () => new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }))
    try {
      await vi.waitFor(() => expect(frame()?.getAttribute('src')).toBe('/ict/trainer.html'))
      info().click()
      await tick()
      expect(window.location.pathname).toBe('/')
      expect(info().getAttribute('aria-current')).toBe('page')

      window.history.back()
      await pop()
      await vi.waitFor(() => expect(frame()).not.toBeNull())
      const trainer = frame()
      const setActive = active => window.dispatchEvent(new MessageEvent('message', {
        origin: window.location.origin,
        source: trainer.contentWindow,
        data: { source: 'cognitive-suite:ict', type: 'active-change', active },
      }))

      setActive(true)
      await tick()
      window.history.forward()
      await pop()
      await pop()
      expect(window.location.pathname).toBe('/ict/')
      expect(frame()).toBe(trainer)

      setActive(false)
      await tick()
      window.history.forward()
      await pop()
      await tick()
      expect(window.location.pathname).toBe('/')
      expect(info().getAttribute('aria-current')).toBe('page')
    } finally {
      await unmount(app)
      target.remove()
      window.history.replaceState(null, '', '/')
    }
  })
})
