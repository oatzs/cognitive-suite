// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { mount, tick, unmount } from 'svelte'
import { readdirSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App.svelte'
import InfoPage from '../src/lib/InfoPage.svelte'

// Quad Box fetches its sprite sheet as soon as the module loads.
vi.mock('../src/lib/shapeSvgPool.js', () => ({ default: {} }))

const trainers = [
  ['N-Back', 'Working Memory & Focus', 'quad-box', '/nback'],
  ['Cognitive Control Training', 'Executive Functioning', 'docct', '/cct'],
  ['Relational Reasoning Training', 'Fluid Reasoning', 'syllogimous', '/rrt'],
  ['Inhibitory Control Training', 'Impulse control', 'ict', '/ict'],
  ['Posner', 'Semantic Long-Term Memory Retrieval', 'posner', '/posner'],
]

describe('Info page', () => {
  let component
  let target

  beforeEach(() => {
    target = document.createElement('div')
    document.body.append(target)
  })

  afterEach(async () => {
    if (component) await unmount(component)
    target.remove()
    window.history.replaceState(null, '', '/')
  })

  it('opens on Mindbuilding with matching tabs and no inline anecdotes', () => {
    component = mount(App, { target })
    expect(target.querySelector('nav [aria-current="page"]').textContent.trim()).toBe('Info')
    expect(target.querySelector('main h1').textContent).toBe('Mindbuilding')
    for (const [label, , , path] of trainers) {
      const tab = target.querySelector(`header nav a[href="${path}"]`)
      expect(tab.getAttribute('aria-label')).toBe(label)
      expect(tab.textContent).toContain(label)
    }
    expect(target.querySelector('main').textContent).not.toContain('Anecdotes')
  })

  it('opens Anecdotes next to Info and lists the entire CCT collection in a collapsible section', async () => {
    component = mount(App, { target })
    const nav = target.querySelector('header nav')
    const info = nav.querySelector('[aria-label="Info"]')
    const tab = info.nextElementSibling
    expect(tab.getAttribute('aria-label')).toBe('Anecdotes')
    tab.click()
    await tick()
    expect(window.location.pathname).toBe('/anecdotes')
    const page = target.querySelector('main')
    expect(page.querySelector('h1').textContent).toContain('Mindbuilding Discord server')
    expect(page.querySelector('header a').href).toBe('https://discord.gg/brain')
    expect(page.textContent.trim().endsWith('More will be added soon!')).toBe(true)

    const section = page.querySelector('details')
    expect(section.open).toBe(true)
    expect(section.querySelector('summary').textContent).toContain('CCT')
    const images = [...section.querySelectorAll('img')]
    expect(images).toHaveLength(14)
    expect(images[0].src).toMatch(/\/forum\.png$/)
    expect(images.every(image => image.alt)).toBe(true)
    const report = section.querySelector('a')
    expect(report.target).toBe('_blank')
    expect(report.hasAttribute('download')).toBe(false)
    const paths = [...images.map(image => new URL(image.src).pathname), report.pathname]
    const files = readdirSync('public/anecdotes/cct').map(name => '/anecdotes/cct/' + name)
    expect(paths.sort()).toEqual(files.sort())

    const viewer = page.querySelector('dialog')
    viewer.showModal = vi.fn()
    images[0].click()
    await vi.waitFor(() => expect(viewer.showModal).toHaveBeenCalledOnce())
    expect(viewer.querySelector('img').src).toBe(images[0].src)
    section.querySelector('summary').click()
    expect(section.open).toBe(false)
  })

  it('offers shareable links and opens the corresponding trainer from each description', () => {
    const onNavigate = vi.fn()
    component = mount(InfoPage, { target, props: { onNavigate } })
    for (const [label, skill, id, path] of trainers) {
      const link = target.querySelector(`main a[aria-label="${label}"]`)
      expect(link.pathname).toBe(path)
      expect(link.textContent).toContain(label)
      expect(target.querySelector(`#${id}-skill`).textContent).toBe(skill)
      expect(target.querySelector(`#${id}-description`).textContent.trim()).not.toBe('')
      link.click()
      expect(onNavigate).toHaveBeenLastCalledWith(id)
    }
  })
})
